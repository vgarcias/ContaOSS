/** The first page: what needs doing, and how the business is going. */
import { h, icon } from '../ui/dom.js';
import { select } from '../ui/fields.js';
import { card, bars, donut, iconBtn, amt, btn } from '../ui/page.js';
import { store } from '../core/store.js';
import { resultFigures } from '../core/reports.js';
import { movement } from '../core/books.js';
import { today, range, PERIODS, addMonths, monthStart, monthEnd, daysBetween, MONTHS, monthLabel, show } from '../core/dates.js';
import { money } from '../core/money.js';
import { desktop, backupProblem } from '../core/desktop.js';
import { rfcProblem } from '../core/sat.js';
import { monthDue } from '../core/taxes.js';
import { create } from './create.js';

let hidden = false; try { hidden = localStorage.getItem('contaoss:privado') === '1'; } catch { /* storage off */ }
const n = (k, one, many) => `${k} ${k === 1 ? one : many}`;
function tasks() {
  const out = []; const s = store.summary(); const now = today(); const add = (tone, ic, text, sub, to) => out.push({ tone, ic, text, sub, to });
  if (rfcProblem(store.company.rfc) || !store.company.cp) add('warning', 'building', 'Completa los datos fiscales de tu empresa', 'Hacen falta para los CFDI y los archivos del SAT', 'ajustes');
  if (s.arLateN) add('negative', 'invoice', n(s.arLateN, 'factura vencida por cobrar', 'facturas vencidas por cobrar'), money(s.arLate), 'facturas?filter=late');
  if (s.apLateN) add('negative', 'wallet', n(s.apLateN, 'factura vencida por pagar', 'facturas vencidas por pagar'), money(s.apLate), 'por-pagar?filter=late');
  const review = [...store.bankLines.values()].filter((l) => l.status === 'review').length; if (review) add('info', 'bank', n(review, 'movimiento del banco por revisar', 'movimientos del banco por revisar'), 'Relaciónalos o clasifícalos', 'bancos');
  const inbox = [...store.cfdis.values()].filter((r) => r.data && !r.txnId && !r.noEffect && !r.skip && r.sat !== 'cancelado').length; if (inbox) add('info', 'inbox', n(inbox, 'CFDI por contabilizar', 'CFDI por contabilizar'), 'En el buzón', 'cfdi');
  const raw = [...store.txns.values()].filter((t) => t.type === 'invoice' && !t.void && !t.cfdi?.uuid).length; if (raw) add('warning', 'stamp', n(raw, 'factura sin timbrar', 'facturas sin timbrar'), 'Descarga su XML o haz una prueba', 'facturas?filter=noCfdi');
  const prev = addMonths(monthStart(now), -1).slice(0, 7); if (store.txns.size && ![...store.txns.values()].some((t) => t.taxMonth === prev && !t.void)) { const total = monthDue(store, prev).rows.reduce((x, r) => x + r[2], 0); const left = daysBetween(now, `${now.slice(0, 7)}-17`); if (total > 0) add(left < 0 ? 'negative' : 'warning', 'percent', `Impuestos de ${MONTHS[+prev.slice(5) - 1]}`, `${money(total)} · ${left < 0 ? `venció el ${show(`${now.slice(0, 7)}-17`)}` : left === 0 ? 'vence hoy' : n(left, 'día', 'días')}`, `impuestos?month=${prev}`); }
  const wrong = store.check().filter((x) => x.tone === 'negative').length; if (wrong) add('negative', 'alert', n(wrong, 'punto por corregir', 'puntos por corregir'), 'En Auditoría', 'auditoria');
  if ((!desktop || backupProblem()) && store.txns.size > 5 && daysBetween((store.settings.lastBackup || store.settings.createdAt || '2000-01-01').slice(0, 10), now) > 14) add('info', 'download', 'Descarga un respaldo', store.settings.lastBackup ? `El último es del ${show(store.settings.lastBackup.slice(0, 10))}` : 'Aún no tienes ninguno', 'ajustes/respaldo');
  return out;
}
const PICK = PERIODS.filter(([k]) => ['thisMonth', 'lastMonth', 'thisQuarter', 'ytd', 'lastYear', 'last365'].includes(k));
export function home(main, { state, redraw }) {
  document.title = 'Inicio · ContaOSS'; state.pl ||= 'ytd'; state.ex ||= 'ytd'; const now = today(); const s = store.summary(); const f = resultFigures(store, ...Object.values(range(state.pl))); const todo = tasks(); const hour = new Date().getHours(); const max = Math.max(1, f.in, f.out);
  const e = range(state.ex); const parts = [...movement(store.books(), e.from, e.to)].map(([id, m]) => [store.accounts.get(id), m.debit - m.credit]).filter(([a, v]) => a && /^[56]|^701/.test(a.num) && v > 0).map(([a, v]) => ({ label: a.name, value: v }));
  const months = Array.from({ length: 12 }, (_, i) => addMonths(monthStart(now), i - 11)); const figs = months.map((m) => resultFigures(store, m, monthEnd(m))); const banks = store.banks().filter((b) => b.bank !== 'cash' || store.balance(b.id)); const chip = (t, k) => h('button.chip', { type: 'button', onclick: () => create(k) }, t); const bar = (label, v, c) => h('div', { style: { marginTop: '14px' } }, h('div.bar-head', h('span.kpi-label', label), h('strong.money', money(v))), h('div.progress', h('span', { style: { width: `${Math.max(0, (v / max) * 100)}%`, background: `var(${c})` } }))); const pick = (key, label) => select(state, key, PICK, { label, on: redraw });
  const eye = iconBtn(hidden ? 'eyeOff' : 'eye', hidden ? 'Mostrar importes' : 'Ocultar importes', () => { hidden = !hidden; try { localStorage.setItem('contaoss:privado', hidden ? '1' : ''); } catch { /* storage off */ } redraw(); });
  const inv = s.ar + s.in30 || 1;
  main.replaceChildren(h('div.page', { class: hidden ? 'privacy' : '' }, h('div.home-hero', h('h1.home-title.page-title', { tabindex: '-1' }, hour < 12 ? 'Buenos días' : hour < 19 ? 'Buenas tardes' : 'Buenas noches'), eye), h('div.home-actions', h('h2', 'Crear'), h('div.chip-row', chip('Factura', 'invoice'), chip('Cobro', 'payment'), chip('Gasto', 'expense'), chip('Factura de proveedor', 'bill'), chip('Importar XML del SAT', '@xml'), chip('Estado de cuenta', '@bank'), chip('Póliza', 'journal'))),
    todo.length ? [h('h2.home-section', 'Pendientes'), h('section.card', { style: { marginBottom: '24px', padding: '4px 14px' } }, h('ul.task-list', todo.map((t) => h('li', h('a.task', { href: `#/${t.to}` }, h('span.task-ico', { class: `tone-${t.tone}` }, icon(t.ic, 16)), h('span.grow', h('div.cell-main', t.text), h('div.cell-sub.money', { style: { textAlign: 'left' } }, t.sub)), icon('right', 16))))))] : null, h('h2.home-section', 'Tu negocio de un vistazo'),
    h('div.home-grid', card('Resultado', [h('div.kpi-value', { class: f.net < 0 ? 'neg' : '' }, money(f.net)), h('div.kpi-label', f.net < 0 ? 'Pérdida' : 'Utilidad'), bar('Ingresos', f.in, '--chart-3'), bar('Costos y gastos', f.out, '--chart-1'), h('div', { style: { marginTop: '14px' } }, h('a', { href: `#/reporte/resultados?period=${state.pl}` }, 'Ver estado de resultados'))], { action: pick('pl', 'Periodo del resultado') }), card('Gastos', parts.length ? donut('Gastos por cuenta', parts, { center: 'Total' }) : h('p.muted', 'Sin gastos en este periodo.'), { action: pick('ex', 'Periodo de los gastos') }),
      card('Facturas', [h('div.kpi-value', money(s.ar)), h('div.kpi-label', `Por cobrar en ${n(s.arN, 'factura', 'facturas')}`), h('div.progress', { style: { margin: '14px 0' } }, h('span', { style: { width: `${(s.arLate / inv) * 100}%`, background: 'var(--chart-2)' } }), h('span', { style: { width: `${((s.ar - s.arLate) / inv) * 100}%`, background: 'var(--chart-other)' } }), h('span', { style: { width: `${(s.in30 / inv) * 100}%`, background: 'var(--chart-3)' } })), h('ul.legend-list', [['Vencido', s.arLate, '--chart-2'], ['Por vencer', s.ar - s.arLate, '--chart-other'], ['Cobrado en 30 días', s.in30, '--chart-3']].map(([l, v, c]) => h('li', h('span.chart-swatch', { style: { background: `var(${c})` } }), l, h('span.money', money(v)))))], { action: h('a.small', { href: '#/facturas' }, 'Ver') }),
      card('Bancos y cajas', banks.length ? h('ul.bank-list', banks.map((b) => h('li', h('a.task', { href: `#/bancos?acc=${b.id}` }, h('span.task-ico.tone-info', icon(b.bank === 'card' ? 'card' : 'bank', 16)), h('span.grow', h('div.cell-main', b.name), h('div.cell-sub', b.bankBalance ? `Banco: ${money(b.bankBalance.amount)}` : 'En libros')), amt((b.bank === 'card' ? -1 : 1) * store.balance(b.id)))))) : btn('Agregar cuenta', () => create('@account')), { action: h('a.small', { href: '#/bancos' }, 'Ver') }),
      card('Ingresos y gastos', bars('Ingresos y gastos por mes', months.map((m) => MONTHS[+m.slice(5, 7) - 1].slice(0, 3)), [{ name: 'Ingresos', color: '--chart-3', values: figs.map((x) => x.in) }, { name: 'Costos y gastos', color: '--chart-1', values: figs.map((x) => x.out) }], { onPick: (i) => { location.hash = `#/reporte/resultados?period=custom&from=${months[i]}&to=${monthEnd(months[i])}`; } }), { wide: true, action: h('span.small.muted', `${monthLabel(months[0])} a ${monthLabel(months[11]).toLowerCase()}`) }))));
}
