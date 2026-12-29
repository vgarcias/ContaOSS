/** Reads the XML downloaded from the SAT and turns each one into the right document in the books. */
import { parseXml, kid, kids, path } from './xml.js';
import { round } from './money.js';
import { readZip } from './zip.js';
import { suggestAccount } from './chart.js';
import { parseCsv } from './tables.js';
import { parseDate, addDays, daysBetween } from './dates.js';
import { rfcDigitOk, isUuid } from './sat.js';

const cents = (v) => round(Number(v || 0) * 100);
export const KIND = { I: 'Ingreso', E: 'Egreso', P: 'Pago', N: 'Nómina', T: 'Traslado' };

export function readCfdi(xml) {
  const n = parseXml(xml);
  if (n.name !== 'Comprobante') throw new Error('No es un CFDI.');
  const a = n.attrs; const em = kid(n, 'Emisor')?.attrs || {}; const re = kid(n, 'Receptor')?.attrs || {};
  const comp = kids(n, 'Complemento').flatMap((c) => c.children);
  const tfd = comp.find((c) => c.name === 'TimbreFiscalDigital')?.attrs || {};
  const rate = (t) => (t.TipoFactor === 'Exento' ? 'ex' : { '0.160000': '16', '0.080000': '8', '0.000000': '0' }[Number(t.TasaOCuota || 0).toFixed(6)] || '16');
  const lines = kids(kid(n, 'Conceptos'), 'Concepto').map((c) => {
    const x = { gross: cents(c.attrs.Importe), ieps: 0, iva: 0, isrRet: 0, ivaRet: 0 };
    let iva = null;
    for (const t of kids(path(c, 'Impuestos', 'Traslados'), 'Traslado')) { if (t.attrs.Impuesto === '002') { x.iva += cents(t.attrs.Importe); iva = rate(t.attrs); } else if (t.attrs.Impuesto === '003') x.ieps += cents(t.attrs.Importe); }
    for (const t of kids(path(c, 'Impuestos', 'Retenciones'), 'Retencion')) { if (t.attrs.Impuesto === '001') x.isrRet += cents(t.attrs.Importe); else if (t.attrs.Impuesto === '002') x.ivaRet += cents(t.attrs.Importe); }
    return { desc: c.attrs.Descripcion || '', clave: c.attrs.ClaveProdServ || '', unidad: c.attrs.ClaveUnidad || '', qty: Number(c.attrs.Cantidad || 1), price: Number(c.attrs.ValorUnitario || 0) * 100, disc: cents(c.attrs.Descuento), iva: iva ?? 'no', x };
  });
  // Lines are rounded one by one; the invoice's own total rules, so any stray centavo goes to the largest line.
  const imp = kid(n, 'Impuestos');
  const headIva = kids(kid(imp, 'Traslados'), 'Traslado').filter((t) => t.attrs.Impuesto === '002').reduce((s, t) => s + cents(t.attrs.Importe), 0);
  const headRet = (code) => kids(kid(imp, 'Retenciones'), 'Retencion').filter((t) => t.attrs.Impuesto === code).reduce((s, t) => s + cents(t.attrs.Importe), 0);
  if (imp && lines.length) {
    const big = lines.reduce((p, q) => (q.x.gross > p.x.gross ? q : p));
    for (const [k, total] of [['iva', headIva], ['isrRet', headRet('001')], ['ivaRet', headRet('002')]]) { const d = total - lines.reduce((s, l) => s + l.x[k], 0); if (d && Math.abs(d) <= lines.length + 1) big.x[k] += d; }
  }
  const pagos = comp.filter((c) => c.name === 'Pagos').flatMap((p) => kids(p, 'Pago')).map((p) => ({ date: (p.attrs.FechaPago || '').slice(0, 10), forma: p.attrs.FormaDePagoP, moneda: p.attrs.MonedaP, tc: Number(p.attrs.TipoCambioP || 1), amount: cents(p.attrs.Monto), ref: p.attrs.NumOperacion || '', docs: kids(p, 'DoctoRelacionado').map((d) => ({ uuid: (d.attrs.IdDocumento || '').toUpperCase(), amount: cents(d.attrs.ImpPagado) })) }));
  const nom = comp.find((c) => c.name === 'Nomina');
  return {
    uuid: (tfd.UUID || '').toUpperCase(), version: a.Version || a.version || '', kind: a.TipoDeComprobante || 'I', date: (a.Fecha || '').slice(0, 10), stampedAt: tfd.FechaTimbrado || '', pac: tfd.RfcProvCertif || '',
    serie: a.Serie || '', folio: a.Folio || '', moneda: a.Moneda || 'MXN', tc: Number(a.TipoCambio || 1), subtotal: cents(a.SubTotal), total: cents(a.Total), metodo: a.MetodoPago || '', forma: a.FormaPago || '', sello: (a.Sello || '').slice(-8),
    from: { rfc: em.Rfc || '', name: em.Nombre || '', regimen: em.RegimenFiscal || '' }, to: { rfc: re.Rfc || '', name: re.Nombre || '', regimen: re.RegimenFiscalReceptor || '', cp: re.DomicilioFiscalReceptor || '', uso: re.UsoCFDI || '' },
    related: kids(n, 'CfdiRelacionados').flatMap((r) => kids(r, 'CfdiRelacionado').map((c) => (c.attrs.UUID || '').toUpperCase())), lines, pagos,
    nomina: nom ? { gross: cents(nom.attrs.TotalPercepciones) + cents(nom.attrs.TotalOtrosPagos), isr: cents(kid(nom, 'Deducciones')?.attrs.TotalImpuestosRetenidos), other: cents(kid(nom, 'Deducciones')?.attrs.TotalOtrasDeducciones), date: nom.attrs.FechaPago } : null,
  };
}

/** The checks that need no connection. Each is [tone, text]. */
export function reviewCfdi(c, store) {
  const out = []; const me = (store.company.rfc || '').toUpperCase();
  if (!c.uuid) out.push(['negative', 'No tiene timbre fiscal: no es un CFDI válido.']);
  else if (!isUuid(c.uuid)) out.push(['negative', 'El folio fiscal no tiene la forma correcta.']);
  if (c.version !== '4.0' && c.date >= '2023-04-01') out.push(['negative', `Usa la versión ${c.version || 'desconocida'}; desde abril de 2023 solo vale la 4.0.`]);
  else if (c.version !== '4.0') out.push(['info', `CFDI versión ${c.version}.`]);
  if (me && c.from.rfc !== me && c.to.rfc !== me) out.push(['negative', `Ni el emisor ni el receptor es ${me}.`]);
  const other = c.from.rfc === me ? c.to.rfc : c.from.rfc;
  if (!rfcDigitOk(other)) out.push(['warning', `El dígito verificador de ${other} no coincide.`]);
  if (c.kind === 'I' || c.kind === 'E') {
    const sum = c.lines.reduce((s, l) => s + l.x.gross - l.disc + l.x.ieps + l.x.iva - l.x.isrRet - l.x.ivaRet, 0);
    if (Math.abs(sum - c.total) > 1 + c.lines.length) out.push(['warning', 'El total no coincide con la suma de los conceptos (puede tener impuestos locales).']);
    if (c.to.rfc === me && c.forma === '01' && c.total > 200000) out.push(['warning', 'Pagado en efectivo por más de $2,000: no es deducible.']);
    if (c.to.rfc === me && /^1510/.test(c.lines[0]?.clave) && c.forma === '01') out.push(['warning', 'Combustible pagado en efectivo: no es deducible.']);
    if (c.to.rfc === me && c.to.uso === 'S01') out.push(['info', 'Uso «sin efectos fiscales»: revisa si es deducible.']);
    if (c.metodo === 'PPD' && c.forma !== '99') out.push(['info', 'PPD con forma de pago distinta de 99.']);
  }
  return out;
}
export const verifyUrl = (c) => `https://verificacfdi.facturaelectronica.sat.gob.mx/default.aspx?${new URLSearchParams({ id: c.uuid, re: c.from.rfc, rr: c.to.rfc, tt: (c.total / 100).toFixed(2), fe: c.sello })}`;

/** Adds files (XML or ZIP) to the inbox. */
export async function importFiles(files, store) {
  const res = { added: 0, repeated: 0, failed: [] };
  const queue = [];
  for (const f of files) {
    try {
      if (/\.zip$/i.test(f.name)) { for (const e of await readZip(await f.arrayBuffer())) if (/\.xml$/i.test(e.name)) queue.push([e.name, await e.text()]); } else if (/\.xml$/i.test(f.name)) queue.push([f.name, await f.text()]);
      else res.failed.push([f.name, 'No es XML ni ZIP.']);
    } catch (e) { res.failed.push([f.name, e.message]); }
  }
  store.batch(() => {
    for (const [name, xml] of queue) {
      try {
        const c = readCfdi(xml);
        const id = c.uuid || `sin-${name}`;
        const known = store.cfdis.get(id);
        if (known?.data) { res.repeated++; continue; }
        const already = [...store.txns.values()].find((t) => t.cfdi?.uuid?.toUpperCase() === c.uuid && c.uuid && !t.void);
        store.put('cfdis', { ...(known || {}), id, name: `${c.serie}${c.folio}`, data: c, xml, addedAt: new Date().toISOString(), txnId: known?.txnId || already?.id || null, sat: known?.sat || null }, false);
        res.added++;
      } catch (e) { res.failed.push([name, e.message]); }
    }
  });
  return res;
}

const RANK = { I: 0, E: 1, N: 1, P: 2, T: 3 };
export const inPostingOrder = (list) => [...list].sort((a, b) => RANK[a.data.kind] - RANK[b.data.kind] || a.data.date.localeCompare(b.data.date));

function party(c, mine, store) {
  const p = mine ? c.to : c.from;
  const kind = mine ? 'customer' : 'vendor';
  const found = [...store.contacts.values()].find((x) => x.rfc === p.rfc && x.kind === kind && (p.rfc !== 'XAXX010101000' && p.rfc !== 'XEXX010101000' ? true : x.name === p.name));
  if (found) return found;
  return store.put('contacts', { kind, name: p.name || p.rfc, rfc: p.rfc, regimen: p.regimen, cp: p.cp || '', uso: p.uso || '', terms: store.settings.paymentTerms, diotTercero: p.rfc === 'XEXX010101000' ? '05' : '04', diotOp: '85' }, 'desde CFDI');
}
/** The account a supplier's line should go to: a rule, the supplier's usual one, or the product code's. */
export function accountFor(line, contact, store) {
  for (const r of [...store.rules.values()].filter((q) => q.scope === 'cfdi' && q.active !== false).sort((a, b) => (a.order || 0) - (b.order || 0))) {
    const text = `${line.desc} ${line.clave} ${contact.name} ${contact.rfc}`.toLowerCase();
    if (r.text && text.includes(r.text.toLowerCase())) return r.accountId;
  }
  if (contact.defaultAccountId && store.accounts.has(contact.defaultAccountId)) return contact.defaultAccountId;
  return store.byNum(suggestAccount(line.clave, contact.rfc))?.id || store.role('otherExpense');
}
const byUuid = (store, uuid) => [...store.txns.values()].find((t) => !t.void && t.cfdi?.uuid?.toUpperCase() === uuid);

const TYPES_OF = { I: [['invoice'], ['bill', 'expense']], E: [['creditNote'], ['vendorCredit']], P: [['payment'], ['billPayment']] };
/** A document typed in by hand (or from the bank) that this CFDI belongs to, so it isn't booked twice. */
export function candidateFor(rec, store) {
  const c = rec.data; const me = (store.company.rfc || '').toUpperCase(); const mine = c.from.rfc === me; const types = TYPES_OF[c.kind]?.[mine ? 0 : 1]; if (!types) return null;
  const rfc = mine ? c.to.rfc : c.from.rfc; const total = c.kind === 'P' ? c.pagos[0]?.amount : c.total; const date = c.kind === 'P' ? c.pagos[0]?.date || c.date : c.date;
  return [...store.txns.values()].filter((t) => types.includes(t.type) && !t.void && (!t.cfdi?.uuid || t.cfdi.prueba) && store.total(t) === total && Math.abs(daysBetween(t.date, date)) <= 10 && (t.contactId ? store.contacts.get(t.contactId)?.rfc === rfc : t.type === 'expense'))
    .sort((a, b) => Math.abs(daysBetween(a.date, date)) - Math.abs(daysBetween(b.date, date)))[0] || null;
}
/** Attaches the CFDI to that document. Purchases also take the invoice's own lines, so their IVA is right. */
export function linkCfdi(rec, t, store) {
  const c = rec.data;
  return store.batch(() => {
    let next = { ...t, cfdi: { uuid: c.uuid, status: 'importado' } };
    if (['bill', 'expense'].includes(t.type)) { const p = store.contacts.get(t.contactId) || party(c, false, store); const main = t.lines.find((l) => l.accountId)?.accountId; next = { ...next, contactId: p.id, num: t.num || [c.serie, c.folio].filter(Boolean).join('-') || c.uuid.slice(0, 8), metodoPago: c.metodo, lines: c.lines.map((l) => ({ ...l, accountId: main || accountFor(l, p, store) })) }; if (t.lines.some((l) => l.itemId)) next.lines = t.lines; }
    const saved = store.save(next, { note: 'relacionado con su CFDI' });
    store.put('cfdis', { ...rec, txnId: saved.id }, false); return saved;
  });
}

/** Posts one CFDI. Throws with the reason when it can't. `accountId` overrides the suggested account. */
export function postCfdi(rec, store, { accountId = null, link = true } = {}) {
  const c = rec.data; const me = (store.company.rfc || '').toUpperCase();
  if (!c?.uuid) throw new Error('No tiene timbre fiscal.');
  if (rec.sat === 'cancelado') throw new Error('Está cancelado en el SAT.');
  if (c.from.rfc !== me && c.to.rfc !== me) throw new Error(`No pertenece a ${me || 'esta empresa (captura su RFC en Ajustes)'}.`);
  const dup = byUuid(store, c.uuid);
  if (dup) { store.put('cfdis', { ...rec, txnId: dup.id }, false); return dup; }
  const twin = link && candidateFor(rec, store);
  if (twin) return linkCfdi(rec, twin, store);
  const mine = c.from.rfc === me;
  const bank = store.settings.defaultBankId || store.banks().find((b) => b.bank === 'bank')?.id;
  const num = [c.serie, c.folio].filter(Boolean).join('-') || c.uuid.slice(0, 8);
  const base = { date: c.date, num, moneda: c.moneda === 'XXX' ? 'MXN' : c.moneda, tc: c.moneda === 'MXN' || c.moneda === 'XXX' ? 1 : c.tc, memo: '', formaPago: c.forma, metodoPago: c.metodo, uso: c.to.uso, cfdi: { uuid: c.uuid, status: 'importado' } };
  return store.batch(() => {
    let t;
    if (c.kind === 'I') {
      const p = party(c, mine, store);
      const lines = c.lines.map((l) => ({ ...l, accountId: mine ? null : accountId || accountFor(l, p, store) }));
      const now = c.metodo !== 'PPD' && store.settings.pueIsPaid && bank;
      const due = addDays(c.date, p.terms ?? store.settings.paymentTerms ?? 30);
      if (!mine && now) t = store.save({ ...base, type: 'expense', contactId: p.id, lines, accountId: bank });
      else t = store.save({ ...base, type: mine ? 'invoice' : 'bill', contactId: p.id, lines, dueDate: due });
      if (mine && now && store.total(t) > 0) store.save({ type: 'payment', date: c.date, num: store.nextNum('payment'), contactId: p.id, amount: store.total(t), moneda: base.moneda, tc: base.tc, accountId: bank, formaPago: c.forma, apps: [{ id: t.id, amount: store.total(t) }], memo: `Cobro de ${num}` });
      if (accountId && !mine && !p.defaultAccountId) store.put('contacts', { ...p, defaultAccountId: accountId }, false);
    } else if (c.kind === 'E') {
      const p = party(c, mine, store);
      let left = c.total;
      const apps = c.related.map((u) => byUuid(store, u)).filter((d) => d && ['invoice', 'bill'].includes(d.type)).map((d) => { const amount = Math.min(left, store.open(d)); left -= amount; return { id: d.id, amount }; }).filter((a) => a.amount > 0);
      const lines = c.lines.map((l) => ({ ...l, accountId: mine ? store.role('salesReturns') : accountId || accountFor(l, p, store) }));
      t = store.save({ ...base, type: mine ? 'creditNote' : 'vendorCredit', contactId: p.id, lines, apps });
    } else if (c.kind === 'P') {
      const p = party(c, mine, store);
      for (const [i, q] of c.pagos.entries()) {
        const apps = q.docs.map((d) => { const doc = byUuid(store, d.uuid); if (!doc) throw new Error(`Primero contabiliza la factura ${d.uuid.slice(0, 8)}… que paga.`); return { id: doc.id, amount: Math.min(d.amount, store.open(doc)) }; }).filter((a) => a.amount > 0);
        const s = store.save({ type: mine ? 'payment' : 'billPayment', date: q.date, num: c.pagos.length > 1 ? `${num}/${i + 1}` : num, contactId: p.id, amount: q.amount, moneda: q.moneda, tc: q.tc || 1, accountId: bank, formaPago: q.forma, ref: q.ref, apps, memo: '', cfdi: i ? null : { uuid: c.uuid, status: 'importado' } });
        t ||= s;
      }
      if (!t) throw new Error('El complemento de pago no trae pagos.');
    } else if (c.kind === 'N') {
      if (!mine) throw new Error('Es un recibo de nómina recibido; no va en estos libros.');
      const n = c.nomina || { gross: c.subtotal, isr: 0, other: c.subtotal - c.total, date: c.date };
      const L = (role, debit, credit, memo) => ({ accountId: role === 'bank' ? bank : store.role(role), debit, credit, memo, uuid: c.uuid });
      t = store.save({ type: 'journal', polTipo: 'E', date: n.date || c.date, memo: `Nómina de ${c.to.name}`, cfdi: base.cfdi, lines: [L('wages', n.gross, 0, 'Sueldo'), L('isrWages', 0, n.isr, 'ISR'), L('imssWages', 0, n.other, 'Otras deducciones'), L('bank', 0, n.gross - n.isr - n.other, 'Neto')].filter((l) => l.debit || l.credit) });
    } else {
      store.put('cfdis', { ...rec, noEffect: true }, false);
      return null;
    }
    store.put('cfdis', { ...rec, txnId: t.id }, false);
    return t;
  });
}

/** The SAT's metadata file (Uuid~RfcEmisor~...~Estatus): says which CFDI exist and which were cancelled. */
export function readMetadata(text) {
  const rows = parseCsv(text);
  const head = (rows[0] || []).map((h) => h.toLowerCase());
  const col = (re) => head.findIndex((h) => re.test(h));
  const k = { uuid: col(/^uuid|folio fiscal/), from: col(/rfcemisor|rfc emisor/), fromName: col(/nombreemisor|raz.n social emisor|nombre.*emisor/), to: col(/rfcreceptor|rfc receptor/), toName: col(/nombrereceptor|nombre.*receptor|raz.n social receptor/), date: col(/fechaemision|fecha.*emisi/), total: col(/monto|^total/), kind: col(/efecto/), status: col(/estatus|estado/) };
  if (k.uuid < 0 || k.status < 0) throw new Error('No reconozco este archivo. Usa la metadata (TXT) de la descarga masiva del SAT.');
  return rows.slice(1).filter((r) => isUuid(r[k.uuid])).map((r) => ({ uuid: r[k.uuid].toUpperCase(), from: r[k.from] || '', fromName: r[k.fromName] || '', to: r[k.to] || '', toName: r[k.toName] || '', date: parseDate(r[k.date]) || '', total: round(Number(String(r[k.total] || 0).replace(/[$,]/g, '')) * 100), kind: (r[k.kind] || 'I')[0].toUpperCase(), cancelled: /^(0|cancel)/i.test(r[k.status]) }));
}
export function applyMetadata(list, store) {
  const out = { total: list.length, ok: 0, missing: 0, cancelled: 0 };
  store.batch(() => {
    for (const m of list) {
      const rec = store.cfdis.get(m.uuid);
      const t = byUuid(store, m.uuid);
      if (m.cancelled) out.cancelled++;
      if (t || rec?.data) out.ok++; else out.missing++;
      store.put('cfdis', { ...(rec || { id: m.uuid, name: m.uuid.slice(0, 8), txnId: t?.id || null, addedAt: new Date().toISOString() }), meta: m, sat: m.cancelled ? 'cancelado' : 'vigente', checkedAt: new Date().toISOString() }, false);
    }
  });
  return out;
}
