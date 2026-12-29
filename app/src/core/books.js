/**
 * The ledger. Every document is turned into balanced postings here and
 * nowhere else; balances, reports and SAT files all read the result.
 *
 * An entry: { d date, a account, v centavos (+ debit, - credit), t document id, m memo, c contact, e employee }
 */
import { round } from './money.js';
import { calc, portion, HAS_LINES } from './docs.js';

const ORDER = { journal: 0, invAdj: 0, bill: 1, expense: 1, invoice: 2, creditNote: 3, vendorCredit: 3 };

export function buildBooks(store) {
  const entries = [];
  const byTxn = new Map();
  const uses = new Map(); // document id -> [{ src, date, amount, before }]
  const totals = new Map();
  const stock = new Map(); // item id -> { qty, value, last }
  const moves = []; // inventory kardex
  const tax = []; // IVA and income actually collected or paid
  const used = new Map(); // credit and payment id -> amount applied
  const role = (r) => store.role(r);
  const isNd = (id) => !!store.accounts.get(id)?.nd;
  const calcOf = (t) => { let c = totals.get(t.id); if (!c) totals.set(t.id, c = calc(t, isNd)); return c; };
  const stockOf = (id) => { let s = stock.get(id); if (!s) stock.set(id, s = { qty: 0, value: 0, last: store.items.get(id)?.cost || 0 }); return s; };

  const list = [...store.txns.values()].filter((t) => !t.void && t.date && !['estimate', 'purchaseOrder'].includes(t.type));
  list.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (ORDER[a.type] ?? 4) - (ORDER[b.type] ?? 4) || (a.seq || 0) - (b.seq || 0)));

  for (const t of list) {
    const L = [];
    const add = (a, v, m, extra) => { if (v) L.push({ d: t.date, a, v, t: t.id, m: m || t.memo || '', c: t.contactId || null, ...extra }); };
    const rest = () => -L.reduce((s, x) => s + x.v, 0);
    const k = t.tc || 1;
    const home = (v) => (k === 1 ? v : round(v * k));
    const c = calcOf(t);

    /** Consume documents with this payment or credit note; returns the shares in home currency. */
    const apply = (kind, event) => {
      let sum = 0;
      for (const ap of t.apps || []) {
        const doc = store.txns.get(ap.id);
        if (!doc || doc.void || !ap.amount) continue;
        const dc = calcOf(doc);
        const list2 = uses.get(doc.id) || [];
        const before = list2.reduce((s, x) => s + x.amount, 0);
        const amount = Math.min(ap.amount, Math.max(0, dc.total - before));
        if (!amount) continue;
        list2.push({ src: t.id, date: t.date, amount, before });
        uses.set(doc.id, list2);
        sum += amount;
        const dk = doc.tc || 1;
        const hc = dk === 1 ? dc : Object.fromEntries(Object.entries(dc).map(([x, v]) => [x, round(v * dk)]));
        const b = dk === 1 ? before : round(before * dk);
        const e = dk === 1 ? before + amount : round((before + amount) * dk);
        event(doc, portion(hc, b, e - b), e - b, amount);
      }
      used.set(t.id, sum);
      return sum;
    };
    const taxEvent = (side, doc, p, sign = 1) => {
      const ev = { side, date: t.date, src: t.id, doc: doc.id, contactId: doc.contactId };
      for (const key of ['net', 'ieps', 'iva', 'isrRet', 'ivaRet', 'b16', 'b8', 'b0', 'bex', 'bno', 'iva16', 'iva8', 'ivaCred', 'cred16', 'cred8', 'total']) ev[key] = sign * (p[key] || 0);
      ev.credit = sign < 0;
      ev.dedShare = side === 'in' ? deductibleShare(doc) : 0;
      tax.push(ev);
    };
    const deductibleShare = (doc) => {
      let ok = 0; let all = 0;
      for (const l of doc.lines || []) {
        const v = Math.abs((l.x?.gross ?? (l.qty === '' || l.qty == null ? l.amount : l.qty * l.price)) || 0) - (l.disc || 0);
        const num = String(store.accounts.get(l.accountId)?.num || '');
        all += v;
        // Purchases of stock count when paid (RESICO and business income); fixed assets go through depreciation.
        if ((/^[567]/.test(num) || num.startsWith('115') || store.items.get(l.itemId)?.track) && !isNd(l.accountId)) ok += v;
      }
      return all ? ok / all : 0;
    };
    const stockIn = (itemId, qty, value) => { const s = stockOf(itemId); s.qty += qty; s.value += value; if (qty > 0) s.last = round(value / qty); moves.push({ d: t.date, item: itemId, qty, value, t: t.id, bal: s.qty, val: s.value }); };
    const stockOut = (itemId, qty) => {
      const s = stockOf(itemId);
      const value = s.qty > 0 && s.value > 0 ? (qty >= s.qty ? s.value + round((qty - s.qty) * s.last) : round((s.value * qty) / s.qty)) : round(qty * s.last);
      s.qty -= qty; s.value -= value;
      if (Math.abs(s.qty) < 1e-9) s.qty = 0;
      moves.push({ d: t.date, item: itemId, qty: -qty, value: -value, t: t.id, bal: s.qty, val: s.value });
      return value;
    };

    switch (t.type) {
      case 'invoice':
      case 'creditNote': {
        const s = t.type === 'invoice' ? 1 : -1;
        for (const l of t.lines || []) {
          const net = (l.x?.gross ?? (l.qty === '' || l.qty == null ? l.amount || 0 : round(l.qty * l.price))) - (l.disc || 0);
          const item = store.items.get(l.itemId);
          const byRate = l.iva === '0' ? 'sales0' : l.iva === 'ex' || l.iva === 'no' ? 'salesExempt' : 'sales';
          add(l.accountId || (s > 0 ? item?.incomeId || role(byRate) : role('salesReturns')), -s * home(net), l.desc);
          if (item?.track && Number(l.qty)) {
            if (s > 0) { const cost = stockOut(item.id, Number(l.qty)); add(role('cogs'), cost, item.name); add(role('inventory'), -cost, item.name); }
            else if (t.returns) { const st = stockOf(item.id); const u = st.qty > 0 ? st.value / st.qty : st.last; const cost = round(u * l.qty); stockIn(item.id, Number(l.qty), cost); add(role('cogs'), -cost, item.name); add(role('inventory'), cost, item.name); }
          }
        }
        add(role('isrRetCustomers'), s * home(c.isrRet), 'ISR retenido por el cliente');
        add(role('ivaRetCustomers'), s * home(c.ivaRet), 'IVA retenido por el cliente');
        if (s > 0) {
          add(role('ivaOutPending'), -home(c.iva), 'IVA trasladado');
          add(role('iepsOutPending'), -home(c.ieps), 'IEPS trasladado');
          add(role('ar'), rest(), t.num ? `Factura ${t.num}` : '');
        } else {
          // Against an unpaid invoice it cancels IVA not yet collected; the rest is a refund of IVA already collected.
          let pend = 0; let pendIeps = 0;
          const sum = apply('credit', (doc, p) => { pend += p.iva; pendIeps += p.ieps; });
          const share = portion(c, 0, sum);
          const left = home(c.iva) - home(share.iva);
          add(role('ivaOutPending'), home(share.iva), 'IVA de la nota de crédito');
          add(role('ivaOutPaid'), left, 'IVA devuelto al cliente');
          add(role('iepsOutPending'), home(share.ieps), 'IEPS de la nota de crédito');
          add(role('iepsOutPaid'), home(c.ieps) - home(share.ieps), 'IEPS devuelto al cliente');
          add(role('ar'), rest(), t.num ? `Nota de crédito ${t.num}` : '');
          if (c.total > sum) taxEvent('out', t, scaled(portion(c, sum, c.total - sum), k), -1);
        }
        break;
      }
      case 'payment': {
        let arHome = 0; let paidHome = 0;
        const sum = apply('payment', (doc, p, h, amount) => {
          arHome += h; paidHome += round(amount * (doc.tc && doc.tc !== 1 ? k : 1));
          add(role('ar'), -h, `Cobro de factura ${doc.num || ''}`);
          add(role('ivaOutPending'), p.iva, 'IVA cobrado'); add(role('ivaOutPaid'), -p.iva, 'IVA cobrado');
          add(role('iepsOutPending'), p.ieps, 'IEPS cobrado'); add(role('iepsOutPaid'), -p.ieps, 'IEPS cobrado');
          taxEvent('out', doc, p);
        });
        const extra = home((t.amount || 0) - sum);
        add(t.accountId, paidHome + extra);
        add(role('customerAdvance'), -extra, 'Anticipo por aplicar');
        const fx = paidHome - arHome;
        add(role(fx > 0 ? 'fxGain' : 'fxLoss'), -fx, 'Diferencia cambiaria');
        break;
      }
      case 'bill':
      case 'vendorCredit':
      case 'expense': {
        const s = t.type === 'vendorCredit' ? -1 : 1;
        for (const l of t.lines || []) {
          const item = store.items.get(l.itemId);
          const net = (l.x?.gross ?? (l.qty === '' || l.qty == null ? l.amount || 0 : round(l.qty * l.price))) - (l.disc || 0);
          const x = lineTaxes(l, net);
          const cost = net + x.ieps + (isNd(l.accountId) ? x.iva : 0);
          if (item?.track && Number(l.qty)) {
            if (s > 0) { stockIn(item.id, Number(l.qty), home(cost)); add(role('inventory'), home(cost), l.desc || item.name); }
            else { stockIn(item.id, -Number(l.qty), -home(cost)); add(role('inventory'), -home(cost), l.desc || item.name); }
          } else add(l.accountId, s * home(cost), l.desc);
        }
        add(role('isrRetPayable'), -s * home(c.isrRet), 'ISR retenido');
        add(role('ivaRetPayable'), -s * home(c.ivaRet), 'IVA retenido');
        if (t.type === 'expense') {
          add(role('ivaInPaid'), home(c.ivaCred), 'IVA acreditable');
          add(t.accountId, rest(), '', { e: t.employeeId || null });
          taxEvent('in', t, scaled(c, k));
        } else if (s > 0) {
          add(role('ivaInPending'), home(c.ivaCred), 'IVA por acreditar');
          add(role('ap'), rest(), t.num ? `Factura ${t.num}` : '');
        } else {
          const sum = apply('credit', () => {});
          const share = portion(c, 0, sum);
          add(role('ivaInPending'), -home(share.ivaCred), 'IVA de la nota de crédito');
          add(role('ivaInPaid'), -(home(c.ivaCred) - home(share.ivaCred)), 'IVA de la nota de crédito');
          add(role('ap'), rest(), t.num ? `Nota de crédito ${t.num}` : '');
          if (c.total > sum) taxEvent('in', t, scaled(portion(c, sum, c.total - sum), k), -1);
        }
        break;
      }
      case 'billPayment': {
        let apHome = 0; let paidHome = 0;
        const sum = apply('payment', (doc, p, h, amount) => {
          apHome += h; paidHome += round(amount * (doc.tc && doc.tc !== 1 ? k : 1));
          add(role('ap'), h, `Pago de factura ${doc.num || ''}`);
          add(role('ivaInPending'), -p.ivaCred, 'IVA pagado'); add(role('ivaInPaid'), p.ivaCred, 'IVA pagado');
          taxEvent('in', doc, p);
        });
        const extra = home((t.amount || 0) - sum);
        add(t.accountId, -(paidHome + extra));
        add(role('supplierAdvance'), extra, 'Anticipo por aplicar');
        const fx = paidHome - apHome;
        add(role(fx > 0 ? 'fxLoss' : 'fxGain'), fx, 'Diferencia cambiaria');
        break;
      }
      case 'transfer':
      case 'empMove':
        add(t.toId, t.amount, '', { e: t.employeeId || null });
        add(t.fromId, -t.amount, '', { e: t.employeeId || null });
        break;
      case 'journal':
        for (const l of t.lines || []) add(l.accountId, (l.debit || 0) - (l.credit || 0), l.memo, { c: l.contactId || t.contactId || null, uuid: l.uuid || null });
        break;
      case 'invAdj': {
        const qty = Number(t.qty) || 0;
        const value = qty > 0 ? round(qty * (t.cost || 0)) : stockOut(t.itemId, -qty);
        if (qty > 0) { stockIn(t.itemId, qty, value); add(role('inventory'), value); add(t.accountId, -value); } else { add(t.accountId, value); add(role('inventory'), -value); }
        break;
      }
      case 'payroll': {
        const S = (key) => (t.rows || []).reduce((s, r) => s + (r[key] || 0), 0);
        add(role('wages'), S('gross'), 'Sueldos del periodo');
        add(role('isrWages'), -S('isr'), 'ISR retenido a trabajadores');
        add(role('imssWages'), -S('imss'), 'Cuotas de los trabajadores');
        add(role('employees'), -S('other'), 'Otros descuentos');
        add(t.accountId || role('wagesPayable'), rest(), 'Neto pagado');
        add(role('imssExpense'), S('pImss'), 'Cuota patronal'); add(role('imssPayable'), -S('pImss'), 'Cuota patronal');
        add(role('sarExpense'), S('pSar'), 'Retiro, cesantía y vejez'); add(role('sarPayable'), -S('pSar'), 'Retiro, cesantía y vejez');
        add(role('infonavitExpense'), S('pInfonavit'), 'Aportación de vivienda'); add(role('infonavitPayable'), -S('pInfonavit'), 'Aportación de vivienda');
        break;
      }
      default:
    }
    byTxn.set(t.id, L);
    entries.push(...L);
  }

  const applied = (id) => (uses.get(id) || []).reduce((s, x) => s + x.amount, 0);
  return { entries, byTxn, uses, stock, moves, tax, calcOf, applied, usedBy: (id) => used.get(id) || 0 };

  function lineTaxes(l, net) {
    if (l.x) return { ieps: l.x.ieps || 0, iva: l.x.iva || 0 };
    const ieps = round((net * (l.ieps || 0)) / 100);
    return { ieps, iva: l.iva === '16' || l.iva === undefined ? round((net + ieps) * 0.16) : l.iva === '8' ? round((net + ieps) * 0.08) : 0 };
  }
}
const scaled = (p, k) => (k === 1 ? p : Object.fromEntries(Object.entries(p).map(([x, v]) => [x, typeof v === 'number' ? round(v * k) : v])));

/** Net movement per account over a range of dates. */
export function movement(books, from, to) {
  const m = new Map();
  for (const e of books.entries) {
    if (from && e.d < from) continue;
    if (to && e.d > to) break;
    const x = m.get(e.a) || { debit: 0, credit: 0 };
    if (e.v > 0) x.debit += e.v; else x.credit -= e.v;
    m.set(e.a, x);
  }
  return m;
}
export { HAS_LINES };
