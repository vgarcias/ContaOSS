/** Start: opens the device's database, shows the welcome, and draws the page the address asks for. */
import { h, icon, fill, mark } from './ui/dom.js';
import { openDialog, toast, fail, hasLayer, topForm, dropMenu } from './ui/overlay.js';
import { field, text, select } from './ui/fields.js';
import { buildShell, shortcuts } from './ui/shell.js';
import { store, newId } from './core/store.js';
import { Db } from './core/db.js';
import { REGIMENES, rfcProblem } from './core/sat.js';
import { SAMPLE_COMPANY, fillSample } from './core/sample.js';
import { desktop, backupPlace, backupNow, backupSoon, onBackup } from './core/desktop.js';
import { runRecurring } from './core/recurring.js';
import { create } from './views/create.js';
import { home } from './views/home.js';
import { sales, invoices, estimates, purchases, payables, advances } from './views/lists.js';
import { accountsPage, ledgerPage, contactsPage, contactPage, itemsPage } from './views/records.js';
import { bankPage, rulesPage, reconcilePage } from './views/bank.js';
import { policiesPage, recurringPage, auditPage } from './views/policies.js';
import { inboxPage, taxesPage, diotPage, econtaPage } from './views/sat.js';
import { payrollPage, employeesPage } from './views/payroll.js';
import { reportsPage, reportPage } from './views/reports.js';
import { settingsPage } from './views/settings.js';
import { helpPage } from './views/help.js';

const PAGES = {
  inicio: home, bancos: bankPage, conciliacion: reconcilePage, reglas: rulesPage, cuentas: accountsPage, auxiliar: ledgerPage, polizas: policiesPage, recurrentes: recurringPage, auditoria: auditPage,
  compras: purchases, 'por-pagar': payables, comprobar: advances, proveedores: (m, c) => contactsPage(m, c, 'vendor'), ventas: sales, facturas: invoices, cotizaciones: estimates, clientes: (m, c) => contactsPage(m, c, 'customer'), contacto: contactPage, productos: itemsPage,
  cfdi: inboxPage, impuestos: taxesPage, diot: diotPage, 'contabilidad-electronica': econtaPage, nomina: payrollPage, empleados: employeesPage, reportes: reportsPage, reporte: reportPage, ajustes: settingsPage, ayuda: helpPage,
};
const root = document.getElementById('app'); const db = new Db(); store.db = db;
const mem = (k, v) => { try { if (v === undefined) return localStorage.getItem(`contaoss:${k}`); if (v === null) localStorage.removeItem(`contaoss:${k}`); else localStorage.setItem(`contaoss:${k}`, v); } catch { /* storage off */ } return null; };
let shell = null; let states = new Map(); let last = ''; let waiting = false; let stale = false; let ready = null;

const parse = () => { const [p, q = ''] = location.hash.replace(/^#\/?/, '').split('?'); const [name = 'inicio', id = null] = p.split('/').map(decodeURIComponent); return { name: PAGES[name] ? name : 'inicio', id, q: Object.fromEntries(new URLSearchParams(q)) }; };
function draw(moved = false) {
  if (!shell) return; const route = parse(); const key = `${route.name}/${route.id || ''}`; const y = shell.main.scrollTop; let state = states.get(key); if (!state) states.set(key, state = {});
  if (moved) for (const [k, v] of Object.entries(route.q)) state[k] = v;
  try { PAGES[route.name](shell.main, { ...route, state, redraw: () => draw() }); } catch (e) { console.error(e); fill(shell.main, h('div.page', h('div.banner.banner-error', icon('alert', 18), h('div', h('p', 'Esta pantalla no se pudo mostrar. Tus datos siguen guardados.'), h('p.small', e.message))))); }
  shell.highlight(route); shell.main.scrollTop = moved && key !== last ? 0 : y;
  if (moved) { shell.moved(); if (key !== last && last) shell.main.querySelector('.page-title')?.focus({ preventScroll: true }); last = key; }
}
/** Redraws once per frame, and never under an open document. */
function refresh() { if (waiting) return; waiting = true; requestAnimationFrame(() => { waiting = false; if (document.body.classList.contains('has-form')) stale = true; else draw(); }); }
store.on(refresh);
store.on(() => { const c = store.company; if (store.companyId && ready && (c.name !== ready.name || c.rfc !== ready.rfc)) { ready = { id: store.companyId, name: c.name, rfc: c.rfc }; db.saveCompany(ready).catch(fail); } });
document.addEventListener('form:closed', () => { if (stale && !document.body.classList.contains('has-form')) { stale = false; draw(); } });
addEventListener('hashchange', () => { dropMenu(); draw(true); });

export function setTheme(t, keep = true) { if (t === 'system') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t; mem('theme', t === 'system' ? null : t); if (keep && store.companyId) store.saveSettings({ theme: t }); document.dispatchEvent(new Event('theme')); }
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => document.dispatchEvent(new Event('theme')));

export async function enter(id) {
  if (store.companyId && store.companyId !== id) await backupNow(store);
  if (store.companyId && store.pending.size) await db.flush(store);
  if (store.companyId !== id) { store.load(id, await db.load(id)); const list = await db.companies(); ready = list.find((c) => c.id === id) || null; }
  store.settings.theme = mem('theme') || 'system'; mem('open', id); mem('last', id); states = new Map(); last = '';
  if (!shell) { shell = buildShell(root, { companies: () => db.companies(), onSwitch: (c) => { if (c !== store.companyId) enter(c).then(() => { location.hash = '#/inicio'; }).catch(fail); }, onNew: () => setup(), onExit: leave, setTheme }); db.listeners.clear(); db.on((s) => { shell?.setSync(s); if (s === 'saved') backupSoon(store); }); }
  draw(true);
  const r = runRecurring(store); if (r.made) toast(r.made === 1 ? 'Se creó 1 documento recurrente.' : `Se crearon ${r.made} documentos recurrentes.`, { action: { label: 'Ver', run: () => { location.hash = '#/recurrentes'; } } }); if (r.failed.length) toast(`Un recurrente no se pudo crear: ${r.failed[0].join(': ')}`, { error: true });
}
async function leave() { try { await db.flush(store); await backupNow(store); } catch { toast('Hay cambios que el equipo no dejó guardar. Descarga un respaldo en Ajustes antes de salir.', { error: true }); return; } mem('open', null); shell = null; store.reset(); history.replaceState(null, '', location.pathname + location.search); welcome(); }

export async function removeCompany(id) { store.pending.clear(); await db.removeCompany(id); const [next] = await db.companies(); ready = null; store.reset(); if (next) { await enter(next.id); location.hash = '#/inicio'; } else { shell = null; mem('open', null); history.replaceState(null, '', location.pathname + location.search); welcome(); } toast('Empresa quitada de este equipo.'); }

async function newCompany(company, sample = false) {
  const id = newId(); if (store.companyId && store.pending.size) await db.flush(store); ready = null; const { bankName, ...co } = company; store.create(id, co, bankName ? { bankName } : {}); store.saveSettings({ createdAt: new Date().toISOString() }); if (sample) fillSample(store);
  ready = { id, name: company.name, rfc: company.rfc }; await db.saveCompany(ready); await db.flush(store); await enter(id); location.hash = '#/inicio'; return true;
}
export const openSample = () => newCompany({ ...SAMPLE_COMPANY }, true);
export function setup() {
  const c = { name: '', rfc: '', regimen: '601', cp: '', bankName: 'Banco principal' };
  return openDialog({ title: 'Tu empresa', body: h('div.stack', h('p.muted', 'Como aparece en tu constancia de situación fiscal. Podrás cambiarlo después en Ajustes.'), h('div.form-grid', field('Nombre o razón social', text(c, 'name'), { span: 9, required: true }), field('RFC', text(c, 'rfc', { upper: true, max: 13 }), { required: true }), field('Código postal fiscal', text(c, 'cp', { max: 5 })), field('Régimen fiscal', select(c, 'regimen', REGIMENES.map(([k, t]) => [k, `${k} · ${t}`])), { span: 9 }), field('Nombre de tu cuenta de banco', text(c, 'bankName'), { span: 9 }))),
    actions: [{ label: 'Usar datos de ejemplo', run: () => openSample() }, { label: 'Crear empresa', primary: true, run: () => { const e = []; if (!c.name.trim()) e.push('Escribe el nombre de la empresa.'); if (rfcProblem(c.rfc)) e.push(rfcProblem(c.rfc)); if (c.cp && !/^\d{5}$/.test(c.cp)) e.push('El código postal tiene 5 dígitos.'); if (e.length) throw Object.assign(new Error(e[0]), { errors: e }); return newCompany(c); } }] });
}

const NO_DB = desktop ? 'No se pudo abrir la carpeta de datos. Revisa el espacio en disco y vuelve a abrir ContaOSS.' : 'Este navegador no deja guardar datos (quizá es una ventana privada). Ábrelo en una ventana normal.';
let opened = null;
async function start(fn, button) { if (button) button.disabled = true; try { if (await opened) throw new Error(NO_DB); await fn(); } catch (e) { fail(e); } finally { if (button) button.disabled = false; } }
function welcome() {
  document.title = 'ContaOSS'; const go = h('button.btn.btn-primary.auth-cta', { type: 'button', onclick: () => start(async () => { const list = await db.companies(); const known = list.find((c) => c.id === mem('last')) || list.at(-1); if (known) await enter(known.id); else setup(); }, go) }, 'Entrar');
  fill(root, h('main.auth', h('div.auth-card', mark(56), h('h1.auth-title', 'ContaOSS'), h('p.auth-sub', 'Facturas, gastos, bancos, conciliación y reportes fiscales, en tu propio equipo.'), go,
    h('ul.auth-points', ['Partida doble que siempre cuadra', 'Resultados, balance, flujo, DIOT y balanza para el SAT', 'Tus datos se quedan en tu equipo'].map((t) => h('li', h('span', icon('check', 16)), t))), h('p.auth-foot', '¿Primera vez? ', h('button', { type: 'button', onclick: (e) => start(openSample, e.target) }, 'Ver un ejemplo')))));
}

db.onRemote = async (company) => { if (company !== store.companyId) return; if (hasLayer()) { document.addEventListener('form:closed', () => db.onRemote(company), { once: true }); return; } await db.flush(store); const data = await db.load(company); if (company !== store.companyId || store.pending.size) return; const { theme } = store.settings; store.load(company, data); store.settings.theme = theme; draw(); };
addEventListener('beforeunload', (e) => { if (store.pending.size) { db.flush(store).catch(() => {}); if (db.state === 'error') e.preventDefault(); } });
document.addEventListener('visibilitychange', () => { if (document.hidden && store.pending.size) db.flush(store).catch(() => {}); });
const HOT = { f: 'invoice', g: 'expense', c: 'payment', p: 'journal', x: '@xml' };
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && topForm()) { e.preventDefault(); topForm().form.save('close'); return; }
  if (!shell || hasLayer()) return;
  if (e.altKey && !e.ctrlKey && HOT[e.key.toLowerCase()]) { e.preventDefault(); create(HOT[e.key.toLowerCase()]); return; }
  if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input,textarea,select,[contenteditable]')) return;
  if (e.key === '/') { e.preventDefault(); shell.search.input.focus(); } else if (e.key === '?') shortcuts();
});

if (desktop) {
  onBackup(() => toast(`No se pudo guardar la copia automática en ${backupPlace}. Descarga un respaldo en Ajustes.`, { error: true }));
  desktop.onDownloaded?.((name, ok) => (ok ? toast(`Se guardó en Descargas: ${name}`) : toast('No se pudo guardar el archivo en Descargas. Revisa el espacio en disco.', { error: true })));
  desktop.onClosing(async () => { if (topForm()?.form.dirty()) return 'editing'; if (store.companyId) { await db.flush(store); await backupNow(store); } return 'saved'; });
}
opened = db.open().then(() => null, (e) => e);
const resume = mem('open');
if (resume) opened.then((e) => (e ? Promise.reject(e) : enter(resume))).catch(() => { shell = null; mem('open', null); welcome(); }); else welcome();
if (import.meta.env?.PROD && !desktop && 'serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('./sw.js').catch(() => {});
