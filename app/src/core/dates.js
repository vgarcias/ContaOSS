/** Dates are "YYYY-MM-DD" text, so they sort as text and never shift with the time zone. */
export const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const p2 = (n) => String(n).padStart(2, '0');
export const iso = (y, m, d) => `${y}-${p2(m)}-${p2(d)}`;
export const today = () => { const d = new Date(); return iso(d.getFullYear(), d.getMonth() + 1, d.getDate()); };
const utc = (s) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
const fromUtc = (t) => new Date(t).toISOString().slice(0, 10);
export const addDays = (s, n) => fromUtc(utc(s) + n * 864e5);
export const daysBetween = (a, b) => Math.round((utc(b) - utc(a)) / 864e5);
export const monthStart = (s) => `${s.slice(0, 7)}-01`;
export const lastDay = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
export const monthEnd = (s) => iso(+s.slice(0, 4), +s.slice(5, 7), lastDay(+s.slice(0, 4), +s.slice(5, 7)));
export function addMonths(s, n) {
  const k = +s.slice(0, 4) * 12 + (+s.slice(5, 7) - 1) + n;
  const y = Math.floor(k / 12); const m = (k % 12) + 1;
  return iso(y, m, Math.min(+s.slice(8, 10), lastDay(y, m)));
}
export const yearStart = (s) => `${s.slice(0, 4)}-01-01`;
export const yearEnd = (s) => `${s.slice(0, 4)}-12-31`;
export const show = (s) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : '');
export const monthLabel = (s) => { const m = MONTHS[+s.slice(5, 7) - 1]; return `${m[0].toUpperCase()}${m.slice(1)} ${s.slice(0, 4)}`; };
export const long = (s) => `${+s.slice(8, 10)} de ${MONTHS[+s.slice(5, 7) - 1]} de ${s.slice(0, 4)}`;

/** Reads 5/3/26, 05-03-2026, 2026-03-05, 5 mar 2026, 20260305. Day first, as in Mexico. */
export function parseDate(text) {
  const s = String(text ?? '').trim().toLowerCase();
  if (!s) return null;
  let m = /^(\d{4})[-/.]?(\d{2})[-/.]?(\d{2})/.exec(s);
  if (m) return valid(+m[1], +m[2], +m[3]);
  m = /^(\d{1,2})[-/. ](\d{1,2})(?:[-/. ](\d{2,4}))?$/.exec(s.replace(/\s+\d{1,2}:\d{2}.*$/, ''));
  if (m) return valid(year(m[3]), +m[2], +m[1]);
  m = /^(\d{1,2})[-/. ]+(?:de )?([a-zñ]{3,})\.?[-/. ]*(?:de )?(\d{2,4})?/.exec(s);
  if (m) { const k = MONTHS.findIndex((x) => x.startsWith(m[2].slice(0, 3))); if (k >= 0) return valid(year(m[3]), k + 1, +m[1]); }
  return null;
}
const year = (y) => (y ? (y.length <= 2 ? 2000 + +y : +y) : +today().slice(0, 4));
const valid = (y, m, d) => (m >= 1 && m <= 12 && d >= 1 && d <= lastDay(y, m) ? iso(y, m, d) : null);

export const PERIODS = [['thisMonth', 'Este mes'], ['lastMonth', 'Mes anterior'], ['thisQuarter', 'Este trimestre'], ['ytd', 'Este año a la fecha'], ['thisYear', 'Este año'], ['lastYear', 'Año anterior'], ['last365', 'Últimos 12 meses'], ['all', 'Todas las fechas'], ['custom', 'Personalizado']];
export function range(key, now = today()) {
  switch (key) {
    case 'thisMonth': return { from: monthStart(now), to: monthEnd(now) };
    case 'lastMonth': { const p = addMonths(monthStart(now), -1); return { from: p, to: monthEnd(p) }; }
    case 'thisQuarter': { const q = iso(+now.slice(0, 4), Math.floor((+now.slice(5, 7) - 1) / 3) * 3 + 1, 1); return { from: q, to: monthEnd(addMonths(q, 2)) }; }
    case 'ytd': return { from: yearStart(now), to: now };
    case 'thisYear': return { from: yearStart(now), to: yearEnd(now) };
    case 'lastYear': { const y = `${+now.slice(0, 4) - 1}-01-01`; return { from: y, to: yearEnd(y) }; }
    case 'last365': return { from: addDays(addMonths(now, -12), 1), to: now };
    default: return { from: null, to: null };
  }
}
export const inRange = (d, { from, to }) => (!from || d >= from) && (!to || d <= to);
