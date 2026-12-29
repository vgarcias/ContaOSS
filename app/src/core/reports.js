/** Every report as plain rows: { title, cols, rows: [{ kind, depth, cells, link }], notes }. Money cells are centavos. */
import { isResult, isLongTermAsset, isLongTermDebt, nature } from './chart.js';
import { movement } from './books.js';
import { trialBalance, polId } from './econta.js';
import { typeLabel, POL_NAMES } from './docs.js';
import { show, addDays, daysBetween, monthStart, monthEnd, addMonths, yearStart, monthLabel } from './dates.js';
import { round } from './money.js';

const N = (label) => ({ label, num: true });
const T = (label) => ({ label });
const row = (cells, o = {}) => ({ kind: 'row', depth: 0, cells, ...o });
const section = (name, depth = 0) => ({ kind: 'section', depth, cells: [name] });

export const REPORTS = [
  { id: 'resultados', group: 'Estados financieros', title: 'Estado de resultados', desc: 'Ingresos, costos, gastos y utilidad del periodo.', range: true, columns: true, build: income },
  { id: 'balance', group: 'Estados financieros', title: 'Balance general', desc: 'Lo que la empresa tiene, debe y vale a una fecha.', asOf: true, build: balanceSheet },
  { id: 'flujo', group: 'Estados financieros', title: 'Flujo de efectivo', desc: 'De dónde vino y a dónde se fue el dinero.', range: true, build: cashFlow },
  { id: 'balanza', group: 'Contabilidad', title: 'Balanza de comprobación', desc: 'Saldo inicial, cargos, abonos y saldo final por cuenta.', range: true, build: trial },
  { id: 'mayor', group: 'Contabilidad', title: 'Auxiliares y libro mayor', desc: 'Cada movimiento de cada cuenta, con saldo.', range: true, account: true, build: ledger },
  { id: 'diario', group: 'Contabilidad', title: 'Libro diario', desc: 'Todas las pólizas con sus cargos y abonos.', range: true, build: journal },
  { id: 'cobrar', group: 'Clientes', title: 'Antigüedad de saldos por cobrar', desc: 'Quién debe y desde cuándo.', asOf: true, build: (s, o) => aging(s, o, 'invoice') },
  { id: 'ventas-cliente', group: 'Clientes', title: 'Ventas por cliente', desc: 'Facturado menos notas de crédito, sin impuestos.', range: true, build: (s, o) => byContact(s, o, 'sales') },
  { id: 'ventas-producto', group: 'Clientes', title: 'Ventas por producto o servicio', desc: 'Cantidad, importe y precio promedio.', range: true, build: byItem },
  { id: 'pagar', group: 'Proveedores', title: 'Antigüedad de saldos por pagar', desc: 'A quién se le debe y desde cuándo.', asOf: true, build: (s, o) => aging(s, o, 'bill') },
  { id: 'gastos-proveedor', group: 'Proveedores', title: 'Compras por proveedor', desc: 'Total comprado a cada proveedor, sin impuestos.', range: true, build: (s, o) => byContact(s, o, 'purchases') },
  { id: 'inventario', group: 'Inventario', title: 'Existencias y valor del inventario', desc: 'Cantidad, costo promedio y valor.', build: inventory },
  { id: 'kardex', group: 'Inventario', title: 'Kárdex', desc: 'Entradas, salidas y existencia de cada producto.', range: true, build: kardex },
  { id: 'iva', group: 'Fiscales', title: 'IVA cobrado y pagado', desc: 'Cada operación que forma el IVA del periodo, en flujo de efectivo.', range: true, build: ivaDetail },
  { id: 'retenciones', group: 'Fiscales', title: 'Retenciones', desc: 'ISR e IVA que retuviste y que te retuvieron.', range: true, build: withholdings },
  { id: 'auditoria-cfdi', group: 'Fiscales', title: 'Auditoría de CFDI', desc: 'Documentos sin CFDI, cancelados o repetidos.', build: audit },
];
export const reportById = (id) => REPORTS.find((r) => r.id === id);

const sideOf = (num) => (num[0] === '4' || /^70[24]/.test(num) ? 'in' : num[0] === '5' ? 'cost' : num.startsWith('611') ? 'tax' : num[0] === '7' ? 'fin' : 'exp');

export function resultFigures(store, from, to) {
  const m = movement(store.books(), from, to); const f = { in: 0, cost: 0, exp: 0, fin: 0, tax: 0 };
  for (const [id, v] of m) { const num = store.accounts.get(id)?.num || ''; if (!isResult(num)) continue; const s = sideOf(num); f[s] += s === 'in' ? v.credit - v.debit : v.debit - v.credit; }
  f.net = f.in - f.cost - f.exp - f.fin - f.tax; f.out = f.cost + f.exp + f.fin + f.tax;
  return f;
}

function income(store, { from, to, by }) {
  const spans = [];
  if (by === 'month') for (let d = monthStart(from); d <= to; d = addMonths(d, 1)) spans.push({ label: monthLabel(d).replace(/ (\d\d)(\d\d)$/, ' $2'), from: d < from ? from : d, to: monthEnd(d) > to ? to : monthEnd(d) });
  else spans.push({ label: 'Total', from, to });
  if (by === 'year') { const y = (d) => `${+d.slice(0, 4) - 1}${d.slice(4)}`.replace('-02-29', '-02-28'); spans.push({ label: 'Año anterior', from: y(from), to: y(to) }); }
  const cols = spans.map((s) => movement(store.books(), s.from, s.to));
  if (by === 'month') { spans.push({ label: 'Total', from, to }); cols.push(movement(store.books(), from, to)); }
  const val = (m, id, s) => { const v = m.get(id); return v ? (s === 'in' ? v.credit - v.debit : v.debit - v.credit) : 0; };
  const rows = []; const totals = {};
  const part = (key, title, end) => {
    const list = store.accountList().filter((a) => !store.hasChildren(a.id) && isResult(a.num) && sideOf(a.num) === key).map((a) => ({ a, v: cols.map((m) => val(m, a.id, key)) })).filter((r) => r.v.some(Boolean));
    totals[key] = cols.map((_, i) => list.reduce((s, r) => s + r.v[i], 0));
    if (!list.length && key !== 'in') return;
    rows.push(section(title), ...list.map((r) => row([`${r.a.num} ${r.a.name}`, ...r.v], { depth: 1, link: `#/auxiliar/${r.a.id}?from=${from}&to=${to}` })), row([end, ...totals[key]], { kind: 'total' }));
  };
  const line = (name, f, kind = 'grand') => rows.push(row([name, ...cols.map((_, i) => f(i))], { kind }));
  const t = (k, i) => totals[k]?.[i] || 0;
  part('in', 'Ingresos', 'Total de ingresos'); part('cost', 'Costos', 'Total de costos');
  line('Utilidad bruta', (i) => t('in', i) - t('cost', i));
  part('exp', 'Gastos de operación', 'Total de gastos'); part('fin', 'Gastos financieros', 'Total de gastos financieros');
  line('Utilidad antes de impuestos', (i) => t('in', i) - t('cost', i) - t('exp', i) - t('fin', i));
  part('tax', 'Impuestos a la utilidad', 'Total de impuestos');
  line('Utilidad neta', (i) => t('in', i) - t('cost', i) - t('exp', i) - t('fin', i) - t('tax', i), 'emph');
  return { cols: [T('Cuenta'), ...spans.map((s) => N(s.label))], rows };
}

function balanceSheet(store, { to }) {
  const bal = store.balances(to); const y0 = yearStart(to); const old = store.balances(addDays(y0, -1));
  let year = 0; let past = 0;
  for (const a of store.accounts.values()) if (isResult(a.num)) { const o = old.get(a.id) || 0; past -= o; year -= (bal.get(a.id) || 0) - o; }
  const rows = [];
  const part = (title, test, sign, extra = []) => {
    const list = store.accountList().filter((a) => !store.hasChildren(a.id) && test(a.num)).map((a) => ({ a, v: sign * (bal.get(a.id) || 0) })).filter((r) => r.v);
    const total = list.reduce((s, r) => s + r.v, 0) + extra.reduce((s, r) => s + r[1], 0);
    if (list.length || extra.some((r) => r[1])) rows.push(section(title, 1), ...list.map((r) => row([`${r.a.num} ${r.a.name}`, r.v], { depth: 2, link: `#/auxiliar/${r.a.id}?to=${to}` })), ...extra.filter((r) => r[1]).map((r) => row(r, { depth: 2 })), row([`Total de ${title.toLowerCase()}`, total], { kind: 'total', depth: 1 }));
    return total;
  };
  rows.push(section('Activo'));
  const a = part('Activo circulante', (n) => n[0] === '1' && !isLongTermAsset(n), 1) + part('Activo fijo y diferido', isLongTermAsset, 1);
  rows.push(row(['Total del activo', a], { kind: 'emph' }), section('Pasivo'));
  const p = part('Pasivo a corto plazo', (n) => n[0] === '2' && !isLongTermDebt(n), -1) + part('Pasivo a largo plazo', isLongTermDebt, -1);
  rows.push(row(['Total del pasivo', p], { kind: 'grand' }), section('Capital contable'));
  const c = part('Capital', (n) => n[0] === '3', -1, [['Resultados de años anteriores', past], ['Resultado del ejercicio', year]]);
  rows.push(row(['Total de pasivo y capital', p + c], { kind: 'emph' }));
  return { cols: [T('Cuenta'), N(`Al ${show(to)}`)], rows, figures: { a, p, c }, notes: a === p + c ? 'El activo es igual al pasivo más el capital.' : 'Atención: el balance no cuadra. Abre Auditoría para ver qué póliza lo causa.' };
}

function cashFlow(store, { from, to }) {
  const m = movement(store.books(), from, to); const net = (id) => { const v = m.get(id); return v ? v.credit - v.debit : 0; };
  const f = resultFigures(store, from, to); const cash = new Set(store.accountList().filter((a) => a.bank && a.bank !== 'card').map((a) => a.id));
  const rows = []; let total = 0;
  const part = (title, test, first = []) => {
    const list = store.accountList().filter((a) => !store.hasChildren(a.id) && !isResult(a.num) && !cash.has(a.id) && test(a.num)).map((a) => [`${a.num} ${a.name}`, net(a.id), a.id]).filter((r) => r[1]);
    const s = list.reduce((x, r) => x + r[1], 0) + first.reduce((x, r) => x + r[1], 0); total += s;
    rows.push(section(title), ...first.map((r) => row(r, { depth: 1 })), ...list.map((r) => row([r[0], r[1]], { depth: 1, link: `#/auxiliar/${r[2]}?from=${from}&to=${to}` })), row(['Subtotal', s], { kind: 'total' }));
  };
  const isDep = (n) => /^(171|172|183)/.test(n);
  part('Actividades de operación', (n) => (n[0] === '1' && !isLongTermAsset(n)) || (n[0] === '2' && !isLongTermDebt(n)) || isDep(n), [['Utilidad neta', f.net]]);
  part('Actividades de inversión', (n) => isLongTermAsset(n) && !isDep(n)); part('Actividades de financiamiento', (n) => isLongTermDebt(n) || n[0] === '3');
  const at = (d) => [...cash].reduce((s, id) => s + store.balance(id, d), 0); const ini = at(addDays(from, -1));
  rows.push(row(['Aumento o disminución de efectivo', total], { kind: 'grand' }), row(['Efectivo al inicio', ini]), row(['Efectivo al final', ini + total], { kind: 'emph' }));
  return { cols: [T('Concepto'), N('Importe')], rows, check: ini + total === at(to) };
}

function trial(store, { from, to }) {
  const list = trialBalance(store, from, to); const leaf = list.filter((r) => r.leaf); const S = (k) => leaf.reduce((s, r) => s + r[k], 0);
  return { wide: true, cols: [T('Cuenta'), N('Saldo inicial'), N('Cargos'), N('Abonos'), N('Saldo final')], rows: [...list.map((r) => row([`${r.account.num} ${r.account.name}`, r.ini, r.debit, r.credit, r.end], { depth: r.level - 1, kind: r.leaf ? 'row' : 'section', link: r.leaf ? `#/auxiliar/${r.account.id}?from=${from}&to=${to}` : null })), row(['Sumas iguales', '', S('debit'), S('credit'), ''], { kind: 'emph' })], notes: 'Los saldos se muestran según la naturaleza de cada cuenta.' };
}

export function accountEntries(store, id, from, to) {
  const s = nature(store.accounts.get(id).num) === 'D' ? 1 : -1;
  let bal = 0; let ini = 0; const out = [];
  const start = isResult(store.accounts.get(id).num) && from ? yearStart(from) : null;
  for (const e of store.books().entries) {
    if (e.a !== id || (to && e.d > to) || (start && e.d < start)) continue;
    bal += s * e.v;
    if (from && e.d < from) ini = bal; else out.push({ e, bal });
  }
  return { ini, list: out, end: bal };
}
function ledger(store, { from, to, accountId }) {
  const rows = []; let n = 0;
  const label = (t) => (t ? `${typeLabel(t.type)} ${t.num || ''}`.trim() : '');
  for (const a of store.accountList({}).filter((q) => !store.hasChildren(q.id) && (!accountId || q.id === accountId))) {
    const { ini, list, end } = accountEntries(store, a.id, from, to);
    if (!list.length && !ini) continue;
    rows.push({ kind: 'section', depth: 0, cells: [`${a.num} ${a.name}`, '', '', '', '', ini] });
    for (const { e, bal } of list) { const t = store.txns.get(e.t); n++; rows.push(row([show(e.d), polId(t), [label(t), store.contactName(e.c), e.m].filter(Boolean).join(' · '), e.v > 0 ? e.v : '', e.v < 0 ? -e.v : '', bal], { depth: 1, txn: e.t })); }
    rows.push(row(['Saldo final', '', '', list.reduce((s, q) => s + Math.max(0, q.e.v), 0), list.reduce((s, q) => s + Math.max(0, -q.e.v), 0), end], { kind: 'total' }));
  }
  return { wide: true, cols: [T('Fecha'), T('Póliza'), T('Concepto'), N('Cargo'), N('Abono'), N('Saldo')], rows, notes: `${n} movimientos.` };
}
function journal(store, { from, to }) {
  const rows = []; let d = 0; let c = 0; const b = store.books();
  for (const t of store.list((q) => !q.void && (!from || q.date >= from) && (!to || q.date <= to)).reverse()) {
    const L = b.byTxn.get(t.id); if (!L?.length) continue;
    rows.push({ kind: 'section', depth: 0, txn: t.id, cells: [`${show(t.date)} · ${POL_NAMES[t.pol?.tipo] || ''} ${polId(t)} · ${[typeLabel(t.type), t.num, store.contactName(t.contactId), t.memo].filter(Boolean).join(' · ')}`, '', ''] });
    for (const e of L) { if (e.v > 0) d += e.v; else c -= e.v; rows.push(row([store.accountName(e.a), e.v > 0 ? e.v : '', e.v < 0 ? -e.v : ''], { depth: e.v > 0 ? 1 : 2 })); }
  }
  rows.push(row(['Sumas iguales', d, c], { kind: 'emph' }));
  return { cols: [T('Póliza y cuentas'), N('Cargo'), N('Abono')], rows };
}

function aging(store, { to }, type) {
  const map = new Map(); const b = store.books();
  for (const t of store.txns.values()) {
    if (t.type !== type || t.void || t.date > to) continue;
    const paid = (b.uses.get(t.id) || []).filter((u) => u.date <= to).reduce((s, u) => s + u.amount, 0);
    const left = Math.round((store.total(t) - paid) * (t.tc || 1)); if (!left) continue;
    const late = daysBetween(t.dueDate || t.date, to); const k = late <= 0 ? 0 : late <= 30 ? 1 : late <= 60 ? 2 : late <= 90 ? 3 : 4;
    const r = map.get(t.contactId) || [0, 0, 0, 0, 0]; r[k] += left; map.set(t.contactId, r);
  }
  const list = [...map].map(([id, v]) => [store.contactName(id), v, id]).sort((x, y) => x[0].localeCompare(y[0], 'es'));
  const sum = (v) => v.reduce((s, n) => s + n, 0); const tot = [0, 1, 2, 3, 4].map((i) => list.reduce((s, r) => s + r[1][i], 0));
  return { wide: true, cols: [T(type === 'invoice' ? 'Cliente' : 'Proveedor'), N('Por vencer'), N('1 a 30 días'), N('31 a 60'), N('61 a 90'), N('Más de 90'), N('Total')], rows: [...list.map(([n, v, id]) => row([n, ...v, sum(v)], { link: `#/contacto/${id}` })), row(['Total', ...tot, sum(tot)], { kind: 'emph' })] };
}
function byContact(store, { from, to }, side) {
  const map = new Map(); const signs = side === 'sales' ? { invoice: 1, creditNote: -1 } : { bill: 1, expense: 1, vendorCredit: -1 };
  for (const t of store.txns.values()) { const s = signs[t.type]; if (!s || t.void || (from && t.date < from) || (to && t.date > to)) continue; const r = map.get(t.contactId) || [0, 0]; r[0]++; r[1] += s * round(store.calc(t).net * (t.tc || 1)); map.set(t.contactId, r); }
  const list = [...map].sort((a, b) => b[1][1] - a[1][1]); const total = list.reduce((s, r) => s + r[1][1], 0);
  return { cols: [T(side === 'sales' ? 'Cliente' : 'Proveedor'), { label: 'Documentos', count: true }, N('Importe'), { label: '% del total', count: true }], rows: [...list.map(([id, [n, v]]) => row([store.contactName(id) || 'Sin nombre', String(n), v, total ? `${((v / total) * 100).toFixed(1)}%` : ''], { link: id ? `#/contacto/${id}` : null })), row(['Total', String(list.reduce((s, r) => s + r[1][0], 0)), total, ''], { kind: 'emph' })] };
}
function byItem(store, { from, to }) {
  const map = new Map();
  for (const t of store.txns.values()) {
    const s = { invoice: 1, creditNote: -1 }[t.type]; if (!s || t.void || (from && t.date < from) || (to && t.date > to)) continue;
    for (const l of t.lines) { const key = l.itemId || l.desc || 'Sin producto'; const r = map.get(key) || { name: store.items.get(l.itemId)?.name || l.desc || 'Sin producto', qty: 0, v: 0 }; r.qty += s * (Number(l.qty) || 1); r.v += s * round(((l.x?.gross ?? (l.qty === '' || l.qty == null ? l.amount || 0 : l.qty * l.price)) - (l.disc || 0)) * (t.tc || 1)); map.set(key, r); }
  }
  const list = [...map.values()].sort((a, b) => b.v - a.v);
  return { cols: [T('Producto o servicio'), { label: 'Cantidad', count: true }, N('Importe'), N('Precio promedio')], rows: [...list.map((r) => row([r.name, String(+r.qty.toFixed(3)), r.v, r.qty ? round(r.v / r.qty) : 0])), row(['Total', '', list.reduce((s, r) => s + r.v, 0), ''], { kind: 'emph' })] };
}
function inventory(store) {
  const st = store.books().stock; const list = [...store.items.values()].filter((i) => i.track).sort((a, b) => a.name.localeCompare(b.name, 'es')).map((i) => ({ i, s: st.get(i.id) || { qty: 0, value: 0 } }));
  return { cols: [T('Producto'), { label: 'Existencia', count: true }, N('Costo promedio'), N('Valor'), T('Aviso')], rows: [...list.map(({ i, s }) => row([`${i.sku ? `${i.sku} · ` : ''}${i.name}`, String(+s.qty.toFixed(3)), s.qty > 0 ? round(s.value / s.qty) : 0, s.value, s.qty < 0 ? 'Existencia negativa' : i.min && s.qty <= i.min ? 'Por agotarse' : ''])), row(['Total', '', '', list.reduce((s, r) => s + r.s.value, 0), ''], { kind: 'emph' })], notes: 'Costo promedio. Coincide con el saldo de la cuenta de inventario.' };
}
function kardex(store, { from, to }) {
  const rows = [];
  for (const i of [...store.items.values()].filter((q) => q.track)) {
    const list = store.books().moves.filter((m) => m.item === i.id && (!from || m.d >= from) && (!to || m.d <= to)); if (!list.length) continue;
    rows.push(section(i.name)); for (const m of list) { const t = store.txns.get(m.t); rows.push(row([show(m.d), `${typeLabel(t.type)} ${t.num || ''}`, m.qty > 0 ? String(m.qty) : '', m.qty < 0 ? String(-m.qty) : '', String(+m.bal.toFixed(3)), m.val], { depth: 1, txn: m.t })); }
  }
  return { wide: true, cols: [T('Fecha'), T('Documento'), { label: 'Entrada', count: true }, { label: 'Salida', count: true }, { label: 'Existencia', count: true }, N('Valor')], rows };
}
function ivaDetail(store, { from, to }) {
  const ev = store.books().tax.filter((e) => (!from || e.date >= from) && (!to || e.date <= to)); const rows = [];
  for (const [side, title, key] of [['out', 'IVA trasladado cobrado', 'iva'], ['in', 'IVA acreditable pagado', 'ivaCred']]) {
    const list = ev.filter((e) => e.side === side); rows.push(section(title));
    for (const e of list) rows.push(row([show(e.date), store.contactName(e.contactId), store.txns.get(e.doc)?.num || '', e.b16, e.b8, e.b0 + e.bex + e.bno, e[key], e.ivaRet], { depth: 1, txn: e.doc }));
    const S = (f) => list.reduce((s, e) => s + f(e), 0); rows.push(row(['Total', '', '', S((e) => e.b16), S((e) => e.b8), S((e) => e.b0 + e.bex + e.bno), S((e) => e[key]), S((e) => e.ivaRet)], { kind: 'total' }));
  }
  return { wide: true, cols: [T('Fecha'), T('Nombre'), T('Documento'), N('Base 16%'), N('Base 8%'), N('0%, exento y no objeto'), N('IVA'), N('IVA retenido')], rows };
}
function withholdings(store, { from, to }) {
  const ev = store.books().tax.filter((e) => (e.isrRet || e.ivaRet) && (!from || e.date >= from) && (!to || e.date <= to)); const rows = [];
  for (const [side, title] of [['in', 'Retenciones que hiciste (por enterar al SAT)'], ['out', 'Retenciones que te hicieron (a tu favor)']]) {
    const list = ev.filter((e) => e.side === side); rows.push(section(title)); for (const e of list) { const c = store.contacts.get(e.contactId); rows.push(row([show(e.date), c?.name || '', c?.rfc || '', e.net, e.isrRet, e.ivaRet], { depth: 1, txn: e.doc })); }
    const S = (k) => list.reduce((s, e) => s + e[k], 0); rows.push(row(['Total', '', '', S('net'), S('isrRet'), S('ivaRet')], { kind: 'total' }));
  }
  return { wide: true, cols: [T('Fecha'), T('Nombre'), T('RFC'), N('Base'), N('ISR'), N('IVA')], rows };
}
function audit(store) {
  const list = store.check();
  return { cols: [T('Revisión'), T('Documento'), T('Nombre'), N('Importe')], rows: list.map((q) => { const t = store.txns.get(q.txnId); return row([q.text, t ? `${typeLabel(t.type)} ${t.num || ''} · ${show(t.date)}` : '', t ? store.contactName(t.contactId) : '', t ? store.total(t) : ''], { txn: q.txnId }); }), notes: list.length ? `${list.length} puntos por revisar.` : 'Todo en orden: no encontré documentos sin CFDI, repetidos ni pólizas descuadradas.' };
}
