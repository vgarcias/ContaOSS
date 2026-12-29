/** Inputs. Each writes straight into an object's key, so forms stay short. */
import { h, icon, uid, fill } from './dom.js';
import { money, parseMoney } from '../core/money.js';
import { show, parseDate, today, addDays } from '../core/dates.js';
import { store } from '../core/store.js';

export function field(label, input, { hint = '', span = 0, required = false } = {}) {
  const root = input.root || input; const target = root.matches?.('input,select,textarea') ? root : root.querySelector?.('input,select,textarea');
  if (target && !target.id) target.id = uid('i');
  return h('div.field', { class: span ? `span-${span}` : '' }, h('label.field-label', { for: target?.id }, label, required ? h('span.req', { 'aria-hidden': 'true' }, ' *') : null), root, hint ? h('div.field-hint', hint) : null);
}
const base = (obj, key, on) => (v) => { obj[key] = v; on?.(v); };

export function text(obj, key, { on, type = 'text', placeholder = '', upper = false, max = null, label = null, num = false, list = null } = {}) {
  const set = base(obj, key, on);
  const i = h('input.input', { type, value: obj[key] ?? '', placeholder, maxlength: max, 'aria-label': label, autocomplete: 'off', class: num ? 'num' : '', inputmode: num ? 'decimal' : null, list });
  i.addEventListener('input', () => { if (upper) { const p = i.selectionStart; i.value = i.value.toUpperCase(); i.setSelectionRange(p, p); } set(num ? (i.value.trim() === '' ? '' : Number(i.value.replace(/,/g, '')) || 0) : upper ? i.value.trim() : i.value); });
  return i;
}
export function area(obj, key, { on, rows = 2, label = null, placeholder = '' } = {}) { const i = h('textarea.input', { rows, 'aria-label': label, placeholder, value: obj[key] ?? '' }); i.addEventListener('input', () => base(obj, key, on)(i.value)); return i; }
export function select(obj, key, options, { on, label = null, empty = null } = {}) {
  const i = h('select.select', { 'aria-label': label }, empty !== null ? h('option', { value: '' }, empty) : null, options.map(([v, t]) => h('option', { value: v }, t)));
  i.value = obj[key] ?? ''; if (i.selectedIndex < 0 && options.length) { i.selectedIndex = 0; }
  i.addEventListener('change', () => base(obj, key, on)(i.value || (empty !== null ? null : ''))); return i;
}
export function check(obj, key, label, { on } = {}) { const i = h('input', { type: 'checkbox', checked: !!obj[key] }); i.addEventListener('change', () => base(obj, key, on)(i.checked)); return h('label.check', i, h('span', label)); }
export function amount(obj, key, { on, label = null, blank = true, placeholder = '' } = {}) {
  const f = (v) => (v === null || v === undefined || v === '' || (blank && !v) ? '' : money(v, ''));
  const i = h('input.input.num', { type: 'text', inputmode: 'decimal', 'aria-label': label, autocomplete: 'off', placeholder, value: f(obj[key]) });
  let last = i.value;
  i.addEventListener('focus', () => { last = i.value; i.select(); });
  i.addEventListener('input', () => { const v = parseMoney(i.value); if (v !== null || !i.value.trim()) base(obj, key, on)(v ?? 0); });
  i.addEventListener('blur', () => { const v = parseMoney(i.value); if (v === null && i.value.trim()) { i.value = last; return; } i.value = f(v ?? 0); });
  i.refresh = () => { if (document.activeElement !== i) i.value = f(obj[key]); };
  return i;
}
/** Type 5/3/26, or T for today, + and - to move a day; the calendar button works too. */
export function date(obj, key, { on, label = null } = {}) {
  const set = base(obj, key, on); const i = h('input.input', { type: 'text', 'aria-label': label, autocomplete: 'off', placeholder: 'dd/mm/aaaa', value: show(obj[key]) });
  const pick = h('input.native-date', { type: 'date', tabindex: '-1', 'aria-hidden': 'true' });
  const go = (v) => { set(v); i.value = show(v); };
  i.addEventListener('keydown', (e) => { const cur = parseDate(i.value) || obj[key] || today(); const all = i.selectionStart === 0 && i.selectionEnd === i.value.length; if (e.key.toLowerCase() === 't') { e.preventDefault(); go(today()); } else if (e.key === '+' || (e.key === '-' && (all || !i.value))) { e.preventDefault(); go(addDays(cur, e.key === '+' ? 1 : -1)); i.select(); } });
  i.addEventListener('blur', () => { const v = parseDate(i.value); if (v) { if (v !== obj[key]) go(v); else i.value = show(v); } else if (!i.value.trim()) { if (obj[key]) set(null); } else i.value = show(obj[key]); });
  pick.addEventListener('change', () => { if (pick.value) go(pick.value); });
  const root = h('div.input-wrap', i, pick, h('button.input-btn', { type: 'button', 'aria-label': 'Elegir fecha', onclick: () => { pick.value = obj[key] || today(); try { pick.showPicker(); } catch { pick.focus(); } } }, icon('calendar', 16)));
  root.refresh = () => { i.value = show(obj[key]); }; return root;
}
export function segmented(obj, key, options, { on, label = '' } = {}) {
  const root = h('div.segmented', { role: 'radiogroup', 'aria-label': label });
  const paint = () => fill(root, options.map(([v, t], n) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(obj[key] === v), tabindex: obj[key] === v ? '0' : '-1', onclick: () => go(v), onkeydown: (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); go(options[(n + d + options.length) % options.length][0]); root.querySelector('[aria-checked=true]')?.focus(); } } }, t)));
  const go = (v) => { obj[key] = v; paint(); on?.(v); }; paint(); return root;
}

const plain = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
/** A list you can type into. options(): [{ id, label, sub, group }]. `create` adds an "Agregar" row. */
export function combo({ value, options, onPick, label = '', placeholder = '', create = null, createLabel = 'Agregar' }) {
  let val = value || null; let list = null; let shown = []; let at = -1;
  const labelOf = (id) => options().find((o) => o.id === id)?.label || '';
  const i = h('input.input', { type: 'text', role: 'combobox', 'aria-expanded': 'false', 'aria-autocomplete': 'list', 'aria-label': label || null, autocomplete: 'off', placeholder, value: labelOf(val) });
  const root = h('div.combo', i, h('button.combo-toggle', { type: 'button', tabindex: '-1', 'aria-label': 'Ver opciones', onmousedown: (e) => { e.preventDefault(); if (list) close(); else { i.focus(); open(''); } } }, icon('down', 16)));
  const pick = (id) => { val = id; i.value = labelOf(id); close(); onPick(id); };
  const doCreate = async () => { const q = i.value.trim(); close(); const r = await create(labelOf(val) === q ? '' : q); if (r) pick(r); else i.value = labelOf(val); };
  function open(q) {
    const w = plain(q).split(/\s+/).filter(Boolean); shown = options().filter((o) => { const s = plain(`${o.label} ${o.sub || ''}`); return w.every((x) => s.includes(x)); }).slice(0, 80);
    if (create) shown.push({ add: true, label: `${createLabel}${q ? ` «${q}»` : ''}` });
    list ||= document.body.appendChild(h('div.combo-list', { role: 'listbox', id: uid('l') })); i.setAttribute('aria-expanded', 'true'); i.setAttribute('aria-controls', list.id);
    at = Math.max(0, shown.findIndex((o) => o.id && o.id === val)); if (q) at = 0;
    let group = null;
    fill(list, shown.length ? shown.flatMap((o, n) => { const g = o.group && o.group !== group ? h('div.combo-group', o.group) : null; group = o.group || group; return [g, h('div.combo-option', { id: `${list.id}-${n}`, role: 'option', 'aria-selected': String(n === at), class: o.add ? 'add-new' : '', onmousedown: (e) => { e.preventDefault(); if (o.add) doCreate(); else pick(o.id); }, onmousemove: () => { if (at !== n) { at = n; mark(); } } }, o.add ? icon('plus', 16) : null, h('span.truncate', o.label), o.sub ? h('span.opt-sub', o.sub) : null)]; }) : h('div.combo-empty', 'Sin resultados'));
    const r = i.getBoundingClientRect(); const width = Math.min(innerWidth - 16, Math.max(r.width, 260)); list.style.width = `${width}px`; list.style.left = `${Math.max(8, Math.min(r.left, innerWidth - width - 8))}px`;
    const under = innerHeight - r.bottom; const H = Math.min(320, list.scrollHeight + 2); if (under < H + 12 && r.top > under) { list.style.top = 'auto'; list.style.bottom = `${innerHeight - r.top + 4}px`; } else { list.style.bottom = 'auto'; list.style.top = `${r.bottom + 4}px`; } mark();
  }
  const mark = () => { list?.querySelectorAll('.combo-option').forEach((n, k) => { n.setAttribute('aria-selected', String(k === at)); if (k === at) { n.scrollIntoView({ block: 'nearest' }); i.setAttribute('aria-activedescendant', n.id); } }); };
  function close() { list?.remove(); list = null; i.setAttribute('aria-expanded', 'false'); i.removeAttribute('aria-activedescendant'); }
  i.addEventListener('focus', () => i.select()); i.addEventListener('click', () => { if (!list) open(''); }); i.addEventListener('input', () => open(i.value));
  i.addEventListener('blur', () => { if (!list) { if (!i.value.trim() && val) { val = null; onPick(null); } else i.value = labelOf(val); return; } close(); const q = i.value.trim(); if (!q) { if (val) { val = null; onPick(null); } } else { const x = options().find((o) => plain(o.label) === plain(q)); if (x && x.id !== val) pick(x.id); else i.value = labelOf(val); } });
  i.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!list) return open(''); at = (at + (e.key === 'ArrowDown' ? 1 : -1) + shown.length) % shown.length; mark(); } else if (e.key === 'Enter' && list) { e.preventDefault(); const o = shown[at]; if (o?.add) doCreate(); else if (o) pick(o.id); } else if (e.key === 'Escape' && list) { e.stopPropagation(); e.preventDefault(); close(); i.value = labelOf(val); } else if (e.key === 'Tab' && list && i.value.trim() && labelOf(val) !== i.value) { const o = shown[at]; if (o && !o.add) pick(o.id); }
    return undefined;
  });
  root.set = (id) => { val = id; i.value = labelOf(id); }; root.input = i; return root;
}

export const accountOptions = (filter = () => true) => () => store.accountList({ postable: true }).filter(filter).map((a) => ({ id: a.id, label: `${a.num} ${a.name}`, group: { 1: 'Activo', 2: 'Pasivo', 3: 'Capital', 4: 'Ingresos', 5: 'Costos', 6: 'Gastos', 7: 'Resultado financiero' }[a.num[0]] }));
export function accountPick(obj, key, { filter, label = 'Cuenta', on, placeholder = 'Elige una cuenta' } = {}) { return combo({ value: obj[key], options: accountOptions(filter), label, placeholder, onPick: (v) => { obj[key] = v; on?.(v); }, create: async (q) => (await import('../views/records.js')).editAccount({ name: q }), createLabel: 'Agregar cuenta' }); }
export function contactPick(obj, key, kind, { label, on } = {}) {
  const name = kind === 'customer' ? 'cliente' : kind === 'vendor' ? 'proveedor' : 'contacto';
  return combo({ value: obj[key], label: label || name, placeholder: `Elige un ${name}`, options: () => [...store.contacts.values()].filter((c) => (kind === 'any' || c.kind === kind) && (c.active !== false || c.id === obj[key])).sort((a, b) => a.name.localeCompare(b.name, 'es')).map((c) => ({ id: c.id, label: c.name, sub: c.rfc })), onPick: (v) => { obj[key] = v; on?.(v); }, create: async (q) => (await import('../views/records.js')).editContact({ kind: kind === 'any' ? 'vendor' : kind, name: q }), createLabel: `Agregar ${name}` });
}
export function itemPick(obj, key, { on } = {}) { return combo({ value: obj[key], label: 'Producto o servicio', placeholder: 'Producto o servicio', options: () => [...store.items.values()].filter((i) => i.active !== false).sort((a, b) => a.name.localeCompare(b.name, 'es')).map((i) => ({ id: i.id, label: i.name, sub: i.track ? `Hay ${+(store.books().stock.get(i.id)?.qty || 0).toFixed(2)}` : i.sku || '' })), onPick: (v) => { obj[key] = v; on?.(v); }, create: async (q) => (await import('../views/records.js')).editItem({ name: q }), createLabel: 'Agregar producto o servicio' }); }
export function employeePick(obj, key, { on } = {}) { return combo({ value: obj[key], label: 'Persona', placeholder: 'Elige a la persona', options: () => [...store.employees.values()].filter((e) => e.active !== false).map((e) => ({ id: e.id, label: e.name, sub: e.rfc })), onPick: (v) => { obj[key] = v; on?.(v); }, create: async (q) => (await import('../views/payroll.js')).editEmployee({ name: q }), createLabel: 'Agregar persona' }); }
