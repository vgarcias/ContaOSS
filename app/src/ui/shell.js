/** The frame around every page: rail, sections panel, top bar with search, and the phone's bottom bar. */
import { h, icon, fill, mark } from './dom.js';
import { openMenu, dropMenu, openDialog } from './overlay.js';
import { store } from '../core/store.js';
import { typeLabel } from '../core/docs.js';
import { money } from '../core/money.js';
import { show } from '../core/dates.js';
import { REPORTS, reportById } from '../core/reports.js';
import { create } from '../views/create.js';

const GROUPS = [
  ['conta', 'Contabilidad', 'bank', [['Bancos', 'bancos'], ['Conciliación', 'conciliacion'], ['Reglas', 'reglas'], ['Catálogo de cuentas', 'cuentas'], ['Pólizas', 'polizas'], ['Recurrentes', 'recurrentes'], ['Auditoría', 'auditoria']]],
  ['compras', 'Compras', 'wallet', [['Todas las compras', 'compras'], ['Facturas por pagar', 'por-pagar'], ['Gastos por comprobar', 'comprobar'], ['Proveedores', 'proveedores']]],
  ['ventas', 'Ventas', 'invoice', [['Todas las ventas', 'ventas'], ['Facturas', 'facturas'], ['Cotizaciones', 'cotizaciones'], ['Clientes', 'clientes'], ['Productos e inventario', 'productos']]],
  ['sat', 'SAT e impuestos', 'stamp', [['Buzón de CFDI', 'cfdi'], ['Impuestos', 'impuestos'], ['DIOT', 'diot'], ['Contabilidad electrónica', 'contabilidad-electronica']]],
  ['nomina', 'Nómina', 'users', [['Nómina', 'nomina'], ['Empleados', 'empleados']]],
];
const ALIAS = { auxiliar: 'cuentas', contacto: 'clientes', reporte: 'reportes' };
const RAIL = { bancos: 'bancos', conciliacion: 'bancos', reglas: 'bancos', cuentas: 'bancos', auxiliar: 'bancos', polizas: 'bancos', recurrentes: 'bancos', auditoria: 'bancos', compras: 'compras', 'por-pagar': 'compras', comprobar: 'compras', proveedores: 'compras', ventas: 'ventas', facturas: 'ventas', cotizaciones: 'ventas', clientes: 'ventas', contacto: 'ventas', productos: 'ventas', cfdi: 'sat', impuestos: 'sat', diot: 'sat', 'contabilidad-electronica': 'sat', reportes: 'reportes', reporte: 'reportes', inicio: 'inicio', ajustes: 'ajustes' };
const CREATE = [
  ['Ventas', [['Factura', 'invoice'], ['Cobro', 'payment'], ['Cotización', 'estimate'], ['Nota de crédito', 'creditNote'], ['Cliente', '@customer'], ['Producto o servicio', '@item']]],
  ['Compras', [['Gasto pagado', 'expense'], ['Factura de proveedor', 'bill'], ['Pago a proveedor', 'billPayment'], ['Orden de compra', 'purchaseOrder'], ['Nota de crédito de proveedor', 'vendorCredit'], ['Proveedor', '@vendor']]],
  ['Contabilidad', [['Póliza', 'journal'], ['Traspaso entre cuentas', 'transfer'], ['Anticipo o reembolso', 'empMove'], ['Ajuste de inventario', 'invAdj'], ['Nómina', '@payroll'], ['Cuenta contable', '@account']]],
  ['Importar', [['XML o ZIP del SAT', '@xml'], ['Estado de cuenta', '@bank'], ['Pólizas desde Excel', '@excel'], ['Clientes o proveedores', '@contacts']]],
];
export const openCreate = (anchor) => openMenu(anchor, h('div.create-menu', CREATE.map(([t, list]) => h('div', h('h3', t), list.map(([l, k]) => h('button.menu-item', { type: 'button', onclick: () => { dropMenu(); create(k); } }, l))))), { className: 'create-pop', label: 'Crear' });

export function buildShell(root, { companies, onSwitch, onNew, onExit, setTheme }) {
  const small = matchMedia('(max-width: 1100px)'); const phone = matchMedia('(max-width: 767px)');
  let collapsed = small.matches; try { collapsed ||= localStorage.getItem('contaoss:panel') === 'cerrado'; } catch { /* storage off */ }
  const railBtn = (label, ic, route) => h('a.rail-btn', { href: `#/${route}`, data: { route } }, h('span.rail-ico', icon(ic, 20)), h('span', label));
  const plus = h('button.rail-btn.rail-create', { type: 'button', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', onclick: () => openCreate(plus) }, h('span.rail-ico', icon('plus', 20)), h('span', 'Crear'));
  const menuBtn = h('button.rail-btn', { type: 'button', 'aria-expanded': String(!collapsed), onclick: () => toggle() }, h('span.rail-ico', icon('apps', 20)), h('span', 'Menú'));
  const main = h('main.main', { id: 'main', tabindex: '-1' }); const panel = h('nav.panel', { 'aria-label': 'Secciones' }); const scrim = h('div.panel-scrim', { hidden: true, onclick: () => toggle(false) });
  const name = h('span.truncate'); const companyBtn = h('button.topbar-company', { type: 'button', 'aria-haspopup': 'menu', 'aria-expanded': 'false', title: 'Cambiar de empresa', onclick: async () => openMenu(companyBtn, [{ header: 'Tus empresas' }, ...(await companies()).map((c) => ({ label: c.name, hint: c.rfc, checked: c.id === store.companyId, onClick: () => onSwitch(c.id) })), 'sep', { label: 'Agregar empresa', icon: 'plus', onClick: onNew }, { label: 'Datos de esta empresa', icon: 'settings', onClick: () => { location.hash = '#/ajustes'; } }], { label: 'Empresas' }) }, name, icon('down', 15));
  const sync = h('span.sync-pill', { role: 'status', 'aria-live': 'polite' }); const search = buildSearch(() => app.classList.remove('search-open'));
  const user = h('button.icon-btn', { type: 'button', 'aria-label': 'Preferencias', 'aria-haspopup': 'menu', 'aria-expanded': 'false', onclick: () => { const t = store.settings.theme; openMenu(user, [{ header: 'Tema' }, ...[['system', 'Como el sistema', 'monitor'], ['light', 'Claro', 'sun'], ['dark', 'Oscuro', 'moon']].map(([k, l, ic]) => ({ label: l, icon: ic, checked: t === k, onClick: () => setTheme(k) })), 'sep', { label: 'Ajustes', icon: 'settings', onClick: () => { location.hash = '#/ajustes'; } }, { label: 'Atajos de teclado', icon: 'keyboard', onClick: shortcuts }, { label: 'Ayuda', icon: 'help', onClick: () => { location.hash = '#/ayuda'; } }, 'sep', { label: 'Salir', icon: 'out', onClick: onExit }], { end: true }); } }, h('span.avatar', { 'aria-hidden': 'true' }));
  const tab = (label, ic, route) => h('a.tab-btn', { href: `#/${route}`, data: { route } }, icon(ic, 21), h('div', label)); const plus2 = h('button.tab-btn.tab-create', { type: 'button', 'aria-label': 'Crear', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', onclick: () => openCreate(plus2) }, h('span', icon('plus', 22)));
  const app = h('div.app', { class: collapsed ? 'panel-collapsed' : '' }, h('a.skip-link', { href: '#main', onclick: (e) => { e.preventDefault(); main.focus(); } }, 'Ir al contenido'),
    h('nav.rail', { 'aria-label': 'Principal' }, h('a.rail-logo', { href: '#/inicio', 'aria-label': 'Inicio' }, mark(54)), plus, railBtn('Inicio', 'home', 'inicio'), railBtn('Bancos', 'bank', 'bancos'), railBtn('Ventas', 'invoice', 'ventas'), railBtn('Compras', 'wallet', 'compras'), railBtn('SAT', 'stamp', 'cfdi'), railBtn('Reportes', 'reports', 'reportes'), h('div.rail-sep'), menuBtn, h('div.rail-bottom', railBtn('Ajustes', 'settings', 'ajustes'))),
    h('div.frame', h('header.topbar', h('button.icon-btn.topbar-menu', { type: 'button', 'aria-label': 'Abrir el menú', onclick: () => toggle() }, icon('menu', 22)), companyBtn, search.root, h('div.topbar-actions', sync, h('button.icon-btn.show-mobile', { type: 'button', 'aria-label': 'Buscar', onclick: () => { app.classList.add('search-open'); search.input.focus(); } }, icon('search', 20)), h('a.icon-btn.hide-mobile', { href: '#/ayuda', 'aria-label': 'Ayuda', title: 'Ayuda' }, icon('help', 20)), h('button.icon-btn.hide-mobile', { type: 'button', 'aria-label': 'Atajos de teclado', title: 'Atajos de teclado', onclick: shortcuts }, icon('keyboard', 20)), user)), panel, main),
    h('nav.tabbar', { 'aria-label': 'Principal' }, tab('Inicio', 'home', 'inicio'), tab('Bancos', 'bank', 'bancos'), plus2, tab('Ventas', 'invoice', 'ventas'), tab('SAT', 'stamp', 'cfdi')), scrim);
  fill(root, app); const open = new Set();

  function toggle(to = app.classList.contains('panel-collapsed')) { app.classList.toggle('panel-collapsed', !to); scrim.hidden = !(to && phone.matches); menuBtn.setAttribute('aria-expanded', String(to)); if (!small.matches) try { localStorage.setItem('contaoss:panel', to ? 'abierto' : 'cerrado'); } catch { /* storage off */ } if (to && small.matches) panel.querySelector('button')?.focus(); }
  function highlight(route) {
    const co = store.company; name.textContent = co.name || 'Mi empresa'; user.querySelector('.avatar').textContent = (co.name || '?')[0].toUpperCase();
    const rail = RAIL[route.name]; const here = ALIAS[route.name] || route.name;
    for (const a of app.querySelectorAll('[data-route]')) { const on = a.dataset.route === rail || (rail === 'sat' && a.dataset.route === 'cfdi'); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }
    const fav = (store.settings.favorites || []).map(reportById).filter(Boolean).map((r) => [r.title, `reporte/${r.id}`]); const groups = [...GROUPS, ['reportes', 'Reportes', 'reports', [['Todos los reportes', 'reportes'], ...fav]]];
    const mine = groups.find((g) => g[3].some(([, r]) => r === here || r === `${route.name}/${route.id}`)); if (mine) open.add(mine[0]);
    const y = panel.scrollTop;
    fill(panel, h('div.panel-head', h('span', 'Secciones'), h('button.icon-btn', { type: 'button', 'aria-label': 'Cerrar el panel', title: 'Cerrar el panel', onclick: () => toggle(false) }, icon('panel', 18))), groups.map(([id, label, ic, links]) => { const box = h('div.panel-links', { hidden: !open.has(id) }, links.map(([l, r]) => h('a.panel-link', { href: `#/${r}`, 'aria-current': r === here || r === `${route.name}/${route.id}` ? 'page' : null }, l))); const b = h('button.panel-group-btn', { type: 'button', 'aria-expanded': String(open.has(id)), onclick: () => { if (open.has(id)) open.delete(id); else open.add(id); box.hidden = !open.has(id); b.setAttribute('aria-expanded', String(open.has(id))); } }, h('span.panel-dot', icon(ic, 13)), h('span', label), h('span.chev', icon('down', 16))); return h('div.panel-group', b, box); }), h('div.panel-foot', 'Tus libros están guardados en este equipo. ', h('a', { href: '#/ajustes/respaldo' }, 'Haz un respaldo'), ' con frecuencia.'));
    panel.scrollTop = y;
  }
  function setSync(state) { sync.dataset.state = state; const t = { saved: 'Guardado', saving: 'Guardando', error: 'Sin guardar' }[state]; fill(sync, icon(state === 'saved' ? 'saved' : state === 'error' ? 'alert' : 'sync', 15), h('span.sync-text', t)); sync.title = state === 'error' ? 'El equipo no dejó guardar el último cambio. Se vuelve a intentar solo; descarga un respaldo por si acaso.' : t; }
  setSync('saved'); phone.addEventListener('change', () => { scrim.hidden = true; });
  return { main, highlight, setSync, search, moved() { if (small.matches) { app.classList.add('panel-collapsed'); scrim.hidden = true; } app.classList.remove('search-open'); } };
}

function buildSearch(onClose) {
  const input = h('input.search-input', { type: 'search', placeholder: 'Busca facturas, contactos, cuentas, reportes…', 'aria-label': 'Buscar', role: 'combobox', 'aria-expanded': 'false', autocomplete: 'off' }); const box = h('div.search-results', { role: 'listbox', hidden: true }); const root = h('div.topbar-search', { role: 'search' }, icon('search', 18), input, h('kbd', '/'), box); let list = []; let at = 0;
  const plain = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); const close = () => { box.hidden = true; input.setAttribute('aria-expanded', 'false'); onClose(); };
  const find = (q) => { const w = plain(q).split(/\s+/).filter(Boolean); const ok = (s) => { const p = plain(s); return w.every((x) => p.includes(x)); }; const out = [];
    for (const g of [...GROUPS, ['', '', 'settings', [['Ajustes', 'ajustes'], ['Ayuda', 'ayuda'], ['Respaldo', 'ajustes/respaldo']]]]) for (const [l, r] of g[3]) if (ok(l)) out.push({ ic: g[2], t: l, s: 'Ir a la pantalla', go: `#/${r}` });
    for (const r of REPORTS) if (ok(r.title)) out.push({ ic: 'reports', t: r.title, s: 'Reporte', go: `#/reporte/${r.id}` });
    for (const c of store.contacts.values()) if (ok(`${c.name} ${c.rfc}`)) out.push({ ic: 'users', t: c.name, s: `${c.kind === 'customer' ? 'Cliente' : 'Proveedor'} · ${c.rfc || ''}`, go: `#/contacto/${c.id}` });
    for (const a of store.accountList()) if (ok(`${a.num} ${a.name}`)) out.push({ ic: 'book', t: `${a.num} ${a.name}`, s: 'Cuenta', go: `#/auxiliar/${a.id}` });
    const n = out.length; for (const t of store.list()) { if (out.length > n + 12) break; if (ok(`${typeLabel(t.type)} ${t.num || ''} ${store.contactName(t.contactId)} ${t.memo || ''} ${t.cfdi?.uuid || ''} ${(store.total(t) / 100).toFixed(2)} ${money(store.total(t))}`)) out.push({ ic: 'receipt', t: `${typeLabel(t.type)} ${t.num || ''} · ${store.contactName(t.contactId) || t.memo || ''}`, s: `${show(t.date)} · ${money(store.total(t))}`, txn: t }); }
    return out.slice(0, 24); };
  const paint = () => { fill(box, list.length ? list.map((r, i) => h('button.result', { type: 'button', role: 'option', tabindex: '-1', 'aria-selected': String(i === at), onmousedown: (e) => { e.preventDefault(); run(r); } }, h('span.result-ico', icon(r.ic, 16)), h('span.grow', h('div.truncate', r.t), h('div.cell-sub', r.s)))) : h('div.combo-empty', 'Sin resultados')); box.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' }); };
  const run = (r) => { input.value = ''; close(); input.blur(); if (r.txn) import('../views/create.js').then((m) => m.openTxn(r.txn.id)); else location.hash = r.go; };
  input.addEventListener('input', () => { const q = input.value.trim(); if (!q) { box.hidden = true; return; } list = find(q); at = 0; box.hidden = false; input.setAttribute('aria-expanded', 'true'); paint(); });
  input.addEventListener('keydown', (e) => { if (e.key === 'Escape') { input.value = ''; close(); input.blur(); } else if (!box.hidden && list.length) { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); at = (at + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length; paint(); } else if (e.key === 'Enter') run(list[at]); } });
  input.addEventListener('blur', () => setTimeout(close, 120)); return { root, input };
}
const KEYS = [['/', 'Buscar'], ['Alt + F', 'Nueva factura'], ['Alt + G', 'Nuevo gasto'], ['Alt + C', 'Nuevo cobro'], ['Alt + P', 'Nueva póliza'], ['Alt + X', 'Importar XML o ZIP'], ['Ctrl + Enter', 'Guardar y cerrar el documento'], ['Esc', 'Cerrar'], ['T, + y −', 'En una fecha: hoy, un día más, un día menos'], ['?', 'Ver esta lista']];
export function shortcuts() { openDialog({ title: 'Atajos de teclado', body: h('dl.keyval', KEYS.map(([k, t]) => [h('dt', h('kbd', k)), h('dd', t)])) }); }
