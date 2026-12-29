import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { Store } from '../src/core/store.js';
import { parseMoney, inWords } from '../src/core/money.js';
import { parseDate } from '../src/core/dates.js';
import { TARIFF, isrTariff, ivaOf, diotRows, diotLine54, diotLine23, diotPesos, isrMonth, resicoTax } from '../src/core/taxes.js';
import { REPORTS, reportById } from '../src/core/reports.js';
import { trialBalance, catalogXml, balanceXml, policiesXml } from '../src/core/econta.js';
import { cfdiXml, payslipXml, cartaPorteId } from '../src/core/cfdi.js';
import { readCfdi, importFiles, postCfdi, inPostingOrder } from '../src/core/inbox.js';
import { fillSample, SAMPLE_COMPANY } from '../src/core/sample.js';
import { rfcDigitOk, rfcProblem } from '../src/core/sat.js';
import { parseXml } from '../src/core/xml.js';
import { readZip, writeZip } from '../src/core/zip.js';
import { payRow } from '../src/core/payroll.js';
import { matches, matchLine, recordLine, undoLine } from '../src/core/banking.js';
import { defaultAccounts } from '../src/core/chart.js';
import { monthDue, taxEntry } from '../src/core/taxes.js';
import { runRecurring, nextDate } from '../src/core/recurring.js';
import { readPolicies, readContacts, POL_TEMPLATE, CON_TEMPLATE } from '../src/core/imports.js';

const fresh = (over = {}) => { const s = new Store(); s.create('t', { ...SAMPLE_COMPANY, ...over }); return s; };
const id = (s, n) => s.byNum(n).id;
const bal = (s, n) => s.balance(id(s, n));
const contact = (s, kind, o = {}) => s.put('contacts', { kind, name: 'Xenon Industrial Articles', rfc: 'XIA190128J61', regimen: '601', cp: '76343', terms: 30, diotOp: '02', diotTercero: '04', ...o });
const line = (price, o = {}) => ({ desc: 'Servicio', qty: 1, price, iva: '16', clave: '80101500', unidad: 'E48', ...o });
const balanced = (s) => { for (const [k, L] of s.books().byTxn) assert.equal(L.reduce((x, e) => x + e.v, 0), 0, s.txns.get(k).type); };

test('money and dates as people type them', () => {
  assert.equal(parseMoney('$1,234.50'), 123450); assert.equal(parseMoney('(20)'), -2000); assert.equal(parseMoney('100*1.16'), 11600); assert.equal(parseMoney('abc'), null);
  assert.equal(parseDate('5/3/2026'), '2026-03-05'); assert.equal(parseDate('05 mar 26'), '2026-03-05'); assert.equal(parseDate('31/02/2026'), null);
  assert.equal(inWords(123450), 'MIL DOSCIENTOS TREINTA Y CUATRO PESOS 50/100 M.N.'); assert.equal(inWords(100000000), 'UN MILLÓN DE PESOS 00/100 M.N.');
});
test('RFC check digit accepts the SAT test RFCs', () => { for (const r of ['EKU9003173C9', 'XIA190128J61', 'URE180429TM6', 'CACX7605101P8', 'FUNK671228PH6']) { assert.equal(rfcProblem(r), ''); assert.ok(rfcDigitOk(r), r); } assert.ok(!rfcDigitOk('EKU9003173C8')); });

test('ISR tables are continuous: each fixed amount is the tax at the end of the previous row', () => {
  for (const t of Object.values(TARIFF)) for (let i = 1; i < t.length; i++) { const [a, f, r] = t[i - 1]; const top = t[i][0] - 0.01; assert.ok(Math.abs(f + ((top - a + 0.01) * r) / 100 - t[i][1]) < 0.02, `row ${i}: ${f + ((top - a + 0.01) * r) / 100} vs ${t[i][1]}`); }
  assert.equal(isrTariff(1000000, 2026), Math.round((420.95 + (10000 - 7168.51) * 0.1088) * 100));
  assert.equal(resicoTax(4000000), 44000);
});

test('IVA moves from pending to collected only when the money arrives', () => {
  const s = fresh(); const c = contact(s, 'customer');
  const f = s.save({ type: 'invoice', date: '2026-03-10', num: 'F-1', contactId: c.id, lines: [line(100000)] });
  assert.equal(bal(s, '105.01'), 116000); assert.equal(bal(s, '209.01'), -16000); assert.equal(ivaOf(s, '2026-03').charged, 0);
  s.save({ type: 'payment', date: '2026-04-02', contactId: c.id, amount: 33333, accountId: id(s, '102.01'), apps: [{ id: f.id, amount: 33333 }] });
  s.save({ type: 'payment', date: '2026-05-02', contactId: c.id, amount: 82667, accountId: id(s, '102.01'), apps: [{ id: f.id, amount: 82667 }] });
  assert.equal(bal(s, '209.01'), 0); assert.equal(bal(s, '208.01'), -16000); assert.equal(bal(s, '105.01'), 0);
  assert.equal(ivaOf(s, '2026-04').charged + ivaOf(s, '2026-05').charged, 16000); assert.equal(s.status(f).code, 'paid'); balanced(s);
  assert.throws(() => s.remove(f.id), /aplicados/);
});

test('withholdings, non-deductible costs, credit notes and foreign currency stay balanced', () => {
  const s = fresh(); const v = contact(s, 'vendor'); const c = contact(s, 'customer');
  const b = s.save({ type: 'bill', date: '2026-01-05', num: '1', contactId: v.id, ret: 'hon', lines: [line(1000000, { accountId: id(s, '601.34') })] });
  assert.equal(s.total(b), 1000000 + 160000 - 100000 - 106667);
  s.save({ type: 'expense', date: '2026-01-06', contactId: v.id, accountId: id(s, '102.01'), lines: [line(10000, { accountId: id(s, '601.83') })] });
  assert.equal(bal(s, '601.83'), 11600); assert.equal(bal(s, '118.01'), 0);
  const f = s.save({ type: 'invoice', date: '2026-01-07', num: 'F-1', contactId: c.id, moneda: 'USD', tc: 18, lines: [line(10000)] });
  s.save({ type: 'payment', date: '2026-02-07', contactId: c.id, moneda: 'USD', tc: 17.5, amount: 11600, accountId: id(s, '102.01'), apps: [{ id: f.id, amount: 11600 }] });
  assert.equal(bal(s, '105.01'), 0); assert.equal(bal(s, '701.01'), 5800);
  const g = s.save({ type: 'invoice', date: '2026-02-08', num: 'F-2', contactId: c.id, lines: [line(100000)] });
  s.save({ type: 'creditNote', date: '2026-02-09', num: 'NC-1', contactId: c.id, lines: [line(20000)], apps: [{ id: g.id, amount: 23200 }] });
  assert.equal(s.open(g), 92800); assert.equal(bal(s, '209.01'), -12800); balanced(s);
});

test('inventory keeps its average cost and ties to the ledger', () => {
  const s = fresh(); const v = contact(s, 'vendor'); const c = contact(s, 'customer'); const it = s.put('items', { name: 'Lámpara', track: true, price: 20000 });
  s.save({ type: 'bill', date: '2026-01-01', num: '1', contactId: v.id, lines: [line(10000, { itemId: it.id, qty: 10 })] });
  s.save({ type: 'bill', date: '2026-01-02', num: '2', contactId: v.id, lines: [line(13000, { itemId: it.id, qty: 5 })] });
  s.save({ type: 'invoice', date: '2026-01-03', num: 'F', contactId: c.id, lines: [line(20000, { itemId: it.id, qty: 6 })] });
  assert.equal(bal(s, '501.01'), 66000); assert.equal(bal(s, '115.01'), 99000); assert.equal(s.books().stock.get(it.id).qty, 9); balanced(s);
});

test('closing date, unbalanced entries and duplicate folios are refused', () => {
  const s = fresh(); const c = contact(s, 'customer'); const uuid = '5FB2822E-396D-4725-8521-CDC4BDD20CCF';
  assert.throws(() => s.save({ type: 'journal', date: '2026-01-01', lines: [{ accountId: id(s, '102.01'), debit: 5 }, { accountId: id(s, '301.01'), credit: 4 }] }), /iguales/);
  s.save({ type: 'invoice', date: '2026-02-01', num: '1', contactId: c.id, lines: [line(100)], cfdi: { uuid } });
  assert.throws(() => s.save({ type: 'invoice', date: '2026-02-01', num: '2', contactId: c.id, lines: [line(100)], cfdi: { uuid } }), /folio fiscal/);
  s.saveSettings({ closeDate: '2026-01-31' }); assert.throws(() => s.save({ type: 'invoice', date: '2026-01-31', num: '3', contactId: c.id, lines: [line(100)] }), /cerrados/);
});

test('DIOT line follows the SAT guide example', () => {
  assert.equal(diotPesos(145050), 1450); assert.equal(diotPesos(145051), 1451);
  const g = { tercero: '04', op: '02', rfc: 'AAA010101AAA', contact: {}, zone: 'norte', factor: 1, v16: 8432050, d16: 240000, v8: 0, d8: 0, zero: 615080, exempt: 0, none: 0, cred16: 1310728, cred8: 0, iva16: 1310728, iva8: 0, ret: 0, dIva: 38400 };
  const f = diotLine54(g, 2026).split('|'); assert.equal(f.length, 54);
  assert.deepEqual([f[0], f[1], f[2], f[11], f[12], f[21], f[50], f[53]], ['04', '02', 'AAA010101AAA', '84320', '2400', '13107', '6151', '01']); assert.equal(f.filter(Boolean).length, 8);
  const p = diotLine54({ ...g, op: '85', v16: 2000000, d16: 0, zero: 0, cred16: 320000, factor: 0.5 }, 2026).split('|'); assert.deepEqual([p[11], p[21], p[22], p[35]], ['20000', '', '1600', '1600']);
  assert.equal(diotLine23(g).split('|').length, 23);
});

test('the sample company: every report builds, and the statements tie', () => {
  const s = fresh(); fillSample(s); balanced(s);
  const to = [...s.txns.values()].reduce((m, t) => (t.date > m ? t.date : m), ''); const from = `${to.slice(0, 4)}-01-01`;
  for (const r of REPORTS) { const q = r.build(s, { from, to, by: 'month' }); assert.ok(q.cols.length && Array.isArray(q.rows), r.id); }
  const { figures: g } = reportById('balance').build(s, { to }); assert.equal(g.a, g.p + g.c);
  assert.ok(reportById('flujo').build(s, { from, to }).check);
  const tb = trialBalance(s, from, to).filter((r) => r.leaf); assert.equal(tb.reduce((x, r) => x + r.debit - r.credit, 0), 0); assert.equal(tb.reduce((x, r) => x + r.raw.ini, 0), 0);
  const inv = [...s.books().stock.values()].reduce((x, q) => x + q.value, 0); assert.equal(inv, bal(s, '115.01'));
  let owed = 0; for (const t of s.txns.values()) if (t.type === 'invoice') owed += s.open(t); assert.equal(owed, bal(s, '105.01'));
  let iva = 0; for (const t of s.books().tax) iva += t.side === 'out' ? t.iva : 0; assert.equal(-iva, bal(s, '208.01'));
  let cred = 0; for (const t of s.books().tax) cred += t.side === 'in' ? t.ivaCred : 0; assert.equal(cred, bal(s, '118.01'));
  assert.ok(isrMonth(s, to.slice(0, 7)).steps.length > 3); assert.deepEqual(diotRows(s, to.slice(0, 7)).warnings, []);
});

test('payroll: net pay is what is left and the entry balances', () => {
  const r = payRow({ id: 'e', daily: 62000, start: '2024-01-01' }, { days: 15, date: '2026-05-15', to: '2026-05-15' });
  assert.equal(r.net, r.gross - r.isr - r.imss); assert.ok(r.isr > 0 && r.imss > 0 && r.sbc > 62000);
  const min = payRow({ id: 'e', daily: 31504, start: '2024-01-01' }, { days: 15, date: '2026-05-15', to: '2026-05-15' }); assert.equal(min.net, min.gross);
});

test('bank lines: match, record and undo', () => {
  const s = fresh(); const c = contact(s, 'customer'); const bank = id(s, '102.01'); const f = s.save({ type: 'invoice', date: '2026-03-01', num: 'F', contactId: c.id, lines: [line(100000)] });
  const l = s.put('bankLines', { accountId: bank, date: '2026-03-20', desc: 'SPEI', amount: 116000, status: 'review' }); const [m] = matches(l, s); assert.equal(m.kind, 'open'); matchLine(l, m, s); assert.equal(s.open(f), 0); assert.equal(s.balance(bank), 116000);
  undoLine(s.bankLines.get(l.id), s); assert.equal(s.balance(bank), 0);
  const q = s.put('bankLines', { accountId: bank, date: '2026-03-21', desc: 'COMISION', amount: -11600, status: 'review' }); recordLine(q, { accountId: id(s, '701.10'), iva: '16' }, s); assert.equal(bal(s, '701.10'), 10000); assert.equal(bal(s, '118.01'), 1600); balanced(s);
});

const stamp = (xml, uuid) => xml.replace('</cfdi:Comprobante>', `<cfdi:Complemento><tfd:TimbreFiscalDigital xmlns:tfd="http://www.sat.gob.mx/TimbreFiscalDigital" UUID="${uuid}" FechaTimbrado="2026-03-10T12:00:00"/></cfdi:Complemento></cfdi:Comprobante>`);
test('a CFDI written here is read back and posted the same in the customer’s books', async () => {
  const s = fresh(); const c = contact(s, 'customer'); const U = '5FB2822E-396D-4725-8521-CDC4BDD20CCF'; const U2 = '6FB2822E-396D-4725-8521-CDC4BDD20CCF';
  const f = s.save({ type: 'invoice', date: '2026-03-10', num: 'F-0001', contactId: c.id, metodoPago: 'PPD', formaPago: '99', ret: 'hon', lines: [line(123457, { qty: 3, disc: 1000 }), line(5000, { iva: '0' })], cfdi: { uuid: U, status: 'importado' } });
  const p = s.save({ type: 'payment', date: '2026-04-10', num: 'P-0001', contactId: c.id, amount: s.total(f), accountId: id(s, '102.01'), apps: [{ id: f.id, amount: s.total(f) }] });
  const read = readCfdi(stamp(cfdiXml(f, s), U)); assert.equal(read.total, s.total(f)); assert.equal(read.lines.length, 2);
  const other = fresh({ rfc: 'XIA190128J61', name: 'Xenon' });
  const zip = writeZip([{ name: 'p.xml', text: stamp(cfdiXml(p, s), U2) }, { name: 'a.xml', text: stamp(cfdiXml(f, s), U) }]);
  assert.equal((await readZip(await zip.arrayBuffer())).length, 2);
  const res = await importFiles([Object.assign(zip, { name: 'x.zip' })], other); assert.deepEqual([res.added, res.failed.length], [2, 0]);
  for (const r of inPostingOrder([...other.cfdis.values()])) postCfdi(r, other);
  balanced(other); assert.equal(bal(other, '201.01'), 0); assert.equal(-other.balance(id(other, '102.01')), s.total(f)); assert.equal(bal(other, '118.01'), -bal(s, '208.01'));
});

test('files for checking against the official SAT schemas', () => {
  const s = fresh(); fillSample(s); const dir = new URL('../../checks/xml/', import.meta.url);
  if (!existsSync(new URL('../../checks/sat/', import.meta.url))) return;
  mkdirSync(dir, { recursive: true }); const w = (n, x) => { parseXml(x); writeFileSync(new URL(n, dir), x); };
  const last = [...s.txns.values()].reduce((m, t) => (t.type === 'payroll' && t.date > m ? t.date : m), ''); const [y, m] = [+last.slice(0, 4), +last.slice(5, 7)];
  w('catalogo.xml', catalogXml(s, y, m)); w('balanza.xml', balanceXml(s, y, m)); w('balanza13.xml', balanceXml(s, y, 13));
  w('polizas.xml', policiesXml(s, y, m, { request: 'AF', order: 'ABC1234567/26' }));
  const inv = s.list((t) => t.type === 'invoice')[0]; w('cfdi-ingreso.xml', cfdiXml(inv, s)); w('cfdi-pago.xml', cfdiXml(s.list((t) => t.type === 'payment')[0], s));
  const nom = s.list((t) => t.type === 'payroll')[0]; w('cfdi-nomina.xml', payslipXml(nom, nom.rows[0], s));
  const dom = { calle: 'Uno', numero: '1', estado: 'HID', municipio: '048', cp: '42501' };
  w('cfdi-cartaporte.xml', cfdiXml({ ...inv, ret: 'hon', cp: { on: true, id: cartaPorteId(), distancia: 120, origen: dom, destino: { ...dom, estado: 'MEX', cp: '55000' }, mercancias: [{ clave: '39111500', desc: 'Lámparas', cantidad: 5, unidad: 'H87', peso: 20 }], numPermiso: 'P-1', permiso: 'TPAF01', config: 'C2', pesoVehiculo: 4, placa: 'ABC-123-D', anio: '2022', aseguradora: 'Seguros', poliza: '123', operadorRfc: 'CACX7605101P8', operador: 'Xochilt Casas', licencia: 'LIC12345' } }, s));
  w('cfdi-comext.xml', cfdiXml({ ...inv, ce: { on: true, tcUsd: 18.5, incoterm: 'FOB', fraccion: '9405110101', emisor: dom, receptor: { ...dom, estado: 'TX', pais: 'USA', cp: '78040' } } }, s));
  const codes = new Set(readFileSync(new URL('../../checks/sat/CatEsq.xsd', import.meta.url), 'utf8').match(/enumeration value="[\d.]+"/g).map((q) => q.slice(19, -1)));
  for (const a of defaultAccounts()) assert.ok(codes.has(a.sat), a.num);
});

test('paying the month to the SAT empties the IVA and withholding accounts of that month', () => {
  const s = fresh(); fillSample(s); const months = [...new Set([...s.txns.values()].map((t) => t.date.slice(0, 7)))].sort().slice(0, 3); const b = s.settings.defaultBankId;
  for (const m of months) {
    const due = monthDue(s, m); const [y, n] = m.split('-').map(Number); const date = n === 12 ? `${y + 1}-01-17` : `${y}-${String(n + 1).padStart(2, '0')}-17`; const before = s.balance(b);
    const t = s.save(taxEntry(s, m, date, b)); s.saveSettings({ taxDone: { ...s.settings.taxDone, [`isr-${m}`]: { amount: due.isr.toPay } } });
    assert.equal(before - s.balance(b), due.rows.reduce((x, r) => x + r[2], 0)); assert.ok(t.pol.num > 0);
    const end = `${m}-31`; const net = (role) => s.balance(s.role(role), end) + s.books().byTxn.get(t.id).filter((e) => e.a === s.role(role)).reduce((x, e) => x + e.v, 0);
    assert.equal(net('ivaRetPayable'), 0); assert.equal(net('isrWages'), 0);
  }
  balanced(s);
});

test('recurring documents catch up and keep the end of the month', () => {
  assert.equal(nextDate('2026-01-31', 'month', 31), '2026-02-28'); assert.equal(nextDate('2026-02-28', 'month', 31), '2026-03-31'); assert.equal(nextDate('2026-12-30', 'week'), '2027-01-06');
  const s = fresh(); const v = contact(s, 'vendor');
  s.put('recurring', { name: 'Renta', every: 'month', day: 1, next: '2026-01-01', active: true, template: { type: 'bill', date: '2025-12-01', dueDate: '2025-12-06', num: 'x', contactId: v.id, lines: [line(100000, { accountId: id(s, '601.46') })] } });
  assert.equal(runRecurring(s, '2026-03-15').made, 3); assert.equal(runRecurring(s, '2026-03-15').made, 0); assert.deepEqual(s.list().map((t) => t.dueDate), ['2026-03-06', '2026-02-06', '2026-01-06']);
});

test('journal entries and contacts come in from a spreadsheet', () => {
  const s = fresh(); const [g, ...more] = readPolicies(POL_TEMPLATE, s); assert.equal(more.length, 0); assert.deepEqual(g.errors, []); s.save({ type: 'journal', ...g }); assert.equal(bal(s, '171.05'), -150000);
  const bad = readPolicies([POL_TEMPLATE[0], ['1/2/2026', 'D', '9', '999', '10', '', 'x'], ['', '', '', '601.84', '', '9', 'y']], s); assert.equal(bad.length, 1); assert.equal(bad[0].errors.length, 2);
  const c = readContacts(CON_TEMPLATE, 'customer', s); assert.equal(c.list[0].cp, '76343'); s.put('contacts', c.list[0]); assert.equal(readContacts(CON_TEMPLATE, 'customer', s).skipped, 1);
});

test('a CFDI finds the purchase already recorded from the bank instead of booking it twice', async () => {
  const s = fresh(); const v = contact(s, 'vendor', { rfc: 'EKU9003173C9', name: 'Escuela Kemper Urgate', cp: '42501' });
  const seller = fresh(); const c = contact(seller, 'customer', { rfc: 'XIA190128J61' }); s.saveSettings({ company: { ...s.company, rfc: 'XIA190128J61' } });
  const f = seller.save({ type: 'invoice', date: '2026-03-10', num: 'F-1', contactId: c.id, metodoPago: 'PUE', formaPago: '03', lines: [line(100000)], cfdi: null });
  const xml = cfdiXml(f, seller).replace('</cfdi:Comprobante>', '<cfdi:Complemento><tfd:TimbreFiscalDigital xmlns:tfd="http://www.sat.gob.mx/TimbreFiscalDigital" UUID="AAAAAAAA-0000-4000-8000-000000000001"/></cfdi:Complemento></cfdi:Comprobante>');
  const bl = s.put('bankLines', { accountId: s.settings.defaultBankId, date: '2026-03-12', desc: 'PAGO', amount: -116000, status: 'review', ref: '' }); recordLine(bl, { accountId: id(s, '601.84') }, s);
  await importFiles([{ name: 'a.xml', text: async () => xml }], s); const t = postCfdi([...s.cfdis.values()][0], s);
  assert.equal(s.list().length, 1); assert.equal(t.contactId, v.id); assert.equal(bal(s, '118.01'), 16000); assert.equal(bal(s, '601.84'), 100000); balanced(s);
});
