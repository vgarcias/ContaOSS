/** h('button.btn', { onclick }, 'Text') builds elements. Text is always text, never markup. */
import { ICONS } from './icons.js';

const SVG = 'http://www.w3.org/2000/svg';
export function icon(name, size = 18) {
  const s = document.createElementNS(SVG, 'svg');
  for (const [k, v] of Object.entries({ width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.75, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', focusable: 'false' })) s.setAttribute(k, v);
  for (const [tag, attrs] of ICONS[name] || ICONS.info) { const n = document.createElementNS(SVG, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); s.append(n); }
  return s;
}

export function h(spec, props, ...kids) {
  const [tag, ...cls] = spec.split('.');
  const n = document.createElement(tag || 'div');
  if (cls.length) n.className = cls.join(' ');
  if (props && (props instanceof Node || typeof props !== 'object' || Array.isArray(props))) { kids.unshift(props); props = null; }
  for (const [k, v] of Object.entries(props || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k === 'class') n.className = `${n.className} ${v}`.trim();
    else if (k === 'style') Object.assign(n.style, v);
    else if (k === 'data') Object.assign(n.dataset, v);
    else if (k === 'value' || k === 'checked' || k === 'disabled' || k === 'hidden' || k === 'indeterminate' || k === 'multiple') n[k] = v;
    else n.setAttribute(k, v === true ? '' : v);
  }
  add(n, kids);
  return n;
}
export function add(n, kids) { for (const c of kids.flat(5)) if (c !== null && c !== undefined && c !== false && c !== '') n.append(c instanceof Node ? c : document.createTextNode(String(c))); return n; }
export const fill = (n, ...kids) => { n.replaceChildren(); return add(n, kids); };

let ids = 0;
export const uid = (p = 'x') => `${p}${++ids}`;
export function download(data, name, type = 'text/plain') {
  const url = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type: `${type};charset=utf-8` }));
  const a = h('a', { href: url, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000);
}
export const pickFiles = (accept, multiple = false) => new Promise((ok) => { const i = h('input', { type: 'file', accept, multiple }); i.style.display = 'none'; document.body.append(i); const end = () => { ok([...i.files]); i.remove(); }; i.addEventListener('change', end); i.addEventListener('cancel', end); i.click(); });

/** The product mark: a sheet with its two balanced columns. */
export function mark(size = 56) {
  const id = uid('g'); const t = document.createElement('template');
  t.innerHTML = `<svg class="mark" xmlns="${SVG}" width="${size}" height="${size}" viewBox="0 0 56 56" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#26b287"/><stop offset=".55" stop-color="#12694f"/><stop offset="1" stop-color="#0b4736"/></linearGradient></defs><rect x="1" y="1" width="54" height="54" rx="12" fill="url(#${id})"/><path d="M16 11h18l8 8v24a3 3 0 0 1-3 3H16a3 3 0 0 1-3-3V14a3 3 0 0 1 3-3z" fill="#f3fbf7"/><path d="M34 11v5a3 3 0 0 0 3 3h5z" fill="#a9dcc8"/><g stroke="#12694f" stroke-width="2.6" stroke-linecap="round"><path d="M18 21h9M18 28h7M18 34h7M31 28h6M31 34h6"/><path d="M18 40.5h19" stroke="#26b287"/></g></svg>`;
  return t.content.firstChild;
}
