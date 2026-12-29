/** A small XML reader and writer: enough for CFDI, spreadsheets and SAT files, in the browser and in tests. */
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const decode = (s) => (s.includes('&') ? s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => (e[0] === '#' ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e] ?? m)) : s);

/** Returns { name, attrs, children, text }; names lose their prefix ("cfdi:Emisor" -> "Emisor"). */
export function parseXml(src) {
  const root = { name: '', attrs: {}, children: [], text: '' };
  const stack = [root];
  const s = String(src).replace(/^\uFEFF/, '');
  let i = 0;
  while (i < s.length) {
    const lt = s.indexOf('<', i);
    if (lt < 0) break;
    if (lt > i) stack[stack.length - 1].text += decode(s.slice(i, lt));
    if (s.startsWith('<!--', lt)) { i = end(s, '-->', lt); continue; }
    if (s.startsWith('<![CDATA[', lt)) { const e = end(s, ']]>', lt); stack[stack.length - 1].text += s.slice(lt + 9, e - 3); i = e; continue; }
    if (s[lt + 1] === '?' || s[lt + 1] === '!') { i = end(s, '>', lt); continue; }
    if (s[lt + 1] === '/') {
      const e = end(s, '>', lt);
      const name = local(s.slice(lt + 2, e - 1).trim());
      if (stack.length < 2 || stack.pop().name !== name) throw new Error('El XML está dañado: las etiquetas no coinciden.');
      i = e;
      continue;
    }
    const m = /^<([\w:.\-\u00C0-\uFFFF]+)/.exec(s.slice(lt, lt + 200));
    if (!m) throw new Error('El archivo no es un XML válido.');
    const node = { name: local(m[1]), attrs: {}, children: [], text: '' };
    const re = /\s*(?:([\w:.\-\u00C0-\uFFFF]+)\s*=\s*("([^"]*)"|'([^']*)')|(\/?>))/y;
    re.lastIndex = lt + m[0].length;
    let closed = false;
    for (;;) {
      const a = re.exec(s);
      if (!a) throw new Error('El archivo no es un XML válido.');
      if (a[5]) { closed = a[5] === '/>'; break; }
      if (!a[1].startsWith('xmlns')) node.attrs[local(a[1])] = decode(a[3] ?? a[4] ?? '');
    }
    i = re.lastIndex;
    stack[stack.length - 1].children.push(node);
    if (!closed) stack.push(node);
  }
  if (stack.length > 1 || !root.children.length) throw new Error('El XML está incompleto.');
  return root.children[0];
}
const local = (n) => n.slice(n.indexOf(':') + 1);
function end(s, mark, from) { const i = s.indexOf(mark, from); if (i < 0) throw new Error('El XML está incompleto.'); return i + mark.length; }

export const kid = (n, name) => n?.children.find((c) => c.name === name) || null;
export const kids = (n, name) => (n ? n.children.filter((c) => c.name === name) : []);
/** kid(kid(n, 'A'), 'B') as path(n, 'A', 'B'). */
export const path = (n, ...names) => names.reduce((x, k) => kid(x, k), n);

const esc = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/\s+/g, ' ').trim();
/** x('cfdi:Emisor', { Rfc }, ...children). Empty attributes and children are left out. */
export const x = (name, attrs = {}, ...children) => ({ name, attrs, children: children.flat(3).filter(Boolean) });
export function toXml(node, pad = '') {
  const a = Object.entries(node.attrs).filter(([, v]) => v !== null && v !== undefined && v !== '').map(([k, v]) => ` ${k}="${esc(v)}"`).join('');
  if (!node.children.length) return `${pad}<${node.name}${a}/>`;
  return `${pad}<${node.name}${a}>\n${node.children.map((c) => toXml(c, `${pad}  `)).join('\n')}\n${pad}</${node.name}>`;
}
export const xmlFile = (node, comment = '') => `<?xml version="1.0" encoding="UTF-8"?>\n${comment ? `<!-- ${comment} -->\n` : ''}${toXml(node)}\n`;
