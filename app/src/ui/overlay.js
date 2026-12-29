/** Everything that floats above the page: menus, dialogs, full-screen forms and notices. */
import { h, icon, fill, uid } from './dom.js';

const layers = [];
const focusables = (n) => [...n.querySelectorAll('a[href],button,input,select,textarea,[tabindex="0"]')].filter((x) => !x.disabled && !x.closest('[hidden]') && x.offsetParent !== null);
document.addEventListener('keydown', (e) => {
  const top = layers[layers.length - 1];
  if (!top) return;
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); top.dismiss(); return; }
  if (e.key === 'Tab' && top.trap) { const f = focusables(top.root); if (!f.length) return; const i = f.indexOf(document.activeElement); if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); } }
}, true);
export const hasLayer = () => layers.some((l) => l.trap);
export const topForm = () => [...layers].reverse().find((l) => l.form) || null;
function layer(root, dismiss, extra = {}) { const l = { root, dismiss, ...extra }; layers.push(l); return () => { const i = layers.indexOf(l); if (i >= 0) layers.splice(i, 1); }; }

// ------------------------------------------------------------------ menus
let closeMenu = null;
export function dropMenu() { closeMenu?.(); }
/** items: { label, icon, onClick, checked, danger, hint } | 'sep' | { header }. Or a ready-made element. */
export function openMenu(anchor, items, { end = false, className = '', label = 'Opciones' } = {}) {
  const same = closeMenu?.anchor === anchor; closeMenu?.(); if (same) return;
  const ready = items instanceof Node;
  const box = h('div.menu', { class: className, role: ready ? 'dialog' : 'menu', 'aria-label': label });
  if (ready) box.append(items);
  else for (const it of items.filter(Boolean)) {
    if (it === 'sep') box.append(h('div.menu-sep', { role: 'separator' }));
    else if (it.header) box.append(h('div.menu-label', it.header));
    else box.append(h('button.menu-item', { type: 'button', role: it.checked === undefined ? 'menuitem' : 'menuitemradio', 'aria-checked': it.checked === undefined ? null : String(!!it.checked), class: it.danger ? 'danger' : '', disabled: !!it.disabled, onclick: () => { close(); it.onClick?.(); } }, it.icon ? icon(it.icon, 16) : null, h('span.grow', it.label, it.hint ? h('span.menu-hint', it.hint) : null)));
  }
  document.body.append(box);
  const r = anchor.getBoundingClientRect(); const w = box.offsetWidth; const t = box.offsetHeight;
  const left = Math.max(8, Math.min(innerWidth - w - 8, end ? r.right - w : r.left));
  const below = r.bottom + 6 + t <= innerHeight - 8;
  const side = anchor.closest('.rail');
  box.style.left = `${side ? r.right + 8 : left}px`; box.style.top = `${side ? Math.max(8, Math.min(r.top, innerHeight - t - 8)) : below ? r.bottom + 6 : Math.max(8, r.top - t - 6)}px`;
  anchor.setAttribute('aria-expanded', 'true');
  const drop = layer(box, () => close(true));
  const outside = (e) => { if (!box.contains(e.target) && !anchor.contains(e.target)) close(); };
  setTimeout(() => document.addEventListener('mousedown', outside), 0);
  box.addEventListener('keydown', (e) => { const f = focusables(box); const i = f.indexOf(document.activeElement); const to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: f.length - 1 }[e.key]; if (to !== undefined) { e.preventDefault(); f[(to + f.length) % f.length]?.focus(); } });
  function close(back = false) { if (!box.isConnected) return; drop(); box.remove(); document.removeEventListener('mousedown', outside); anchor.setAttribute('aria-expanded', 'false'); closeMenu = null; if (back) anchor.focus(); }
  closeMenu = close; closeMenu.anchor = anchor;
  focusables(box)[0]?.focus({ preventScroll: true });
}

// ---------------------------------------------------------------- dialogs
/** actions: [{ label, primary, danger, run }] where run may return false to stay open or throw to show why. */
export function openDialog({ title, body, actions = [], size = '', cancel = 'Cancelar', onClose = null }) {
  const id = uid('d'); const back = document.activeElement;
  const err = h('div.banner.banner-error', { role: 'alert', hidden: true });
  const foot = h('div.dialog-foot');
  const box = h('div.dialog', { class: size, role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': id }, h('div.dialog-head', h('h2.dialog-title', { id }, title), h('button.icon-btn', { type: 'button', 'aria-label': 'Cerrar', onclick: () => close() }, icon('x', 20))), h('div.dialog-body', err, body), foot);
  const wrap = h('div.dialog-backdrop', { onmousedown: (e) => { if (e.target === wrap && !actions.length) close(); } }, box);
  const run = async (a, btn) => { err.hidden = true; btn.disabled = true; try { document.activeElement?.blur?.(); const r = await a.run?.(); if (r !== false) close(r ?? true); } catch (e) { fill(err, icon('alert', 18), h('div', (e.errors || [e.message]).map((m) => h('p', m)))); err.hidden = false; err.scrollIntoView({ block: 'nearest' }); } finally { btn.disabled = false; } };
  const btns = actions.map((a) => { const b = h('button.btn', { type: 'button', class: a.danger ? 'btn-danger' : a.primary ? 'btn-primary' : '' }, a.label); b.addEventListener('click', () => run(a, b)); return b; });
  foot.append(h('button.btn.btn-ghost', { type: 'button', onclick: () => close() }, actions.length ? cancel : 'Cerrar'), h('div.spacer'), ...btns);
  document.body.append(wrap);
  let done; const promise = new Promise((ok) => { done = ok; });
  const drop = layer(box, () => close(), { trap: true });
  function close(v = null) { if (!wrap.isConnected) return; drop(); wrap.remove(); onClose?.(v); done(v); if (back?.isConnected) back.focus({ preventScroll: true }); }
  box.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('input:not([type=checkbox])') && !e.defaultPrevented && btns.length) { e.preventDefault(); btns[btns.length - 1].click(); } });
  (box.querySelector('.dialog-body input, .dialog-body select, .dialog-body textarea') || btns[btns.length - 1] || box.querySelector('button')).focus({ preventScroll: true });
  return { close, promise, body: box.querySelector('.dialog-body') };
}
export const confirmBox = (title, text, { label = 'Aceptar', danger = false } = {}) => openDialog({ title, body: h('p', text), actions: [{ label, danger, primary: !danger, run: () => true }] }).promise;

// ------------------------------------------------------- full-screen forms
export function openForm({ title, body, onSave = null, dirty = () => false, more = [], left = [], primary = 'Guardar y cerrar', onNew = null }) {
  const id = uid('f'); const back = document.activeElement; let busy = false;
  const err = h('div.form-errors', { role: 'alert', hidden: true });
  const scroll = h('div.form-body', body);
  const showErrors = (list) => { err.hidden = !list?.length; if (list?.length) fill(err, icon('alert', 18), list.length === 1 ? h('p', list[0]) : h('div', h('p', 'Corrige esto para guardar:'), h('ul', list.map((m) => h('li', m))))); };
  const save = async (mode) => {
    if (busy || !onSave) return; busy = true; document.activeElement?.blur?.(); await new Promise((r) => setTimeout(r, 0));
    try { showErrors(null); const r = await onSave(mode); if (r === false) return; close(); if (mode === 'new') onNew?.(); } catch (e) { showErrors(e.errors || [e.message || String(e)]); } finally { busy = false; }
  };
  const moreBtn = more.length ? h('button.btn.btn-ghost', { type: 'button', 'aria-haspopup': 'menu', 'aria-expanded': 'false', onclick: () => openMenu(moreBtn, more, { label: 'Más acciones' }) }, 'Más', icon('up', 16)) : null;
  const caret = onNew ? h('button.btn.btn-primary', { type: 'button', 'aria-label': 'Más formas de guardar', 'aria-haspopup': 'menu', 'aria-expanded': 'false', onclick: () => openMenu(caret, [{ label: primary, onClick: () => save('close') }, { label: 'Guardar y crear otro', onClick: () => save('new') }], { end: true }) }, icon('up', 16)) : null;
  const root = h('div.form-overlay', { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': id },
    h('header.form-head', h('h1.form-title', { id, tabindex: '-1' }, title), h('div.spacer'), h('button.icon-btn', { type: 'button', 'aria-label': 'Cerrar', onclick: () => dismiss() }, icon('x', 22))), err, scroll,
    h('footer.form-foot', h('button.btn.btn-ghost', { type: 'button', onclick: () => dismiss() }, onSave ? 'Cancelar' : 'Cerrar'), moreBtn, left, h('div.spacer'), onSave ? h('div.split', h('button.btn.btn-primary', { type: 'button', onclick: () => save('close') }, primary), caret) : null));
  document.body.append(root); document.body.classList.add('has-form');
  const drop = layer(root, () => dismiss(), { trap: true, form: { save, dirty: () => !!onSave && dirty() } });
  function close() { if (!root.isConnected) return; drop(); root.remove(); if (!document.querySelector('.form-overlay')) document.body.classList.remove('has-form'); document.dispatchEvent(new CustomEvent('form:closed')); if (back?.isConnected) back.focus({ preventScroll: true }); }
  async function dismiss() { if (onSave && dirty() && !(await confirmBox('¿Descartar los cambios?', 'Hay cambios sin guardar en este documento.', { label: 'Descartar', danger: true }))) return; close(); }
  (scroll.querySelector('input:not([type=hidden]), select, textarea') || root.querySelector('.form-title')).focus({ preventScroll: true });
  return { close, showErrors, save };
}

// ---------------------------------------------------------------- notices
let region = null;
export function toast(text, { action = null, error = false } = {}) {
  region ||= document.body.appendChild(h('div.toast-region', { role: 'status', 'aria-live': 'polite' }));
  if (!region.isConnected) document.body.append(region);
  const t = h('div.toast', { class: error ? 'is-error' : '' }, error ? icon('alert', 18) : null, h('span.grow', text), action ? h('button.btn-link', { type: 'button', onclick: () => { t.remove(); action.run(); } }, action.label) : null, h('button.icon-btn', { type: 'button', 'aria-label': 'Cerrar aviso', onclick: () => t.remove() }, icon('x', 16)));
  while (region.children.length > 2) region.firstChild.remove();
  region.append(t); setTimeout(() => t.remove(), error ? 9000 : 5000);
}
export const fail = (e) => toast(e?.errors?.[0] || e?.message || String(e), { error: true });
/** Runs an action and shows why if it can't be done. */
export const attempt = (fn, ok) => { try { const r = fn(); if (r?.then) return r.then((v) => { if (ok) toast(ok); return v; }, fail); if (ok) toast(ok); return r; } catch (e) { fail(e); return undefined; } };
