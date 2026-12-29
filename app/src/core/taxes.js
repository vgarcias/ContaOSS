/** IVA, DIOT and ISR worked out from what was really collected and paid. */
import { round } from './money.js';
import { isResult } from './chart.js';
import { DIOT_VALID, RFC_PUBLICO, isCompanyRfc } from './sat.js';
import { monthEnd, yearStart, addDays } from './dates.js';

/** Monthly ISR table for individuals and wages: [from, fixed amount, rate], in pesos. */
export const TARIFF = {
  2023: [[0.01, 0, 1.92], [746.05, 14.32, 6.4], [6332.06, 371.83, 10.88], [11128.02, 893.63, 16], [12935.83, 1182.88, 17.92], [15487.72, 1640.18, 21.36], [31236.5, 5004.12, 23.52], [49233.01, 9236.89, 30], [93993.91, 22665.17, 32], [125325.21, 32691.18, 34], [375975.62, 117912.32, 35]],
  2026: [[0.01, 0, 1.92], [844.6, 16.22, 6.4], [7168.52, 420.95, 10.88], [12598.03, 1011.68, 16], [14644.65, 1339.14, 17.92], [17533.65, 1856.84, 21.36], [35362.84, 5665.16, 23.52], [55736.69, 10457.09, 30], [106410.51, 25659.23, 32], [141880.67, 37009.69, 34], [425642, 133488.54, 35]],
};
export const LAST_VERIFIED_YEAR = 2026;
export const tariffFor = (year) => TARIFF[year >= 2026 ? 2026 : 2023];
/** ISR on a base in centavos, with the monthly table stretched to `months` (a fraction for shorter pay periods). */
export function isrTariff(base, year, months = 1) {
  if (base <= 0) return 0;
  const b = base / 100;
  const row = [...tariffFor(year)].reverse().find((r) => b >= (r[0] - 0.01) * months + 0.01 - 1e-9) || tariffFor(year)[0];
  return round((row[1] * months + ((b - (row[0] - 0.01) * months) * row[2]) / 100) * 100);
}
/** RESICO for individuals: a flat rate over everything collected. Limits in pesos. */
const RESICO_M = [[25000, 1], [50000, 1.1], [83333.33, 1.5], [208333.33, 2], [Infinity, 2.5]];
const RESICO_A = [[300000, 1], [600000, 1.1], [1000000, 1.5], [2500000, 2], [Infinity, 2.5]];
export const resicoRate = (income, annual = false) => (annual ? RESICO_A : RESICO_M).find(([top]) => income / 100 <= top)[1];
export const resicoTax = (income, annual = false) => round((income * resicoRate(income, annual)) / 100);

const events = (store, from, to) => store.books().tax.filter((e) => e.date >= from && e.date <= to);
const sum = (list, key) => list.reduce((s, e) => s + e[key], 0);

export function ivaOf(store, month) {
  const from = `${month}-01`; const to = monthEnd(from);
  const ev = events(store, from, to); const out = ev.filter((e) => e.side === 'out'); const inn = ev.filter((e) => e.side === 'in');
  const r = {
    base16: sum(out, 'b16'), base8: sum(out, 'b8'), base0: sum(out, 'b0'), exempt: sum(out, 'bex') + sum(out, 'bno'), charged: sum(out, 'iva'), withheldByCustomers: sum(out, 'ivaRet'),
    paidBase: sum(inn, 'b16') + sum(inn, 'b8'), credit: sum(inn, 'ivaCred'), withheldToPay: sum(inn, 'ivaRet'), isrWithheld: sum(inn, 'isrRet'), out, in: inn,
  };
  // With exempt sales only part of the IVA paid can be credited (art. 5 LIVA).
  const taxed = r.base16 + r.base8 + r.base0; const all = taxed + sum(out, 'bex');
  r.factor = all > 0 ? taxed / all : 1;
  r.creditable = round(r.credit * Math.min(1, Math.max(0, r.factor)));
  // IVA withheld from suppliers is credited the month after it is paid over.
  const prev = addDays(from, -1); const pf = `${prev.slice(0, 7)}-01`;
  r.withheldPrev = sum(events(store, pf, prev).filter((e) => e.side === 'in'), 'ivaRet');
  r.net = r.charged - r.withheldByCustomers - r.creditable;
  return r;
}
/** Runs the months of a year in order so a balance in favour is carried to the next one. */
export function ivaYear(store, year, upTo = 12) {
  let favour = Math.round(store.settings.ivaFavour?.[year] || 0);
  return Array.from({ length: upTo }, (_, i) => {
    const month = `${year}-${String(i + 1).padStart(2, '0')}`; const r = ivaOf(store, month);
    r.month = month; r.favourBefore = favour;
    if (r.net > 0) { r.used = Math.min(favour, r.net); r.toPay = r.net - r.used; favour -= r.used; } else { r.used = 0; r.toPay = 0; favour -= r.net; }
    r.favourAfter = favour;
    return r;
  });
}

/** Whole pesos the way the DIOT guide asks: up to 50 centavos goes down, from 51 goes up. */
export const diotPesos = (c) => (c < 0 ? -diotPesos(-c) : Math.floor((c + 49) / 100));

export function diotRows(store, month) {
  const from = `${month}-01`; const to = monthEnd(from);
  const groups = new Map(); const warnings = [];
  const zone = store.company.zona === 'sur' ? 'sur' : 'norte';
  const { factor } = ivaOf(store, month);
  for (const e of events(store, from, to).filter((q) => q.side === 'in')) {
    const c = store.contacts.get(e.contactId);
    if (!c) { warnings.push(`Un gasto de ${e.date} no tiene proveedor y no entra en la DIOT.`); continue; }
    const tercero = c.diotTercero || (c.rfc === 'XEXX010101000' ? '05' : '04');
    const op = tercero === '15' ? '87' : DIOT_VALID[tercero].includes(c.diotOp) ? c.diotOp : '85';
    const key = `${tercero}|${op}|${tercero === '15' ? RFC_PUBLICO : c.rfc || c.id}`;
    let g = groups.get(key);
    if (!g) groups.set(key, g = { tercero, op, contact: c, name: tercero === '15' ? 'Proveedor global' : c.name, rfc: tercero === '15' ? RFC_PUBLICO : c.rfc, zone, v16: 0, d16: 0, v8: 0, d8: 0, zero: 0, exempt: 0, none: 0, cred16: 0, cred8: 0, iva16: 0, iva8: 0, ret: 0, dIva: 0, factor });
    if (e.credit) { g.d16 -= e.b16; g.d8 -= e.b8; g.dIva -= e.iva; } else { g.v16 += e.b16; g.v8 += e.b8; }
    g.zero += e.b0; g.exempt += e.bex; g.none += e.bno; g.cred16 += e.cred16; g.cred8 += e.cred8; g.iva16 += e.iva16; g.iva8 += e.iva8; g.ret += e.ivaRet;
  }
  const rows = [...groups.values()].sort((a, b) => a.name.localeCompare(b.name, 'es'));
  for (const g of rows) {
    if (g.tercero === '04' && !g.rfc) warnings.push(`${g.name}: falta el RFC.`);
    if (g.tercero === '05' && (!g.contact.taxId || !g.contact.pais)) warnings.push(`${g.name}: falta el número de identificación fiscal o el país.`);
    if (g.d16 > g.v16 || g.d8 > g.v8) warnings.push(`${g.name}: las notas de crédito superan lo pagado en el mes; revísalo antes de presentar.`);
  }
  return { rows, warnings: [...new Set(warnings)] };
}
const clean = (s) => String(s || '').toUpperCase().normalize('NFD').replace(/(?!\u0303)[\u0300-\u036f]/g, '').normalize('NFC').replace(/[^A-Z0-9Ñ&,.\- ]/g, ' ').replace(/\s+/g, ' ').trim();

/** One line of the 54-field file (2025 onwards). Position n of the guide is index n-1. */
export function diotLine54(g, year) {
  const f = Array(54).fill('');
  const put = (n, c) => { const v = diotPesos(c); if (v > 0) f[n - 1] = String(v); };
  f[0] = g.tercero; f[1] = g.op; f[2] = g.tercero === '05' && g.rfc === 'XEXX010101000' ? '' : clean(g.rfc).replace(/ /g, '');
  if (g.tercero === '05') { f[3] = clean(g.contact.taxId).replace(/ /g, ''); f[4] = clean(g.contact.name); f[5] = clean(g.contact.pais) || 'ZZZ'; if (f[5] === 'ZZZ') f[6] = clean(g.contact.jurisdiccion || 'OTRO'); }
  const foreign = g.tercero === '05';
  const at16 = foreign ? (g.contact.diotTangible ? 14 : 16) : 12;
  const at8 = g.zone === 'sur' ? 10 : 8;
  const credit = (valueAt, creditAt, noCreditAt, value, disc, cred, rate) => {
    put(valueAt, value); put(valueAt + 1, disc);
    const cap = Math.round(Math.max(0, diotPesos(value) - diotPesos(disc)) * rate);
    const total = Math.min(cap, diotPesos(cred));
    if (total <= 0) return;
    if (g.factor >= 1) f[creditAt - 1] = String(total);
    else { const yes = Math.floor(total * Math.max(0, g.factor)); if (yes) f[creditAt] = String(yes); if (total - yes && yes) f[noCreditAt - 1] = String(total - yes); }
  };
  credit(at16, at16 + 10, { 12: 36, 14: 40, 16: 44 }[at16], g.v16, g.d16, g.cred16, 0.16);
  if (!foreign) credit(at8, at8 + 10, { 8: 28, 10: 32 }[at8], g.v8, g.d8, g.cred8, 0.08);
  put(48, g.ret); put(foreign ? 49 : 50, g.exempt); put(51, g.zero); put(52, g.none);
  f[53] = '01';
  void year;
  return f.join('|');
}
/** One line of the 23-field file, for 2024 and earlier periods. */
export function diotLine23(g) {
  const f = Array(23).fill(''); const put = (n, c) => { const v = diotPesos(c); if (v > 0) f[n - 1] = String(v); };
  f[0] = g.tercero; f[1] = g.tercero === '15' ? '87' : ['03', '06', '85'].includes(g.op) ? g.op : '85'; f[2] = clean(g.rfc).replace(/ /g, '');
  const foreign = g.tercero === '05';
  if (foreign) { f[2] = g.rfc === 'XEXX010101000' ? '' : f[2]; f[3] = clean(g.contact.taxId).replace(/ /g, ''); f[4] = clean(g.contact.name); f[5] = clean(g.contact.pais) || 'ZZZ'; }
  put(foreign ? 16 : 8, g.v16); put(foreign ? 17 : 9, g.iva16 - g.cred16);
  if (!foreign) { put(g.zone === 'sur' ? 14 : 12, g.v8); put(g.zone === 'sur' ? 15 : 13, g.iva8 - g.cred8); }
  put(foreign ? 18 : 19, g.exempt); put(20, g.zero); put(21, g.none); put(22, g.ret); put(23, g.dIva);
  return f.join('|');
}
export function diotFile(store, month) {
  const { rows } = diotRows(store, month); const year = +month.slice(0, 4);
  return rows.map((g) => (year >= 2025 ? diotLine54(g, year) : diotLine23(g))).join('\r\n');
}

/** Income billed so far this year (accrual), for the general regime's advance payments. */
function result(store, from, to) {
  let income = 0; let cost = 0;
  for (const e of store.books().entries) {
    if (e.d < from) continue; if (e.d > to) break;
    const num = store.accounts.get(e.a)?.num || '';
    if (!isResult(num)) continue;
    if (num[0] === '4' || /^70[24]/.test(num)) income -= e.v; else if (!num.startsWith('611') && !store.accounts.get(e.a).nd) cost += e.v;
  }
  return { income, cost };
}
/** Wages and employer contributions paid count as deductions on a cash basis too. */
function cashDeductions(store, from, to) {
  let v = 0;
  for (const e of events(store, from, to)) if (e.side === 'in') v += round((e.net + e.ieps) * e.dedShare);
  for (const t of store.txns.values()) {
    if (t.void || t.date < from || t.date > to) continue;
    if (t.type === 'payroll') v += (t.rows || []).reduce((s, r) => s + r.gross + r.pImss + r.pSar + r.pInfonavit, 0);
    if (t.type === 'journal') for (const l of t.lines) { const a = store.accounts.get(l.accountId); if (a && /^(6|701)/.test(a.num) && !a.num.startsWith('611') && !a.nd) v += (l.debit || 0) - (l.credit || 0); }
  }
  return v;
}

export const REGIME_KIND = (co) => (co.regimen === '626' ? (isCompanyRfc(co.rfc) ? 'resicoPM' : 'resicoPF') : co.regimen === '612' ? 'pf' : co.regimen === '606' ? 'pf' : 'pm');

/** The ISR advance payment of a month, with every step of the sum so it can be checked. */
export function isrMonth(store, month) {
  const co = store.company; const kind = REGIME_KIND(co); const from = `${month}-01`; const to = monthEnd(from); const y0 = yearStart(from); const year = +month.slice(0, 4); const n = +month.slice(5, 7);
  const done = store.settings.taxDone || {};
  let paidBefore = 0;
  for (let i = 1; i < n; i++) paidBefore += done[`isr-${year}-${String(i).padStart(2, '0')}`]?.amount || 0;
  const cash = events(store, y0, to).filter((e) => e.side === 'out');
  if (kind === 'resicoPF') {
    const m = events(store, from, to).filter((e) => e.side === 'out');
    const income = sum(m, 'net'); const ret = sum(m, 'isrRet'); const tax = resicoTax(Math.max(0, income));
    return { kind, title: 'RESICO persona física', steps: [['Ingresos cobrados del mes, sin IVA', income], [`Tasa ${resicoRate(Math.max(0, income))}%`, tax], ['ISR que te retuvieron empresas (1.25%)', -ret]], toPay: Math.max(0, tax - ret), base: income };
  }
  if (kind === 'resicoPM') {
    const income = sum(cash, 'net'); const ded = cashDeductions(store, y0, to); const base = Math.max(0, income - ded - (store.settings.lossCarry || 0)); const tax = round(base * 0.3); const ret = sum(cash, 'isrRet');
    return { kind, title: 'RESICO persona moral', steps: [['Ingresos cobrados en el año', income], ['Deducciones pagadas en el año', -ded], ['Pérdidas de años anteriores', -(store.settings.lossCarry || 0)], ['Utilidad fiscal', base], ['ISR 30%', tax], ['Pagos provisionales anteriores', -paidBefore], ['ISR retenido', -ret]], toPay: Math.max(0, tax - paidBefore - ret), base };
  }
  if (kind === 'pf') {
    const income = sum(cash, 'net'); const ded = cashDeductions(store, y0, to); const base = Math.max(0, income - ded - (store.settings.lossCarry || 0)); const tax = isrTariff(base, year, n); const ret = sum(cash, 'isrRet');
    return { kind, title: 'Persona física: actividad empresarial, profesional o arrendamiento', steps: [['Ingresos cobrados en el año', income], ['Deducciones pagadas en el año', -ded], ['Pérdidas de años anteriores', -(store.settings.lossCarry || 0)], ['Base del pago provisional', base], [`ISR según la tarifa acumulada a ${n} ${n === 1 ? 'mes' : 'meses'}`, tax], ['Pagos provisionales anteriores', -paidBefore], ['ISR retenido por clientes', -ret]], toPay: Math.max(0, tax - paidBefore - ret), base };
  }
  const { income } = result(store, y0, to); const coef = Number(store.settings.coef || 0); const profit = round(income * coef); const base = Math.max(0, profit - (store.settings.lossCarry || 0)); const tax = round(base * 0.3); const ret = sum(cash, 'isrRet');
  return { kind, title: 'Régimen general de personas morales', needsCoef: !coef, steps: [['Ingresos nominales del año', income], [`Coeficiente de utilidad ${coef || 'sin capturar'}`, profit], ['Pérdidas de años anteriores', -(store.settings.lossCarry || 0)], ['Base del pago provisional', base], ['ISR 30%', tax], ['Pagos provisionales anteriores', -paidBefore], ['ISR retenido', -ret]], toPay: Math.max(0, tax - paidBefore - ret), base };
}

export function isrYear(store, year) {
  const kind = REGIME_KIND(store.company); const from = `${year}-01-01`; const to = `${year}-12-31`;
  let paid = 0; for (let i = 1; i <= 12; i++) paid += store.settings.taxDone?.[`isr-${year}-${String(i).padStart(2, '0')}`]?.amount || 0;
  const cash = events(store, from, to).filter((e) => e.side === 'out'); const ret = sum(cash, 'isrRet'); const loss = store.settings.lossCarry || 0;
  let steps; let tax;
  if (kind === 'resicoPF') { const inc = sum(cash, 'net'); tax = resicoTax(Math.max(0, inc), true); steps = [['Ingresos cobrados en el año', inc], [`Tasa anual ${resicoRate(Math.max(0, inc), true)}%`, tax]]; } else {
    const acc = result(store, from, to); const onCash = kind !== 'pm'; const inc = onCash ? sum(cash, 'net') : acc.income; const ded = onCash ? cashDeductions(store, from, to) : acc.cost; const base = Math.max(0, inc - ded - loss);
    tax = kind === 'pf' ? isrTariff(base, year, 12) : round(base * 0.3);
    steps = [[onCash ? 'Ingresos cobrados' : 'Ingresos acumulables', inc], ['Deducciones autorizadas', -ded], ['Pérdidas de años anteriores', -loss], [inc - ded < 0 ? 'Pérdida fiscal del año' : 'Resultado fiscal', inc - ded < 0 ? inc - ded : base], [kind === 'pf' ? 'ISR según la tarifa anual' : 'ISR 30%', tax]];
  }
  steps.push(['Pagos provisionales del año', -paid], ['ISR retenido', -ret]);
  const net = tax - paid - ret;
  return { kind, steps, net, tax };
}

const pesos = (c) => Math.round(c / 100) * 100;
/** What a month owes for IVA, ISR and amounts withheld, in whole pesos as the SAT's form asks. */
export function monthDue(store, month) {
  const year = +month.slice(0, 4); const iva = ivaYear(store, year, +month.slice(5, 7)).at(-1); const isr = isrMonth(store, month); const from = `${month}-01`; const to = monthEnd(from);
  const wages = [...store.txns.values()].filter((t) => t.type === 'payroll' && !t.void && t.date >= from && t.date <= to).reduce((s, t) => s + t.rows.reduce((n, r) => n + r.isr, 0), 0);
  return { iva, isr, wages, rows: [['iva', 'IVA', pesos(iva.toPay)], ['isr', 'ISR propio', pesos(isr.toPay)], ['retIsr', 'ISR retenido a proveedores', pesos(iva.isrWithheld)], ['retIva', 'IVA retenido a proveedores', pesos(iva.withheldToPay)], ['wages', 'ISR retenido por sueldos', pesos(wages)]] };
}
/** The entry that settles a month's taxes against the bank. */
export function taxEntry(store, month, date, bankId) {
  const { iva, isr, wages, rows } = monthDue(store, month); const lines = [];
  const add = (role, v, memo) => { if (v) lines.push({ accountId: role === 'bank' ? bankId : store.role(role), debit: v > 0 ? v : 0, credit: v < 0 ? -v : 0, memo }); };
  add('ivaOutPaid', iva.charged, 'IVA cobrado del mes'); add('ivaInPaid', -iva.credit, 'IVA acreditable del mes'); add('otherExpense', iva.credit - iva.creditable, 'IVA no acreditable por ventas exentas');
  add('ivaRetCustomers', -iva.withheldByCustomers - iva.used, 'IVA retenido y saldo a favor aplicado'); if (iva.net < 0) add('ivaRetCustomers', -iva.net, 'Saldo a favor de IVA');
  add('isrProvisional', isr.toPay, 'Pago provisional de ISR'); add('isrRetPayable', iva.isrWithheld, 'ISR retenido a proveedores'); add('ivaRetPayable', iva.withheldToPay, 'IVA retenido a proveedores'); add('isrWages', wages, 'ISR retenido por sueldos');
  const paid = rows.reduce((s, r) => s + r[2], 0); add('bank', -paid, 'Pago al SAT');
  const off = lines.reduce((s, l) => s + l.debit - l.credit, 0); add('otherExpense', -off, 'Redondeo a pesos');
  return { type: 'journal', polTipo: 'E', date, memo: `Impuestos de ${month.slice(5, 7)}/${month.slice(0, 4)}`, lines };
}
