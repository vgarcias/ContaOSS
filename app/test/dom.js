/** A small stand-in for a page, enough to run every screen in Node without a browser. It has no layout: it tests behaviour, not looks. */
const g = globalThis; const def = (k, v) => Object.defineProperty(g, k, { value: v, writable: true, configurable: true });
class Target {
  constructor() { this.on = {}; }
  addEventListener(t, f, o) { (this.on[t] ||= []).push({ f, once: !!o?.once, cap: o === true || !!o?.capture }); }
  removeEventListener(t, f) { this.on[t] = (this.on[t] || []).filter((x) => x.f !== f); }
  fire(e, cap) { for (const x of [...(this.on[e.type] || [])]) if (cap === undefined || x.cap === cap) { if (x.once) this.removeEventListener(e.type, x.f); e.currentTarget = this; x.f.call(this, e); if (e.stopNow) return; } }
  dispatchEvent(e) { e.target ||= this; const path = []; for (let n = this; n; n = n.parentNode) path.push(n); if (this !== g.window && !path.includes(g.window)) path.push(g.window); for (const n of [...path].reverse()) { if (e.stopped) return !e.defaultPrevented; n.fire(e, true); } for (const n of path) { if (e.stopped) break; if (n !== this && !e.bubbles) break; n.fire(e, false); } return !e.defaultPrevented; }
}
class Ev { constructor(type, o = {}) { Object.assign(this, { type, bubbles: false, defaultPrevented: false }, o); } preventDefault() { this.defaultPrevented = true; } stopPropagation() { this.stopped = true; } }
def('Event', Ev); def('CustomEvent', Ev);
const dash = (s) => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
class NodeX extends Target {
  constructor() { super(); this.childNodes = []; this.parentNode = null; }
  get firstChild() { return this.childNodes[0] || null; } get isConnected() { let n = this; while (n.parentNode) n = n.parentNode; return n === g.document; }
  append(...k) { for (const c of k) { const n = c instanceof NodeX ? c : new TextX(String(c)); n.remove(); n.parentNode = this; this.childNodes.push(n); } }
  appendChild(n) { this.append(n); return n; } remove() { const p = this.parentNode; if (p) { p.childNodes.splice(p.childNodes.indexOf(this), 1); this.parentNode = null; if (g.document.activeElement && (this === g.document.activeElement || this.contains(g.document.activeElement))) g.document.activeElement = g.document.body; } }
  replaceChildren(...k) { for (const c of [...this.childNodes]) c.remove(); this.append(...k); } contains(n) { for (; n; n = n.parentNode) if (n === this) return true; return false; }
  get textContent() { return this.childNodes.map((c) => c.textContent).join(''); } set textContent(v) { this.replaceChildren(...(v === '' ? [] : [v])); }
}
class TextX extends NodeX { constructor(t) { super(); this.data = t; } get textContent() { return this.data; } }
class El extends NodeX {
  constructor(tag) {
    super(); this.tagName = tag.toUpperCase(); this.attrs = {}; this.style = {}; this.scrollTop = 0; this.val = ''; this.checked = false; this.disabled = false; this.files = [];
    this.dataset = new Proxy({}, { get: (_, k) => this.attrs[`data-${dash(k)}`], set: (_, k, v) => { this.attrs[`data-${dash(k)}`] = String(v); return true; }, deleteProperty: (_, k) => delete this.attrs[`data-${dash(k)}`] });
    const list = () => this.className.split(/\s+/).filter(Boolean); this.classList = { contains: (c) => list().includes(c), add: (c) => { if (!list().includes(c)) this.className = [...list(), c].join(' '); }, remove: (c) => { this.className = list().filter((x) => x !== c).join(' '); }, toggle: (c, on = !list().includes(c)) => { this.classList[on ? 'add' : 'remove'](c); return on; } };
  }
  get className() { return this.attrs.class || ''; } set className(v) { this.attrs.class = v; } get id() { return this.attrs.id || ''; } set id(v) { this.attrs.id = v; } get type() { return this.attrs.type || ''; }
  get hidden() { return 'hidden' in this.attrs; } set hidden(v) { if (v) this.attrs.hidden = ''; else delete this.attrs.hidden; }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'value') this.val = String(v); } getAttribute(k) { return this.attrs[k] ?? null; } hasAttribute(k) { return k in this.attrs; } removeAttribute(k) { delete this.attrs[k]; }
  get children() { return this.childNodes.filter((c) => c instanceof El); } get firstElementChild() { return this.children[0] || null; } get lastElementChild() { return this.children.at(-1) || null; }
  get options() { return this.children.filter((c) => c.tagName === 'OPTION'); } get selectedIndex() { return this.options.findIndex((o) => o.val === this.val); } set selectedIndex(i) { this.val = this.options[i]?.val ?? ''; }
  get value() { return this.val; } set value(v) { v = v === null || v === undefined ? '' : String(v); this.val = this.tagName === 'SELECT' && !this.options.some((o) => o.val === v) ? '' : v; }
  get offsetParent() { return this.parentNode; } get offsetWidth() { return 100; } get offsetHeight() { return 40; } get clientWidth() { return 600; } get scrollHeight() { return 40; } get selectionStart() { return this.val.length; } get selectionEnd() { return this.val.length; }
  getBoundingClientRect() { return { left: 0, top: 0, right: 100, bottom: 40, width: 100, height: 40 }; } setSelectionRange() {} select() {} scrollIntoView() {} showPicker() {}
  getContext() { return new Proxy({}, { get: (t, k) => t[k] ?? (() => {}), set: (t, k, v) => { t[k] = v; return true; } }); }
  focus() { const old = g.document.activeElement; if (old === this || this.disabled) return; old?.dispatchEvent?.(new Ev('blur')); g.document.activeElement = this; this.dispatchEvent(new Ev('focus')); }
  blur() { if (g.document.activeElement !== this) return; g.document.activeElement = g.document.body; this.dispatchEvent(new Ev('blur')); }
  click() { if (this.disabled) return; if (this.tagName === 'A' && this.attrs.download) { g.downloads.push({ name: this.attrs.download, blob: g.blobs.get(this.attrs.href) }); return; } if (this.tagName === 'INPUT' && this.type === 'file') { this.files = g.nextFiles || []; g.nextFiles = null; this.dispatchEvent(new Ev(this.files.length ? 'change' : 'cancel')); return; } if (this.type === 'checkbox') { this.checked = !this.checked; this.dispatchEvent(new Ev('change', { bubbles: true })); } const e = new Ev('click', { bubbles: true }); if (this.dispatchEvent(e)) { const a = this.closest('a'); if (a?.attrs.href?.startsWith('#/')) g.location.hash = a.attrs.href; } }
  matches(sel) { return split(sel, ',').some((s) => chain(this, s.trim().split(/\s+(?![^[]*\])/))); } closest(sel) { for (let n = this; n instanceof El; n = n.parentNode) if (n.matches(sel)) return n; return null; }
  querySelectorAll(sel) { const out = []; const go = (n) => { for (const c of n.children) { if (c.matches(sel)) out.push(c); go(c); } }; go(this); return Object.assign(out, { item: (i) => out[i] }); } querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  set innerHTML(v) { this.content = new El('fragment'); const s = new El('svg'); void v; this.content.append(s); }
}
const split = (s, c) => { const out = ['']; let d = 0; for (const ch of s) { if ('([{'.includes(ch)) d++; if (')]}'.includes(ch)) d--; if (ch === c && !d) out.push(''); else out[out.length - 1] += ch; } return out; };
const PROPS = { ':checked': (e) => e.checked };
function simple(e, s) {
  const re = /^([a-zA-Z][\w-]*|\*)|\.([\w-]+)|#([\w-]+)|\[([\w-]+)(?:([~^$*]?)="?([^\]"]*)"?)?\]|:not\(([^()]*(?:\([^)]*\))?)\)|(:[\w-]+)/y; re.lastIndex = 0;
  while (re.lastIndex < s.length) { const m = re.exec(s); if (!m) throw new Error(`selector ${s}`); const [, tag, cls, id, at, op, v, not, ps] = m; if (tag && tag !== '*' && e.tagName !== tag.toUpperCase()) return false; if (cls && !e.classList.contains(cls)) return false; if (id && e.id !== id) return false; if (at) { const x = e.getAttribute(at); if (x === null) return false; if (v !== undefined && !(op === '^' ? x.startsWith(v) : x === v)) return false; } if (not !== undefined && simple(e, not)) return false; if (ps && !PROPS[ps]?.(e)) return false; }
  return true;
}
function chain(e, parts) { const [last, ...rest] = [...parts].reverse(); if (last === '>') return chain(e, rest.reverse()); if (!simple(e, last)) return false; if (!rest.length) return true; if (rest[0] === '>') return !!e.parentNode?.tagName && chain(e.parentNode, rest.slice(1).reverse()); for (let p = e.parentNode; p instanceof El; p = p.parentNode) if (chain(p, [...rest].reverse())) return true; return false; }

const win = new Target(); def('window', win); for (const k of ['addEventListener', 'removeEventListener', 'dispatchEvent']) def(k, win[k].bind(win));
const doc = new El('document'); doc.parentNode = null; def('document', doc); doc.documentElement = new El('html'); doc.append(doc.documentElement); doc.body = new El('body'); doc.documentElement.append(doc.body); doc.activeElement = doc.body; doc.title = ''; doc.createElement = (t) => new El(t); doc.createElementNS = (_, t) => new El(t); doc.createTextNode = (t) => new TextX(t); doc.getElementById = (id) => doc.querySelector(`#${id}`); doc.body.append(Object.assign(new El('div'), { id: 'app' }));
let hash = ''; def('location', { get hash() { return hash; }, set hash(v) { v = v.startsWith('#') ? v : `#${v}`; if (v !== hash) { hash = v; queueMicrotask(() => win.dispatchEvent(new Ev('hashchange'))); } }, replace(v) { this.hash = v; }, pathname: '/', search: '', origin: 'http://test' }); def('history', { replaceState() { hash = ''; } });
const ls = new Map(); def('localStorage', { getItem: (k) => ls.get(k) ?? null, setItem: (k, v) => ls.set(k, String(v)), removeItem: (k) => ls.delete(k) });
def('Node', NodeX); def('matchMedia', () => new Target()); def('ResizeObserver', class { observe() {} }); def('requestAnimationFrame', (f) => setTimeout(f, 0)); def('getComputedStyle', () => ({ getPropertyValue: () => '#000' })); def('innerWidth', 1440); def('innerHeight', 900); def('devicePixelRatio', 1); def('isSecureContext', false); def('BroadcastChannel', undefined); delete g.BroadcastChannel; def('print', () => { g.prints = (g.prints || 0) + 1; win.dispatchEvent(new Ev('afterprint')); }); def('navigator', {});
g.downloads = []; g.blobs = new Map(); URL.createObjectURL = (b) => { const u = `blob:${g.blobs.size}`; g.blobs.set(u, b); return u; }; URL.revokeObjectURL = () => {};

/** An IndexedDB with only what the program uses. */
const stores = { companies: new Map(), records: new Map() }; const K = JSON.stringify; const req = (result) => { const r = { result }; queueMicrotask(() => r.onsuccess?.()); return r; };
const os = (n) => { const m = stores[n]; const inR = (r) => [...m.values()].filter((x) => !r || (Array.isArray(x.k) && x.k[0] === r.c)).sort((a, b) => (K(a.k) < K(b.k) ? -1 : 1)); return { getAll: (r) => req(inR(r).map((x) => structuredClone(x.v))), getAllKeys: (r) => req(inR(r).map((x) => x.k)), put: (v, k = v.id) => { m.set(K(k), { k, v: structuredClone(v) }); return req(); }, delete: (k) => { if (k?.c) for (const x of inR(k)) m.delete(K(x.k)); else m.delete(K(k)); return req(); } }; };
def('IDBKeyRange', { bound: ([c]) => ({ c }) }); def('indexedDB', { open: () => req({ transaction: () => { const t = { objectStore: os }; setTimeout(() => t.oncomplete?.(), 0); return t; }, close() {} }) });
export { El, Ev, stores }; export const settle = (ms = 12) => new Promise((r) => setTimeout(r, ms));
