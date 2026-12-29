/** What can be done with a document's CFDI: test stamp, cancel, XML, printed copy; and its ledger entry. */
import { h, icon, fill, download } from '../ui/dom.js';
import { openDialog, confirmBox, toast, attempt, openMenu } from '../ui/overlay.js';
import { field, select, text } from '../ui/fields.js';
import { banner } from '../ui/page.js';
import { store } from '../core/store.js';
import { cfdiProblems, typeLabel, lineCalc, POL_NAMES } from '../core/docs.js';
import { cfdiXml, testUuid, TEST_NOTE } from '../core/cfdi.js';
import { polId } from '../core/econta.js';
import { money, inWords } from '../core/money.js';
import { show, long } from '../core/dates.js';
import { MOTIVOS, REGIMENES, USOS, FORMAS, METODOS, label, isUuid } from '../core/sat.js';

export const canStamp = (t) => ['invoice', 'creditNote', 'payment'].includes(t.type);
const need = (t) => { const e = cfdiProblems(t, store); if (e.length) { openDialog({ title: 'Faltan datos para el CFDI', body: h('div.stack', h('p', 'El SAT pide completar esto:'), h('ul', e.map((x) => h('li', x)))) }); return false; } return true; };
export async function stamp(id) {
  const t = store.txns.get(id); if (!t || !need(t)) return;
  const ok = await openDialog({ title: 'Timbrado de prueba', body: h('div.stack', h('p', 'Se le pone un folio fiscal de prueba para que practiques cobros, cancelaciones y archivos XML.'), banner('warning', h('p', 'No tiene validez fiscal. Para emitirlo de verdad, descarga el XML y tímbralo con tu PAC o en el portal del SAT; al cargar aquí el XML timbrado se relaciona solo.'))), actions: [{ label: 'Timbrar de prueba', primary: true, run: () => { store.save({ ...store.txns.get(id), cfdi: { uuid: testUuid(), status: 'prueba', prueba: true } }, { note: 'timbrado de prueba' }); } }] }).promise;
  if (ok) toast('Timbrado de prueba listo. No tiene validez fiscal.');
}
export function cancelCfdi(id) {
  const t = store.txns.get(id); const real = !t.cfdi.prueba; const f = { motivo: '02', sustituye: '' }; const rep = field('Folio fiscal que lo sustituye', text(f, 'sustituye', { upper: true, placeholder: '00000000-0000-0000-0000-000000000000' })); rep.hidden = true;
  return openDialog({ title: `Cancelar ${typeLabel(t.type).toLowerCase()} ${t.num || ''}`, body: h('div.stack', real ? banner('warning', h('p', 'Esto solo lo registra aquí. Cancélalo también en el portal del SAT o con tu PAC; tu cliente puede tener que aceptarlo.')) : null, field('Motivo', select(f, 'motivo', MOTIVOS, { on: (v) => { rep.hidden = v !== '01'; } })), rep, h('p.muted', 'El documento queda en la lista como cancelado y deja de contar en los libros.')), cancel: 'Volver', actions: [{ label: 'Cancelar CFDI', danger: true, run: () => { if (f.motivo === '01' && !isUuid(f.sustituye)) throw new Error('Escribe el folio fiscal del comprobante que lo sustituye.'); store.voidTxn(id, { cfdi: { ...t.cfdi, status: 'cancelado', motivo: f.motivo, sustituye: f.sustituye || null } }); toast('CFDI cancelado en los libros.'); } }] }).promise;
}
export function downloadXml(t) {
  const real = store.cfdis.get(t.cfdi?.uuid?.toUpperCase())?.xml; if (!real && !need(t)) return;
  download(real || cfdiXml(t, store), `${store.company.rfc}_${t.num || t.cfdi?.uuid || 'cfdi'}.xml`, 'application/xml');
  if (!real) toast(t.cfdi?.prueba ? 'XML de prueba, sin validez fiscal.' : 'XML sin sellar: tu PAC le pone el sello y el timbre.');
}
export function showEntry(id) {
  const t = store.txns.get(id); const L = store.books().byTxn.get(id) || []; const S = (k) => L.reduce((s, e) => s + Math.max(0, k * e.v), 0);
  openDialog({ title: `Póliza de ${POL_NAMES[t.pol?.tipo] || 'diario'} ${polId(t)}`, size: 'wide', body: h('div.stack', h('p.muted', `${long(t.date)} · ${typeLabel(t.type)} ${t.num || ''}`), L.length ? h('div.table-scroll', h('table.report-table', h('thead', h('tr', h('th', 'Cuenta'), h('th', 'Concepto'), h('th.num', 'Cargo'), h('th.num', 'Abono'))), h('tbody', L.map((e) => h('tr', h('td', store.accountName(e.a)), h('td.muted', e.m), h('td.num', e.v > 0 ? money(e.v) : ''), h('td.num', e.v < 0 ? money(-e.v) : ''))), h('tr.rk-emph', h('td', 'Sumas iguales'), h('td'), h('td.num', money(S(1))), h('td.num', money(S(-1))))))) : h('p', 'Este documento no afecta la contabilidad.')) });
}
export async function removeTxn(id) {
  const t = store.txns.get(id); const real = t.cfdi?.uuid && !t.cfdi.prueba;
  if (real) { await cancelCfdi(id); return store.txns.get(id)?.void; }
  if (!(await confirmBox(`¿Borrar ${typeLabel(t.type).toLowerCase()} ${t.num || ''}?`, 'Se quita de los libros. Queda anotado en la auditoría.', { label: 'Borrar', danger: true }))) return false;
  const copy = structuredClone(t); return attempt(() => { store.remove(id); toast('Documento borrado.', { action: { label: 'Deshacer', run: () => attempt(() => store.save(copy)) } }); return true; });
}

const line = (k, v) => (v ? h('div', `${k}${k ? ': ' : ''}${v}`) : null);
export function printDoc(t) {
  const co = store.company; const c = store.contacts.get(t.contactId); const tot = store.calc(t); const fx = t.moneda || 'MXN'; const pay = !tot || ['payment', 'billPayment'].includes(t.type);
  const body = pay
    ? h('table', h('thead', h('tr', h('th', 'Documento'), h('th', 'Folio fiscal'), h('th.num', 'Importe pagado'))), h('tbody', (t.apps || []).map((a) => { const d = store.txns.get(a.id); return h('tr', h('td', `${typeLabel(d?.type)} ${d?.num || ''}`), h('td', d?.cfdi?.uuid || ''), h('td.num', money(a.amount))); })))
    : h('table', h('thead', h('tr', h('th', 'Clave'), h('th', 'Descripción'), h('th.num', 'Cantidad'), h('th.num', 'Precio'), h('th.num', 'Importe'))), h('tbody', t.lines.map((l) => { const k = lineCalc(l); return h('tr', h('td', [l.clave, l.unidad].filter(Boolean).join(' / ')), h('td', l.desc), h('td.num', l.qty === '' ? '1' : l.qty), h('td.num', money(l.qty === '' ? k.gross : l.price)), h('td.num', money(k.gross))); })));
  const total = store.total(t); const sums = pay ? [['Total', total]] : [['Subtotal', tot.gross], ['Descuento', -tot.disc], ['IEPS', tot.ieps], ['IVA', tot.iva], ['ISR retenido', -tot.isrRet], ['IVA retenido', -tot.ivaRet], ['Total', tot.total]].filter(([k, v]) => v || k === 'Subtotal' || k === 'Total');
  printNode(h('div.paper', t.cfdi?.prueba ? h('p.p-test', TEST_NOTE) : null, h('div.p-head', h('div', h('h1', typeLabel(t.type)), h('strong', co.name), line('RFC', co.rfc), line('Régimen', `${co.regimen} ${label(REGIMENES, co.regimen)}`), line('', co.address), line('Lugar de expedición', co.cp)), h('div', h('h2', 'Folio'), h('strong', t.num || ''), line('Fecha', show(t.date)), line('Vence', show(t.dueDate)), t.cfdi?.uuid ? line(t.cfdi.prueba ? 'Folio de prueba' : 'Folio fiscal', t.cfdi.uuid) : line('', 'Sin timbrar'))),
    h('div', h('h2', t.type === 'purchaseOrder' ? 'Proveedor' : 'Receptor'), h('strong', c?.name || ''), line('RFC', c?.rfc), line('Régimen', c?.regimen && `${c.regimen} ${label(REGIMENES, c.regimen)}`), line('Domicilio fiscal', c?.cp), ['invoice', 'creditNote'].includes(t.type) ? line('Uso', label(USOS, t.uso)) : null), body,
    h('div.p-bottom', h('div', h('div', inWords(total, fx)), line('Forma de pago', label(FORMAS, t.formaPago)), line('Método de pago', label(METODOS, t.metodoPago)), line('Moneda', fx === 'MXN' ? '' : `${fx}, tipo de cambio ${t.tc}`), h('p', t.message || '')), h('dl.p-totals', sums.map(([k, v]) => [h('dt', k), h('dd', money(v))])))));
}
export function printNode(node) { let box = document.getElementById('print'); box ||= document.body.appendChild(h('div', { id: 'print' })); fill(box, node); document.body.classList.add('printing'); const end = () => { document.body.classList.remove('printing'); fill(box); }; addEventListener('afterprint', end, { once: true }); setTimeout(() => print(), 30); }

/** The actions offered for a saved document, in lists and inside its form. */
export function actionsFor(t, { close = () => {}, inForm = false } = {}) {
  const out = []; const id = t.id; const then = (fn) => async () => { if (await fn() !== false) close(); };
  const again = () => import('./create.js');
  if (!inForm) out.push({ label: 'Abrir', icon: 'edit', onClick: () => again().then((m) => m.openTxn(id)) });
  if (!t.void && t.type === 'invoice' && store.open(t) > 0) out.push({ label: 'Registrar cobro', icon: 'coins', onClick: () => { close(); again().then((m) => m.create('payment', { contactId: t.contactId, apps: [{ id, amount: store.open(t) }] })); } });
  if (!t.void && t.type === 'bill' && store.open(t) > 0) out.push({ label: 'Registrar pago', icon: 'coins', onClick: () => { close(); again().then((m) => m.create('billPayment', { contactId: t.contactId, apps: [{ id, amount: store.open(t) }] })); } });
  if (!t.void && t.type === 'invoice') out.push({ label: 'Hacer nota de crédito', icon: 'receipt', onClick: () => { close(); again().then((m) => m.create('creditNote', { contactId: t.contactId, ret: t.ret, moneda: t.moneda, tc: t.tc, lines: structuredClone(t.lines), apps: [{ id, amount: store.open(t) }] })); } });
  if (t.type === 'estimate' && t.status !== 'converted') out.push({ label: 'Convertir en factura', icon: 'invoice', onClick: () => { close(); again().then((m) => m.create('invoice', { contactId: t.contactId, lines: structuredClone(t.lines), ret: t.ret, moneda: t.moneda, tc: t.tc, sourceId: id })); } }, { label: 'Marcar como aceptada', icon: 'check', onClick: () => { store.save({ ...t, status: 'accepted' }); close(); } }, { label: 'Marcar como rechazada', icon: 'x', onClick: () => { store.save({ ...t, status: 'rejected' }); close(); } });
  if (t.type === 'purchaseOrder' && t.status !== 'closed') out.push({ label: 'Convertir en factura de proveedor', icon: 'invoice', onClick: () => { close(); again().then((m) => m.create('bill', { contactId: t.contactId, lines: structuredClone(t.lines), sourceId: id })); } });
  if (canStamp(t) && !t.void && !t.cfdi?.uuid) out.push({ label: 'Timbrar de prueba', icon: 'stamp', onClick: then(() => stamp(id)) });
  if (canStamp(t) || t.cfdi?.uuid) out.push({ label: 'Descargar XML', icon: 'download', onClick: () => downloadXml(t) });
  if (!['journal', 'transfer', 'empMove', 'invAdj', 'payroll'].includes(t.type)) out.push({ label: 'Imprimir o guardar PDF', icon: 'print', onClick: () => printDoc(t) });
  if (!['estimate', 'purchaseOrder'].includes(t.type)) out.push({ label: 'Ver póliza', icon: 'book', onClick: () => showEntry(id) });
  if (!['payroll'].includes(t.type)) out.push({ label: 'Duplicar', icon: 'copy', onClick: () => { const c = structuredClone(t); for (const k of ['id', 'seq', 'pol', 'cfdi', 'apps', 'void', 'num', 'status', 'dueDate', 'date', 'relacion', 'replaces']) delete c[k]; close(); again().then((m) => m.create(t.type, c)); } });
  if (!t.void && !['payment', 'billPayment', 'creditNote', 'vendorCredit', 'payroll', 'invAdj'].includes(t.type)) out.push({ label: 'Repetir cada cierto tiempo', icon: 'repeat', onClick: () => import('./policies.js').then((m) => m.editRecurring({ template: structuredClone(t) })) });
  out.push('sep');
  if (t.cfdi?.uuid && !t.void) out.push({ label: 'Cancelar CFDI', icon: 'fileNo', danger: true, onClick: then(async () => { await cancelCfdi(id); return !!store.txns.get(id)?.void; }) });
  if (!t.cfdi?.uuid || t.cfdi.prueba) out.push({ label: 'Borrar', icon: 'trash', danger: true, onClick: then(async () => !!(await removeTxn(id))) });
  return out.at(-1) === 'sep' ? out.slice(0, -1) : out;
}
export const rowMenu = (t) => { const b = h('button.icon-btn', { type: 'button', 'aria-label': `Acciones de ${typeLabel(t.type)} ${t.num || ''}`, 'aria-haspopup': 'menu', 'aria-expanded': 'false', onclick: () => openMenu(b, actionsFor(t), { end: true }) }, icon('down', 16)); return b; };
