/** The desktop program: one window over the built pages, with its data in the person's own Windows profile. */
import { app, BrowserWindow, Menu, dialog, ipcMain, net, protocol, screen, session, shell } from 'electron';
import { mkdir, readdir, rename, unlink, writeFile } from 'node:fs/promises';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)); const pages = path.join(here, app.isPackaged ? 'dist' : '../dist'); const HOME = 'app://contaoss/index.html'; const KEEP = 30;
// A fixed address of its own, so the database is always the same one and no port is opened.
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
app.setName('ContaOSS'); app.setAppUserModelId('mx.contaoss.app');
let win = null;

const backups = () => path.join(app.getPath('documents'), 'ContaOSS', 'Respaldos');
const mine = (e) => win && e.sender === win.webContents && e.senderFrame?.url.startsWith('app://contaoss/');
/** One file per company and day, written beside the old one and then swapped, so a power cut never leaves half a backup. */
async function saveBackup(id, rfc, day, text) {
  if (typeof text !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(day)) throw new Error('Respaldo no válido.');
  const clean = (s) => String(s || '').replace(/[^\w&Ññ-]/g, '').slice(0, 40); const name = `Automatico_${clean(rfc) || 'empresa'}_${clean(id)}_`; const dir = backups(); await mkdir(dir, { recursive: true });
  const file = path.join(dir, `${name}${day}.json`); await writeFile(`${file}.tmp`, text, 'utf8'); await rename(`${file}.tmp`, file);
  const old = (await readdir(dir)).filter((f) => f.startsWith(name) && /_\d{4}-\d\d-\d\d\.json$/.test(f)).sort().slice(0, -KEEP); for (const f of old) await unlink(path.join(dir, f)).catch(() => {});
  return file;
}
ipcMain.handle('backup', (e, d) => { if (!mine(e)) throw new Error('No permitido.'); return saveBackup(d.id, d.rfc, d.day, d.text); });
ipcMain.handle('open-backups', async (e) => { if (!mine(e)) return; await mkdir(backups(), { recursive: true }); await shell.openPath(backups()); });

const spot = () => path.join(app.getPath('userData'), 'ventana.json');
function lastSpot() { try { const b = JSON.parse(readFileSync(spot(), 'utf8')); const on = screen.getAllDisplays().some(({ workArea: a }) => b.x < a.x + a.width - 80 && b.x + b.width > a.x + 80 && b.y >= a.y - 10 && b.y < a.y + a.height - 80); return on ? b : {}; } catch { return {}; } }
const outside = (url) => { if (/^https:\/\//.test(url)) shell.openExternal(url); };

function open() {
  const b = lastSpot(); let ready = false;
  win = new BrowserWindow({ width: b.width || 1360, height: b.height || 860, x: b.x, y: b.y, minWidth: 380, minHeight: 520, show: false, title: 'ContaOSS', backgroundColor: '#f3f4f7', icon: path.join(here, 'icon.png'), webPreferences: { preload: path.join(here, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false } });
  if (b.max) win.maximize();
  win.once('ready-to-show', () => win.show());
  win.webContents.setWindowOpenHandler(({ url }) => { outside(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('app://contaoss/')) { e.preventDefault(); outside(url); } });
  win.webContents.on('before-input-event', (e, k) => {
    if (k.type !== 'keyDown') return; const c = win.webContents;
    if (k.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); } else if (k.control && !k.alt && ['+', '=', '-', '0'].includes(k.key)) { c.setZoomLevel(k.key === '0' ? 0 : Math.max(-3, Math.min(4, c.getZoomLevel() + (k.key === '-' ? -0.5 : 0.5)))); e.preventDefault(); }
  });
  win.webContents.on('render-process-gone', async (e, d) => { if (d.reason === 'clean-exit' || !win) return; await dialog.showMessageBox(win, { type: 'error', message: 'ContaOSS tuvo un problema y se va a volver a abrir.', detail: 'Lo que ya decía «Guardado» está a salvo.', buttons: ['Volver a abrir'] }); win?.webContents.reload(); });
  // Closing waits until the last change is on disk, and asks if it can't be saved.
  win.on('close', async (e) => {
    if (ready) return; e.preventDefault(); if (win.closing) return; win.closing = true;
    try { writeFileSync(spot(), JSON.stringify({ ...win.getNormalBounds(), max: win.isMaximized() })); } catch { /* the position is only a convenience */ }
    const answer = await new Promise((ok) => { const t = setTimeout(() => ok('error'), 8000); ipcMain.removeAllListeners('closed-ok'); ipcMain.once('closed-ok', (_, r) => { clearTimeout(t); ok(r); }); if (win.webContents.isCrashed()) ok('saved'); else win.webContents.send('closing'); });
    if (answer !== 'saved') { const text = answer === 'editing' ? ['Hay un documento abierto con cambios sin guardar.', 'Si cierras ahora, esos cambios se pierden.'] : ['El último cambio no se pudo guardar.', 'Descarga un respaldo en Ajustes antes de cerrar.']; const { response } = await dialog.showMessageBox(win, { type: 'warning', message: text[0], detail: text[1], buttons: ['Regresar', 'Cerrar de todos modos'], defaultId: 0, cancelId: 0, noLink: true }); if (response === 0) { win.closing = false; return; } }
    ready = true; win.destroy();
  });
  win.on('closed', () => { win = null; });
  win.loadURL(HOME);
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.on('window-all-closed', () => app.quit());
  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    protocol.handle('app', async (req) => { const u = new URL(req.url); const file = path.normalize(path.join(pages, decodeURIComponent(u.pathname))); if (u.host !== 'contaoss' || !file.startsWith(pages + path.sep)) return new Response('', { status: 404 }); try { return await net.fetch(pathToFileURL(file).href); } catch { return new Response('', { status: 404 }); } });
    session.defaultSession.setPermissionRequestHandler((_, what, ok) => ok(what === 'persistent-storage'));
    open();
  });
}
