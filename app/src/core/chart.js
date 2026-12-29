/**
 * The starting chart of accounts. Numbers follow the SAT's grouping codes
 * (Anexo 24), so the electronic accounting files need no extra mapping.
 * [number, name, role, options]
 */
const LIST = [
  ['101', 'Caja'], ['101.01', 'Caja y efectivo', 'cash', { bank: 'cash' }],
  ['102', 'Bancos'], ['102.01', 'Bancos nacionales', null, { bank: 'bank' }],
  ['105', 'Clientes'], ['105.01', 'Clientes nacionales', 'ar'],
  ['107', 'Deudores diversos'], ['107.01', 'Funcionarios y empleados', 'employees'], ['107.05', 'Otros deudores diversos'],
  ['113', 'Impuestos a favor'], ['113.01', 'IVA a favor y retenido por clientes', 'ivaRetCustomers'], ['113.02', 'ISR a favor y retenido por clientes', 'isrRetCustomers'],
  ['114', 'Pagos provisionales'], ['114.01', 'Pagos provisionales de ISR', 'isrProvisional'],
  ['115', 'Inventario'], ['115.01', 'Inventario', 'inventory'],
  ['118', 'Impuestos acreditables pagados'], ['118.01', 'IVA acreditable pagado', 'ivaInPaid'],
  ['119', 'Impuestos acreditables por pagar'], ['119.01', 'IVA pendiente de pago', 'ivaInPending'],
  ['120', 'Anticipo a proveedores'], ['120.01', 'Anticipo a proveedores nacional', 'supplierAdvance'],
  ['153', 'Maquinaria y equipo'], ['153.01', 'Maquinaria y equipo'],
  ['154', 'Automóviles y equipo de transporte'], ['154.01', 'Automóviles, camionetas y camiones'],
  ['155', 'Mobiliario y equipo de oficina'], ['155.01', 'Mobiliario y equipo de oficina'],
  ['156', 'Equipo de cómputo'], ['156.01', 'Equipo de cómputo', 'computers'],
  ['171', 'Depreciación acumulada'], ['171.02', 'Depreciación acumulada de maquinaria y equipo'], ['171.03', 'Depreciación acumulada de automóviles'], ['171.04', 'Depreciación acumulada de mobiliario y equipo'], ['171.05', 'Depreciación acumulada de equipo de cómputo'],
  ['184', 'Depósitos en garantía'], ['184.03', 'Otros depósitos en garantía'],
  ['201', 'Proveedores'], ['201.01', 'Proveedores nacionales', 'ap'],
  ['205', 'Acreedores diversos a corto plazo'], ['205.02', 'Acreedores diversos nacionales'], ['205.06', 'Tarjetas de crédito y otros acreedores', null, { bank: 'card' }],
  ['206', 'Anticipo de clientes'], ['206.01', 'Anticipo de clientes nacional', 'customerAdvance'],
  ['208', 'Impuestos trasladados cobrados'], ['208.01', 'IVA trasladado cobrado', 'ivaOutPaid'], ['208.02', 'IEPS trasladado cobrado', 'iepsOutPaid'],
  ['209', 'Impuestos trasladados no cobrados'], ['209.01', 'IVA trasladado no cobrado', 'ivaOutPending'], ['209.02', 'IEPS trasladado no cobrado', 'iepsOutPending'],
  ['210', 'Provisión de sueldos y salarios por pagar'], ['210.01', 'Provisión de sueldos y salarios por pagar', 'wagesPayable'],
  ['211', 'Provisión de contribuciones de seguridad social'], ['211.01', 'Provisión de IMSS patronal por pagar', 'imssPayable'], ['211.02', 'Provisión de SAR por pagar', 'sarPayable'], ['211.03', 'Provisión de Infonavit por pagar', 'infonavitPayable'],
  ['213', 'Impuestos y derechos por pagar'], ['213.01', 'IVA por pagar', 'ivaPayable'], ['213.03', 'ISR por pagar', 'isrPayable'],
  ['216', 'Impuestos retenidos'], ['216.01', 'Impuestos retenidos de ISR por sueldos', 'isrWages'], ['216.04', 'Impuestos retenidos de ISR por servicios y rentas', 'isrRetPayable'], ['216.10', 'Impuestos retenidos de IVA', 'ivaRetPayable'], ['216.11', 'Retenciones de IMSS a los trabajadores', 'imssWages'],
  ['252', 'Documentos por pagar a largo plazo'], ['252.01', 'Documentos bancarios y financieros por pagar'],
  ['301', 'Capital social'], ['301.01', 'Capital fijo'],
  ['304', 'Resultado de ejercicios anteriores'], ['304.01', 'Utilidad de ejercicios anteriores', 'retained'], ['304.03', 'Resultado integral de ejercicios anteriores', 'opening'],
  ['305', 'Resultado del ejercicio'], ['305.01', 'Utilidad del ejercicio', 'yearResult'],
  ['401', 'Ingresos'], ['401.01', 'Ventas y servicios a la tasa general', 'sales'], ['401.04', 'Ventas y servicios a la tasa 0%', 'sales0'], ['401.07', 'Ventas y servicios exentos', 'salesExempt'],
  ['402', 'Devoluciones, descuentos o bonificaciones sobre ingresos'], ['402.01', 'Devoluciones y descuentos sobre ventas', 'salesReturns'],
  ['403', 'Otros ingresos'], ['403.01', 'Otros ingresos'],
  ['501', 'Costo de venta y servicio'], ['501.01', 'Costo de venta', 'cogs'],
  ['601', 'Gastos generales'], ['601.01', 'Sueldos y salarios', 'wages'], ['601.26', 'Cuotas al IMSS', 'imssExpense'], ['601.27', 'Aportaciones al Infonavit', 'infonavitExpense'], ['601.28', 'Aportaciones al SAR', 'sarExpense'],
  ['601.34', 'Honorarios a personas físicas'], ['601.38', 'Honorarios a personas morales'], ['601.45', 'Arrendamiento a personas físicas'], ['601.46', 'Arrendamiento a personas morales'],
  ['601.48', 'Combustibles y lubricantes'], ['601.49', 'Viáticos y gastos de viaje'], ['601.50', 'Teléfono e internet'], ['601.51', 'Agua'], ['601.52', 'Energía eléctrica'], ['601.54', 'Limpieza'],
  ['601.55', 'Papelería y artículos de oficina'], ['601.56', 'Mantenimiento y conservación'], ['601.57', 'Seguros y fianzas'], ['601.58', 'Otros impuestos y derechos'], ['601.60', 'Cuotas y suscripciones'], ['601.61', 'Propaganda y publicidad'], ['601.62', 'Capacitación al personal'],
  ['601.72', 'Fletes y acarreos'], ['601.83', 'Gastos no deducibles', 'nonDeductible', { nd: true }], ['601.84', 'Otros gastos generales', 'otherExpense'],
  ['611', 'Impuesto sobre la renta'], ['611.01', 'Impuesto sobre la renta', 'isrExpense'],
  ['613', 'Depreciación contable'], ['613.02', 'Depreciación de maquinaria y equipo'], ['613.03', 'Depreciación de automóviles'], ['613.04', 'Depreciación de mobiliario y equipo'], ['613.05', 'Depreciación de equipo de cómputo'],
  ['701', 'Gastos financieros'], ['701.01', 'Pérdida cambiaria', 'fxLoss'], ['701.04', 'Intereses a cargo bancario'], ['701.10', 'Comisiones bancarias', 'bankFees'],
  ['702', 'Productos financieros'], ['702.01', 'Utilidad cambiaria', 'fxGain'], ['702.04', 'Intereses a favor bancarios'],
];

export const CLASSES = { 1: 'Activo', 2: 'Pasivo', 3: 'Capital', 4: 'Ingresos', 5: 'Costos', 6: 'Gastos', 7: 'Resultado financiero' };

/** 'D' or 'A': the side on which the account normally carries its balance. */
export function nature(num) {
  const major = String(num).slice(0, 3);
  if (['171', '172', '183'].includes(major)) return 'A';
  if (major === '402' || major === '503' ) return major === '402' ? 'D' : 'A';
  if (String(num).startsWith('304.02') || String(num).startsWith('305.02')) return 'D';
  if (major === '702' || major === '704') return 'A';
  return ['1', '5', '6', '7'].includes(major[0]) ? 'D' : 'A';
}
export const isResult = (num) => '4567'.includes(String(num)[0]);
/** Fixed and deferred assets, below the current ones on the balance sheet. */
export const isLongTermAsset = (num) => String(num)[0] === '1' && +String(num).slice(0, 3) >= 151;
export const isLongTermDebt = (num) => String(num)[0] === '2' && +String(num).slice(0, 3) >= 251;

export function defaultAccounts() {
  const ids = new Map();
  return LIST.map(([num, name, role, opt]) => {
    const id = `a${num}`;
    ids.set(num, id);
    const parent = num.includes('.') ? ids.get(num.split('.')[0]) : null;
    return { id, num, name, parentId: parent, sat: num, role: role || null, active: true, ...(opt || {}) };
  });
}

/** Which expense account a product or service code usually belongs to. */
const BY_PRODUCT = [
  ['1510', '601.48'], ['8313', '601.52'], ['831018', '601.52'], ['831015', '601.51'], ['8311', '601.50'], ['8116', '601.50'], ['8013', 'rent'], ['8411', 'fees'], ['8412', '701.10'], ['8413', '601.57'], ['8012', 'fees'], ['8010', 'fees'], ['8111', 'fees'],
  ['8210', '601.61'], ['8014', '601.61'], ['9010', '601.49'], ['9011', '601.49'], ['7811', '601.49'], ['7810', '601.72'], ['4321', '156.01'], ['4412', '601.55'], ['1411', '601.55'], ['4410', '601.55'], ['7210', '601.56'], ['7215', '601.56'], ['7818', '601.56'], ['7611', '601.54'], ['4713', '601.54'], ['8610', '601.62'], ['5610', '155.01'], ['9315', '601.58'],
];
export function suggestAccount(clave, rfc) {
  const hit = BY_PRODUCT.filter(([p]) => String(clave || '').startsWith(p)).sort((a, b) => b[0].length - a[0].length)[0]?.[1];
  const company = String(rfc || '').length === 12;
  if (hit === 'rent') return company ? '601.46' : '601.45';
  if (hit === 'fees') return company ? '601.38' : '601.34';
  return hit || '601.84';
}
