/** Contabilidad electrónica (Anexo 24, version 1.3): chart, trial balance and journal entries as XML. */
import { x, xmlFile } from './xml.js';
import { dec } from './money.js';
import { nature, isResult } from './chart.js';
import { movement } from './books.js';
import { typeLabel, POL_NAMES } from './docs.js';
import { monthEnd, addDays } from './dates.js';
import { isUuid } from './sat.js';

const NS = 'http://www.sat.gob.mx/esquemas/ContabilidadE/1_3';
const root = (prefix, part, name, attrs, ...kids) => x(`${prefix}:${name}`, { [`xmlns:${prefix}`]: `${NS}/${part}`, 'xmlns:xsi': 'http://www.w3.org/2001/XMLSchema-instance', 'xsi:schemaLocation': `${NS}/${part} ${NS}/${part}/${part}_1_3.xsd`, Version: '1.3', ...attrs }, ...kids);

/**
 * Trial balance rows for a period, parents included. Balances carry the sign
 * of the account's own nature. Income and expenses start each year at zero:
 * earlier years' result shows up in the retained earnings account.
 */
export function trialBalance(store, from, to, { closing = false } = {}) {
  const yStart = `${from.slice(0, 4)}-01-01`;
  const before = store.balances(addDays(from, -1));
  const old = store.balances(addDays(yStart, -1));
  const mov = movement(store.books(), from, to);
  const rows = new Map();
  const get = (id) => { let r = rows.get(id); if (!r) rows.set(id, r = { ini: 0, debit: 0, credit: 0 }); return r; };
  let carried = 0;
  for (const a of store.accounts.values()) {
    const res = isResult(a.num);
    if (res) carried += old.get(a.id) || 0;
    const ini = (before.get(a.id) || 0) - (res ? old.get(a.id) || 0 : 0);
    const m = mov.get(a.id);
    if (ini || m) { const r = get(a.id); r.ini += ini; r.debit += m?.debit || 0; r.credit += m?.credit || 0; }
  }
  const retained = store.role('retained');
  if (carried) get(retained).ini += carried;
  if (closing) {
    // Month 13: the year's income and expense accounts are emptied into the year's result.
    let net = 0;
    for (const a of store.accounts.values()) if (isResult(a.num)) { const r = rows.get(a.id); if (!r) continue; const f = r.ini + r.debit - r.credit; r.ini = f; r.debit = f < 0 ? -f : 0; r.credit = f > 0 ? f : 0; net += f; }
    for (const a of store.accounts.values()) if (!isResult(a.num)) { const r = rows.get(a.id); if (r) { r.ini += r.debit - r.credit; r.debit = 0; r.credit = 0; } }
    const y = get(store.role('yearResult'));
    if (net > 0) y.debit += net; else y.credit -= net;
  }
  for (const a of store.accounts.values()) {
    const r = rows.get(a.id);
    if (!r || store.hasChildren(a.id)) continue;
    for (let p = store.accounts.get(a.parentId); p; p = store.accounts.get(p.parentId)) { const q = get(p.id); q.ini += r.ini; q.debit += r.debit; q.credit += r.credit; }
  }
  return store.accountList().filter((a) => rows.has(a.id)).map((a) => {
    const r = rows.get(a.id); const s = nature(a.num) === 'D' ? 1 : -1;
    return { account: a, level: store.level(a), leaf: !store.hasChildren(a.id), ini: s * r.ini, debit: r.debit, credit: r.credit, end: s * (r.ini + r.debit - r.credit), raw: r };
  });
}

const head = (store, year, month) => ({ RFC: store.company.rfc, Mes: String(month).padStart(2, '0'), Anio: String(year) });
export function catalogXml(store, year, month) {
  const list = store.accountList().filter((a) => a.active !== false);
  return xmlFile(root('catalogocuentas', 'CatalogoCuentas', 'Catalogo', head(store, year, month), list.map((a) => x('catalogocuentas:Ctas', { CodAgrup: a.sat, NumCta: a.num, Desc: a.name, SubCtaDe: store.accounts.get(a.parentId)?.num || null, Nivel: store.level(a), Natur: nature(a.num) }))));
}
export function monthRange(year, month) { const m = Math.min(12, month); const from = `${year}-${String(m).padStart(2, '0')}-01`; return { from, to: monthEnd(from) }; }
export function balanceXml(store, year, month, { type = 'N', modified = null } = {}) {
  const r = monthRange(year, month);
  const rows = month === 13 ? trialBalance(store, `${year}-01-01`, `${year}-12-31`, { closing: true }) : trialBalance(store, r.from, r.to);
  return xmlFile(root('BCE', 'BalanzaComprobacion', 'Balanza', { ...head(store, year, month), TipoEnvio: type, FechaModBal: type === 'C' ? modified : null }, rows.map((q) => x('BCE:Ctas', { NumCta: q.account.num, SaldoIni: dec(q.ini), Debe: dec(q.debit), Haber: dec(q.credit), SaldoFin: dec(q.end) }))));
}
export const polId = (t) => (t.pol ? `${t.pol.tipo}-${String(t.pol.num).padStart(4, '0')}` : t.num || t.id);

export function policiesOf(store, from, to) {
  const b = store.books();
  return store.list((t) => !t.void && t.date >= from && t.date <= to && b.byTxn.get(t.id)?.length).reverse();
}
export function policiesXml(store, year, month, { request = 'AF', order = '', procedure = '' } = {}) {
  const { from, to } = monthRange(year, month); const b = store.books();
  const list = policiesOf(store, from, to);
  return xmlFile(root('PLZ', 'PolizasPeriodo', 'Polizas', { ...head(store, year, month), TipoSolicitud: request, NumOrden: ['AF', 'FC'].includes(request) ? order : null, NumTramite: ['DE', 'CO'].includes(request) ? procedure : null }, list.map((t) => {
    const c = store.contacts.get(t.contactId);
    const concept = [typeLabel(t.type), t.num, c?.name, t.memo].filter(Boolean).join(' · ').slice(0, 300);
    const cash = ['payment', 'billPayment', 'expense'].includes(t.type) ? store.accounts.get(t.accountId) : null;
    return x('PLZ:Poliza', { NumUnIdenPol: polId(t), Fecha: t.date, Concepto: concept }, b.byTxn.get(t.id).map((e) => {
      const a = store.accounts.get(e.a);
      const uuid = e.uuid || (t.cfdi?.prueba ? null : t.cfdi?.uuid);
      const uuids = uuid ? [[uuid, store.total(t), c?.rfc]] : (t.apps || []).map((q) => store.txns.get(q.id)).filter((d) => d?.cfdi?.uuid && !d.cfdi.prueba).map((d) => [d.cfdi.uuid, store.total(d), store.contacts.get(d.contactId)?.rfc]);
      const fx = t.moneda && t.moneda !== 'MXN' ? { Moneda: t.moneda, TipCamb: Number(t.tc).toFixed(5) } : {};
      return x('PLZ:Transaccion', { NumCta: a.num, DesCta: a.name.slice(0, 100), Concepto: (e.m || concept).slice(0, 200), Debe: dec(e.v > 0 ? e.v : 0), Haber: dec(e.v < 0 ? -e.v : 0) },
        uuids.filter(([u]) => isUuid(u)).map(([u, total, rfc]) => x('PLZ:CompNal', { UUID_CFDI: u, RFC: rfc || c?.rfc || store.company.rfc, MontoTotal: dec(total), ...fx })),
        cash && e.a === cash.id && t.formaPago && t.formaPago !== '99' && c?.rfc ? x('PLZ:OtrMetodoPago', { MetPagoPol: +t.formaPago <= 17 ? t.formaPago : '99', Fecha: t.date, Benef: (t.type === 'payment' ? store.company.name : c.name).slice(0, 300), RFC: c.rfc, Monto: dec(Math.abs(e.v)), ...fx }) : null);
    }));
  })));
}
export const fileName = (store, year, month, kind) => `${store.company.rfc}${year}${String(month).padStart(2, '0')}${kind}.xml`;
export { POL_NAMES };
