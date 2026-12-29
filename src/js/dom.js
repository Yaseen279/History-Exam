/* Small helpers: safe templates, icons, bottom sheets that the phone's Back button closes, and messages. */
const ESC = {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'};
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ESC[c]);
class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
export const raw = s => new Raw(String(s));
const out = v => (v == null || v === false || v === true ? '' : Array.isArray(v) ? v.map(out).join('') : v instanceof Raw ? v.s : esc(v));
/* every value placed in a template is escaped unless it is itself a template */
export const h = (s, ...v) => new Raw(s.reduce((a, x, i) => a + x + (i < v.length ? (typeof v[i] === 'boolean' && x.endsWith('="') ? v[i] : out(v[i])) : ''), ''));
export const $ = (q, el = document) => el.querySelector(q);
export const $$ = (q, el = document) => [...el.querySelectorAll(q)];
export const put = (el, t) => { el.innerHTML = String(t); };

const I = {
  back: '<path d="M15 5l-7 7 7 7"/>', next: '<path d="M9 5l7 7-7 7"/>', close: '<path d="M6 6l12 12M18 6L6 18"/>', more: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>', tune: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
  ask: '<path d="M4 5h16v11H9l-5 4z"/>', log: '<path d="M6 3h9l4 4v14H6z"/><path d="M9 12h7M9 16h5"/>', study: '<path d="M12 6.500C10 5 7 4.500 3.500 5v13c3.500-.5 6.500 0 8.500 1.500 2-1.500 5-2 8.500-1.500V5C17 4.500 14 5 12 6.500zM12 6.500V19.500"/>',
  star: '<path d="M12 3.500l2.600 5.400 5.900.8-4.300 4.100 1 5.900L12 16.900l-5.200 2.800 1-5.900L3.500 9.700l5.900-.8z"/>', news: '<path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.100 2.100M16.300 16.300l2.100 2.100M18.400 5.600l-2.100 2.100M7.700 16.300l-2.100 2.100"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V4H4v12h4"/>', share: '<path d="M12 15V4M8 7.500L12 3.500l4 4M5 13v7h14v-7"/>', list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  tool: '<path d="M14.700 6.300a4 4 0 0 0-5.400 5.400L3 18l3 3 6.300-6.300a4 4 0 0 0 5.400-5.400l-2.600 2.600-2.400-.6-.6-2.400z"/>', trash: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>', check: '<path d="M5 12.500l4.500 4.500L19 7.500"/>'
};
export const icon = (n, label) => raw(`<svg class="i" viewBox="0 0 24 24" ${label ? `role="img" aria-label="${esc(label)}"` : 'aria-hidden="true"'}>${I[n]}</svg>`);

let tt = 0;
export function toast(msg, action, fn) {
  const t = $('#toast');
  put(t, h`<span>${msg}</span>${action && h`<button type="button">${action}</button>`}`);
  t.hidden = false; clearTimeout(tt);
  if (action) $('button', t).onclick = () => { t.hidden = true; fn(); };
  tt = setTimeout(() => { t.hidden = true; }, action ? 6000 : 2600);
}

/* ---- bottom sheet ---- */
let back = null, onClose = null;
export const sheetOpen = () => !$('#sheet').hidden;
export function sheet(title, body, {foot, cls = '', closed} = {}) {
  const s = $('#sheet'), was = !s.hidden;
  put(s, h`<div class="scrim" data-a="shut"></div><section class="panel ${cls}" role="dialog" aria-modal="true" aria-label="${title}"><header><h2>${title}</h2><button class="ib" type="button" data-a="shut" aria-label="Close">${icon('close')}</button></header><div class="pbody">${body}</div>${foot && h`<footer>${foot}</footer>`}</section>`);
  onClose = closed || null;
  if (!was) { back = document.activeElement; s.hidden = false; document.body.classList.add('locked'); $('#app').inert = true; history.pushState({...history.state, sheet: 1}, ''); }
  $('.panel', s).tabIndex = -1; $('.panel', s).focus({preventScroll: true});
}
/* takes the sheet off the screen; the history entry is handled by the caller */
export function dropSheet() {
  const s = $('#sheet'); if (s.hidden) return;
  s.hidden = true; put(s, ''); document.body.classList.remove('locked'); $('#app').inert = false;
  if (back?.isConnected) back.focus({preventScroll: true});
  const f = onClose; onClose = null; f?.();
}
export const shut = () => { if (sheetOpen()) history.back(); };

/* ---- files ---- */
export async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* older browsers */ }
  const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch { /* no */ } t.remove(); return ok;
}
export function download(name, data, type) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], {type})); a.download = name;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
/* the phone's share menu where there is one, otherwise a normal download. false when the person backs out. */
export async function give(name, data, type) {
  const file = typeof File === 'function' ? new File([data], name, {type}) : null;
  if (file && matchMedia('(pointer: coarse)').matches && navigator.canShare?.({files: [file]})) {
    try { await navigator.share({files: [file], title: name}); return true; } catch (e) { if (e?.name === 'AbortError') return false; }
  }
  download(name, data, type); return true;
}
