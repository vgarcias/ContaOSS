//! ContaOSS portátil: one window over the pages built into this file, with the data in a folder beside it.
#![cfg_attr(not(test), windows_subsystem = "windows")]
#![cfg_attr(test, allow(dead_code))]

mod files;

use serde_json::{Value, json};
use std::{borrow::Cow, collections::hash_map::DefaultHasher, fs, hash::{Hash, Hasher}, path::{Path, PathBuf}, ptr::null, thread, time::Duration};
use tao::{
    dpi::{LogicalSize, PhysicalPosition, PhysicalSize},
    event::{Event, WindowEvent},
    event_loop::{ControlFlow, EventLoop, EventLoopBuilder, EventLoopProxy},
    platform::windows::{IconExtWindows, WindowExtWindows},
    window::{Fullscreen, Icon, Window, WindowBuilder},
};
use windows_sys::Win32::{
    Foundation::{ERROR_ALREADY_EXISTS, ERROR_INSUFFICIENT_BUFFER, GetLastError},
    Storage::Packaging::Appx::GetCurrentPackageFullName,
    System::Threading::{CreateEventW, INFINITE, SetEvent, WaitForSingleObject},
    UI::{Shell::ShellExecuteW, WindowsAndMessaging::{ASFW_ANY, AllowSetForegroundWindow, IDYES, MB_DEFBUTTON2, MB_ICONERROR, MB_ICONWARNING, MB_OK, MB_YESNO, MessageBoxW, SW_SHOWNORMAL}},
};
use wry::{
    NewWindowResponse, PermissionResponse, WebContext, WebView, WebViewBuilder, WebViewBuilderExtWindows,
    http::{Request, Response},
};

/// The address the pages live at. The database belongs to it, so it must never change.
const HOME: &str = "https://contaoss.localhost/";
const WEBVIEW2: &str = "https://developer.microsoft.com/es-es/microsoft-edge/webview2/";
const BACKGROUND: (u8, u8, u8, u8) = (243, 245, 246, 255);

enum Tell {
    Page(String),
    Answer(u64, Option<String>),
    Downloaded(String, bool),
    CloseLate(u64),
    Focus,
}

fn wide(s: &str) -> Vec<u16> { s.encode_utf16().chain([0]).collect() }
fn message(owner: isize, text: &str, style: u32) -> bool {
    let (text, title) = (wide(text), wide("ContaOSS"));
    unsafe { MessageBoxW(owner as _, text.as_ptr(), title.as_ptr(), style) == IDYES }
}
/// Opens a folder or a secure web address with whatever the person normally uses.
fn open_outside(what: &str) {
    let (verb, what) = (wide("open"), wide(what));
    unsafe { ShellExecuteW(std::ptr::null_mut(), verb.as_ptr(), what.as_ptr(), null(), null(), SW_SHOWNORMAL); }
}
fn open_link(url: &str) { if url.starts_with("https://") { open_outside(url) } }

/// Installed from the Microsoft Store: only those programs have a package name.
fn from_store() -> bool {
    let mut len = 0;
    unsafe { GetCurrentPackageFullName(&mut len, std::ptr::null_mut()) == ERROR_INSUFFICIENT_BUFFER }
}

/// Two windows over the same books could overwrite each other: the second one only brings the first to the front.
fn first_here(data: &Path, tell: EventLoopProxy<Tell>) -> bool {
    let mut h = DefaultHasher::new();
    data.canonicalize().unwrap_or_else(|_| data.to_path_buf()).to_string_lossy().to_lowercase().hash(&mut h);
    let name = wide(&format!("Local\\ContaOSS-portatil-{:016x}", h.finish()));
    unsafe {
        let event = CreateEventW(null(), 0, 0, name.as_ptr());
        if event.is_null() { return true; }
        if GetLastError() == ERROR_ALREADY_EXISTS { AllowSetForegroundWindow(ASFW_ANY); SetEvent(event); return false; }
        let event = event as usize;
        thread::spawn(move || while WaitForSingleObject(event as _, INFINITE) == 0 { if tell.send_event(Tell::Focus).is_err() { break; } });
    }
    true
}

/// Where the window was last time.
#[derive(Clone, Copy, PartialEq, Debug)]
struct Spot { x: i32, y: i32, width: u32, height: u32, max: bool }
impl Spot {
    fn read(file: &Path) -> Option<Spot> {
        let v: Value = serde_json::from_slice(&fs::read(file).ok()?).ok()?;
        let n = |k: &str| v[k].as_i64().and_then(|n| i32::try_from(n).ok());
        Some(Spot { x: n("x")?, y: n("y")?, width: n("width").filter(|w| *w >= 300)? as u32, height: n("height").filter(|h| *h >= 300)? as u32, max: v["max"] == true })
    }
    fn write(&self, file: &Path) { let _ = fs::write(file, json!({ "x": self.x, "y": self.y, "width": self.width, "height": self.height, "max": self.max }).to_string()); }
    /// A screen may have been unplugged since: enough of the title bar has to be reachable.
    fn on(&self, screen: (i32, i32, u32, u32)) -> bool {
        let (x, y, w, h) = screen;
        self.x < x + w as i32 - 80 && self.x + self.width as i32 > x + 80 && self.y >= y - 10 && self.y < y + h as i32 - 80
    }
}

fn make_window(events: &EventLoop<Tell>, spot: Option<Spot>) -> Result<Window, tao::error::OsError> {
    let base = WindowBuilder::new().with_title("ContaOSS").with_visible(false).with_background_color(BACKGROUND)
        .with_window_icon(Icon::from_resource(1, Some(PhysicalSize::new(32, 32))).ok()).with_min_inner_size(LogicalSize::new(380.0, 520.0));
    let seen = spot.filter(|s| events.available_monitors().any(|m| s.on((m.position().x, m.position().y, m.size().width, m.size().height))));
    match seen {
        Some(s) => base.with_position(PhysicalPosition::new(s.x, s.y)).with_inner_size(PhysicalSize::new(s.width, s.height)).with_maximized(s.max).build(events),
        None => {
            // Small laptop screens get a window that fits with the taskbar in view.
            let (w, h) = events.primary_monitor().map(|m| m.size().to_logical::<f64>(m.scale_factor())).map_or((1360.0, 860.0), |s| (s.width - 60.0, s.height - 110.0));
            base.with_inner_size(LogicalSize::new(w.clamp(380.0, 1360.0), h.clamp(520.0, 860.0))).build(events)
        }
    }
}

fn serve(req: Request<Vec<u8>>) -> Response<Cow<'static, [u8]>> {
    let found = files::page(req.uri().path());
    let (status, body, kind) = found.map_or((404, &b""[..], "text/plain"), |(b, k)| (200, b, k));
    Response::builder().status(status).header("Content-Type", kind).header("Cache-Control", "no-store").header("X-Content-Type-Options", "nosniff").body(Cow::Borrowed(body)).unwrap()
}

fn make_view(window: &Window, context: &mut WebContext, tell: &EventLoopProxy<Tell>, store: bool) -> wry::Result<WebView> {
    let (ipc, done) = (tell.clone(), tell.clone());
    WebViewBuilder::new_with_web_context(context)
        .with_https_scheme(true).with_custom_protocol("contaoss".into(), |_, req| serve(req))
        .with_initialization_script_for_main_only(include_str!("bridge.js").replace("'STORE'", if store { "true" } else { "false" }), true)
        .with_ipc_handler(move |m| if m.uri().to_string().starts_with(HOME) { let _ = ipc.send_event(Tell::Page(m.into_body())); })
        .with_navigation_handler(|url| { let own = url.starts_with(HOME) || url.starts_with("contaoss://localhost/"); if !own { open_link(&url) } own })
        .with_new_window_req_handler(|url, _| { open_link(&url); NewWindowResponse::Deny })
        .with_permission_handler(|_| PermissionResponse::Deny)
        .with_download_started_handler(|_, path| { *path = files::free_name(path); true })
        .with_download_completed_handler(move |_, path, ok| {
            let name = path.and_then(|p| Some(p.file_name()?.to_string_lossy().into_owned())).unwrap_or_default();
            let _ = done.send_event(Tell::Downloaded(name, ok));
        })
        // F5 or "Actualizar" would throw away a half-written document. Zoom and full screen are handled in bridge.js.
        .with_browser_accelerator_keys(false).with_default_context_menus(false).with_hotkeys_zoom(true).with_devtools(false).with_general_autofill_enabled(false)
        .with_background_color(BACKGROUND)
        .with_url("contaoss://localhost/index.html")
        .build(window)
}

fn main() {
    let exe = std::env::current_exe().unwrap_or_default();
    if files::is_temporary(&exe, &std::env::temp_dir()) {
        message(0, "Parece que abriste ContaOSS desde un archivo ZIP o una carpeta temporal, y ahí Windows borraría tus datos.\n\nCópialo primero a una carpeta tuya, por ejemplo en Documentos o en una memoria USB, y ábrelo desde ahí.", MB_OK | MB_ICONWARNING);
        return;
    }
    let store = from_store();
    let data = match files::data_home(&exe, store, std::env::home_dir()).and_then(|h| files::data_dir(&h)) {
        Ok(d) => d,
        Err(e) if store => {
            message(0, &format!("ContaOSS no pudo crear la carpeta ContaOSS-Datos en tu carpeta de usuario, donde guarda tus datos.\n\nRevisa el espacio en disco y vuelve a intentarlo.\n\n({e})"), MB_OK | MB_ICONERROR);
            return;
        }
        Err(e) => {
            message(0, &format!("ContaOSS guarda tus datos junto al programa, pero esta carpeta no permite escribir.\n\nMuévelo a otra, por ejemplo en Documentos o en una memoria USB, y vuelve a abrirlo.\n\n({e})"), MB_OK | MB_ICONERROR);
            return;
        }
    };
    if wry::webview_version().is_err() {
        if message(0, "ContaOSS necesita WebView2, un componente gratuito de Microsoft que a este equipo le falta.\n\n¿Quieres abrir la página para descargarlo?", MB_YESNO | MB_ICONWARNING) { open_link(WEBVIEW2); }
        return;
    }
    let events = EventLoopBuilder::<Tell>::with_user_event().build();
    let tell = events.create_proxy();
    if !first_here(&data, tell.clone()) { return; }

    let spot_file = data.join("ventana.json");
    let mut context = WebContext::new(Some(data.join("Navegador")));
    let made = make_window(&events, Spot::read(&spot_file)).map_err(|e| e.to_string()).and_then(|w| { let v = make_view(&w, &mut context, &tell, store).map_err(|e| e.to_string())?; Ok((w, v)) });
    let (window, view) = match made {
        Ok(x) => x,
        Err(e) => { message(0, &format!("ContaOSS no pudo abrir su ventana.\n\nReinicia el equipo y vuelve a intentarlo. Tus datos siguen en su carpeta.\n\n({e})"), MB_OK | MB_ICONERROR); return; }
    };
    window.set_visible(true);
    window.set_focus();
    let _ = view.focus();
    run(events, tell, window, view, context, data, spot_file)
}

fn run(events: EventLoop<Tell>, tell: EventLoopProxy<Tell>, window: Window, view: WebView, context: WebContext, data: PathBuf, spot_file: PathBuf) -> ! {
    let backups = data.join("Respaldos");
    let mut view = Some(view);
    let mut context = Some(context);
    let (mut zoom, mut turn, mut closing) = (0i32, 0u64, false);
    let mut spot: Option<Spot> = None;
    events.run(move |event, _, flow| {
        *flow = ControlFlow::Wait;
        let say = |view: &Option<WebView>, js: String| { if let Some(v) = view { let _ = v.evaluate_script(&js); } };
        let mut finish: Option<String> = None;
        match event {
            Event::WindowEvent { event: WindowEvent::Moved(_) | WindowEvent::Resized(_), .. } => {
                // The normal size is remembered, not the full-screen one.
                if !window.is_maximized() && !window.is_minimized() && window.fullscreen().is_none() && let Ok(p) = window.outer_position() {
                    let s = window.inner_size();
                    spot = Some(Spot { x: p.x, y: p.y, width: s.width, height: s.height, max: false });
                }
            }
            // Closing waits until the last change is on disk, and asks if it can't be saved.
            Event::WindowEvent { event: WindowEvent::CloseRequested, .. } if !closing => {
                closing = true;
                turn += 1;
                if let Some(s) = spot.or_else(|| Spot::read(&spot_file)) { Spot { max: window.is_maximized(), ..s }.write(&spot_file); }
                say(&view, format!("contaossHost.close({turn})"));
                let (tell, turn) = (tell.clone(), turn);
                thread::spawn(move || { thread::sleep(Duration::from_secs(8)); let _ = tell.send_event(Tell::CloseLate(turn)); });
            }
            Event::UserEvent(Tell::CloseLate(t)) if closing && t == turn => finish = Some("error".into()),
            Event::UserEvent(Tell::Focus) => { window.set_minimized(false); window.set_focus(); }
            Event::UserEvent(Tell::Answer(n, error)) => say(&view, format!("contaossHost.answer({n}, {})", json!(error))),
            Event::UserEvent(Tell::Downloaded(name, ok)) => say(&view, format!("contaossHost.downloaded({}, {ok})", json!(name))),
            Event::UserEvent(Tell::Page(text)) => {
                let m: Value = serde_json::from_str(&text).unwrap_or_default();
                match m["kind"].as_str() {
                    Some("backup") => {
                        let (tell, dir) = (tell.clone(), backups.clone());
                        thread::spawn(move || {
                            let s = |k: &str| m[k].as_str().unwrap_or_default();
                            let error = files::save_backup(&dir, s("id"), s("rfc"), s("day"), s("text")).err().map(|e| e.to_string());
                            let _ = tell.send_event(Tell::Answer(m["n"].as_u64().unwrap_or(0), error));
                        });
                    }
                    Some("open-backups") => { let _ = fs::create_dir_all(&backups); open_outside(&backups.to_string_lossy()); }
                    Some("fullscreen") => window.set_fullscreen(if window.fullscreen().is_some() { None } else { Some(Fullscreen::Borderless(None)) }),
                    Some("zoom") => {
                        zoom = match m["step"].as_i64() { Some(1) => (zoom + 1).min(8), Some(-1) => (zoom - 1).max(-6), _ => 0 };
                        if let Some(v) = &view { let _ = v.zoom(1.1f64.powi(zoom)); }
                    }
                    Some("closed") if closing && m["turn"].as_u64() == Some(turn) => finish = Some(m["r"].as_str().unwrap_or("error").into()),
                    _ => {}
                }
            }
            _ => {}
        }
        if let Some(answer) = finish {
            turn += 1; // a late answer to this same attempt no longer counts
            let leave = match answer.as_str() {
                "saved" => true,
                "editing" => message(window.hwnd(), "Hay un documento abierto con cambios sin guardar, y si cierras ahora se pierden.\n\n¿Cerrar de todos modos?", MB_YESNO | MB_ICONWARNING | MB_DEFBUTTON2),
                _ => message(window.hwnd(), "El último cambio no se pudo guardar. Conviene regresar y descargar un respaldo en Ajustes.\n\n¿Cerrar de todos modos?", MB_YESNO | MB_ICONWARNING | MB_DEFBUTTON2),
            };
            if leave { window.set_visible(false); view.take(); context.take(); *flow = ControlFlow::Exit; } else { closing = false; }
        }
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn window_only_returns_to_a_screen_that_exists() {
        let s = Spot { x: 2000, y: 100, width: 800, height: 600, max: false };
        assert!(!s.on((0, 0, 1920, 1080)));
        assert!(s.on((1920, 0, 1920, 1080)));
        let f = std::env::temp_dir().join(format!("contaoss-ventana-{}.json", std::process::id()));
        s.write(&f);
        assert_eq!(Spot::read(&f), Some(s));
        fs::write(&f, "{roto").unwrap();
        assert_eq!(Spot::read(&f), None);
        fs::remove_file(f).unwrap();
    }

    #[test]
    fn unknown_addresses_are_not_found() {
        let ask = |p: &str| serve(Request::builder().uri(format!("https://contaoss.localhost{p}")).body(vec![]).unwrap()).status().as_u16();
        assert_eq!((ask("/index.html"), ask("/src/styles.css"), ask("/Cargo.toml")), (200, 200, 404));
    }
}
