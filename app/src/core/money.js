/** Money is kept in whole centavos, so totals are always exact. */
const fmt = new Intl.NumberFormat('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const whole = new Intl.NumberFormat('es-MX', { maximumFractionDigits: 0 });

/** Half away from zero, forgiving the tiny errors of binary fractions. */
export const round = (n) => {
  const r = Math.round(Math.abs(n) + 1e-7);
  return n < 0 ? -r || 0 : r;
};

export function money(c, symbol = '$') {
  const v = Math.round(c || 0);
  return `${v < 0 ? '-' : ''}${symbol}${fmt.format(Math.abs(v) / 100)}`;
}

export const moneyShort = (c) => {
  const v = (c || 0) / 100;
  const a = Math.abs(v);
  const s = a >= 1e6 ? `${(a / 1e6).toFixed(a >= 1e7 ? 0 : 1)} M` : a >= 1e4 ? `${Math.round(a / 1e3)} mil` : whole.format(a);
  return `${v < 0 ? '-' : ''}$${s}`;
};

/** "1234.50" for files; never uses thousands separators. */
export const dec = (c, digits = 2) => ((Math.round(c || 0)) / 100).toFixed(digits);

/** Reads what a person types: "$1,234.50", "(20)", "=100*1.16". Null when it isn't a number. */
export function parseMoney(text) {
  if (typeof text === 'number') return round(text * 100);
  let s = String(text ?? '').trim().replace(/^=/, '');
  if (!s) return null;
  s = s.replace(/[$\s]|MXN|USD/gi, '').replace(/,/g, '');
  if (/^\(.*\)$/.test(s) && !/[+*/]/.test(s)) s = `-${s.slice(1, -1)}`;
  const v = arithmetic(s);
  return v === null ? null : round(v * 100);
}

function arithmetic(s) {
  let i = 0;
  const number = () => {
    if (s[i] === '(') { i++; const v = sum(); if (s[i] !== ')') return NaN; i++; return v; }
    if (s[i] === '-') { i++; return -number(); }
    const m = /^\d*\.?\d+|^\d+\.?/.exec(s.slice(i));
    if (!m) return NaN;
    i += m[0].length;
    return Number(m[0]);
  };
  const product = () => {
    let v = number();
    while (s[i] === '*' || s[i] === '/') { const op = s[i++]; const w = number(); v = op === '*' ? v * w : v / w; }
    return v;
  };
  const sum = () => {
    let v = product();
    while (s[i] === '+' || s[i] === '-') { const op = s[i++]; const w = product(); v = op === '+' ? v + w : v - w; }
    return v;
  };
  const v = sum();
  return i === s.length && Number.isFinite(v) ? v : null;
}

const UNITS = ['', 'UN', 'DOS', 'TRES', 'CUATRO', 'CINCO', 'SEIS', 'SIETE', 'OCHO', 'NUEVE', 'DIEZ', 'ONCE', 'DOCE', 'TRECE', 'CATORCE', 'QUINCE', 'DIECISÉIS', 'DIECISIETE', 'DIECIOCHO', 'DIECINUEVE', 'VEINTE', 'VEINTIÚN', 'VEINTIDÓS', 'VEINTITRÉS', 'VEINTICUATRO', 'VEINTICINCO', 'VEINTISÉIS', 'VEINTISIETE', 'VEINTIOCHO', 'VEINTINUEVE'];
const TENS = ['', '', '', 'TREINTA', 'CUARENTA', 'CINCUENTA', 'SESENTA', 'SETENTA', 'OCHENTA', 'NOVENTA'];
const HUNDREDS = ['', 'CIENTO', 'DOSCIENTOS', 'TRESCIENTOS', 'CUATROCIENTOS', 'QUINIENTOS', 'SEISCIENTOS', 'SETECIENTOS', 'OCHOCIENTOS', 'NOVECIENTOS'];

function words(n) {
  if (n === 0) return '';
  if (n < 30) return UNITS[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? ` Y ${UNITS[n % 10]}` : '');
  if (n === 100) return 'CIEN';
  if (n < 1000) return `${HUNDREDS[Math.floor(n / 100)]} ${words(n % 100)}`.trim();
  if (n < 1e6) { const k = Math.floor(n / 1000); return `${k === 1 ? '' : words(k)} MIL ${words(n % 1000)}`.trim(); }
  const m = Math.floor(n / 1e6);
  return `${words(m)} ${m === 1 ? 'MILLÓN' : 'MILLONES'} ${words(n % 1e6)}`.trim();
}

/** The amount in words, as printed on Mexican invoices. */
export function inWords(c, currency = 'MXN') {
  const v = Math.abs(Math.round(c));
  const p = Math.floor(v / 100);
  const name = currency === 'MXN' ? (p === 1 ? 'PESO' : 'PESOS') : currency === 'USD' ? (p === 1 ? 'DÓLAR' : 'DÓLARES') : currency;
  const w = words(p) || 'CERO';
  return `${w}${/(MILLÓN|MILLONES)$/.test(w) ? ' DE' : ''} ${name} ${String(v % 100).padStart(2, '0')}/100${currency === 'MXN' ? ' M.N.' : ''}`;
}
