/** SAT catalogues used on screen. Codes are the SAT's; the wording is ours. */
export const REGIMENES = [
  ['601', 'General de Ley Personas Morales'], ['603', 'Personas Morales con Fines no Lucrativos'], ['605', 'Sueldos y Salarios'], ['606', 'Arrendamiento'],
  ['608', 'Demás ingresos'], ['610', 'Residentes en el Extranjero'], ['611', 'Dividendos'], ['612', 'Personas Físicas con Actividad Empresarial y Profesional'],
  ['614', 'Ingresos por intereses'], ['616', 'Sin obligaciones fiscales'], ['620', 'Sociedades Cooperativas de Producción'], ['621', 'Incorporación Fiscal'],
  ['622', 'Actividades Agrícolas, Ganaderas, Silvícolas y Pesqueras'], ['623', 'Opcional para Grupos de Sociedades'], ['624', 'Coordinados'],
  ['625', 'Plataformas Tecnológicas'], ['626', 'Régimen Simplificado de Confianza (RESICO)'],
];
export const USOS = [
  ['G01', 'Adquisición de mercancías'], ['G02', 'Devoluciones, descuentos o bonificaciones'], ['G03', 'Gastos en general'], ['I01', 'Construcciones'], ['I02', 'Mobiliario y equipo de oficina'],
  ['I03', 'Equipo de transporte'], ['I04', 'Equipo de cómputo y accesorios'], ['I05', 'Dados, troqueles, moldes y herramental'], ['I06', 'Comunicaciones telefónicas'], ['I08', 'Otra maquinaria y equipo'],
  ['D01', 'Honorarios médicos y gastos hospitalarios'], ['D10', 'Pagos por servicios educativos'], ['S01', 'Sin efectos fiscales'], ['CP01', 'Pagos'], ['CN01', 'Nómina'],
];
export const FORMAS = [
  ['01', 'Efectivo'], ['02', 'Cheque nominativo'], ['03', 'Transferencia electrónica'], ['04', 'Tarjeta de crédito'], ['05', 'Monedero electrónico'], ['06', 'Dinero electrónico'],
  ['08', 'Vales de despensa'], ['12', 'Dación en pago'], ['15', 'Condonación'], ['17', 'Compensación'], ['28', 'Tarjeta de débito'], ['29', 'Tarjeta de servicios'], ['30', 'Aplicación de anticipos'], ['99', 'Por definir'],
];
export const METODOS = [['PUE', 'PUE · Pago en una sola exhibición'], ['PPD', 'PPD · Pago en parcialidades o diferido']];
export const UNIDADES = [['E48', 'Unidad de servicio'], ['H87', 'Pieza'], ['ACT', 'Actividad'], ['HUR', 'Hora'], ['DAY', 'Día'], ['MON', 'Mes'], ['KGM', 'Kilogramo'], ['LTR', 'Litro'], ['MTR', 'Metro'], ['MTK', 'Metro cuadrado'], ['XBX', 'Caja'], ['XPK', 'Paquete'], ['SET', 'Conjunto'], ['TNE', 'Tonelada']];
export const MOTIVOS = [['01', '01 · Con errores, con relación (se sustituye por otra)'], ['02', '02 · Con errores, sin relación'], ['03', '03 · No se llevó a cabo la operación'], ['04', '04 · Operación nominativa en factura global']];
export const RELACIONES = [['01', 'Nota de crédito'], ['02', 'Nota de débito'], ['03', 'Devolución de mercancía'], ['04', 'Sustitución de CFDI previos'], ['07', 'Aplicación de anticipo']];
export const IVAS = [['16', '16%'], ['8', '8%'], ['0', '0%'], ['ex', 'Exento'], ['no', 'No objeto']];
export const IVA_RATE = { 16: 0.16, 8: 0.08, 0: 0, ex: null, no: null };
export const RETENCIONES = [
  ['none', 'Sin retenciones'], ['hon', 'Honorarios o renta: ISR 10% e IVA 10.6667%'], ['resico', 'RESICO: ISR 1.25%'], ['resicoHon', 'RESICO: ISR 1.25% e IVA 10.6667%'], ['flete', 'Autotransporte de carga: IVA 4%'], ['servicios', 'Servicios de personal: IVA 6%'],
];
export const RET_RATE = { none: { isr: 0, iva: 0 }, hon: { isr: 0.1, iva: 0.106667 }, resico: { isr: 0.0125, iva: 0 }, resicoHon: { isr: 0.0125, iva: 0.106667 }, flete: { isr: 0, iva: 0.04 }, servicios: { isr: 0, iva: 0.06 } };
export const DIOT_TERCEROS = [['04', '04 · Proveedor nacional'], ['05', '05 · Proveedor extranjero'], ['15', '15 · Proveedor global']];
export const DIOT_OPS = [['02', '02 · Compra de bienes'], ['03', '03 · Servicios profesionales'], ['06', '06 · Renta (uso o goce)'], ['07', '07 · Importación de bienes o servicios'], ['08', '08 · Importación por transferencia virtual'], ['85', '85 · Otros'], ['87', '87 · Operaciones globales']];
export const DIOT_VALID = { '04': ['02', '03', '06', '08', '85'], '05': ['02', '03', '07', '85'], 15: ['87'] };
export const ESTADOS = [['AGU', 'Aguascalientes'], ['BCN', 'Baja California'], ['BCS', 'Baja California Sur'], ['CAM', 'Campeche'], ['CHP', 'Chiapas'], ['CHH', 'Chihuahua'], ['CMX', 'Ciudad de México'], ['COA', 'Coahuila'], ['COL', 'Colima'], ['DUR', 'Durango'], ['GUA', 'Guanajuato'], ['GRO', 'Guerrero'], ['HID', 'Hidalgo'], ['JAL', 'Jalisco'], ['MEX', 'Estado de México'], ['MIC', 'Michoacán'], ['MOR', 'Morelos'], ['NAY', 'Nayarit'], ['NLE', 'Nuevo León'], ['OAX', 'Oaxaca'], ['PUE', 'Puebla'], ['QUE', 'Querétaro'], ['ROO', 'Quintana Roo'], ['SLP', 'San Luis Potosí'], ['SIN', 'Sinaloa'], ['SON', 'Sonora'], ['TAB', 'Tabasco'], ['TAM', 'Tamaulipas'], ['TLA', 'Tlaxcala'], ['VER', 'Veracruz'], ['YUC', 'Yucatán'], ['ZAC', 'Zacatecas']];
export const CONTRATOS = [['01', 'Por tiempo indeterminado'], ['02', 'Por obra determinada'], ['03', 'Por tiempo determinado'], ['04', 'Por temporada'], ['05', 'Sujeto a prueba'], ['06', 'Capacitación inicial'], ['09', 'Modalidades sin relación de trabajo']];
export const PERIODICIDADES = [['02', 'Semanal', 7], ['03', 'Catorcenal', 14], ['04', 'Quincenal', 15], ['05', 'Mensual', 30]];
export const RIESGOS = [['1', 'Clase I'], ['2', 'Clase II'], ['3', 'Clase III'], ['4', 'Clase IV'], ['5', 'Clase V']];
export const label = (list, code) => list.find((x) => x[0] === String(code))?.[1] || '';

export const RFC_PUBLICO = 'XAXX010101000';
export const RFC_EXTRANJERO = 'XEXX010101000';
const RFC_CHARS = '0123456789ABCDEFGHIJKLMN&OPQRSTUVWXYZ Ñ';

/** '' when the RFC is well formed, otherwise what is wrong with it. */
export function rfcProblem(value) {
  const rfc = String(value || '').toUpperCase().trim();
  if (!rfc) return 'Falta el RFC.';
  if (rfc === RFC_PUBLICO || rfc === RFC_EXTRANJERO) return '';
  const m = /^([A-ZÑ&]{3,4})(\d{2})(\d{2})(\d{2})([A-Z\d]{2})([A\d])$/.exec(rfc);
  if (!m) return 'El RFC no tiene la forma correcta (12 posiciones en empresas, 13 en personas).';
  if (+m[3] < 1 || +m[3] > 12 || +m[4] < 1 || +m[4] > 31) return 'La fecha dentro del RFC no es válida.';
  return '';
}
/** The check digit. A few real RFCs were issued without it, so this is only a warning. */
export function rfcDigitOk(value) {
  const rfc = String(value || '').toUpperCase().trim();
  if (rfc === RFC_PUBLICO || rfc === RFC_EXTRANJERO) return true;
  const s = rfc.padStart(13, ' ');
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += Math.max(0, RFC_CHARS.indexOf(s[i])) * (13 - i);
  const r = sum % 11;
  return s[12] === (r === 0 ? '0' : 11 - r === 10 ? 'A' : String(11 - r));
}
export const isCompanyRfc = (rfc) => String(rfc || '').trim().length === 12;
export const isUuid = (s) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(s || ''));
/** Uppercase and without the company type, as the SAT's register keeps names. */
export const satName = (s) => String(s || '').toUpperCase().replace(/\s+/g, ' ').trim().replace(/,?\s+(S\.?\s?A\.?P?\.?I?\.?( DE C\.?\s?V\.?)?|S\.? DE R\.?\s?L\.?( DE C\.?\s?V\.?)?|S\.?\s?C\.?|A\.?\s?C\.?)$/i, '').trim();
