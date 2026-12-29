/** Pieces every page is made of: heading, tabs, toolbar, table, cards and charts. */
import { h, icon, fill, download } from './dom.js';
import { openMenu } from './overlay.js';
import { money, moneyShort } from '../core/money.js';
import { toCsv } from '../core/tables.js';

export const amt = (v, cls = '') => h('span.money', { class: `${v < 0 ? 'neg' : ''} ${cls}` }, money(v));
export const badge = (s) => (s ? h('span.badge', { class: s.tone ? `badge-${s.tone}` : '' }, s.label) : '');
export const btn = (label, onclick, { primary = false, ic = null, small = false, ghost = false, danger = false, disabled = false } = {}) => h('button.btn', { type: 'button', onclick, disabled, class: [primary && 'btn-primary', small && 'btn-sm', ghost && 'btn-ghost', danger && 'btn-danger'].filter(Boolean).join(' ') }, ic ? icon(ic, 16) : null, label);
export const iconBtn = (ic, label, onclick, cls = '') => h('button.icon-btn', { type: 'button', 'aria-label': label, title: label, onclick, class: cls }, icon(ic, 18));
export function split(label, run, items) { const c = h('button.btn.btn-primary', { type: 'button', 'aria-label': 'Más opciones', 'aria-haspopup': 'menu', 'aria-expanded': 'false', onclick: () => openMenu(c, items, { end: true }) }, icon('down', 16)); return h('div.split', h('button.btn.btn-primary', { type: 'button', onclick: run }, label), c); }

export function page(main, { title, crumbs = [], actions = [], side = null }, ...body) {
  document.title = `${title} · ContaOSS`;
  fill(main, h('div.page', crumbs.length ? h('nav.crumbs', { 'aria-label': 'Ruta' }, crumbs.map(([t, to], i) => [to ? h('a', { href: `#/${to}` }, t) : h('span', t), i < crumbs.length - 1 ? h('span', { 'aria-hidden': 'true' }, '/') : null])) : null, h('div.page-head', h('h1.page-title', { tabindex: '-1' }, title), side, actions.filter(Boolean).length ? h('div.page-actions', actions) : null), body));
}
export const card = (title, body, { action = null, wide = false } = {}) => h('section.card.home-card', { class: wide ? 'wide' : '', 'aria-label': title }, h('div.card-head', h('h2.card-title', title), h('div.spacer'), action), h('div.card-body', body));
export const empty = (ic, title, text, action = null) => h('div.empty', h('div.empty-icon', icon(ic, 26)), h('h2', title), text ? h('p', text) : null, action);
export const banner = (tone, ...kids) => h('div.banner', { class: `banner-${tone}` }, icon({ warning: 'alert', error: 'alert', info: 'info' }[tone] || 'info', 18), h('div.grow', kids));
export function tabs(list, current, go) { return h('div.tabs', { role: 'tablist' }, list.map(([k, t, n], i) => h('button.tab', { type: 'button', role: 'tab', 'aria-selected': String(k === current), tabindex: k === current ? '0' : '-1', onclick: () => go(k), onkeydown: (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); go(list[(i + d + list.length) % list.length][0]); requestAnimationFrame(() => document.querySelector('.tab[aria-selected=true]')?.focus()); } } }, t, n === undefined ? null : h('span.count', `(${n})`)))); }
export function searchBox(state, key, redraw, placeholder = 'Buscar') { const i = h('input.input', { type: 'search', value: state[key] || '', placeholder, 'aria-label': placeholder }); let t; i.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { state[key] = i.value; redraw(); const n = document.querySelector('.main input[type=search]'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 140); }); return h('div.search-box', icon('search', 16), i); }

const PAGE = 100;
/** cols: { key, label, num, main, amount, hide, render(r), sort(r), csv(r), width }. state remembers order, selection and length. */
export function table(rows, cols, { state = {}, onRow = null, redraw = () => {}, empty: none = null, foot = null, selectable = false, label = '' } = {}) {
  if (!rows.length) return h('div.table-wrap', none || empty('inbox', 'Nada por aquí', 'No hay registros con estos filtros.'));
  state.sel ||= new Set(); const shown = state.shown || PAGE; const c0 = cols.find((c) => c.key === state.sort); let list = rows;
  if (c0?.sort) { const dir = state.desc ? -1 : 1; list = [...rows].sort((a, b) => { const x = c0.sort(a); const y = c0.sort(b); return dir * (typeof x === 'number' ? x - y : String(x ?? '').localeCompare(String(y ?? ''), 'es', { numeric: true })); }); }
  const slice = list.slice(0, shown);
  const all = selectable ? h('input', { type: 'checkbox', 'aria-label': 'Seleccionar todo', checked: rows.every((r) => state.sel.has(r.id)), onchange: (e) => { for (const r of rows) if (e.target.checked) state.sel.add(r.id); else state.sel.delete(r.id); redraw(); } }) : null;
  const t = h('table.grid.responsive', { 'aria-label': label || null }, h('thead', h('tr', selectable ? h('th.check-cell', all) : null, cols.map((c) => h('th', { scope: 'col', class: c.num ? 'num' : '', style: c.width ? { width: c.width } : null, 'aria-sort': c.key === state.sort ? (state.desc ? 'descending' : 'ascending') : null }, c.sort ? h('button.sort-btn', { type: 'button', onclick: () => { state.desc = state.sort === c.key ? !state.desc : false; state.sort = c.key; redraw(); } }, c.label, c.key === state.sort ? icon(state.desc ? 'down' : 'up', 13) : null) : c.label)))),
    h('tbody', slice.map((r) => { const open = (e) => { if (!e.target.closest('button,a,input,label,select,.combo')) onRow(r); }; return h('tr', { class: `${onRow ? 'clickable' : ''} ${state.sel.has(r.id) ? 'is-selected' : ''}`, tabindex: onRow ? '0' : null, onclick: onRow ? open : null, onkeydown: onRow ? (e) => { if (e.key === 'Enter' && e.target === e.currentTarget) onRow(r); } : null }, selectable ? h('td.check-cell', h('input', { type: 'checkbox', 'aria-label': 'Seleccionar', checked: state.sel.has(r.id), onchange: (e) => { if (e.target.checked) state.sel.add(r.id); else state.sel.delete(r.id); redraw(); } })) : null, cols.map((c) => h('td', { class: [c.num && 'num', c.main && 'cell-primary', c.amount && 'cell-amount', c.hide && 'hide-mobile', c.key === 'action' && 'actions-cell'].filter(Boolean).join(' '), 'data-label': c.main || c.key === 'action' ? null : c.label }, c.render(r)))); })),
    foot ? h('tfoot', h('tr', selectable ? h('td.check-cell') : null, foot.map((f, i) => h('td', { class: cols[i]?.num ? 'num' : '' }, f)))) : null);
  return h('div.table-wrap', h('div.table-scroll', t), list.length > shown ? h('div.table-foot', h('span', `${shown} de ${list.length}`), btn('Ver más', () => { state.shown = shown + PAGE * 2; redraw(); }, { small: true })) : null);
}
export const csvOf = (name, cols, rows) => download(toCsv([cols.filter((c) => c.label).map((c) => c.label), ...rows.map((r) => cols.filter((c) => c.label).map((c) => (c.csv ? c.csv(r) : (c.render(r)?.textContent ?? c.render(r) ?? ''))))]), `${name}.csv`, 'text/csv');

// ----------------------------------------------------------------- charts
const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
function canvas(box, w, hgt, draw) { const c = box.querySelector('canvas'); const k = devicePixelRatio || 1; c.width = w * k; c.height = hgt * k; c.style.width = `${w}px`; c.style.height = `${hgt}px`; const g = c.getContext('2d'); g.scale(k, k); g.clearRect(0, 0, w, hgt); g.font = `11.5px ${css('--font')}`; draw(g); }
const nice = (v) => { const p = 10 ** Math.floor(Math.log10(v || 1)); return [1, 2, 2.5, 5, 10].map((x) => x * p).find((x) => x >= v); };
function watch(node, draw) { const ro = new ResizeObserver(() => { if (node.isConnected) draw(); }); ro.observe(node); const again = () => { if (node.isConnected) draw(); else document.removeEventListener('theme', again); }; document.addEventListener('theme', again); requestAnimationFrame(draw); }
function altTable(head, rows) { const box = h('div', { hidden: true }, h('div.table-scroll', h('table.grid.chart-table', h('thead', h('tr', head.map((x, i) => h('th', { class: i ? 'num' : '' }, x)))), h('tbody', rows.map((r) => h('tr', r.map((x, i) => h('td', { class: i ? 'num' : '' }, x)))))))); const b = h('button.btn-link.chart-toggle', { type: 'button', onclick: () => { box.hidden = !box.hidden; b.textContent = box.hidden ? 'Ver como tabla' : 'Ocultar tabla'; } }, 'Ver como tabla'); return [h('div.chart-foot', b), box]; }

export function bars(title, labels, series, { height = 220, onPick = null } = {}) {
  const tip = h('div.chart-tip', { hidden: true }); const plot = h('div.chart-plot', h('canvas', { role: 'img', 'aria-label': `${title}. ${series.map((s) => `${s.name}: ${money(s.values.reduce((a, b) => a + b, 0))}`).join('. ')}` }), tip); let hot = -1; let geo = null;
  const draw = () => { const W = plot.clientWidth; if (!W) return; canvas(plot, W, height, (g) => {
    const top = nice(Math.max(10000, ...series.flatMap((s) => s.values))); const low = Math.min(0, ...series.flatMap((s) => s.values)); const bot = low < 0 ? -nice(-low) : 0; const L = 58; const H = height - 32; const y = (v) => 8 + H * (1 - (v - bot) / (top - bot)); const band = (W - L - 8) / labels.length; geo = { L, band };
    g.textBaseline = 'middle'; for (let i = 0; i <= 4; i++) { const v = bot + ((top - bot) * i) / 4; const Y = Math.round(y(v)) + 0.5; g.strokeStyle = css('--chart-grid'); g.beginPath(); g.moveTo(L, Y); g.lineTo(W - 8, Y); g.stroke(); g.fillStyle = css('--text-3'); g.textAlign = 'right'; g.fillText(moneyShort(v), L - 8, Y); }
    if (hot >= 0) { g.fillStyle = css('--surface-3'); g.globalAlpha = 0.6; g.fillRect(L + band * hot, 8, band, H); g.globalAlpha = 1; }
    const w = Math.max(3, Math.min(22, (band * 0.7) / series.length - 2)); labels.forEach((t, i) => { series.forEach((s, k) => { const v = s.values[i]; if (!v) return; g.fillStyle = css(s.color); const X = L + band * i + (band - (w + 2) * series.length) / 2 + k * (w + 2); const a = y(Math.max(0, v)); const b = y(Math.min(0, v)); g.beginPath(); g.roundRect(X, a, w, Math.max(1, b - a), v > 0 ? [3, 3, 0, 0] : [0, 0, 3, 3]); g.fill(); }); g.fillStyle = css('--text-3'); g.textAlign = 'center'; if (band > 26 || i % 2 === 0) g.fillText(t, L + band * (i + 0.5), height - 10); });
  }); };
  plot.addEventListener('mousemove', (e) => { if (!geo) return; const r = plot.getBoundingClientRect(); const i = Math.floor((e.clientX - r.left - geo.L) / geo.band); const n = i >= 0 && i < labels.length ? i : -1; if (n !== hot) { hot = n; draw(); } tip.hidden = n < 0; if (n < 0) return; fill(tip, h('div.chart-tip-title', labels[n]), series.map((s) => h('div.chart-tip-row', h('span.chart-swatch', { style: { background: `var(${s.color})` } }), s.name, h('span.chart-tip-value', money(s.values[n]))))); tip.style.top = '8px'; tip.style.left = `${Math.max(8, Math.min(e.clientX - r.left + 12, r.width - tip.offsetWidth - 8))}px`; });
  plot.addEventListener('mouseleave', () => { hot = -1; tip.hidden = true; draw(); }); if (onPick) { plot.style.cursor = 'pointer'; plot.addEventListener('click', () => hot >= 0 && onPick(hot)); }
  watch(plot, draw);
  return h('figure.chart', h('ul.chart-legend', series.map((s) => h('li', h('span.chart-swatch', { style: { background: `var(${s.color})` } }), s.name))), plot, altTable(['Periodo', ...series.map((s) => s.name)], labels.map((l, i) => [l, ...series.map((s) => money(s.values[i]))])));
}
export function donut(title, parts, { size = 180, center = 'Total' } = {}) {
  let list = parts.filter((p) => p.value > 0).sort((a, b) => b.value - a.value); if (list.length > 7) list = [...list.slice(0, 6), { label: 'Otros', value: list.slice(6).reduce((s, p) => s + p.value, 0), other: true }];
  const total = list.reduce((s, p) => s + p.value, 0); const color = (i) => (list[i].other ? '--chart-other' : `--chart-${i + 1}`); const plot = h('div.chart-plot', { style: { width: `${size}px` } }, h('canvas', { role: 'img', 'aria-label': `${title}. Total ${money(total)}` }));
  const draw = () => canvas(plot, size, size, (g) => { const c = size / 2; let a = -Math.PI / 2; list.forEach((p, i) => { const b = a + (p.value / total) * Math.PI * 2; g.beginPath(); g.arc(c, c, c - 4, a, b); g.arc(c, c, (c - 4) * 0.64, b, a, true); g.closePath(); g.fillStyle = css(color(i)); g.fill(); g.strokeStyle = css('--surface'); g.lineWidth = list.length > 1 ? 2 : 0; if (list.length > 1) g.stroke(); a = b; }); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = css('--text-3'); g.fillText(center, c, c - 11); g.fillStyle = css('--text'); g.font = `600 15px ${css('--font')}`; g.fillText(moneyShort(total), c, c + 9); });
  watch(plot, draw);
  return h('figure.chart', h('div.chart-donut-row', plot, h('ul.chart-legend', list.map((p, i) => h('li', h('span.chart-swatch', { style: { background: `var(${color(i)})` } }), h('span.truncate', p.label), h('span.chart-legend-value', money(p.value)))))));
}
