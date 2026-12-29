/** Documents without lines of goods: receipts, payments, transfers, advances, journal entries and stock adjustments. */
import { h, icon, fill } from '../ui/dom.js';
import { openForm, toast } from '../ui/overlay.js';
import { field, text, area, select, amount, date, segmented, accountPick, contactPick, itemPick, employeePick } from '../ui/fields.js';
import { amt, banner, btn, badge } from '../ui/page.js';
import { store } from '../core/store.js';
import { typeLabel } from '../core/docs.js';
import { FORMAS } from '../core/sat.js';
import { today, show } from '../core/dates.js';
import { money } from '../core/money.js';
import { actionsFor, stamp } from './stamp.js';
import { create } from './create.js';

const isBank = (a) => !!a.bank;
export function moneyForm(preset) {
  const { type } = preset; const old = preset.id ? store.txns.get(preset.id) : null; const bank = store.settings.defaultBankId;
  const t = { date: today(), num: '', memo: '', amount: 0, ...({ payment: { accountId: bank, formaPago: '03', apps: [], contactId: null, moneda: 'MXN', tc: 1 }, billPayment: { accountId: bank, formaPago: '03', apps: [], contactId: null, moneda: 'MXN', tc: 1 }, transfer: { fromId: bank, toId: null }, empMove: { fromId: bank, toId: store.role('employees'), employeeId: null }, journal: { polTipo: 'D', lines: [] }, invAdj: { itemId: null, qty: '', cost: 0, accountId: store.role('cogs') } }[type]), ...structuredClone(preset) };
  if (!t.num && !old) t.num = store.nextNum(type) || ''; const locked = t.void || (store.settings.closeDate && old && old.date <= store.settings.closeDate); const real = t.cfdi?.uuid && !t.cfdi.prueba;
  const head = h('div.doc-amount'); const show0 = () => { head.textContent = money(type === 'journal' ? t.lines.reduce((s, l) => s + (l.debit || 0), 0) : type === 'invAdj' ? Math.round((Number(t.qty) || 0) * (t.cost || 0)) : t.amount); };
  const parts = { payment: receipt, billPayment: receipt, transfer, empMove, journal, invAdj }[type](t, old, show0); show0();
  const body = h('div.doc-sheet', { class: type === 'journal' ? '' : 'narrow' }, h('div.doc-band', h('div.doc-party', parts.left), h('div.doc-side', h('div.doc-headline', h('div.doc-headline-label', 'Importe'), head, old && parts.badge ? badge(store.status(old)) : null, ' ', t.cfdi?.prueba ? badge({ label: 'Timbre de prueba', tone: 'warning' }) : real ? badge({ label: 'Con CFDI', tone: 'positive' }) : null), h('div.doc-meta', field('Fecha', date(t, 'date')), parts.meta))),
    t.void || locked ? h('div.doc-note', banner('info', h('p', t.void ? 'Está cancelado y ya no cuenta en los libros.' : `Los libros están cerrados hasta el ${show(store.settings.closeDate)}; solo puedes consultarlo.`))) : null, parts.body || null, h('div.doc-bottom', h('div.doc-notes', field(type === 'journal' ? 'Concepto' : 'Nota', area(t, 'memo'))), parts.foot || h('div')));
  const first = JSON.stringify(t); const title = { payment: 'Nuevo cobro', billPayment: 'Nuevo pago a proveedor', transfer: 'Nuevo traspaso', empMove: 'Nuevo anticipo o reembolso', journal: 'Nueva póliza', invAdj: 'Nuevo ajuste de inventario' }[type];
  const form = openForm({ title: old ? `${typeLabel(type)} ${t.num || ''}` : title, body, dirty: () => JSON.stringify(t) !== first, more: old ? actionsFor(old, { inForm: true, close: () => form.close() }) : [],
    onSave: locked ? null : (mode) => { const c = structuredClone(t); if (c.apps) c.apps = c.apps.filter((a) => a.amount > 0); if (c.tc !== undefined) { if (c.moneda !== 'MXN' && !(Number(c.tc) > 0)) throw new Error('Escribe el tipo de cambio.'); c.tc = Number(c.tc) || 1; } if (real && c.amount !== old.amount) throw new Error('El importe debe quedar igual al del CFDI.'); const s = store.save(c); if (mode !== 'new') { const rep = type === 'payment' && !s.cfdi?.uuid && s.apps.some((a) => store.txns.get(a.id)?.metodoPago === 'PPD'); toast(`${typeLabel(type)} ${s.num || ''} · ${money(store.total(s))}`, rep ? { action: { label: 'Timbrar complemento de prueba', run: () => stamp(s.id) } } : {}); } }, onNew: old ? null : () => create(type) });
  return form;
}

function receipt(t, old, redraw) {
  const isIn = t.type === 'payment'; const kind = isIn ? 'invoice' : 'bill'; const box = h('div.doc-lines'); const foot = h('dl.doc-totals'); const tc = h('div', { style: { display: 'contents' } });
  const input = amount(t, 'amount', { label: 'Importe', on: () => { auto = false; sums(); } }); let auto = !t.amount; const cur = select(t, 'moneda', [['MXN', 'Peso mexicano'], ['USD', 'Dólar estadounidense'], ['EUR', 'Euro']], { on: () => { if (t.moneda === 'MXN') t.tc = 1; else if (t.tc === 1) t.tc = ''; t.apps = []; paint(); } });
  const applied = () => t.apps.reduce((s, a) => s + (a.amount || 0), 0);
  const sums = () => { if (auto) { t.amount = applied(); input.refresh(); } redraw(); const left = t.amount - applied(); fill(foot, h('div.tot-row', h('dt', isIn ? 'Aplicado a facturas' : 'Aplicado'), h('dd', amt(applied()))), h('div.tot-row.tot-total', h('dt', left < 0 ? 'Falta en el importe' : 'Queda como anticipo'), h('dd', amt(Math.abs(left))))); };
  const paint = () => {
    fill(tc, t.moneda !== 'MXN' ? field('Tipo de cambio', text(t, 'tc', { num: true })) : null);
    const mine = new Map((old?.apps || []).map((a) => [a.id, a.amount])); const list = t.contactId ? store.list((d) => d.type === kind && d.contactId === t.contactId && !d.void && (d.moneda || 'MXN') === t.moneda && (store.open(d) > 0 || mine.has(d.id) || t.apps.some((a) => a.id === d.id))).reverse() : [];
    fill(box, h('div.doc-section-title', isIn ? 'Facturas por cobrar' : 'Facturas por pagar'), !t.contactId ? h('p.muted', isIn ? 'Elige un cliente para ver sus facturas.' : 'Elige un proveedor para ver sus facturas.') : !list.length ? h('p.muted', 'No tiene facturas pendientes en esta moneda. Lo que registres quedará como anticipo.') : h('div.table-scroll', h('table.grid', h('thead', h('tr', h('th.check-cell'), h('th', 'Factura'), h('th.hide-mobile', 'Vence'), h('th.num.hide-mobile', 'Total'), h('th.num', 'Saldo'), h('th.num', 'A aplicar'))), h('tbody', list.map((d) => {
      const room = store.open(d) + (mine.get(d.id) || 0); const has = t.apps.find((a) => a.id === d.id); const w = { v: has?.amount || 0 };
      const set = (v) => { const a = t.apps.find((x) => x.id === d.id); if (a) a.amount = v; else t.apps.push({ id: d.id, amount: v }); w.v = v; c.checked = v > 0; sums(); };
      const i = amount(w, 'v', { label: `Importe para ${d.num}`, on: (v) => set(Math.min(v, room)) }); const c = h('input', { type: 'checkbox', checked: w.v > 0, 'aria-label': `Aplicar a ${d.num}`, onchange: () => { const free = auto ? room : Math.max(0, t.amount - applied()); set(c.checked ? Math.min(room, free || room) : 0); i.refresh(); } });
      return h('tr', h('td.check-cell', c), h('td', h('span.cell-main', d.num || 'Sin folio'), h('div.cell-sub', show(d.date))), h('td.hide-mobile', show(d.dueDate)), h('td.num.hide-mobile', money(store.total(d))), h('td.num', money(room)), h('td.num', { style: { width: '130px' } }, i));
    }))))); sums();
  };
  paint();
  return { badge: true, left: [field(isIn ? 'Cliente' : 'Proveedor', contactPick(t, 'contactId', isIn ? 'customer' : 'vendor', { on: () => { t.apps = []; paint(); } }), { required: true }), field(isIn ? 'Entró a' : 'Salió de', accountPick(t, 'accountId', { filter: isBank }), { required: true })], meta: [field('Importe', input), field('Folio', text(t, 'num')), field('Forma de pago', select(t, 'formaPago', FORMAS.map(([k, n]) => [k, `${k} · ${n}`]))), field('Referencia', text(t, 'ref', { placeholder: 'Clave de rastreo o cheque' })), field('Moneda', cur), tc], body: box, foot };
}
const transfer = (t, old, redraw) => ({ left: [field('Sale de', accountPick(t, 'fromId', { filter: isBank }), { required: true }), field('Entra a', accountPick(t, 'toId', { filter: isBank }), { required: true })], meta: [field('Importe', amount(t, 'amount', { on: redraw })), field('Referencia', text(t, 'ref'))] });
function empMove(t, old, redraw) {
  const emp = store.role('employees'); const st = { mode: t.toId === emp ? 'out' : 'in', bank: t.toId === emp ? t.fromId : t.toId }; const info = h('p.small.muted');
  const sync = () => { t.fromId = st.mode === 'out' ? st.bank : emp; t.toId = st.mode === 'out' ? emp : st.bank; const v = store.employeeBalances().get(t.employeeId) || 0; info.textContent = t.employeeId ? v > 0 ? `Tiene ${money(v)} por comprobar.` : v < 0 ? `Se le deben ${money(-v)}.` : 'Está a mano: no debe ni se le debe.' : ''; }; sync();
  return { left: [field('Persona', employeePick(t, 'employeeId', { on: sync }), { required: true }), info, segmented(st, 'mode', [['out', 'Se le entrega dinero'], ['in', 'Devuelve dinero']], { label: 'Movimiento', on: sync })], meta: [field('Importe', amount(t, 'amount', { on: redraw })), field('Cuenta de banco o caja', accountPick(st, 'bank', { filter: isBank, on: sync })), field('Referencia', text(t, 'ref'))] };
}
function invAdj(t, old, redraw) {
  const info = h('p.small.muted'); const cost = amount(t, 'cost', { on: redraw }); const costField = field('Costo por unidad', cost, { hint: 'Solo para entradas; las salidas usan el costo promedio.' });
  const sync = (id) => { const s = store.books().stock.get(id); info.textContent = id ? `Existencia actual: ${+(s?.qty || 0).toFixed(3)}` : ''; if (id && !t.cost) { t.cost = s?.qty > 0 ? Math.round(s.value / s.qty) : store.items.get(id)?.cost || 0; cost.refresh(); redraw(); } }; if (t.itemId) sync(t.itemId);
  return { left: [field('Producto', itemPick(t, 'itemId', { on: sync }), { required: true }), info], meta: [field('Cantidad', text(t, 'qty', { num: true, on: redraw }), { hint: 'Positiva si entra, negativa si sale' }), costField, field('Contracuenta', accountPick(t, 'accountId'), { hint: 'Usa 304.03 para existencias iniciales.' })] };
}
function journal(t, old, redraw) {
  const body = h('tbody'); const foot = h('dl.doc-totals'); const empty = () => ({ accountId: null, debit: 0, credit: 0, memo: '', uuid: '', contactId: null }); while (t.lines.length < 2) t.lines.push(empty());
  const sums = () => { const d = t.lines.reduce((s, l) => s + (l.debit || 0), 0); const c = t.lines.reduce((s, l) => s + (l.credit || 0), 0); fill(foot, h('div.tot-row', h('dt', 'Cargos'), h('dd', amt(d))), h('div.tot-row', h('dt', 'Abonos'), h('dd', amt(c))), h('div.tot-row.tot-total', h('dt', d === c ? 'Cuadra' : 'Diferencia'), h('dd', d === c ? icon('ok', 18) : amt(d - c)))); redraw(); };
  const paint = () => { fill(body, t.lines.map((l, i) => {
    const d = amount(l, 'debit', { label: 'Cargo', on: (v) => { if (v) { l.credit = 0; c.refresh(); } sums(); } }); const c = amount(l, 'credit', { label: 'Abono', on: (v) => { if (v) { l.debit = 0; d.refresh(); } sums(); } });
    const fillGap = (key, el) => el.addEventListener('focus', () => { if (l.debit || l.credit) return; const off = t.lines.reduce((s, x) => s + (x.debit || 0) - (x.credit || 0), 0); const v = key === 'debit' ? -off : off; if (v > 0) { l[key] = v; el.value = money(v, ''); el.select(); sums(); } }); fillGap('debit', d); fillGap('credit', c);
    return h('tr', h('td.line-num', i + 1), h('td', { 'data-label': 'Cuenta', style: { width: '30%' } }, accountPick(l, 'accountId')), h('td', { 'data-label': 'Cargo', style: { width: '124px' } }, d), h('td', { 'data-label': 'Abono', style: { width: '124px' } }, c), h('td', { 'data-label': 'Concepto' }, text(l, 'memo', { label: 'Concepto' })), h('td', { 'data-label': 'Folio fiscal', style: { width: '180px' } }, text(l, 'uuid', { upper: true, label: 'Folio fiscal relacionado', placeholder: 'UUID (opcional)' })), h('td.line-del', h('button.icon-btn', { type: 'button', 'aria-label': 'Quitar movimiento', onclick: () => { t.lines.splice(i, 1); while (t.lines.length < 2) t.lines.push(empty()); paint(); } }, icon('trash', 16))));
  })); sums(); }; paint();
  return { left: [h('div.field', h('span.field-label', 'Tipo de póliza'), segmented(t, 'polTipo', [['D', 'Diario'], ['I', 'Ingreso'], ['E', 'Egreso']], { label: 'Tipo de póliza' })), h('p.small.muted', 'Al pasar a Cargo o Abono se propone lo que falta para cuadrar.')], meta: [field('Folio o referencia', text(t, 'num'))], foot,
    body: h('div.doc-lines', h('div.doc-section-title', 'Movimientos'), h('div.lines-scroll', h('table.lines-table', h('thead', h('tr', h('th'), h('th', 'Cuenta'), h('th.num', 'Cargo'), h('th.num', 'Abono'), h('th', 'Concepto'), h('th', 'Folio fiscal'), h('th'))), body)), h('div.lines-actions', btn('Agregar movimiento', () => { t.lines.push(empty()); paint(); body.lastElementChild.querySelector('input').focus(); }, { small: true, ic: 'plus' }))) };
}
