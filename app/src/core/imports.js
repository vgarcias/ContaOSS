/** Journal entries, contacts and accounts out of a spreadsheet. */
import { findColumns } from './tables.js';
import { parseDate } from './dates.js';
import { parseMoney, money } from './money.js';
import { isUuid, rfcProblem } from './sat.js';

const POL = { date: /^(fecha|date)/, tipo: /^(tipo|clase)/, num: /^(numero|num|poliza|folio|no\.?)/, account: /^(cuenta|codigo|no\.? ?cuenta)/, debit: /^(cargo|debe|debito)/, credit: /^(abono|haber|credito)/, memo: /^(concepto|descripcion|detalle)/, uuid: /(uuid|folio fiscal)/ };
export const POL_TEMPLATE = [['Fecha', 'Tipo', 'Número', 'Cuenta', 'Cargo', 'Abono', 'Concepto', 'UUID'], ['31/01/2026', 'Diario', '1', '613.05', '1500.00', '', 'Depreciación de equipo de cómputo', ''], ['31/01/2026', 'Diario', '1', '171.05', '', '1500.00', 'Depreciación de equipo de cómputo', '']];

/** Rows into entries: a new one starts whenever the date, type or number changes. Each carries its own errors. */
export function readPolicies(rows, store) {
  const { cols, row, score } = findColumns(rows, POL);
  if (score < 4 || cols.date === undefined || cols.account === undefined || cols.debit === undefined || cols.credit === undefined) throw new Error('El archivo necesita las columnas Fecha, Cuenta, Cargo y Abono. Descarga la plantilla para ver el orden.');
  const groups = new Map(); const at = (r, k) => (cols[k] === undefined ? '' : r[cols[k]] || '');
  let last = null;
  rows.slice(row + 1).forEach((r, i) => {
    const line = row + i + 2; const raw = at(r, 'date') || (last ? '' : 'x');
    if (!at(r, 'account') && !at(r, 'debit') && !at(r, 'credit')) return;
    const date = raw ? parseDate(raw) : last.date;
    const t = String(at(r, 'tipo') || (raw ? 'D' : last?.tipo || 'D')).trim().toUpperCase(); const tipo = t[0] === 'I' || t === '1' ? 'I' : t[0] === 'E' || t === '2' ? 'E' : 'D';
    const num = at(r, 'num') || (raw ? '' : last?.num || '');
    const key = `${date}|${tipo}|${num}`; let g = groups.get(key);
    if (!g) groups.set(key, g = { date, polTipo: tipo, num, memo: at(r, 'memo'), lines: [], errors: [] });
    last = { date, tipo, num };
    if (!date) g.errors.push(`Renglón ${line}: no entiendo la fecha «${raw}».`);
    const code = String(at(r, 'account')).trim().split(/\s/)[0]; const a = store.byNum(code) || store.byNum(code.replace(/-/g, '.'));
    if (!a) g.errors.push(`Renglón ${line}: la cuenta ${code || 'vacía'} no existe en el catálogo.`); else if (store.hasChildren(a.id)) g.errors.push(`Renglón ${line}: ${a.num} agrupa subcuentas; usa una de ellas.`);
    const uuid = at(r, 'uuid').toUpperCase(); if (uuid && !isUuid(uuid)) g.errors.push(`Renglón ${line}: el folio fiscal no es válido.`);
    g.lines.push({ accountId: a?.id || null, debit: parseMoney(at(r, 'debit')) || 0, credit: parseMoney(at(r, 'credit')) || 0, memo: at(r, 'memo'), uuid: uuid || null });
  });
  const out = [...groups.values()];
  for (const g of out) { const d = g.lines.reduce((s, l) => s + l.debit - l.credit, 0); g.total = g.lines.reduce((s, l) => s + l.debit, 0); if (d) g.errors.push(`No cuadra por ${money(Math.abs(d))}.`); }
  if (!out.length) throw new Error('El archivo no tiene movimientos.');
  return out;
}

const CON = { name: /^(nombre|razon|cliente|proveedor|denominacion)/, rfc: /^rfc/, regimen: /^regimen/, cp: /^(cp|c\.p|codigo postal|domicilio fiscal)/, email: /^(correo|email|e-mail)/, phone: /^(tel|celular)/ };
export const CON_TEMPLATE = [['Nombre', 'RFC', 'Régimen', 'CP', 'Correo', 'Teléfono'], ['Ejemplo Industrial', 'XIA190128J61', '601', '76343', 'compras@ejemplo.mx', '5555550100']];
export function readContacts(rows, kind, store) {
  const { cols, row } = findColumns(rows, CON);
  if (cols.name === undefined) throw new Error('El archivo necesita al menos la columna Nombre.');
  const at = (r, k) => String(cols[k] === undefined ? '' : r[cols[k]] || '').trim(); const have = new Set([...store.contacts.values()].filter((c) => c.kind === kind).map((c) => c.rfc || c.name));
  const out = { list: [], skipped: 0, warnings: [] };
  for (const r of rows.slice(row + 1)) {
    const c = { kind, name: at(r, 'name'), rfc: at(r, 'rfc').toUpperCase(), regimen: at(r, 'regimen').slice(0, 3), cp: at(r, 'cp').padStart(at(r, 'cp') ? 5 : 0, '0'), email: at(r, 'email'), phone: at(r, 'phone'), terms: store.settings.paymentTerms, uso: 'G03', diotTercero: '04', diotOp: '85' };
    if (!c.name) continue; if (have.has(c.rfc || c.name)) { out.skipped++; continue; } have.add(c.rfc || c.name);
    if (c.rfc && rfcProblem(c.rfc)) out.warnings.push(`${c.name}: ${rfcProblem(c.rfc)}`); out.list.push(c);
  }
  return out;
}
