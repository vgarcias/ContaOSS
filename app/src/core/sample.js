/** A made-up company with eight months of activity. The RFCs are the SAT's public test ones. */
import { today, addDays, addMonths, monthStart, monthEnd } from './dates.js';
import { payRow } from './payroll.js';

export const SAMPLE_COMPANY = { name: 'Taller Brisa Norte SA de CV', rfc: 'EKU9003173C9', regimen: '601', cp: '42501', address: 'Calle de ejemplo 100, Pachuca, Hidalgo', email: 'hola@ejemplo.mx', phone: '55 5555 0100', registroPatronal: 'B5510768108' };

export function fillSample(store) {
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const now = today(); const P = (n) => store.byNum(n).id; const bank = store.settings.defaultBankId;
  const fake = () => ({ uuid: `00000000-0000-4000-8000-${Math.floor(rnd() * 16 ** 12).toString(16).padStart(12, '0').toUpperCase()}`, status: 'prueba', prueba: true });
  store.batch(() => {
    store.settings.coef = 0.18; store.settings.message = 'Gracias por su compra.'; store.saveSettings({});
    const con = (kind, name, rfc, regimen, cp, extra = {}) => store.put('contacts', { kind, name, rfc, regimen, cp, terms: 30, uso: 'G03', diotTercero: '04', diotOp: '85', email: '', ...extra }, false);
    const C = [con('customer', 'Universidad Robótica Española', 'URE180429TM6', '601', '86991'), con('customer', 'Xenon Industrial Articles', 'XIA190128J61', '601', '76343'), con('customer', 'Kernel Industria Juguetera', 'KIJ0906199R1', '601', '28971'), con('customer', 'Xochilt Casas Chávez', 'CACX7605101P8', '612', '36257', { terms: 15 })];
    const V = {
      materials: con('vendor', 'Industria Iluminadora de Almacenes', 'IIA040805DZ4', '601', '63900', { defaultAccountId: P('601.55'), diotOp: '02' }),
      rent: con('vendor', 'Karla Fuente Nolasco', 'FUNK671228PH6', '606', '01160', { defaultAccountId: P('601.45'), diotOp: '06', terms: 5 }),
      fees: con('vendor', 'Adriana Juárez Fernández', 'JUFA7608212V6', '612', '01160', { defaultAccountId: P('601.34'), diotOp: '03', terms: 10 }),
      phone: con('vendor', 'Telefonía de Ejemplo', 'IVD920810GU2', '601', '63901', { defaultAccountId: P('601.50') }),
      fuel: con('vendor', 'Gasolinera de Ejemplo', 'H&E951128469', '601', '06002', { defaultAccountId: P('601.48'), diotOp: '02' }),
    };
    const item = (name, sku, price, clave, unidad, extra = {}) => store.put('items', { name, sku, desc: name, price, clave, unidad, iva: '16', active: true, ...extra }, false);
    const I = [item('Diseño e instalación', 'SRV-01', 850000, '72151500', 'E48'), item('Hora de asesoría', 'SRV-02', 95000, '80101500', 'HUR'), item('Lámpara LED de taller', 'LAM-10', 129000, '39111500', 'H87', { track: true, min: 5, cost: 70000 }), item('Banco de trabajo', 'BAN-20', 480000, '56111900', 'H87', { track: true, min: 2, cost: 290000 })];
    const start = addMonths(monthStart(now), -7);
    store.save({ type: 'journal', date: start, polTipo: 'D', memo: 'Aportación inicial de los socios', lines: [{ accountId: bank, debit: 45000000, credit: 0 }, { accountId: P('301.01'), debit: 0, credit: 45000000 }] });
    const line = (it, qty) => ({ itemId: it.id, desc: it.name, qty, price: it.price, iva: '16', clave: it.clave, unidad: it.unidad });
    const buy = (it, qty, cost) => ({ itemId: it.id, desc: it.name, qty, price: cost, iva: '16', accountId: null, clave: it.clave, unidad: it.unidad });
    const E = store.put('employees', { name: 'Berenice Ximo Quezada', rfc: 'XIQB891116QE4', curp: 'XIQB891116MGRMZR05', nss: '04078873454', num: '001', start: addMonths(start, -18), daily: 62000, period: '04', contract: '01', risk: '2', state: 'HID', cp: '42501', dept: 'Taller', job: 'Diseñadora' }, false);
    for (let m = 0; m < 8; m++) {
      const first = addMonths(start, m); const day = (d) => addDays(first, d - 1); const past = (d) => d <= now;
      const bill = (v, d, lines, extra = {}) => { if (!past(d)) return; const t = store.save({ type: 'bill', date: d, num: `A-${1000 + Math.floor(rnd() * 8999)}`, contactId: v.id, dueDate: addDays(d, v.terms), metodoPago: 'PPD', formaPago: '99', lines, cfdi: fake(), ...extra }); const pd = addDays(d, Math.min(26, v.terms - 1)); if (past(pd) && m < 7) store.save({ type: 'billPayment', date: pd, contactId: v.id, amount: store.total(t), accountId: bank, formaPago: '03', apps: [{ id: t.id, amount: store.total(t) }] }); };
      bill(V.rent, day(1), [{ desc: 'Renta del taller', qty: 1, price: 1400000, iva: '16', accountId: P('601.45'), clave: '80131500', unidad: 'E48' }], { ret: 'hon' });
      bill(V.materials, day(3), [buy(I[2], 14, 70000 + Math.round(rnd() * 6000)), buy(I[3], 5, 290000)]);
      if (m % 2 === 0) bill(V.fees, day(12), [{ desc: 'Servicios contables', qty: 1, price: 600000, iva: '16', accountId: P('601.34'), clave: '84111500', unidad: 'E48' }], { ret: 'resicoHon' });
      for (const [v, d, a, amt, desc] of [[V.phone, 8, '601.50', 86121, 'Internet y telefonía'], [V.fuel, 10, '601.48', 120000 + Math.round(rnd() * 60000), 'Gasolina'], [V.fuel, 22, '601.48', 90000 + Math.round(rnd() * 60000), 'Gasolina']]) if (past(day(d))) store.save({ type: 'expense', date: day(d), num: `T-${Math.floor(rnd() * 99999)}`, contactId: v.id, accountId: bank, formaPago: '28', lines: [{ desc, qty: 1, price: amt, iva: '16', accountId: P(a) }], cfdi: fake() });
      for (let k = 0; k < 4; k++) {
        const c = C[(m + k) % 4]; const d = day(4 + k * 6); if (!past(d)) continue;
        const lines = [line(I[k % 2], k % 2 ? 6 + Math.floor(rnd() * 10) : 2 + Math.floor(rnd() * 2)), line(I[2 + (k % 2)], 1 + Math.floor(rnd() * (k % 2 ? 2 : 5)))];
        const t = store.save({ type: 'invoice', date: d, num: store.nextNum('invoice'), contactId: c.id, dueDate: addDays(d, c.terms), terms: c.terms, metodoPago: 'PPD', formaPago: '99', uso: 'G03', lines, cfdi: fake(), message: store.settings.message });
        const pd = addDays(d, 12 + Math.floor(rnd() * 24)); const skip = m >= 5 && k === 2;
        if (past(pd) && !skip) { const all = store.total(t); const amount = k === 3 && m === 6 ? Math.round(all / 2) : all; store.save({ type: 'payment', date: pd, num: store.nextNum('payment'), contactId: c.id, amount, accountId: bank, formaPago: '03', apps: [{ id: t.id, amount }], cfdi: fake() }); }
      }
      for (const [a, b] of [[day(1), day(15)], [day(16), monthEnd(first)]]) if (past(b)) store.save({ type: 'payroll', date: b, from: a, to: b, period: '04', accountId: bank, memo: 'Nómina quincenal', rows: [payRow(E, { days: 15, date: b, to: b })] });
    }
    store.save({ type: 'estimate', date: addDays(now, -4), num: store.nextNum('estimate'), contactId: C[1].id, status: 'pending', dueDate: addDays(now, 26), lines: [line(I[0], 4), line(I[3], 3)] });
    const bl = (days, desc, amount) => store.put('bankLines', { accountId: bank, date: addDays(now, -days), desc, amount, status: 'review', ref: '' });
    bl(2, 'COMISION MANEJO DE CUENTA', -34800); bl(3, 'PAGO TARJETA OXXO GAS 4471', -98050); bl(5, 'SPEI RECIBIDO INTERESES', 18244);
    const open = store.list((t) => t.type === 'invoice' && store.open(t) > 0 && t.date < addDays(now, -6))[0];
    if (open) bl(1, `SPEI RECIBIDO ${store.contactName(open.contactId).toUpperCase()}`, store.open(open));
    store.put('rules', { scope: 'bank', text: 'comision', dir: 'out', accountId: P('701.10'), iva: '16', active: true, name: 'Comisiones del banco' }, false);
    store.put('accounts', { ...store.account(bank), bankBalance: { amount: store.balance(bank) + 34800, date: now } }, false);
  });
}
