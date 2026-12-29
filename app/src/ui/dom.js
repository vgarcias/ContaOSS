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

/** The product mark, from public/logo.svg. */
export const mark = (width = 112) => h('img.mark', { src: './logo.svg', width, height: Math.round(width * 412 / 880), alt: '' });
