/** The open company: records in memory, saved to the device's database a moment after each change. */
import { buildBooks } from './books.js';
import { calc, problems, TYPES, HAS_LINES, typeLabel } from './docs.js';
import { defaultAccounts } from './chart.js';
import { today, addDays, daysBetween } from './dates.js';
import { money } from './money.js';

export const COLLECTIONS = ['accounts', 'contacts', 'items', 'txns', 'bankLines', 'rules', 'recons', 'recurring', 'employees', 'cfdis', 'audit'];
let counter = 0;
export const newId = () => `${Date.now().toString(36)}${(counter++ % 1296).toString(36).padStart(2, '0')}${Math.random().toString(36).slice(2, 7)}`;

export const DEFAULTS = {
  company: { name: '', rfc: '', regimen: '601', cp: '', address: '', email: '', phone: '', curp: '', registroPatronal: '', zona: '' },
  serie: 'F', paymentTerms: 30, defaultBankId: null, pueIsPaid: true, closeDate: null, theme: 'system', favorites: ['resultados', 'balanza'],
  message: 'Gracias por su preferencia.', coef: 0, taxDone: {}, lossCarry: 0,
};

export class Store {
  constructor(db = null) {
    this.db = db;
    this.listeners = new Set();
    this.reset();
  }

  reset() {
    for (const c of COLLECTIONS) this[c] = new Map();
    this.settings = structuredClone(DEFAULTS);
    this.companyId = null;
    this.version = 0;
    this.cache = new Map();
    this.seq = 0;
    this.pending = new Map();
    this.quiet = 0;
  }

  get company() { return this.settings.company; }

  load(id, records) {
    this.reset();
    this.companyId = id;
    for (const [coll, rid, value] of records) {
      if (coll === 'settings') this.settings = { ...structuredClone(DEFAULTS), ...value, company: { ...DEFAULTS.company, ...value.company } };
      else if (this[coll]) this[coll].set(rid, value);
    }
    for (const t of this.txns.values()) this.seq = Math.max(this.seq, t.seq || 0);
    this.touch(false);
  }

  create(id, company, { bankName = 'Banco principal' } = {}) {
    this.reset();
    this.companyId = id;
    this.settings.company = { ...DEFAULTS.company, ...company };
    for (const a of defaultAccounts()) {
      const x = a.bank === 'bank' ? { ...a, name: bankName } : a;
      this.accounts.set(x.id, x);
      this.queue('accounts', x.id, x);
      if (a.bank === 'bank') this.settings.defaultBankId = a.id;
    }
    this.queue('settings', 'main', this.settings);
    this.touch(false);
  }

  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  touch(tell = true) {
    this.version++;
    this.cache.clear();
    if (tell && !this.quiet) for (const fn of this.listeners) fn();
  }
  /** Several changes that are shown, and saved, as one. */
  batch(fn) {
    this.quiet++;
    try { return fn(); } finally { this.quiet--; if (!this.quiet) this.touch(); }
  }
  memo(key, fn) { if (!this.cache.has(key)) this.cache.set(key, fn()); return this.cache.get(key); }
  queue(coll, id, value) { this.pending.set(`${coll}|${id}`, [coll, id, value]); this.db?.schedule(this); }

  put(coll, rec, note = null) {
    const r = { ...rec, id: rec.id || newId() };
    const old = this[coll].get(r.id);
    this[coll].set(r.id, r);
    this.queue(coll, r.id, r);
    if (note !== false && coll !== 'audit' && coll !== 'bankLines') this.log(old ? 'Cambio' : 'Alta', coll, r, note);
    this.touch();
    return r;
  }
  del(coll, id) {
    const old = this[coll].get(id);
    if (!old) return;
    this[coll].delete(id);
    this.queue(coll, id, null);
    if (coll !== 'bankLines') this.log('Baja', coll, old);
    this.touch();
  }
  log(action, coll, r, note) {
    const names = { accounts: 'Cuenta', contacts: 'Contacto', items: 'Producto', rules: 'Regla', recons: 'Conciliación', recurring: 'Recurrente', employees: 'Empleado', cfdis: 'CFDI' };
    const what = coll === 'txns' ? `${typeLabel(r.type)} ${r.num || ''}`.trim() : `${names[coll] || coll} ${r.name || ''}`.trim();
    const rec = { id: `${String(Date.now()).padStart(14, '0')}-${String(counter++).padStart(6, '0')}`, at: new Date().toISOString(), action, what: note ? `${what}: ${note}` : what, ref: coll === 'txns' ? r.id : null, amount: coll === 'txns' ? this.total(r) : null };
    this.audit.set(rec.id, rec);
    this.queue('audit', rec.id, rec);
    if (this.audit.size > 5000) { const first = this.audit.keys().next().value; this.audit.delete(first); this.queue('audit', first, null); }
  }
  saveSettings(patch) {
    this.settings = { ...this.settings, ...patch };
    this.queue('settings', 'main', this.settings);
    this.touch();
  }

  // ------------------------------------------------------------ accounts
  role(r) { return this.memo('roles', () => { const m = {}; for (const a of this.accounts.values()) if (a.role) m[a.role] = a.id; return m; })[r] || null; }
  account(id) { return this.accounts.get(id); }
  accountName(id) { const a = this.accounts.get(id); return a ? `${a.num} ${a.name}` : ''; }
  byNum(num) { return this.memo('nums', () => new Map([...this.accounts.values()].map((a) => [a.num, a]))).get(String(num)); }
  hasChildren(id) { return this.memo('parents', () => new Set([...this.accounts.values()].map((a) => a.parentId).filter(Boolean))).has(id); }
  accountList({ postable = false } = {}) {
    return this.memo(`accs${postable}`, () => [...this.accounts.values()].filter((a) => !postable || (a.active !== false && !this.hasChildren(a.id))).sort((a, b) => a.num.localeCompare(b.num, 'es', { numeric: true })));
  }
  banks() { return this.accountList({ postable: true }).filter((a) => a.bank); }
  level(a) { let n = 1; let x = a; while (x?.parentId && n < 9) { n++; x = this.accounts.get(x.parentId); } return n; }

  saveAccount(rec) {
    const num = String(rec.num || '').trim();
    if (!/^\d[\d.\-]*$/.test(num)) throw new Error('Escribe el número de cuenta, por ejemplo 102.01.002.');
    if (!String(rec.name || '').trim()) throw new Error('Escribe el nombre de la cuenta.');
    const same = this.byNum(num);
    if (same && same.id !== rec.id) throw new Error(`El número ${num} ya lo usa «${same.name}».`);
    if (rec.parentId && rec.parentId === rec.id) throw new Error('Una cuenta no puede depender de sí misma.');
    const p = this.accounts.get(rec.parentId);
    if (p && p.num[0] !== num[0]) throw new Error('La subcuenta debe empezar igual que su cuenta mayor.');
    if (p && !this.hasChildren(p.id) && this.books().entries.some((e) => e.a === p.id)) throw new Error(`«${p.name}» ya tiene movimientos. Elige otra cuenta mayor o cambia primero esos movimientos.`);
    if (p?.role && !this.hasChildren(p.id)) throw new Error(`«${p.name}» la usa el sistema para contabilizar. Crea la cuenta junto a ella, no dentro.`);
    return this.put('accounts', { active: true, ...rec, num, name: rec.name.trim(), sat: rec.sat || p?.sat || num.slice(0, 6) });
  }
  deleteAccount(id) {
    const a = this.accounts.get(id);
    if (a.role) throw new Error('El sistema usa esta cuenta para contabilizar. Puedes cambiarle el nombre, pero no borrarla.');
    if (this.hasChildren(id)) throw new Error('Primero borra o mueve sus subcuentas.');
    if (this.books().entries.some((e) => e.a === id)) throw new Error('La cuenta tiene movimientos. Puedes desactivarla en lugar de borrarla.');
    this.del('accounts', id);
  }

  // ------------------------------------------------------------ documents
  books() { return this.memo('books', () => buildBooks(this)); }
  calc(t) { return this.txns.get(t.id) === t ? this.books().calcOf(t) : calc(t, (id) => !!this.accounts.get(id)?.nd); }
  total(t) {
    if (HAS_LINES.includes(t.type)) return calc(t).total;
    if (t.type === 'journal') return (t.lines || []).reduce((s, l) => s + (l.debit || 0), 0);
    if (t.type === 'payroll') return (t.rows || []).reduce((s, r) => s + (r.net || 0), 0);
    if (t.type === 'invAdj') return Math.abs(Math.round((t.qty || 0) * (t.cost || 0)));
    return t.amount || 0;
  }
  open(t) {
    if (!t || t.void) return 0;
    if (t.type === 'invoice' || t.type === 'bill') return this.total(t) - this.books().applied(t.id);
    if (['creditNote', 'vendorCredit', 'payment', 'billPayment'].includes(t.type)) return this.total(t) - this.books().usedBy(t.id);
    return 0;
  }
  contactName(id) { return this.contacts.get(id)?.name || ''; }
  list(filter = () => true) { return [...this.txns.values()].filter(filter).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (b.seq || 0) - (a.seq || 0))); }

  status(t, now = today()) {
    if (t.void) return { code: 'void', label: t.cfdi?.status === 'cancelado' ? 'Cancelada' : 'Anulada', tone: '' };
    if (t.type === 'invoice' || t.type === 'bill') {
      const left = this.open(t);
      if (left <= 0) return { code: 'paid', label: 'Pagada', tone: 'positive' };
      const days = t.dueDate ? daysBetween(t.dueDate, now) : 0;
      if (days > 0) return { code: 'overdue', label: days === 1 ? 'Vencida ayer' : `Vencida ${days} días`, tone: 'negative' };
      if (left < this.total(t)) return { code: 'partial', label: 'Pago parcial', tone: 'info' };
      return { code: 'open', label: t.dueDate ? (days === 0 ? 'Vence hoy' : `Vence en ${-days} días`) : 'Por pagar', tone: 'warning' };
    }
    if (t.type === 'estimate') return { pending: { code: 'pending', label: 'Pendiente', tone: 'warning' }, accepted: { code: 'accepted', label: 'Aceptada', tone: 'positive' }, rejected: { code: 'rejected', label: 'Rechazada', tone: 'negative' }, converted: { code: 'converted', label: 'Facturada', tone: 'info' } }[t.status || 'pending'];
    if (t.type === 'purchaseOrder') return t.status === 'closed' ? { code: 'closed', label: 'Recibida', tone: '' } : { code: 'open', label: 'Abierta', tone: 'warning' };
    if (['creditNote', 'vendorCredit', 'payment', 'billPayment'].includes(t.type)) return this.open(t) > 0 ? { code: 'unapplied', label: 'Por aplicar', tone: 'warning' } : { code: 'done', label: 'Aplicado', tone: 'positive' };
    return { code: 'done', label: 'Registrado', tone: 'positive' };
  }

  nextNum(type) {
    const p = type === 'invoice' ? this.settings.serie || 'F' : TYPES[type]?.prefix;
    if (!p) return '';
    let max = 0;
    for (const t of this.txns.values()) if (t.type === type && t.num?.startsWith(`${p}-`)) max = Math.max(max, parseInt(t.num.slice(p.length + 1), 10) || 0);
    return `${p}-${String(max + 1).padStart(4, '0')}`;
  }
  nextPol(tipo, month) {
    let max = 0;
    for (const t of this.txns.values()) if (t.pol?.tipo === tipo && t.date?.slice(0, 7) === month) max = Math.max(max, t.pol.num || 0);
    return max + 1;
  }
  guard(date) {
    const c = this.settings.closeDate;
    if (c && date && date <= c) throw new Error(`Los libros están cerrados hasta el ${c.split('-').reverse().join('/')}. Cambia la fecha o abre el periodo en Ajustes.`);
  }

  save(rec, { note = null, force = false } = {}) {
    const old = rec.id ? this.txns.get(rec.id) : null;
    const t = { ...rec, id: rec.id || newId() };
    if (HAS_LINES.includes(t.type)) t.lines = (t.lines || []).filter((l) => l.itemId || l.amount || l.price || l.x);
    if (t.type === 'journal') t.lines = (t.lines || []).filter((l) => l.debit || l.credit || l.accountId);
    const errors = problems(t, this);
    if (errors.length) { const e = new Error(errors[0]); e.errors = errors; throw e; }
    if (!force) { this.guard(t.date); if (old) this.guard(old.date); }
    if (old && ['invoice', 'bill'].includes(t.type)) {
      const paid = this.books().applied(t.id);
      if (this.total(t) < paid) throw new Error(`Ya se aplicaron ${money(paid)} a este documento; el total no puede ser menor.`);
    }
    if (t.cfdi?.uuid && !t.cfdi.prueba) for (const x of this.txns.values()) if (x.id !== t.id && !x.void && x.cfdi?.uuid?.toUpperCase() === t.cfdi.uuid.toUpperCase()) throw new Error(`Ese folio fiscal ya está en ${typeLabel(x.type)} ${x.num || ''}.`);
    if (!t.seq) t.seq = ++this.seq;
    const tipo = t.type === 'journal' ? t.polTipo || 'D' : t.type === 'empMove' ? (this.accounts.get(t.toId)?.bank ? 'I' : 'E') : TYPES[t.type].pol;
    if (tipo && (!t.pol || t.pol.tipo !== tipo || old?.date?.slice(0, 7) !== t.date.slice(0, 7))) t.pol = { tipo, num: this.nextPol(tipo, t.date.slice(0, 7)) };
    return this.put('txns', t, note);
  }
  dependents(id) { return this.books().uses.get(id) || []; }
  remove(id) {
    const t = this.txns.get(id);
    if (!t) return;
    this.guard(t.date);
    if (t.cfdi?.uuid && t.cfdi.status !== 'cancelado' && !t.cfdi.prueba) throw new Error('Tiene un CFDI vigente. Cancélalo en lugar de borrarlo.');
    if (this.dependents(id).length) throw new Error('Tiene cobros, pagos o notas de crédito aplicados. Quítalos primero.');
    this.batch(() => {
      this.del('txns', id);
      for (const l of this.bankLines.values()) if (l.txnId === id) this.put('bankLines', { ...l, status: 'review', txnId: null });
      for (const c of this.cfdis.values()) if (c.txnId === id) this.put('cfdis', { ...c, txnId: null }, false);
    });
  }
  voidTxn(id, patch = {}) {
    const t = this.txns.get(id);
    this.guard(t.date);
    if (this.dependents(id).length) throw new Error('Tiene cobros, pagos o notas de crédito aplicados. Quítalos primero.');
    return this.put('txns', { ...t, ...patch, void: true }, 'anulado');
  }

  // ------------------------------------------------------------ balances
  balances(to = null) { return this.memo(`bal${to}`, () => { const m = new Map(); for (const e of this.books().entries) { if (to && e.d > to) break; m.set(e.a, (m.get(e.a) || 0) + e.v); } return m; }); }
  balance(id, to = null) { return this.balances(to).get(id) || 0; }
  contactBalances() {
    return this.memo('cbal', () => {
      const m = new Map();
      for (const t of this.txns.values()) {
        const s = { invoice: 1, bill: 1, creditNote: -1, payment: -1, vendorCredit: -1, billPayment: -1 }[t.type];
        if (s && !t.void) m.set(t.contactId, (m.get(t.contactId) || 0) + s * Math.round(this.open(t) * (t.tc || 1)));
      }
      return m;
    });
  }
  employeeBalances() { return this.memo('ebal', () => { const m = new Map(); const r = this.role('employees'); for (const e of this.books().entries) if (e.a === r && e.e) m.set(e.e, (m.get(e.e) || 0) + e.v); return m; }); }

  summary(now = today()) {
    return this.memo(`sum${now}`, () => {
      const s = { ar: 0, arLate: 0, arN: 0, arLateN: 0, ap: 0, apLate: 0, apN: 0, apLateN: 0, in30: 0, in30N: 0, out30: 0, out30N: 0 };
      const since = addDays(now, -30);
      for (const t of this.txns.values()) {
        if (t.void) continue;
        const k = t.tc || 1;
        if (t.type === 'invoice' || t.type === 'bill') {
          const left = Math.round(this.open(t) * k);
          if (left <= 0) continue;
          const p = t.type === 'invoice' ? 'ar' : 'ap';
          s[p] += left; s[`${p}N`]++;
          if (t.dueDate && t.dueDate < now) { s[`${p}Late`] += left; s[`${p}LateN`]++; }
        } else if (t.date >= since && t.date <= now) {
          if (t.type === 'payment') { s.in30 += Math.round(t.amount * k); s.in30N++; }
          if (t.type === 'billPayment' || t.type === 'expense') { s.out30 += Math.round(this.total(t) * k); s.out30N++; }
        }
      }
      return s;
    });
  }

  records() {
    const out = [['settings', 'main', this.settings]];
    for (const c of COLLECTIONS) for (const [id, v] of this[c]) out.push([c, id, v]);
    return out;
  }
  /** Things that would make the books or a SAT filing wrong. */
  check() {
    const out = [];
    const b = this.books();
    for (const [id, L] of b.byTxn) {
      const sum = L.reduce((s, x) => s + x.v, 0);
      if (sum) out.push({ tone: 'negative', text: `La póliza no cuadra por ${money(sum)}`, txnId: id });
      if (L.some((x) => !x.a || !this.accounts.has(x.a))) out.push({ tone: 'negative', text: 'Usa una cuenta que ya no existe', txnId: id });
    }
    const seen = new Map();
    for (const t of this.txns.values()) {
      if (t.void) continue;
      if (t.cfdi?.uuid) { const k = t.cfdi.uuid.toUpperCase(); if (seen.has(k)) out.push({ tone: 'warning', text: 'Folio fiscal repetido', txnId: t.id }); seen.set(k, t.id); }
      if (['bill', 'expense'].includes(t.type) && !t.cfdi?.uuid) out.push({ tone: 'warning', text: 'Compra sin CFDI: no sería deducible ni acreditable', txnId: t.id });
      if (t.cfdi?.prueba) out.push({ tone: 'info', text: 'Timbrado de prueba, sin validez fiscal', txnId: t.id });
    }
    for (const c of this.cfdis.values()) if (c.sat === 'cancelado' && c.txnId && !this.txns.get(c.txnId)?.void) out.push({ tone: 'negative', text: 'El CFDI está cancelado en el SAT pero sigue en los libros', txnId: c.txnId });
    for (const [id, s] of b.stock) if (s.qty < 0) out.push({ tone: 'warning', text: `Existencia negativa de ${this.items.get(id)?.name || 'un producto'} (${s.qty})` });
    return out;
  }
}
export const store = new Store();
