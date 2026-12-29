/** Bank statements: reading them, and finding what each line is. */
import { parseCsv, findColumns } from './tables.js';
import { parseDate, daysBetween } from './dates.js';
import { parseMoney } from './money.js';

export const BANK_FIELDS = { date: /^(fecha|dia|date|f\. ?oper)/, desc: /(descrip|concepto|detalle|movimiento|referencia ampliada|leyenda|description)/, out: /(cargo|retiro|debito|salida|withdraw)/, in: /(abono|deposito|credito|entrada|deposit)/, amount: /(importe|monto|cantidad|amount)/, ref: /(referencia|folio|autoriza|no\. ?ref)/, balance: /(saldo|balance)/ };

export function readOfx(text) {
  const tag = (s, n) => new RegExp(`<${n}>([^<\\r\\n]*)`, 'i').exec(s)?.[1].trim() || '';
  const lines = text.split(/<STMTTRN>/i).slice(1).map((b) => ({ date: parseDate(tag(b, 'DTPOSTED')), amount: parseMoney(tag(b, 'TRNAMT')), desc: [tag(b, 'NAME'), tag(b, 'MEMO')].filter((v, i, a) => v && a.indexOf(v) === i).join(' '), ref: tag(b, 'FITID') }));
  return { lines: lines.filter((l) => l.date && l.amount), balance: parseMoney(tag(text, 'BALAMT')) };
}
export function readStatement(rows, cols, start) {
  const lines = []; let skipped = 0; let balance = null;
  for (const r of rows.slice(start + 1)) {
    const date = parseDate(r[cols.date]);
    const val = (k) => (cols[k] === undefined || cols[k] < 0 ? null : parseMoney(r[cols[k]]));
    const amount = val('in') || val('out') ? Math.abs(val('in') || 0) - Math.abs(val('out') || 0) : val('amount');
    if (!date || !amount) { skipped++; continue; }
    if (val('balance') !== null) balance = val('balance');
    lines.push({ date, amount, desc: r[cols.desc] || '', ref: cols.ref >= 0 ? r[cols.ref] || '' : '' });
  }
  return { lines, skipped, balance };
}
export { parseCsv, findColumns };

/** Keeps out lines already loaded; two equal lines in the same file are both kept. */
export function onlyNew(lines, accountId, store) {
  const key = (l) => `${l.date}|${l.amount}|${l.desc.toLowerCase().replace(/\s+/g, ' ')}|${l.ref || ''}`;
  const have = new Map();
  for (const l of store.bankLines.values()) if (l.accountId === accountId) have.set(key(l), (have.get(key(l)) || 0) + 1);
  return lines.filter((l) => { const n = have.get(key(l)) || 0; if (n) have.set(key(l), n - 1); return !n; });
}

/** Documents that could be this bank line: already in the books, or still unpaid for that amount. */
export function matches(line, store) {
  const taken = store.memo('taken', () => new Set([...store.bankLines.values()].filter((l) => l.txnId).map((l) => l.txnId)));
  const b = store.books(); const out = [];
  for (const t of store.txns.values()) {
    if (t.void || taken.has(t.id)) continue;
    const gap = Math.abs(daysBetween(t.date, line.date));
    const hit = gap <= 10 && (b.byTxn.get(t.id) || []).filter((e) => e.a === line.accountId).reduce((s, e) => s + e.v, 0) === line.amount;
    if (hit) out.push({ kind: 'booked', t, gap });
    else if (t.type === (line.amount > 0 ? 'invoice' : 'bill') && t.date <= line.date && Math.round(store.open(t) * (t.tc || 1)) === Math.abs(line.amount) && (!t.moneda || t.moneda === 'MXN')) out.push({ kind: 'open', t, gap: 20 + Math.min(300, gap) });
  }
  return out.sort((x, y) => x.gap - y.gap).slice(0, 8);
}
export function ruleFor(line, store) {
  return store.memo('bankRules', () => [...store.rules.values()].filter((r) => r.scope !== 'cfdi' && r.active !== false).sort((a, b) => (a.order || 0) - (b.order || 0)))
    .find((r) => (!r.dir || r.dir === (line.amount > 0 ? 'in' : 'out')) && r.text && line.desc.toLowerCase().includes(r.text.toLowerCase())) || null;
}
/** What the same description was recorded as last time. */
export function fromHistory(line, store) {
  const words = (s) => s.toLowerCase().replace(/[\d*#/.-]+/g, ' ').trim().split(/\s+/).slice(0, 3).join(' ');
  const w = words(line.desc);
  if (w.length < 4) return null;
  for (const l of [...store.bankLines.values()].reverse()) {
    if (l.id === line.id || !l.txnId || Math.sign(l.amount) !== Math.sign(line.amount) || words(l.desc) !== w) continue;
    const t = store.txns.get(l.txnId);
    const a = t?.type === 'expense' ? t.lines[0]?.accountId : t?.type === 'journal' ? t.lines.find((x) => x.accountId !== line.accountId)?.accountId : null;
    if (a) return { accountId: a, contactId: t.contactId || null };
  }
  return null;
}
/** Records a line as money in or out against an account. Purchases with IVA become an expense with its tax separated. */
export function recordLine(line, { accountId, contactId = null, memo = '', iva = 'no' }, store) {
  if (!accountId) throw new Error('Elige la cuenta.');
  const abs = Math.abs(line.amount); const text = memo || line.desc;
  return store.batch(() => {
    let t;
    const a = store.accounts.get(accountId);
    if (line.amount < 0 && /^[56]|^70|^1[15]/.test(a.num)) {
      const rate = iva === '16' ? 0.16 : iva === '8' ? 0.08 : 0; const net = Math.round(abs / (1 + rate));
      t = store.save({ type: 'expense', date: line.date, contactId, accountId: line.accountId, formaPago: '03', memo: text, lines: [{ desc: text, qty: '', price: 0, amount: net, iva, accountId, ...(rate ? { x: { gross: net, iva: abs - net } } : {}) }] });
    } else if (a.bank) t = store.save({ type: 'transfer', date: line.date, fromId: line.amount < 0 ? line.accountId : accountId, toId: line.amount < 0 ? accountId : line.accountId, amount: abs, memo: text });
    else t = store.save({ type: 'journal', polTipo: line.amount > 0 ? 'I' : 'E', date: line.date, contactId, memo: text, lines: [{ accountId: line.accountId, debit: line.amount > 0 ? abs : 0, credit: line.amount < 0 ? abs : 0, memo: text }, { accountId, debit: line.amount < 0 ? abs : 0, credit: line.amount > 0 ? abs : 0, memo: text }] });
    store.put('bankLines', { ...line, status: 'added', txnId: t.id, matched: false });
    return t;
  });
}
export function matchLine(line, m, store) {
  return store.batch(() => {
    let { t } = m;
    if (m.kind === 'open') t = store.save({ type: line.amount > 0 ? 'payment' : 'billPayment', date: line.date, num: line.amount > 0 ? store.nextNum('payment') : '', contactId: t.contactId, amount: Math.abs(line.amount), accountId: line.accountId, formaPago: '03', ref: line.ref || '', memo: line.desc, apps: [{ id: t.id, amount: Math.abs(line.amount) }] });
    store.put('bankLines', { ...line, status: 'added', txnId: t.id, matched: m.kind === 'booked' });
    return t;
  });
}
export function undoLine(line, store) {
  store.batch(() => {
    if (line.txnId && !line.matched && store.txns.has(line.txnId)) store.remove(line.txnId);
    store.put('bankLines', { ...store.bankLines.get(line.id), status: 'review', txnId: null, matched: false });
  });
}
