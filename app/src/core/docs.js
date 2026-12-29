/** Documents: what each type is called, how its totals are worked out, and what makes it valid. */
import { round } from './money.js';
import { IVA_RATE, RET_RATE, rfcProblem } from './sat.js';

export const TYPES = {
  invoice: { label: 'Factura', plural: 'Facturas', side: 'sales', pol: 'D', prefix: 'F' },
  estimate: { label: 'Cotización', plural: 'Cotizaciones', side: 'sales', prefix: 'C' },
  creditNote: { label: 'Nota de crédito', plural: 'Notas de crédito', side: 'sales', pol: 'D', prefix: 'NC' },
  payment: { label: 'Cobro', plural: 'Cobros', side: 'sales', pol: 'I', prefix: 'P' },
  bill: { label: 'Factura de proveedor', plural: 'Facturas de proveedor', side: 'purchases', pol: 'D' },
  expense: { label: 'Gasto pagado', plural: 'Gastos pagados', side: 'purchases', pol: 'E' },
  billPayment: { label: 'Pago a proveedor', plural: 'Pagos a proveedor', side: 'purchases', pol: 'E' },
  vendorCredit: { label: 'Nota de crédito de proveedor', plural: 'Notas de crédito de proveedor', side: 'purchases', pol: 'D' },
  purchaseOrder: { label: 'Orden de compra', plural: 'Órdenes de compra', side: 'purchases', prefix: 'OC' },
  transfer: { label: 'Traspaso', plural: 'Traspasos', side: 'other', pol: 'D' },
  empMove: { label: 'Anticipo o reembolso', plural: 'Anticipos y reembolsos', side: 'other', pol: 'E' },
  journal: { label: 'Póliza', plural: 'Pólizas', side: 'other', pol: 'D' },
  invAdj: { label: 'Ajuste de inventario', plural: 'Ajustes de inventario', side: 'other', pol: 'D' },
  payroll: { label: 'Nómina', plural: 'Nóminas', side: 'other', pol: 'D' },
};
export const typeLabel = (t) => TYPES[t]?.label || t;
export const POL_NAMES = { I: 'Ingreso', E: 'Egreso', D: 'Diario' };
export const HAS_LINES = ['invoice', 'estimate', 'creditNote', 'bill', 'expense', 'vendorCredit', 'purchaseOrder'];
export const SALES = ['invoice', 'estimate', 'creditNote'];

/** One line. Imported lines carry the invoice's own amounts in `x`, which always win. */
export function lineCalc(l, ret = RET_RATE.none) {
  const hasQty = l.qty !== '' && l.qty !== null && l.qty !== undefined;
  const gross = l.x?.gross ?? (hasQty ? round(Number(l.qty) * (l.price || 0)) : l.amount || 0);
  const disc = l.disc || 0;
  const net = gross - disc;
  const ieps = l.x ? l.x.ieps || 0 : round((net * (l.ieps || 0)) / 100);
  const rate = IVA_RATE[l.iva ?? '16'];
  const base = net + ieps;
  const iva = l.x ? l.x.iva || 0 : rate ? round(base * rate) : 0;
  const isrRet = l.x ? l.x.isrRet || 0 : round(net * ret.isr);
  const ivaRet = l.x ? l.x.ivaRet || 0 : iva ? round(net * ret.iva) : 0;
  return { gross, disc, net, ieps, base, iva, isrRet, ivaRet, total: net + ieps + iva - isrRet - ivaRet };
}

const TAX_KEYS = ['net', 'ieps', 'iva', 'isrRet', 'ivaRet', 'total', 'b16', 'b8', 'b0', 'bex', 'bno', 'iva16', 'iva8', 'ivaCred', 'cred16', 'cred8'];
export { TAX_KEYS };

/** Totals of a document. `isNd(accountId)` says which accounts are not deductible, so their IVA is a cost. */
export function calc(t, isNd = () => false) {
  const out = { gross: 0, disc: 0 };
  for (const k of TAX_KEYS) out[k] = 0;
  if (!HAS_LINES.includes(t.type)) { out.total = t.amount || 0; out.net = out.total; return out; }
  const ret = RET_RATE[t.ret || 'none'] || RET_RATE.none;
  for (const l of t.lines || []) {
    const c = lineCalc(l, ret);
    const iva = l.iva ?? '16';
    for (const k of ['gross', 'disc', 'net', 'ieps', 'iva', 'isrRet', 'ivaRet', 'total']) out[k] += c[k];
    out[`b${iva}`] += c.base;
    if (iva === '16' || iva === '8') {
      out[`iva${iva}`] += c.iva;
      if (!isNd(l.accountId)) { out.ivaCred += c.iva; out[`cred${iva}`] += c.iva; }
    }
  }
  return out;
}

/** The share of every tax figure that belongs to `amount` of a document, after `before` was already applied. Never loses a centavo. */
export function portion(c, before, amount) {
  const out = {};
  for (const k of TAX_KEYS) out[k] = c.total ? round((c[k] * (before + amount)) / c.total) - round((c[k] * before) / c.total) : 0;
  return out;
}

export const paidDirect = (t) => t.type === 'expense';

/** Everything that keeps a document from being saved, in the words the person reads. */
export function problems(t, store) {
  const e = [];
  const lines = (t.lines || []);
  if (!t.date) e.push('Elige la fecha.');
  if (['invoice', 'estimate', 'creditNote', 'payment'].includes(t.type) && !t.contactId) e.push('Elige un cliente.');
  if (['bill', 'billPayment', 'vendorCredit', 'purchaseOrder'].includes(t.type) && !t.contactId) e.push('Elige un proveedor.');
  if (HAS_LINES.includes(t.type)) {
    if (!lines.length) e.push('Agrega al menos un renglón con importe.');
    if (['bill', 'expense', 'vendorCredit'].includes(t.type) && lines.some((l) => !l.accountId && !store.items.get(l.itemId)?.track)) e.push('Elige la cuenta de cada renglón.');
    if (calc(t).total < 0) e.push('El total no puede ser negativo.');
  }
  if (t.type === 'expense' && !t.accountId) e.push('Elige con qué cuenta se pagó.');
  if (t.type === 'expense' && t.accountId === store.role('employees') && !t.employeeId) e.push('Elige la persona que hizo el gasto.');
  if (['payment', 'billPayment'].includes(t.type)) {
    if (!t.accountId) e.push('Elige la cuenta de banco o caja.');
    const applied = (t.apps || []).reduce((s, a) => s + a.amount, 0);
    if (!(t.amount > 0)) e.push('Escribe un importe mayor a cero.');
    else if (applied > t.amount) e.push('Lo aplicado a las facturas suma más que el importe.');
  }
  if (['transfer', 'empMove'].includes(t.type)) {
    if (!(t.amount > 0)) e.push('Escribe un importe mayor a cero.');
    if (!t.fromId || !t.toId) e.push('Elige las dos cuentas.');
    else if (t.fromId === t.toId) e.push('Las dos cuentas deben ser distintas.');
    if (t.type === 'empMove' && !t.employeeId) e.push('Elige a la persona.');
  }
  if (t.type === 'journal') {
    const used = lines.filter((l) => l.debit || l.credit);
    if (used.length < 2) e.push('Una póliza necesita al menos dos movimientos.');
    if (used.some((l) => !l.accountId)) e.push('Elige la cuenta de cada movimiento.');
    const d = used.reduce((s, l) => s + (l.debit || 0) - (l.credit || 0), 0);
    if (d) e.push('Los cargos y los abonos deben ser iguales.');
  }
  if (t.type === 'invAdj') {
    if (!t.itemId) e.push('Elige el producto.');
    if (!Number(t.qty)) e.push('Escribe la cantidad.');
    if (!t.accountId) e.push('Elige la contracuenta.');
  }
  for (const a of accountIdsOf(t)) if (store.hasChildren(a)) { e.push(`«${store.accountName(a)}» agrupa subcuentas; elige una de ellas.`); break; }
  return [...new Set(e)];
}
export const accountIdsOf = (t) => [t.accountId, t.fromId, t.toId, ...(t.lines || []).map((l) => l.accountId)].filter(Boolean);

/** What is missing before a CFDI of this document could be stamped. */
export function cfdiProblems(t, store) {
  const e = [];
  const co = store.company;
  const c = store.contacts.get(t.contactId);
  if (rfcProblem(co.rfc)) e.push('Tu empresa: captura un RFC válido en Ajustes.');
  if (!co.regimen) e.push('Tu empresa: elige el régimen fiscal en Ajustes.');
  if (!/^\d{5}$/.test(co.cp || '')) e.push('Tu empresa: captura el código postal en Ajustes.');
  if (!c) e.push('Elige el cliente.');
  else {
    if (rfcProblem(c.rfc)) e.push(`${c.name}: ${rfcProblem(c.rfc)}`);
    if (!c.regimen) e.push(`${c.name}: falta el régimen fiscal.`);
    if (!/^\d{5}$/.test(c.cp || '')) e.push(`${c.name}: falta el código postal de su domicilio fiscal.`);
  }
  for (const [i, l] of (t.lines || []).entries()) {
    if (t.type === 'payment') break;
    if (!/^\d{8}$/.test(l.clave || '')) e.push(`Renglón ${i + 1}: falta la clave del producto o servicio (8 dígitos).`);
    if (!l.unidad) e.push(`Renglón ${i + 1}: falta la clave de unidad.`);
    if (!String(l.desc || '').trim()) e.push(`Renglón ${i + 1}: falta la descripción.`);
  }
  if (t.type === 'payment') {
    if (!(t.apps || []).length) e.push('Aplica el cobro al menos a una factura.');
    for (const a of t.apps || []) if (!store.txns.get(a.id)?.cfdi?.uuid) e.push(`La factura ${store.txns.get(a.id)?.num || ''} todavía no tiene folio fiscal.`);
  }
  if (t.type === 'creditNote' && !(t.apps || []).some((a) => store.txns.get(a.id)?.cfdi?.uuid)) e.push('Relaciona la nota de crédito con una factura timbrada.');
  return e;
}
