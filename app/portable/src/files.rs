//! Everything that touches the disk: where the data lives, the dated backups and the names of downloads.
use std::{fs, io, path::{Path, PathBuf}};

include!(concat!(env!("OUT_DIR"), "/pages.rs"));

const KEEP: usize = 30;

/// A page of the program and its type, or nothing: only what was built in can be served.
pub fn page(path: &str) -> Option<(&'static [u8], &'static str)> {
    let path = if path == "/" { "/index.html" } else { path };
    let (name, body) = PAGES.iter().find(|(n, _)| *n == path)?;
    let kind = match name.rsplit('.').next() {
        Some("html") => "text/html; charset=utf-8",
        Some("js") => "text/javascript; charset=utf-8",
        Some("css") => "text/css; charset=utf-8",
        Some("svg") => "image/svg+xml",
        Some("json") => "application/json",
        _ => "text/plain; charset=utf-8",
    };
    Some((body, kind))
}

/// The portable data travels with the program. The Microsoft Store keeps programs in a read-only folder and erases their
/// AppData when they are uninstalled, so there the books live in the person's own folder instead.
pub fn data_home(exe: &Path, store: bool, user: Option<PathBuf>) -> io::Result<PathBuf> {
    let place = if store { user } else { exe.parent().map(Path::to_path_buf) };
    place.filter(|p| !p.as_os_str().is_empty()).ok_or_else(|| io::ErrorKind::NotFound.into())
}

/// The data folder, which must accept writing.
pub fn data_dir(home: &Path) -> io::Result<PathBuf> {
    let dir = home.join("ContaOSS-Datos");
    fs::create_dir_all(&dir)?;
    let probe = dir.join(".prueba");
    fs::write(&probe, b"1")?;
    fs::remove_file(probe)?;
    Ok(dir)
}

/// Opened from inside a ZIP, Windows runs a copy in its temporary folder, where the books would later be erased.
pub fn is_temporary(exe: &Path, temp: &Path) -> bool {
    let real = |p: &Path| p.canonicalize().unwrap_or_else(|_| p.to_path_buf()).to_string_lossy().to_lowercase();
    Path::new(&real(exe)).starts_with(real(temp))
}

fn is_day(s: &str) -> bool {
    s.len() == 10 && s.bytes().enumerate().all(|(i, b)| if i == 4 || i == 7 { b == b'-' } else { b.is_ascii_digit() })
}
fn clean(s: &str) -> String {
    s.chars().filter(|c| c.is_ascii_alphanumeric() || "_&Ññ-".contains(*c)).take(40).collect()
}

/// One file per company and day, written beside the old one and then swapped, so a power cut never leaves half a backup.
pub fn save_backup(dir: &Path, id: &str, rfc: &str, day: &str, text: &str) -> io::Result<()> {
    if !is_day(day) || text.is_empty() { return Err(io::Error::other("Respaldo no válido.")); }
    let rfc = clean(rfc);
    let name = format!("Automatico_{}_{}_", if rfc.is_empty() { "empresa" } else { &rfc }, clean(id));
    fs::create_dir_all(dir)?;
    let part = dir.join(format!("{name}{day}.tmp"));
    let mut f = fs::File::create(&part)?;
    io::Write::write_all(&mut f, text.as_bytes())?;
    f.sync_all()?;
    drop(f);
    fs::rename(&part, dir.join(format!("{name}{day}.json")))?;
    let mut old: Vec<String> = fs::read_dir(dir)?.filter_map(|e| e.ok()?.file_name().into_string().ok())
        .filter(|f| f.strip_prefix(&name).and_then(|r| r.strip_suffix(".json")).is_some_and(is_day)).collect();
    old.sort();
    let extra = old.len().saturating_sub(KEEP);
    for f in &old[..extra] { let _ = fs::remove_file(dir.join(f)); }
    Ok(())
}

/// Never writes over a file that is already there: "DIOT.txt", "DIOT (2).txt"...
pub fn free_name(wanted: &Path) -> PathBuf {
    if !wanted.exists() { return wanted.to_path_buf(); }
    let stem = wanted.file_stem().unwrap_or_default().to_string_lossy();
    let ext = wanted.extension().map(|e| format!(".{}", e.to_string_lossy())).unwrap_or_default();
    (2..).map(|n| wanted.with_file_name(format!("{stem} ({n}){ext}"))).find(|p| !p.exists()).unwrap()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn folder(name: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("contaoss-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&d);
        fs::create_dir_all(&d).unwrap();
        d
    }

    #[test]
    fn only_built_in_pages_are_served() {
        assert!(page("/").unwrap().0.starts_with(b"<!doctype html>"));
        assert_eq!(page("/src/main.js").unwrap().1, "text/javascript; charset=utf-8");
        let notices = std::str::from_utf8(page("/LICENCIAS.txt").unwrap().0).unwrap();
        for n in ["Lucide", "\nwry ", "\ntao ", "Microsoft Corporation", "Biblioteca estándar de Rust"] { assert!(notices.contains(n), "{n}"); }
        for p in ["/../Cargo.toml", "/src/", "/src/../index.html", "/C:/Windows/win.ini", ""] { assert!(page(p).is_none(), "{p}"); }
    }

    /// Without a bundler, every file a page asks for has to be inside, and none can come from an outside package.
    #[test]
    fn every_import_is_inside() {
        let mut seen = 0;
        for (name, body) in PAGES.iter().filter(|(n, _)| n.ends_with(".js")) {
            let text = std::str::from_utf8(body).unwrap();
            for mark in [" from '", "import('", "import '"] {
                for (at, _) in text.match_indices(mark) {
                    let target = text[at + mark.len()..].split('\'').next().unwrap();
                    if !target.ends_with(".js") { assert!(!target.starts_with('.') && mark == " from '" && target.contains(' '), "{name}: {target}"); continue; }
                    let mut path: Vec<&str> = name.split('/').collect();
                    path.pop();
                    for part in target.split('/') { match part { "." => {} ".." => { path.pop(); } p => path.push(p) } }
                    assert!(page(&path.join("/")).is_some(), "{name} pide {target}");
                    seen += 1;
                }
            }
        }
        assert!(seen > 80, "solo {seen}");
    }

    #[test]
    fn backups_keep_thirty_and_only_touch_their_own() {
        let d = folder("copias");
        fs::write(d.join("Mi respaldo.json"), "x").unwrap();
        fs::write(d.join("Automatico_OTRO_x1_2020-01-01.json"), "x").unwrap();
        for day in 1..=31 { save_backup(&d, "x1", "../AÑ&C 1", &format!("2026-01-{day:02}"), "{}").unwrap(); }
        save_backup(&d, "x1", "../AÑ&C 1", "2026-01-31", "{\"a\":1}").unwrap();
        let mine: Vec<_> = fs::read_dir(&d).unwrap().map(|e| e.unwrap().file_name().into_string().unwrap()).filter(|n| n.starts_with("Automatico_AÑ&C1_x1_")).collect();
        assert_eq!(mine.len(), KEEP);
        assert!(!mine.iter().any(|n| n.contains("2026-01-01")));
        assert_eq!(fs::read_to_string(d.join("Automatico_AÑ&C1_x1_2026-01-31.json")).unwrap(), "{\"a\":1}");
        assert_eq!(fs::read_dir(&d).unwrap().count(), KEEP + 2);
        for bad in ["../../x", "2026-1-01", "", "2026-01-01/.."] { assert!(save_backup(&d, "x", "y", bad, "{}").is_err()); }
        assert!(save_backup(&d, "x", "y", "2026-01-01", "").is_err());
        fs::remove_dir_all(d).unwrap();
    }

    #[test]
    fn data_sits_beside_the_program_and_zip_copies_are_noticed() {
        let d = folder("datos");
        let exe = d.join("ContaOSS.exe");
        fs::write(&exe, "").unwrap();
        let user = Some(PathBuf::from("C:/Users/alguien"));
        assert_eq!(data_home(&exe, false, user.clone()).unwrap(), d);
        assert_eq!(data_home(&exe, true, user.clone()).unwrap(), user.unwrap());
        assert!(data_home(&exe, true, None).is_err());
        assert_eq!(data_dir(&d).unwrap(), d.join("ContaOSS-Datos"));
        assert_eq!(fs::read_dir(d.join("ContaOSS-Datos")).unwrap().count(), 0);
        assert!(is_temporary(&exe, &std::env::temp_dir()));
        assert!(!is_temporary(Path::new(env!("CARGO_MANIFEST_DIR")), &std::env::temp_dir()));
        fs::remove_dir_all(d).unwrap();
    }

    #[test]
    fn downloads_never_overwrite() {
        let d = folder("bajadas");
        let f = d.join("DIOT.txt");
        assert_eq!(free_name(&f), f);
        fs::write(&f, "").unwrap();
        assert_eq!(free_name(&f), d.join("DIOT (2).txt"));
        fs::write(d.join("DIOT (2).txt"), "").unwrap();
        assert_eq!(free_name(&f), d.join("DIOT (3).txt"));
        fs::remove_dir_all(d).unwrap();
    }
}
