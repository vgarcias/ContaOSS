/** Documents that repeat. Each one is created on its date the next time the program is opened. */
import { today, addDays, addMonths, monthEnd } from './dates.js';

export const EVERY = [['week', 'Cada semana'], ['twoweeks', 'Cada 14 días'], ['month', 'Cada mes'], ['quarter', 'Cada 3 meses'], ['year', 'Cada año']];
export function nextDate(date, every, day = +date.slice(8, 10)) {
  if (every === 'week') return addDays(date, 7);
  if (every === 'twoweeks') return addDays(date, 14);
  // Counted from the first of the month, so a monthly document on the 31st goes back to the 31st after February.
  const first = addMonths(`${date.slice(0, 7)}-01`, every === 'quarter' ? 3 : every === 'year' ? 12 : 1); const last = monthEnd(first);
  const d = `${first.slice(0, 7)}-${String(day).padStart(2, '0')}`; return d > last ? last : d;
}
export function fromTemplate(tpl, date, store) {
  const t = structuredClone(tpl); const gap = t.dueDate && t.date ? (Date.parse(t.dueDate) - Date.parse(t.date)) / 864e5 : null;
  for (const k of ['id', 'seq', 'pol', 'cfdi', 'apps', 'void', 'status', 'replaces', 'relacion']) delete t[k];
  t.date = date; if (gap !== null) t.dueDate = addDays(date, gap); t.num = store.nextNum(t.type) || ''; return t;
}
/** Creates everything that is due. Returns { made, failed: [[name, reason]] }. */
export function runRecurring(store, now = today()) {
  const out = { made: 0, failed: [] };
  for (const r of [...store.recurring.values()]) {
    if (r.active === false) continue;
    let { next } = r; let n = 0;
    try {
      while (next && next <= now && (!r.end || next <= r.end) && n < 60) { store.save(fromTemplate(r.template, next, store), { note: `recurrente «${r.name}»` }); next = nextDate(next, r.every, r.day); n++; out.made++; }
    } catch (e) { out.failed.push([r.name, e.message]); }
    if (next !== r.next) store.put('recurring', { ...r, next }, false);
  }
  return out;
}
