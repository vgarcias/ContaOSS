/** The form shared by every document with lines: sales on one side, purchases on the other. */
import { h, icon, fill } from '../ui/dom.js';
import { openForm, toast } from '../ui/overlay.js';
import { field, text, area, select, amount, date, check, accountPick, contactPick, itemPick, employeePick } from '../ui/fields.js';
import { amt, banner, btn, badge } from '../ui/page.js';
import { store } from '../core/store.js';
import { SALES, calc, lineCalc, typeLabel } from '../core/docs.js';
import { USOS, FORMAS, METODOS, UNIDADES, IVAS, RETENCIONES, ESTADOS, RELACIONES } from '../core/sat.js';
import { cartaPorteId } from '../core/cfdi.js';
import { today, addDays, daysBetween, show } from '../core/dates.js';
import { money } from '../core/money.js';
import { actionsFor, canStamp, stamp } from './stamp.js';
import { create } from './create.js';

const CURRENCIES = [['MXN', 'Peso mexicano'], ['USD', 'Dólar estadounidense'], ['EUR', 'Euro']];
const TERMS = [['0', 'De contado'], ['8', '8 días'], ['15', '15 días'], ['30', '30 días'], ['45', '45 días'], ['60', '60 días'], ['90', '90 días']];
const blank = (t) => ({ itemId: null, accountId: null, desc: '', qty: 1, price: 0, disc: 0, iva: '16', clave: '', unidad: SALES.includes(t.type) ? 'E48' : '' });

export function docForm(preset) {
  const { type } = preset; const old = preset.id ? store.txns.get(preset.id) : null; const sales = SALES.includes(type); const inv = type === 'invoice'; const now = today(); const { sourceId } = preset;
  const t = { date: now, num: '', contactId: null, moneda: 'MXN', tc: 1, ret: 'none', memo: '', lines: [], apps: [], ...(inv ? { metodoPago: 'PPD', formaPago: '99', uso: 'G03', terms: store.settings.paymentTerms, message: store.settings.message } : type === 'creditNote' ? { formaPago: '03', uso: 'G02', relacion: '01' } : type === 'expense' ? { accountId: store.settings.defaultBankId, formaPago: '03' } : {}), ...structuredClone(preset) };
  delete t.sourceId; if (!t.num && !old) t.num = store.nextNum(type) || '';
  if (['invoice', 'bill', 'estimate'].includes(type)) t.dueDate ||= addDays(t.date, Number(t.terms ?? store.settings.paymentTerms ?? 30));
  if (!t.lines.length) t.lines.push(blank(t)); let first = ''; const locked = t.void || (store.settings.closeDate && old && old.date <= store.settings.closeDate); const real = t.cfdi?.uuid && !t.cfdi.prueba;
  const nd = (id) => !!store.accounts.get(id)?.nd; const headline = h('div.doc-amount'); const totals = h('dl.doc-totals'); const tbody = h('tbody'); const party = h('div.small.muted'); const appsBox = h('div'); const tcBox = h('div', { style: { display: 'contents' } });

  const paint = () => {
    const c = calc(t, nd); const sum = (k, v, cls = '') => (v ? h('div.tot-row', { class: cls }, h('dt', k), h('dd', amt(v))) : null);
    headline.textContent = money(c.total);
    fill(totals, sum('Subtotal', c.gross), sum('Descuento', -c.disc), sum('IEPS', c.ieps), sum('IVA 16%', c.iva16), sum('IVA 8%', c.iva8), sum('ISR retenido', -c.isrRet), sum('IVA retenido', -c.ivaRet), h('div.tot-row.tot-total', h('dt', `Total ${t.moneda || 'MXN'}`), h('dd', money(c.total))), t.moneda !== 'MXN' && t.tc > 0 ? h('div.tot-row', h('dt', 'En pesos'), h('dd', amt(Math.round(c.total * t.tc)))) : null, old && ['invoice', 'bill'].includes(type) ? h('div.tot-row', h('dt', 'Saldo pendiente'), h('dd', amt(store.open(old)))) : null);
    for (const [i, l] of t.lines.entries()) { const cell = tbody.children[i]?.querySelector('.line-amount'); if (cell) cell.textContent = money(lineCalc(l).net); }
    if (appsBox.refresh) appsBox.refresh(c.total);
  };
  /** An imported amount stands until someone types over it. */
  const touch = (l) => { delete l.x; paint(); };
  const row = (l, i) => {
    const stockLine = !sales && (l.stock || store.items.get(l.itemId)?.track);
    const pickItem = itemPick(l, 'itemId', { on: (id) => { const it = store.items.get(id); if (it) Object.assign(l, { desc: it.desc || it.name, price: sales ? it.price : store.books().stock.get(id)?.last || it.cost || 0, iva: it.iva || '16', clave: it.clave || '', unidad: it.unidad || l.unidad }); delete l.x; lines(i); } });
    const main = sales ? h('div.stack', { style: { gap: '4px' } }, pickItem, h('div.row', { style: { flexWrap: 'nowrap', gap: '4px' } }, text(l, 'clave', { max: 8, placeholder: 'Clave SAT', label: 'Clave del producto o servicio (SAT)' }), select(l, 'unidad', l.unidad && !UNIDADES.some(([k]) => k === l.unidad) ? [[l.unidad, l.unidad], ...UNIDADES] : UNIDADES.map(([k, n]) => [k, `${k} ${n}`]), { label: 'Unidad (SAT)' }))) : stockLine ? pickItem : accountPick(l, 'accountId', { filter: (a) => /^([5671]|403)/.test(a.num) && !a.bank && !['ar', 'employees', 'ivaInPaid', 'ivaInPending'].includes(a.role), on: paint });
    return h('tr', h('td.line-num', i + 1), h('td', { 'data-label': sales ? 'Producto o servicio' : stockLine ? 'Producto' : 'Cuenta', style: { width: '25%' } }, main), h('td', { 'data-label': 'Descripción' }, area(l, 'desc', { rows: 1, label: 'Descripción' })), h('td', { 'data-label': 'Cantidad', style: { width: '78px' } }, text(l, 'qty', { num: true, label: 'Cantidad', on: () => touch(l) })), h('td', { 'data-label': 'Precio', style: { width: '112px' } }, amount(l, 'price', { label: 'Precio unitario', on: () => touch(l) })),
      sales ? h('td', { 'data-label': 'Descuento', style: { width: '96px' } }, amount(l, 'disc', { label: 'Descuento', on: () => touch(l) })) : null, h('td', { 'data-label': 'IVA', style: { width: '104px' } }, select(l, 'iva', IVAS, { label: 'IVA', on: () => touch(l) })), h('td.line-amount.money', { 'data-label': 'Importe', style: { width: '104px' } }), h('td.line-del', h('button.icon-btn', { type: 'button', 'aria-label': `Quitar renglón ${i + 1}`, onclick: () => { t.lines.splice(i, 1); if (!t.lines.length) t.lines.push(blank(t)); lines(); } }, icon('trash', 16))));
  };
  const lines = (focus = -1) => { fill(tbody, t.lines.map(row)); paint(); if (focus >= 0) tbody.children[focus]?.querySelectorAll('input,textarea')[sales ? 2 : 1]?.focus(); };
  const addLine = (extra = {}) => { const prev = t.lines.at(-1); t.lines.push({ ...blank(t), accountId: extra.stock ? null : prev?.accountId || null, iva: prev?.iva || '16', ...extra }); lines(); tbody.lastElementChild.querySelector('input')?.focus(); };

  const due = ['invoice', 'bill', 'estimate'].includes(type) ? date(t, 'dueDate', { label: 'Vencimiento' }) : null;
  const onContact = (id) => {
    const c = store.contacts.get(id); if (!c) { fill(party); return; }
    fill(party, [c.rfc, c.cp && `CP ${c.cp}`, c.regimen && `Régimen ${c.regimen}`].filter(Boolean).join(' · ') || 'Sin datos fiscales', ' ', h('button.btn-link', { type: 'button', onclick: async () => { const { editContact } = await import('./records.js'); if (await editContact(store.contacts.get(id))) onContact(id); } }, 'Editar'));
  };
  const useContact = (id) => {
    const c = store.contacts.get(id); onContact(id); if (!c) return;
    if (inv && c.uso) { t.uso = c.uso; usoSel.value = c.uso; }
    if (due && c.terms !== undefined && c.terms !== null) { t.terms = Number(c.terms); t.dueDate = addDays(t.date, t.terms); due.refresh(); if (termSel) termSel.value = String(t.terms); }
    if (!sales && c.defaultAccountId && t.lines.every((l) => !l.accountId && !l.itemId)) { for (const l of t.lines) l.accountId = c.defaultAccountId; lines(); }
    if (['creditNote', 'vendorCredit'].includes(type)) { t.apps = []; apps(); }
  };
  const usoSel = select(t, 'uso', USOS.map(([k, n]) => [k, `${k} · ${n}`]), {}); const formaSel = select(t, 'formaPago', FORMAS.map(([k, n]) => [k, `${k} · ${n}`]));
  const termSel = due ? select({ terms: String(t.terms ?? (t.dueDate ? daysBetween(t.date, t.dueDate) : 30)) }, 'terms', TERMS, { empty: 'Otro', on: (v) => { if (v) { t.terms = Number(v); t.dueDate = addDays(t.date, t.terms); due.refresh(); } } }) : null;
  const dateIn = date(t, 'date', { on: (v) => { if (due && v) { t.dueDate = addDays(v, Number(t.terms ?? 30)); due.refresh(); } } });
  const cur = select(t, 'moneda', CURRENCIES, { on: () => { if (t.moneda === 'MXN') t.tc = 1; else if (t.tc === 1) t.tc = ''; rate(); paint(); } });
  const rate = () => fill(tcBox, t.moneda && t.moneda !== 'MXN' ? field('Tipo de cambio', text(t, 'tc', { num: true, on: paint }), { hint: 'El publicado en el DOF para la fecha' }) : null);

  /** Credit notes: which invoice they reduce. */
  function apps() {
    const kind = type === 'creditNote' ? 'invoice' : 'bill'; const cur0 = (t.apps || [])[0]; const list = store.list((x) => x.type === kind && x.contactId === t.contactId && !x.void && (store.open(x) > 0 || x.id === cur0?.id));
    const pick = { id: cur0?.id || null }; const info = h('p.small.muted');
    const fit = (total) => { const d = store.txns.get(pick.id); if (!d) { t.apps = []; info.textContent = 'Queda como saldo a favor para aplicarlo después.'; return; } const mine = old?.apps?.find((a) => a.id === d.id)?.amount || 0; const room = store.open(d) + mine; const v = Math.min(room, total); t.apps = v > 0 ? [{ id: d.id, amount: v }] : cur0?.id === d.id ? [{ id: d.id, amount: 0 }] : [{ id: d.id, amount: 0 }]; info.textContent = v ? `Se aplican ${money(v)} a ${d.num}.` : `${d.num} ya está pagada; esta nota queda como saldo a favor.`; };
    appsBox.refresh = fit;
    fill(appsBox, field(kind === 'invoice' ? 'Factura relacionada' : 'Factura del proveedor', select(pick, 'id', list.map((d) => [d.id, `${d.num || 'Sin folio'} · ${show(d.date)} · saldo ${money(store.open(d))}`]), { empty: 'Ninguna', on: () => fit(calc(t, nd).total) })), info, type === 'creditNote' ? h('div.row', { style: { marginTop: '10px' } }, field('Tipo de relación', select(t, 'relacion', RELACIONES)), check(t, 'returns', 'La mercancía regresó al inventario')) : null); fit(calc(t, nd).total);
  }
  if (['creditNote', 'vendorCredit'].includes(type)) apps();

  const meta = h('div.doc-meta', field(type === 'expense' ? 'Fecha del gasto' : 'Fecha', dateIn), due ? field(type === 'estimate' ? 'Válida hasta' : 'Vencimiento', due) : null, inv || type === 'bill' ? field('Condiciones', termSel) : null, field(sales || type === 'purchaseOrder' ? 'Folio' : 'Folio del proveedor', text(t, 'num')), field('Moneda', cur), tcBox,
    inv || type === 'creditNote' ? field('Uso del CFDI', usoSel) : null, inv ? field('Método de pago', select(t, 'metodoPago', METODOS, { on: (v) => { t.formaPago = v === 'PPD' ? '99' : t.formaPago === '99' ? '03' : t.formaPago; formaSel.value = t.formaPago; } })) : null, ['invoice', 'creditNote', 'expense'].includes(type) ? field('Forma de pago', formaSel) : null, type !== 'purchaseOrder' ? field('Retenciones', select(t, 'ret', RETENCIONES, { on: () => { for (const l of t.lines) delete l.x; paint(); } })) : null);
  const person = h('div'); const paidBy = type === 'expense' ? field('Se pagó con', accountPick(t, 'accountId', { filter: (a) => a.bank || a.role === 'employees', on: () => whoPaid() }), { hint: 'Si lo pagó una persona de su bolsa o con un anticipo, elige Funcionarios y empleados.' }) : null;
  const whoPaid = () => fill(person, t.accountId === store.role('employees') ? field('Persona', employeePick(t, 'employeeId')) : null); if (paidBy) whoPaid();
  const th = (x, n) => h('th', { class: n ? 'num' : '' }, x);
  const body = h('div.doc-sheet', h('div.doc-band', h('div.doc-party', field(sales ? 'Cliente' : 'Proveedor', contactPick(t, 'contactId', sales ? 'customer' : 'vendor', { on: useContact }), { required: type !== 'expense' }), party, paidBy, person), h('div.doc-side', h('div.doc-headline', h('div.doc-headline-label', 'Total'), headline, old ? badge(store.status(old)) : null, ' ', t.cfdi?.uuid ? badge(t.cfdi.prueba ? { label: 'Timbre de prueba', tone: 'warning' } : { label: t.void ? 'CFDI cancelado' : 'Con CFDI', tone: t.void ? '' : 'positive' }) : null), meta)),
    t.void ? h('div.doc-note', banner('warning', h('p', 'Está cancelado y ya no cuenta en los libros.'))) : locked ? h('div.doc-note', banner('info', h('p', `Los libros están cerrados hasta el ${show(store.settings.closeDate)}; solo puedes consultarlo.`))) : real ? h('div.doc-note', banner('info', h('p', 'Viene de un CFDI timbrado. Puedes cambiar cuentas y notas; los importes deben quedar iguales al comprobante.'))) : null,
    h('div.doc-lines', h('div.doc-section-title', sales ? 'Conceptos' : 'Detalle'), h('div.lines-scroll', h('table.lines-table', h('thead', h('tr', th(''), th(sales ? 'Producto o servicio' : 'Cuenta'), th('Descripción'), th('Cantidad', 1), th('Precio', 1), sales ? th('Descuento', 1) : null, th('IVA'), th('Importe', 1), th(''))), tbody)), h('div.lines-actions', btn('Agregar renglón', () => addLine(), { small: true, ic: 'plus' }), sales ? null : btn('Agregar producto de inventario', () => addLine({ stock: true }), { small: true, ic: 'box' }))),
    h('div.doc-bottom', h('div.doc-notes', ['creditNote', 'vendorCredit'].includes(type) ? appsBox : null, inv || type === 'estimate' ? field('Mensaje para el cliente', area(t, 'message')) : null, field('Nota interna', area(t, 'memo')), inv ? [cartaPorte(t), comercio(t)] : null), totals));
  rate(); onContact(t.contactId); lines(); if (!old && t.contactId && !preset.dueDate && due) useContact(t.contactId);

  first = JSON.stringify(t);
  const clean = () => { const c = structuredClone(t); c.lines = c.lines.map(({ stock, ...l }) => l); if (c.moneda !== 'MXN' && !(Number(c.tc) > 0)) throw new Error('Escribe el tipo de cambio.'); c.tc = Number(c.tc) || 1; return c; };
  const form = openForm({ title: old ? `${typeLabel(type)} ${t.num || ''}` : `Nueva ${typeLabel(type).toLowerCase()}`.replace(/^Nueva (gasto)/, 'Nuevo $1'), body, dirty: () => JSON.stringify(t) !== first, more: old ? actionsFor(old, { inForm: true, close: () => form.close() }) : [],
    onSave: locked ? null : async (mode) => { const c = clean(); if (real && old && calc(c).total !== store.total(old)) throw new Error('El total ya no coincide con el del CFDI. Regresa los importes a como estaban.'); const s = store.save(c); if (sourceId) { const src = store.txns.get(sourceId); if (src) store.save({ ...src, status: src.type === 'estimate' ? 'converted' : 'closed' }); } if (mode !== 'new') toast(`${typeLabel(type)} ${s.num || ''} ${/a$|Factura|Nota|Orden/.test(typeLabel(type).split(' ')[0]) ? 'guardada' : 'guardado'}.`, canStamp(s) && !s.cfdi?.uuid ? { action: { label: 'Timbrar de prueba', run: () => stamp(s.id) } } : inv ? { action: { label: 'Registrar cobro', run: () => create('payment', { contactId: s.contactId, apps: [{ id: s.id, amount: store.open(s) }] }) } } : {}); }, onNew: old ? null : () => create(type) });
  return form;
}

const place = (d, title) => h('div.stack', h('strong', title), h('div.form-grid', field('Calle', text(d, 'calle')), field('Número', text(d, 'numero')), field('Municipio (clave SAT)', text(d, 'municipio', { max: 5 })), field('Estado', select(d, 'estado', ESTADOS, { empty: 'Elige' })), field('Código postal', text(d, 'cp', { max: 12 }))));
const PERMISOS = [['TPAF01', 'Carga general'], ['TPAF02', 'Transporte privado de carga'], ['TPAF03', 'Materiales y residuos peligrosos'], ['TPXX00', 'Permiso no contemplado']];
const CONFIGS = [['VL', 'Vehículo ligero de carga'], ['C2', 'Camión unitario (2 ejes)'], ['C3', 'Camión unitario (3 ejes)'], ['T2S1', 'Tractocamión 2 ejes, semirremolque 1'], ['T3S2', 'Tractocamión 3 ejes, semirremolque 2'], ['T3S3', 'Tractocamión 3 ejes, semirremolque 3']];
function cartaPorte(t) {
  const box = h('div.stack'); t.cp ||= { on: false }; const p = t.cp;
  const paint = () => { if (!p.on) { fill(box); return; }
    p.id ||= cartaPorteId(); p.origen ||= { estado: '', cp: store.company.cp, fecha: t.date, hora: '08:00' }; p.destino ||= { estado: '', cp: store.contacts.get(t.contactId)?.cp || '', fecha: t.date, hora: '18:00' }; p.mercancias ||= t.lines.filter((l) => l.desc).map((l) => ({ clave: l.clave, desc: l.desc, cantidad: Number(l.qty) || 1, unidad: 'H87', peso: '' })); if (!p.mercancias.length) p.mercancias.push({ clave: '', desc: '', cantidad: 1, unidad: 'H87', peso: '' }); p.permiso ||= 'TPAF01'; p.config ||= 'C2'; const goods = h('div.stack'); const list = () => fill(goods, p.mercancias.map((m, i) => h('div.row', h('div', { style: { flex: '1 1 90px' } }, text(m, 'clave', { placeholder: 'Clave SAT', label: 'Clave del bien', max: 8 })), h('div', { style: { flex: '3 1 160px' } }, text(m, 'desc', { placeholder: 'Descripción', label: 'Descripción' })), h('div', { style: { flex: '1 1 70px' } }, text(m, 'cantidad', { num: true, label: 'Cantidad' })), h('div', { style: { flex: '1 1 90px' } }, text(m, 'peso', { num: true, placeholder: 'Peso en kg', label: 'Peso en kilogramos' })), h('button.icon-btn', { type: 'button', 'aria-label': 'Quitar mercancía', onclick: () => { p.mercancias.splice(i, 1); list(); } }, icon('trash', 16)))), btn('Agregar mercancía', () => { p.mercancias.push({ clave: '', desc: '', cantidad: 1, unidad: 'H87', peso: '' }); list(); }, { small: true, ic: 'plus' })); list();
    fill(box, place(p.origen, 'Origen'), h('div.form-grid', field('Fecha de salida', date(p.origen, 'fecha')), field('Hora', text(p.origen, 'hora', { type: 'time' }))), place(p.destino, 'Destino'), h('div.form-grid', field('Fecha de llegada', date(p.destino, 'fecha')), field('Hora', text(p.destino, 'hora', { type: 'time' })), field('Distancia en km', text(p, 'distancia', { num: true }))), h('strong', 'Mercancías'), goods, h('strong', 'Vehículo y operador'),
      h('div.form-grid', field('Permiso SICT', select(p, 'permiso', PERMISOS)), field('Número de permiso', text(p, 'numPermiso')), field('Configuración', select(p, 'config', CONFIGS)), field('Peso bruto vehicular (toneladas)', text(p, 'pesoVehiculo', { num: true })), field('Placa', text(p, 'placa', { upper: true, max: 7 })), field('Modelo (año)', text(p, 'anio', { max: 4 })), field('Aseguradora', text(p, 'aseguradora')), field('Póliza de seguro', text(p, 'poliza')), field('Operador', text(p, 'operador')), field('RFC del operador', text(p, 'operadorRfc', { upper: true, max: 13 })), field('Licencia', text(p, 'licencia'))));
  };
  paint(); return h('details.more', { open: p.on || null }, h('summary', 'Carta Porte'), h('div.stack', check(p, 'on', 'Incluir complemento Carta Porte 3.1', { on: paint }), box));
}
function comercio(t) {
  const box = h('div.stack'); t.ce ||= { on: false }; const p = t.ce;
  const paint = () => { if (!p.on) { fill(box); return; } p.emisor ||= { estado: '', cp: store.company.cp, pais: 'MEX' }; p.receptor ||= { estado: '', cp: '', pais: 'USA' }; p.incoterm ||= 'FOB'; p.unidadAduana ||= '06'; const r = p.receptor;
    fill(box, h('div.form-grid', field('Tipo de cambio del dólar', text(p, 'tcUsd', { num: true })), field('Incoterm', select(p, 'incoterm', ['EXW', 'FCA', 'FAS', 'FOB', 'CFR', 'CIF', 'CPT', 'CIP', 'DAP', 'DPU', 'DDP'].map((x) => [x, x]))), field('Fracción arancelaria', text(p, 'fraccion', { max: 10 }), { hint: '10 dígitos, con NICO' }), field('Unidad de aduana', select(p, 'unidadAduana', [['01', 'Kilo'], ['06', 'Pieza'], ['08', 'Litro'], ['03', 'Metro lineal'], ['12', 'Juego'], ['99', 'Servicio']]))), place(p.emisor, 'Domicilio de tu empresa'),
      h('div.stack', h('strong', 'Domicilio del cliente en el extranjero'), h('div.form-grid', field('Calle', text(r, 'calle')), field('Ciudad', text(r, 'municipio')), field('Estado o provincia', text(r, 'estado', { upper: true })), field('País (clave de 3 letras)', text(r, 'pais', { upper: true, max: 3 })), field('Código postal', text(r, 'cp')))));
  };
  paint(); return h('details.more', { open: p.on || null }, h('summary', 'Comercio Exterior'), h('div.stack', check(p, 'on', 'Incluir complemento Comercio Exterior 2.0', { on: paint }), box));
}
