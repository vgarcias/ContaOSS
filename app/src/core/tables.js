/** Rows out of CSV, TXT and Excel files, and CSV out of rows. */
import { readZip } from './zip.js';
import { parseXml, kid, kids } from './xml.js';

export function parseCsv(text) {
  const s = String(text).replace(/^\uFEFF/, '');
  const first = s.split(/\r?\n/, 5).join('\n');
  const sep = [',', ';', '\t', '|', '~'].map((c) => [c, first.split(c).length]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = []; let row = []; let v = ''; let q = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === '"') { if (s[i + 1] === '"') { v += '"'; i++; } else q = false; } else v += c; } else if (c === '"' && !v.trim()) { q = true; v = ''; } else if (c === sep) { row.push(v.trim()); v = ''; } else if (c === '\n') { row.push(v.trim()); rows.push(row); row = []; v = ''; } else if (c !== '\r') v += c;
  }
  if (v || row.length) { row.push(v.trim()); rows.push(row); }
  return rows.filter((r) => r.some(Boolean));
}
const guard = (v) => (/^[=+@]|^-(?!\d)/.test(v) ? `'${v}` : v); // so a spreadsheet never runs it as a formula
export const toCsv = (rows) => `\uFEFF${rows.map((r) => r.map((v) => { const t = guard(String(v ?? '')); return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; }).join(',')).join('\r\n')}\r\n`;

export async function parseXlsx(buffer) {
  const files = new Map((await readZip(buffer)).map((f) => [f.name.replace(/^\//, ''), f]));
  const strings = files.has('xl/sharedStrings.xml') ? kids(parseXml(await files.get('xl/sharedStrings.xml').text()), 'si').map(allText) : [];
  const sheet = [...files.keys()].filter((n) => /^xl\/worksheets\/sheet\d+\.xml$/.test(n)).sort((a, b) => a.localeCompare(b, 'es', { numeric: true }))[0];
  if (!sheet) throw new Error('No encontré ninguna hoja en el Excel.');
  const styles = files.has('xl/styles.xml') ? parseXml(await files.get('xl/styles.xml').text()) : null;
  const custom = new Set(kids(kid(styles, 'numFmts'), 'numFmt').filter((n) => /[dy]/i.test(n.attrs.formatCode.replace(/\[[^\]]*\]|"[^"]*"/g, ''))).map((n) => n.attrs.numFmtId));
  const isDate = kids(kid(styles, 'cellXfs'), 'xf').map((n) => { const f = +n.attrs.numFmtId; return (f >= 14 && f <= 22) || custom.has(n.attrs.numFmtId); });
  return kids(kid(parseXml(await files.get(sheet).text()), 'sheetData'), 'row').map((r) => {
    const out = [];
    for (const c of kids(r, 'c')) {
      const col = [...(c.attrs.r || '').replace(/\d/g, '')].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;
      const raw = kid(c, 'v')?.text ?? '';
      let v = raw;
      if (c.attrs.t === 's') v = strings[+raw] ?? '';
      else if (c.attrs.t === 'inlineStr') v = allText(kid(c, 'is'));
      else if (raw && isDate[+c.attrs.s] && !c.attrs.t) v = new Date(Date.UTC(1899, 11, 30) + Math.round(+raw) * 864e5).toISOString().slice(0, 10);
      out[col < 0 ? out.length : col] = String(v).trim();
    }
    return Array.from(out, (v) => v ?? '');
  }).filter((r) => r.some(Boolean));
}
const allText = (n) => (n ? (n.name === 't' ? n.text : n.children.filter((c) => c.name !== 'rPh').map(allText).join('')) : '');

export async function readRows(file) {
  if (/\.xlsx$/i.test(file.name)) return parseXlsx(await file.arrayBuffer());
  if (/\.xls$/i.test(file.name)) throw new Error('Guarda el archivo como .xlsx o .csv e inténtalo de nuevo.');
  const buf = await file.arrayBuffer();
  let text = new TextDecoder('utf-8').decode(buf);
  if (text.includes('\uFFFD')) text = new TextDecoder('windows-1252').decode(buf);
  return parseCsv(text);
}
const plain = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
/** Finds the header row and the column of each wanted field. wanted: { date: /fecha/, ... } */
export function findColumns(rows, wanted) {
  let best = { score: 0, row: -1, cols: {} };
  rows.slice(0, 25).forEach((r, i) => {
    const cols = {}; const taken = new Set();
    for (const [key, re] of Object.entries(wanted)) { const k = r.findIndex((c, n) => !taken.has(n) && re.test(plain(c))); if (k >= 0) { cols[key] = k; taken.add(k); } }
    const score = Object.keys(cols).length;
    if (score > best.score) best = { score, row: i, cols };
  });
  return best;
}
