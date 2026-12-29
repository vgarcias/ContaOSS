/**
 * Writes CFDI 4.0 documents with their complements. What comes out is the
 * complete XML except for the seal: Sello, NoCertificado and Certificado are
 * added by whoever holds the company's certificate, and the fiscal stamp by
 * an authorised provider (PAC).
 */
import { x, xmlFile } from './xml.js';
import { dec, round } from './money.js';
import { calc, lineCalc, portion } from './docs.js';
import { IVA_RATE, RET_RATE, RFC_PUBLICO, RFC_EXTRANJERO, satName, isCompanyRfc } from './sat.js';

export const TEST_NOTE = 'COMPROBANTE DE PRUEBA SIN VALIDEZ FISCAL. No tiene sello digital ni timbre del SAT.';
const six = (n) => Number(n).toFixed(6);
const qty = (n) => String(+Number(n).toFixed(6));
const at = (date, time = '12:00:00') => `${date}T${time}`;
const NS = {
  cfdi: ['http://www.sat.gob.mx/cfd/4', 'http://www.sat.gob.mx/sitio_internet/cfd/4/cfdv40.xsd'],
  pago20: ['http://www.sat.gob.mx/Pagos20', 'http://www.sat.gob.mx/sitio_internet/cfd/Pagos/Pagos20.xsd'],
  nomina12: ['http://www.sat.gob.mx/nomina12', 'http://www.sat.gob.mx/sitio_internet/cfd/nomina/nomina12.xsd'],
  cartaporte31: ['http://www.sat.gob.mx/CartaPorte31', 'http://www.sat.gob.mx/sitio_internet/cfd/CartaPorte/CartaPorte31.xsd'],
  cce20: ['http://www.sat.gob.mx/ComercioExterior20', 'http://www.sat.gob.mx/sitio_internet/cfd/ComercioExterior20/ComercioExterior20.xsd'],
};
const spaces = (...keys) => ({
  ...Object.fromEntries(['cfdi', ...keys].map((k) => [`xmlns:${k}`, NS[k][0]])),
  'xmlns:xsi': 'http://www.w3.org/2001/XMLSchema-instance',
  'xsi:schemaLocation': ['cfdi', ...keys].map((k) => NS[k].join(' ')).join(' '),
});

const emisor = (co) => x('cfdi:Emisor', { Rfc: co.rfc, Nombre: satName(co.name), RegimenFiscal: co.regimen });
function receptor(c, co, uso) {
  const generic = c.rfc === RFC_PUBLICO || c.rfc === RFC_EXTRANJERO;
  return x('cfdi:Receptor', {
    Rfc: c.rfc, Nombre: satName(c.name), DomicilioFiscalReceptor: generic ? co.cp : c.cp,
    ResidenciaFiscal: c.rfc === RFC_EXTRANJERO ? c.pais || null : null, NumRegIdTrib: c.rfc === RFC_EXTRANJERO ? c.taxId || null : null,
    RegimenFiscalReceptor: generic ? '616' : c.regimen, UsoCFDI: generic && uso !== 'CP01' ? 'S01' : uso,
  });
}

/** Groups equal taxes so the document's summary is the sum of its lines. */
function taxNodes(lines, ret) {
  const tr = new Map(); const re = new Map();
  const items = lines.map((l) => {
    const c = lineCalc(l, ret);
    const iva = l.iva ?? '16';
    const t = []; const r = [];
    if (c.ieps) t.push({ base: c.net, imp: '003', rate: (l.ieps || (c.ieps / c.net) * 100) / 100, val: c.ieps });
    if (iva !== 'no') t.push({ base: c.base, imp: '002', rate: IVA_RATE[iva], val: c.iva });
    if (c.isrRet) r.push({ base: c.net, imp: '001', rate: l.x ? c.isrRet / c.net : ret.isr, val: c.isrRet });
    if (c.ivaRet) r.push({ base: c.net, imp: '002', rate: l.x ? c.ivaRet / c.net : ret.iva, val: c.ivaRet });
    for (const q of t) { const k = `${q.imp}|${q.rate === null ? 'E' : six(q.rate)}`; const g = tr.get(k) || { ...q, base: 0, val: 0 }; g.base += q.base; g.val += q.val; tr.set(k, g); }
    for (const q of r) re.set(q.imp, (re.get(q.imp) || 0) + q.val);
    return { l, c, t, r };
  });
  return { items, tr: [...tr.values()], re: [...re] };
}
const traslado = (q, digits = 2) => x('cfdi:Traslado', { Base: dec(q.base, digits), Impuesto: q.imp, TipoFactor: q.rate === null ? 'Exento' : 'Tasa', TasaOCuota: q.rate === null ? null : six(q.rate), Importe: q.rate === null ? null : dec(q.val, digits) });

export function buildInvoice(t, store) {
  const co = store.company; const c = store.contacts.get(t.contactId);
  const ret = RET_RATE[t.ret || 'none'];
  const tot = calc(t);
  const { items, tr, re } = taxNodes(t.lines, ret);
  const credit = t.type === 'creditNote';
  const related = (t.apps || []).map((a) => store.txns.get(a.id)?.cfdi?.uuid).filter(Boolean);
  if (t.replaces) related.push(t.replaces);
  const extra = [t.cp?.on && 'cartaporte31', t.ce?.on && 'cce20'].filter(Boolean);
  const mxn = !t.moneda || t.moneda === 'MXN';
  const pub = c.rfc === RFC_PUBLICO;
  const [serie, folio] = splitNum(t.num);
  const taxes = tr.filter((q) => q.rate !== null);
  return x('cfdi:Comprobante', {
    ...spaces(...extra), Version: '4.0', Serie: serie, Folio: folio, Fecha: at(t.date), FormaPago: t.formaPago || (t.metodoPago === 'PPD' ? '99' : '03'),
    CondicionesDePago: t.terms ? `${t.terms} días` : null, SubTotal: dec(tot.gross), Descuento: tot.disc ? dec(tot.disc) : null, Moneda: t.moneda || 'MXN', TipoCambio: mxn ? null : t.tc,
    Total: dec(tot.total), TipoDeComprobante: credit ? 'E' : 'I', Exportacion: t.ce?.on ? '02' : '01', MetodoPago: credit ? 'PUE' : t.metodoPago || 'PUE', LugarExpedicion: co.cp,
  },
  pub && satName(c.name) === 'PUBLICO EN GENERAL' ? x('cfdi:InformacionGlobal', { Periodicidad: '01', Meses: t.date.slice(5, 7), Año: t.date.slice(0, 4) }) : null,
  related.length ? x('cfdi:CfdiRelacionados', { TipoRelacion: t.relacion || (credit ? '01' : '04') }, [...new Set(related)].map((u) => x('cfdi:CfdiRelacionado', { UUID: u }))) : null,
  emisor(co), receptor(c, co, t.uso || c.uso || (credit ? 'G02' : 'G03')),
  x('cfdi:Conceptos', {}, items.map(({ l, c: k, t: tt, r }) => x('cfdi:Concepto', {
    ClaveProdServ: l.clave, NoIdentificacion: store.items.get(l.itemId)?.sku || null, Cantidad: qty(l.qty === '' || l.qty == null ? 1 : l.qty), ClaveUnidad: l.unidad, Descripcion: l.desc,
    ValorUnitario: (l.qty === '' || l.qty == null ? k.gross / 100 : (l.price || 0) / 100).toFixed(2), Importe: dec(k.gross), Descuento: k.disc ? dec(k.disc) : null, ObjetoImp: tt.length || r.length ? '02' : '01',
  }, tt.length || r.length ? x('cfdi:Impuestos', {},
    tt.length ? x('cfdi:Traslados', {}, tt.map((q) => traslado(q))) : null,
    r.length ? x('cfdi:Retenciones', {}, r.map((q) => x('cfdi:Retencion', { Base: dec(q.base), Impuesto: q.imp, TipoFactor: 'Tasa', TasaOCuota: six(q.rate), Importe: dec(q.val) }))) : null) : null))),
  tr.length || re.length ? x('cfdi:Impuestos', { TotalImpuestosRetenidos: re.length ? dec(re.reduce((s, q) => s + q[1], 0)) : null, TotalImpuestosTrasladados: taxes.length ? dec(taxes.reduce((s, q) => s + q.val, 0)) : null },
    re.length ? x('cfdi:Retenciones', {}, re.map(([imp, v]) => x('cfdi:Retencion', { Impuesto: imp, Importe: dec(v) }))) : null,
    tr.length ? x('cfdi:Traslados', {}, tr.map((q) => traslado(q))) : null) : null,
  extra.length ? x('cfdi:Complemento', {}, t.cp?.on ? cartaPorte(t, store) : null, t.ce?.on ? comercioExterior(t, store) : null) : null);
}
export function splitNum(num) { const m = /^(.*?)-?(\d+)$/.exec(num || ''); return m ? [m[1] || null, String(+m[2])] : [null, num || null]; }

/** Payment receipt (REP): only PPD invoices need one. */
export function buildPayment(t, store) {
  const co = store.company; const c = store.contacts.get(t.contactId);
  const tot = {}; const add = (k, v) => { tot[k] = (tot[k] || 0) + v; };
  const sumT = new Map(); const sumR = new Map();
  const uses = (id) => store.books().uses.get(id) || [];
  const docs = (t.apps || []).map((a) => {
    const doc = store.txns.get(a.id);
    const dc = calc(doc);
    const list = uses(doc.id); const k = list.findIndex((u) => u.src === t.id);
    const mine = k >= 0 ? list[k] : { before: store.books().applied(doc.id), amount: a.amount };
    const n = (k >= 0 ? list.slice(0, k) : list).filter((u) => store.txns.get(u.src)?.type === 'payment').length + 1;
    const p = portion(dc, mine.before, mine.amount);
    const T = []; const R = [];
    for (const [b, r] of [['b16', 0.16], ['b8', 0.08], ['b0', 0], ['bex', null]]) if (p[b]) T.push({ base: p[b], imp: '002', rate: r, val: r === 0.16 ? p.iva16 : r === 0.08 ? p.iva8 : 0 });
    if (p.ieps) T.push({ base: p.net, imp: '003', rate: dc.ieps / dc.net, val: p.ieps });
    const rr = RET_RATE[doc.ret || 'none'];
    if (p.isrRet) R.push({ base: p.net, imp: '001', rate: rr.isr || dc.isrRet / dc.net, val: p.isrRet });
    if (p.ivaRet) R.push({ base: p.net, imp: '002', rate: rr.iva || dc.ivaRet / dc.net, val: p.ivaRet });
    for (const q of T) { const key = `${q.imp}|${q.rate}`; const g = sumT.get(key) || { ...q, base: 0, val: 0 }; g.base += q.base; g.val += q.val; sumT.set(key, g); }
    for (const q of R) sumR.set(q.imp, (sumR.get(q.imp) || 0) + q.val);
    const [serie, folio] = splitNum(doc.num);
    const has = T.length + R.length;
    return x('pago20:DoctoRelacionado', { IdDocumento: doc.cfdi?.uuid, Serie: serie, Folio: folio, MonedaDR: doc.moneda || 'MXN', EquivalenciaDR: '1', NumParcialidad: n, ImpSaldoAnt: dec(dc.total - mine.before), ImpPagado: dec(mine.amount), ImpSaldoInsoluto: dec(dc.total - mine.before - mine.amount), ObjetoImpDR: has ? '02' : '01' },
      has ? x('pago20:ImpuestosDR', {},
        R.length ? x('pago20:RetencionesDR', {}, R.map((q) => x('pago20:RetencionDR', { BaseDR: dec(q.base), ImpuestoDR: q.imp, TipoFactorDR: 'Tasa', TasaOCuotaDR: six(q.rate), ImporteDR: dec(q.val) }))) : null,
        T.length ? x('pago20:TrasladosDR', {}, T.map((q) => x('pago20:TrasladoDR', { BaseDR: dec(q.base), ImpuestoDR: q.imp, TipoFactorDR: q.rate === null ? 'Exento' : 'Tasa', TasaOCuotaDR: q.rate === null ? null : six(q.rate), ImporteDR: q.rate === null ? null : dec(q.val) }))) : null) : null);
  });
  const k = t.tc || 1; const H = (v) => round(v * k);
  for (const q of sumT.values()) {
    if (q.imp !== '002') continue;
    if (q.rate === null) add('TotalTrasladosBaseIVAExento', H(q.base));
    else { const s = q.rate === 0.16 ? '16' : q.rate === 0.08 ? '8' : '0'; add(`TotalTrasladosBaseIVA${s}`, H(q.base)); add(`TotalTrasladosImpuestoIVA${s}`, H(q.val)); }
  }
  for (const [imp, v] of sumR) add(imp === '001' ? 'TotalRetencionesISR' : 'TotalRetencionesIVA', H(v));
  const mxn = !t.moneda || t.moneda === 'MXN';
  const [serie, folio] = splitNum(t.num);
  const order = ['TotalRetencionesIVA', 'TotalRetencionesISR', 'TotalTrasladosBaseIVA16', 'TotalTrasladosImpuestoIVA16', 'TotalTrasladosBaseIVA8', 'TotalTrasladosImpuestoIVA8', 'TotalTrasladosBaseIVA0', 'TotalTrasladosImpuestoIVA0', 'TotalTrasladosBaseIVAExento'];
  return x('cfdi:Comprobante', { ...spaces('pago20'), Version: '4.0', Serie: serie, Folio: folio, Fecha: at(t.date), SubTotal: '0', Moneda: 'XXX', Total: '0', TipoDeComprobante: 'P', Exportacion: '01', LugarExpedicion: co.cp },
    emisor(co), receptor(c, co, 'CP01'),
    x('cfdi:Conceptos', {}, x('cfdi:Concepto', { ClaveProdServ: '84111506', Cantidad: '1', ClaveUnidad: 'ACT', Descripcion: 'Pago', ValorUnitario: '0', Importe: '0', ObjetoImp: '01' })),
    x('cfdi:Complemento', {}, x('pago20:Pagos', { Version: '2.0' },
      x('pago20:Totales', { ...Object.fromEntries(order.filter((n) => tot[n] !== undefined).map((n) => [n, dec(tot[n])])), MontoTotalPagos: dec(H(t.amount)) }),
      x('pago20:Pago', { FechaPago: at(t.date), FormaDePagoP: t.formaPago || '03', MonedaP: t.moneda || 'MXN', TipoCambioP: mxn ? '1' : t.tc, Monto: dec(t.amount), NumOperacion: t.ref || null }, docs,
        sumT.size || sumR.size ? x('pago20:ImpuestosP', {},
          sumR.size ? x('pago20:RetencionesP', {}, [...sumR].map(([imp, v]) => x('pago20:RetencionP', { ImpuestoP: imp, ImporteP: dec(v) }))) : null,
          sumT.size ? x('pago20:TrasladosP', {}, [...sumT.values()].map((q) => x('pago20:TrasladoP', { BaseP: dec(q.base), ImpuestoP: q.imp, TipoFactorP: q.rate === null ? 'Exento' : 'Tasa', TasaOCuotaP: q.rate === null ? null : six(q.rate), ImporteP: q.rate === null ? null : dec(q.val) }))) : null) : null))));
}

const domicilio = (ns, d) => x(`${ns}:Domicilio`, { Calle: d.calle || null, NumeroExterior: d.numero || null, Colonia: ns === 'cce20' ? null : d.colonia || null, Municipio: d.municipio || null, Estado: d.estado, Pais: d.pais || 'MEX', CodigoPostal: d.cp });

function cartaPorte(t, store) {
  const p = t.cp; const co = store.company; const c = store.contacts.get(t.contactId);
  const weight = p.mercancias.reduce((s, m) => s + Number(m.peso || 0), 0);
  return x('cartaporte31:CartaPorte', { Version: '3.1', IdCCP: p.id, TranspInternac: 'No', TotalDistRec: Number(p.distancia || 0).toFixed(2) },
    x('cartaporte31:Ubicaciones', {},
      x('cartaporte31:Ubicacion', { TipoUbicacion: 'Origen', RFCRemitenteDestinatario: p.origen.rfc || co.rfc, FechaHoraSalidaLlegada: at(p.origen.fecha || t.date, `${p.origen.hora || '08:00'}:00`) }, domicilio('cartaporte31', p.origen)),
      x('cartaporte31:Ubicacion', { TipoUbicacion: 'Destino', RFCRemitenteDestinatario: p.destino.rfc || c.rfc, FechaHoraSalidaLlegada: at(p.destino.fecha || t.date, `${p.destino.hora || '18:00'}:00`), DistanciaRecorrida: Number(p.distancia || 0).toFixed(2) }, domicilio('cartaporte31', p.destino))),
    x('cartaporte31:Mercancias', { PesoBrutoTotal: weight.toFixed(3), UnidadPeso: 'KGM', NumTotalMercancias: p.mercancias.length },
      p.mercancias.map((m) => x('cartaporte31:Mercancia', { BienesTransp: m.clave, Descripcion: m.desc, Cantidad: qty(m.cantidad || 1), ClaveUnidad: m.unidad || 'H87', PesoEnKg: Number(m.peso || 0).toFixed(3) })),
      x('cartaporte31:Autotransporte', { PermSCT: p.permiso || 'TPAF01', NumPermisoSCT: p.numPermiso },
        x('cartaporte31:IdentificacionVehicular', { ConfigVehicular: p.config || 'C2', PesoBrutoVehicular: Number(p.pesoVehiculo || 0).toFixed(2), PlacaVM: String(p.placa || '').replace(/[^A-Za-z0-9]/g, ''), AnioModeloVM: p.anio }),
        x('cartaporte31:Seguros', { AseguraRespCivil: p.aseguradora, PolizaRespCivil: p.poliza }))),
    x('cartaporte31:FiguraTransporte', {}, x('cartaporte31:TiposFigura', { TipoFigura: '01', RFCFigura: p.operadorRfc, NumLicencia: p.licencia, NombreFigura: p.operador })));
}

function comercioExterior(t, store) {
  const p = t.ce; const c = store.contacts.get(t.contactId); const co = store.company;
  const usd = (v) => (t.moneda === 'USD' ? v : round((v * (t.tc || 1)) / (p.tcUsd || 1)));
  const lines = t.lines.map((l) => ({ l, v: usd(lineCalc(l).net) }));
  return x('cce20:ComercioExterior', { Version: '2.0', ClaveDePedimento: 'A1', CertificadoOrigen: '0', Incoterm: p.incoterm || 'FOB', TipoCambioUSD: p.tcUsd, TotalUSD: dec(lines.reduce((s, q) => s + q.v, 0)) },
    x('cce20:Emisor', { Curp: isCompanyRfc(co.rfc) ? null : co.curp }, domicilio('cce20', p.emisor)),
    x('cce20:Receptor', { NumRegIdTrib: c.rfc === RFC_EXTRANJERO ? null : c.taxId }, domicilio('cce20', p.receptor)),
    x('cce20:Mercancias', {}, lines.map(({ l, v }, i) => x('cce20:Mercancia', { NoIdentificacion: store.items.get(l.itemId)?.sku || `P${i + 1}`, FraccionArancelaria: l.fraccion || p.fraccion, CantidadAduana: Number(l.qty || 1).toFixed(3), UnidadAduana: p.unidadAduana || '06', ValorUnitarioAduana: (v / 100 / (Number(l.qty) || 1)).toFixed(6), ValorDolares: dec(v) }))));
}

/** One worker's pay receipt (Nómina 1.2). */
export function buildPayslip(t, row, store) {
  const co = store.company; const e = store.employees.get(row.empId);
  const ded = row.imss + row.isr + (row.other || 0);
  const weeks = Math.max(1, Math.floor((Date.parse(t.to) - Date.parse(e.start)) / 6048e5 + 1 / 7));
  const net = row.gross - ded;
  return x('cfdi:Comprobante', { ...spaces('nomina12'), Version: '4.0', Serie: 'N', Folio: `${t.pol?.num || 1}${String((t.rows.indexOf(row) + 1)).padStart(3, '0')}`, Fecha: at(t.date), SubTotal: dec(row.gross), Descuento: ded ? dec(ded) : null, Moneda: 'MXN', Total: dec(net), TipoDeComprobante: 'N', Exportacion: '01', MetodoPago: 'PUE', LugarExpedicion: co.cp },
    emisor(co), x('cfdi:Receptor', { Rfc: e.rfc, Nombre: satName(e.name), DomicilioFiscalReceptor: e.cp, RegimenFiscalReceptor: '605', UsoCFDI: 'CN01' }),
    x('cfdi:Conceptos', {}, x('cfdi:Concepto', { ClaveProdServ: '84111505', Cantidad: '1', ClaveUnidad: 'ACT', Descripcion: 'Pago de nómina', ValorUnitario: dec(row.gross), Importe: dec(row.gross), Descuento: ded ? dec(ded) : null, ObjetoImp: '01' })),
    x('cfdi:Complemento', {}, x('nomina12:Nomina', { Version: '1.2', TipoNomina: 'O', FechaPago: t.date, FechaInicialPago: t.from, FechaFinalPago: t.to, NumDiasPagados: Number(row.days).toFixed(3), TotalPercepciones: dec(row.gross), TotalDeducciones: ded ? dec(ded) : null, TotalOtrosPagos: '0.00' },
      x('nomina12:Emisor', { Curp: isCompanyRfc(co.rfc) ? null : co.curp, RegistroPatronal: co.registroPatronal || null }),
      x('nomina12:Receptor', { Curp: e.curp, NumSeguridadSocial: e.nss || null, FechaInicioRelLaboral: e.start, Antigüedad: `P${weeks}W`, TipoContrato: e.contract || '01', Sindicalizado: 'No', TipoJornada: '01', TipoRegimen: '02', NumEmpleado: e.num || '1', Departamento: e.dept || null, Puesto: e.job || null, RiesgoPuesto: e.risk || '1', PeriodicidadPago: e.period || '04', Banco: null, SalarioBaseCotApor: dec(row.sbc), SalarioDiarioIntegrado: dec(row.sbc), ClaveEntFed: e.state || 'CMX' }),
      x('nomina12:Percepciones', { TotalSueldos: dec(row.gross), TotalGravado: dec(row.gross), TotalExento: '0.00' },
        x('nomina12:Percepcion', { TipoPercepcion: '001', Clave: '001', Concepto: 'Sueldo', ImporteGravado: dec(row.gross - (row.bonus || 0)), ImporteExento: '0.00' }),
        row.bonus ? x('nomina12:Percepcion', { TipoPercepcion: '038', Clave: '038', Concepto: 'Otros ingresos por salarios', ImporteGravado: dec(row.bonus), ImporteExento: '0.00' }) : null),
      ded ? x('nomina12:Deducciones', { TotalOtrasDeducciones: row.imss + (row.other || 0) ? dec(row.imss + (row.other || 0)) : null, TotalImpuestosRetenidos: row.isr ? dec(row.isr) : null },
        row.imss ? x('nomina12:Deduccion', { TipoDeduccion: '001', Clave: '001', Concepto: 'Seguridad social', Importe: dec(row.imss) }) : null,
        row.isr ? x('nomina12:Deduccion', { TipoDeduccion: '002', Clave: '002', Concepto: 'ISR', Importe: dec(row.isr) }) : null,
        row.other ? x('nomina12:Deduccion', { TipoDeduccion: '004', Clave: '004', Concepto: 'Otros descuentos', Importe: dec(row.other) }) : null) : null,
      x('nomina12:OtrosPagos', {}, x('nomina12:OtroPago', { TipoOtroPago: '002', Clave: '002', Concepto: 'Subsidio para el empleo', Importe: '0.00' }, x('nomina12:SubsidioAlEmpleo', { SubsidioCausado: dec(row.subsidy || 0) }))))));
}

export function cfdiXml(t, store) { return xmlFile(t.type === 'payment' ? buildPayment(t, store) : buildInvoice(t, store), t.cfdi?.prueba ? TEST_NOTE : 'CFDI sin sellar: falta el sello de la empresa y el timbre de un PAC.'); }
export const payslipXml = (t, row, store) => xmlFile(buildPayslip(t, row, store), t.cfdi?.prueba ? TEST_NOTE : 'CFDI sin sellar: falta el sello de la empresa y el timbre de un PAC.');
/** Folio of a test stamp: the leading zeros make it impossible to mistake for a real one. */
export const testUuid = () => `00000000-0000-4000-8000-${Array.from({ length: 12 }, () => '0123456789ABCDEF'[Math.floor(Math.random() * 16)]).join('')}`;
export const cartaPorteId = () => `CCC${crypto.randomUUID().slice(3).toUpperCase()}`;
