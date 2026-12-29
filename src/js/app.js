/* Puts it together: routes (so the phone's Back button works), taps, typing, long press. */
import {C, byId, rank} from './engine.js';
import {h, $, $$, put, icon, sheet, shut, dropSheet, sheetOpen, toast, copy, give, download} from './dom.js';
import * as S from './store.js';
import * as A from './ask.js';
import * as V from './views.js';
import {CALCS} from './calc.js';
import {sheet as blocks, sheetText, present} from './note.js';
import {scoreTotal, packYears} from './vitals.js';
import {PDFW} from './pdf.js';
import {NEWS, newsBody} from './news.js';
import * as count from './count.js';

const {db, save, touch} = S;
const ui = {dv: 'list', nv: 'sheet', st: 'aids', rf: 'scores', sel: null, sq: '', q: '', lq: ''};
const STAGES = [['h', 'History'], ['x', 'Exam'], ['v', 'Vitals'], ['d', 'DDx'], ['n', 'Note']];
let e = null, page = 0, draft = null, redraw = null, calc = null, lastKey = '';

/* ---- routes: #/  #/log  #/study  #/c/<patient>/<stage>/<page> ---- */
let settle = null;                 // where to land once the open sheet closes
const path = () => settle || location.hash.slice(1) || '/';
function go(to, {replace} = {}) {
  const n = history.state?.n || 0, st = replace && !sheetOpen() ? {n, from: history.state?.from} : {n: n + 1, from: path()};
  settle = null;
  if (replace || sheetOpen()) history.replaceState(st, '', '#' + to); else history.pushState(st, '', '#' + to);
  dropSheet(); render();
}
const home = () => { const n = history.state?.n || 0; if (n > 0) history.go(-n); else go('/', {replace: true}); };
const tab = to => { if (path() === to) { $('#view').scrollTop = 0; return; } if (to === '/') home(); else go(to, {replace: path() !== '/'}); };
const caseUrl = (s = 'h', p) => `/c/${e.id}/${s}` + (s === 'h' ? '/' + (p ?? page) : '');
addEventListener('popstate', () => { if (sheetOpen()) { if (settle) { history.replaceState(history.state, '', '#' + settle); settle = null; } dropSheet(); return; } render(); });

function route() {
  const [, a, id, st, p] = path().split('/');
  if (a === 'c') { const x = S.find(id); if (x && byId[x.pid]) { e = x; page = A.pageIndex(x, +p || 0); if (st === 'h' && x.page !== page) { x.page = page; if (db.encs.includes(x)) save(); } return ['case', STAGES.some(s => s[0] === st) ? st : 'h']; } history.replaceState({n: 0}, '', '#/'); }
  e = null; return a === 'log' ? ['log'] : a === 'study' ? ['study'] : ['home'];
}

function render(keep) {
  const [name, st] = route(), top = $('#top'), view = $('#view'), foot = $('#foot'), sc = view.scrollTop, k = path();
  const same = keep || k === lastKey; lastKey = k; hideBubble();
  document.body.dataset.view = name; document.body.dataset.stage = st || '';
  if (name === 'case') {
    const c = byId[e.pid], sub = [{M: 'Male', F: 'Female'}[e.pt.sex], e.pt.age, e.pt.ref].filter(Boolean).join(', ') || 'Add patient details';
    put(top, h`<div class="hd"><button type="button" class="ib" data-a="home" aria-label="Home">${icon('back')}</button><button type="button" class="ttl" data-a="patient"><b>${V.title(c)}</b><small>${sub}</small></button>${!S.status.saved && h`<span class="nosave">Not saving</span>`}<button type="button" class="ib" data-a="menu" aria-label="Settings">${icon('tune')}</button></div>
      <nav class="stages" aria-label="Steps">${STAGES.map(([s, n]) => h`<button type="button" data-a="stage" data-v="${s}" ${s === st ? h`aria-current="step"` : ''} class="${s === 'x' ? 'off' : ''}">${n}</button>`)}</nav>${st === 'h' && A.progress(e, page)}`);
    put(view, h`<div class="wrap s-${st}">${st === 'h' ? A.view(e, page) : st === 'v' ? V.vitalsView(e) : st === 'x' ? V.examView(e) : st === 'd' ? V.dxView(e, ui) : V.noteView(e, ui)}</div>`);
    put(foot, st === 'h' ? A.foot(e, page) : st === 'n' ? h`<div class="bar"><button type="button" class="b" data-a="copy">${icon('copy')} Copy</button><button type="button" class="b" data-a="edit">Edit</button><button type="button" class="b go" data-a="pdf">${icon('share')} PDF</button></div>` : h`<div class="bar"><button type="button" class="b" data-a="stage" data-v="h">${icon('back')} History</button><button type="button" class="b go" data-a="stage" data-v="${st === 'd' ? 'n' : 'd'}">${st === 'd' ? 'Write the note' : 'See the differential'}</button></div>`);
    put($('#side'), db.prefs.ddx && st === 'h' && rank(e).asked ? h`<h2>Differential so far</h2>${rank(e).list.slice(0, 8).map((x, i, l) => h`<p class="${x.d.m ? 'm' : ''}"><b>${x.d.n}</b><i><u style="width:${Math.max(2, x.s / Math.max(l[0].s, .01) * 100).toFixed(0)}%"></u></i></p>`)}<small>Underlined: must not miss</small>` : '');
  } else {
    put(top, h`<div class="hd"><img src="./icon-192.png" alt="" width="30" height="30"><b class="brand">Bedside H&amp;E</b>${!S.status.saved && h`<span class="nosave">Not saving</span>`}<button type="button" class="ib" data-a="menu" aria-label="Settings and help">${icon('tune')}</button></div>`);
    put(view, h`<div class="wrap s-${name}">${name === 'home' ? V.homeView(ui.q) : name === 'log' ? V.logView(ui.lq) : V.studyView(ui)}</div>`);
    put(foot, h`<nav class="tabs3" aria-label="Main">${[['/', 'ask', 'History'], ['/log', 'log', 'Patients'], ['/study', 'study', 'Study']].map(([u, i, n]) => h`<button type="button" data-a="tab" data-v="${u}" ${path() === u || (u === '/' && name === 'home') ? h`aria-current="page"` : ''}>${icon(i)}<span>${n}</span></button>`)}</nav>`);
    put($('#side'), '');
  }
  if (!same) { view.scrollTop = 0; if (name === 'case') { view.classList.remove('in'); void view.offsetWidth; view.classList.add('in'); } } else { view.classList.remove('in'); view.scrollTop = sc; }
  $$('textarea.grow', view).forEach(grow); arabic(view);
  count.screen(name === 'case' ? 'case-' + {h: 'hist', v: 'vit', x: 'exam', d: 'ddx', n: 'note'}[st] : name);
}
/* redraw after a tap, keeping the scroll and the keyboard focus where they were */
function again() {
  const a = document.activeElement, id = a?.closest?.('#app') && ['a', 'q', 'o', 'k', 'v', 'i'].map(k => (a.dataset[k] !== undefined ? `[data-${k}="${CSS.escape(a.dataset[k])}"]` : '')).join('');
  render(true); if (id) $('#app ' + id)?.focus({preventScroll: true});
}
const grow = t => { t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight + 2, 260) + 'px'; };
const arabic = el => $$('input[type=text],input[type=search],textarea', el).forEach(x => { x.dir = 'auto'; });

/* ---- look ---- */
export function look() {
  const p = db.prefs, r = document.documentElement;
  if (p.theme) r.dataset.theme = p.theme; else delete r.dataset.theme;
  r.dataset.accent = p.accent; r.style.fontSize = (V.SIZES.find(s => s[0] === p.size) || V.SIZES[1])[2] + '%';
  const dark = p.theme === 'dark' || (!p.theme && matchMedia('(prefers-color-scheme: dark)').matches); $('meta[name=theme-color]').content = dark ? '#0d1517' : '#ffffff';
}
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', look);

/* ---- documents ---- */
const slug = s => String(s || 'patient').replace(/[^\w-]+/g, '_');
const ACC = {tile: '#00667A', blue: '#1D4FC4', plum: '#7A2E68', green: '#22663F', graphite: '#33404A'};
const FOOT = 'Companion tool only. Check against your textbooks, the handbook and your supervisor.';
const pdfBlocks = x => blocks(x, db.prefs.ddx).map(b => (b.k === 'p' && b.label ? {...b, label: b.label.replace(/:?$/, ':')} : b));
function casePDF(x) { const c = byId[x.pid]; return PDFW.build({title: 'Case sheet: ' + V.title(c), sub: c.g + ' / ' + c.sys, meta: [], blocks: x.edited ? [...x.edited.split('\n').filter(Boolean).map(t => ({k: 'p', text: t}))] : pdfBlocks(x), accent: ACC[db.prefs.accent] || ACC.tile, foot: FOOT}); }
function bookPDF() {
  const L = S.recent().sort((a, b) => a.t0 - b.t0), p = db.prof, B = [{k: 'h', text: 'Contents'}];
  L.forEach((x, i) => { const r = rank(x); B.push({k: 'p', label: i + 1 + '.', text: [S.day(x.t0), x.pt.ref || 'No ID', [x.pt.age && x.pt.age + ' y', x.pt.sex].filter(Boolean).join(' '), V.title(byId[x.pid]), x.tx.dx || (r.asked ? r.list[0].d.n : '')].filter(Boolean).join('  |  ')}); });
  L.forEach((x, i) => { const c = byId[x.pid]; B.push({k: 'pb'}, {k: 'big', text: 'Case ' + (i + 1) + ': ' + V.title(c)}, ...pdfBlocks(x)); });
  return PDFW.build({title: 'Clinical logbook', sub: p.module || 'Patients seen', meta: [p.name && 'Student: ' + p.name, p.module && 'Module: ' + p.module, 'Period: ' + S.day(L[0].t0) + ' to ' + S.day(L.at(-1).t0), 'Cases: ' + L.length].filter(Boolean), blocks: B, accent: ACC[db.prefs.accent] || ACC.tile, foot: FOOT});
}
const noteText = () => e.edited || (ui.nv === 'talk' ? present(e, db.prefs.ddx).parts.map(p => p[1]).join('\n\n') : sheetText(e, db.prefs.ddx));

/* ---- sheets that redraw themselves ---- */
const openScore = (s, x) => { const box = () => (x ? x.sc : (ui.sc = ui.sc || {})), draw = () => V.scoreHTML(s, box()[s.id]); sheet(s.name, draw(), {closed: () => { if (x && lastKey.includes('/v')) again(); }}); redraw = {s, box, x, draw: () => put($('#sheet .pbody'), draw())}; };
const openCalc = c => { calc = {c, v: {}}; sheet(c.n, h`<p class="hint">${c.sub}</p><div class="form">${c.fields.map(f => h`<label><span>${f[1]}${f[2] && ' (' + f[2] + ')'}</span>${Array.isArray(f[3]) ? h`<select data-c="${f[0]}"><option></option>${f[3].map(o => h`<option>${o}</option>`)}</select>` : h`<input type="${f[3] === 'date' ? 'date' : 'number'}" inputmode="decimal" step="any" data-c="${f[0]}" placeholder="${f[4] || ''}">`}</label>`)}</div><p class="ans" id="ans" aria-live="polite"></p>`); };
const settings = () => { const draw = () => { put($('#sheet .pbody'), V.settings()); }; sheet('Settings and help', V.settings()); redraw = {draw}; };
const news = () => { sheet('What’s new', newsBody(), {foot: h`<button type="button" class="b go" data-a="shut">Got it</button>`}); if (db.seen.news < NEWS) { db.seen.news = NEWS; save(); } };
const start = id => { const c = byId[id]; draft = {sex: '', age: '', ref: '', mode: db.prefs.mode, id}; V.startSheet(c, draft); };
const press = (el, sel) => $$(sel).forEach(b => b.setAttribute('aria-pressed', b === el));
const goPage = (i, back) => { if (back && history.state?.from === caseUrl('h', i)) history.back(); else go(caseUrl('h', i), {replace: back}); };

const act = {
  home, tab: d => tab(d.v), shut, news, menu: settings, open: d => { const x = S.find(d.id); go(`/c/${x.id}/h/${A.pageIndex(x, x.page)}`); }, start: d => start(d.id),
  group: d => { db.prefs.group = d.v; save(); again(); },
  dsex: (d, el) => { draft.sex = draft.sex === d.v ? '' : d.v; $$('[data-a=dsex]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === draft.sex)); },
  dmode: (d, el) => { draft.mode = d.v; press(el, '[data-a=dmode]'); },
  begin: d => { db.prefs.mode = draft.mode; save(); const x = S.create(d.id, {sex: draft.sex, age: $('#dage').value.trim(), ref: $('#dref').value.trim()}, d.id === 'genhx' ? 'full' : draft.mode); if (x.pt.age || x.pt.sex || x.pt.ref) touch(x); ui.q = ''; ui.sel = null; go(`/c/${x.id}/h/0`); count.hit('start-' + d.id, 'Started: ' + d.id); },
  stage: d => { if (d.v === 'd') ui.sel = null; go(caseUrl(d.v), {replace: !/\/h\//.test(path()) && d.v !== 'h'}); },
  next: () => goPage(page + 1), prev: () => goPage(page - 1, true),
  page: d => { if (sheetOpen() || +d.i !== page) go(caseUrl('h', +d.i)); },
  parts: () => A.partsSheet(e, page),
  mode: d => { const k = A.setMode(e, page, d.v); if (db.encs.includes(e)) save(); page = k; settle = caseUrl('h', k); lastKey = ''; render(); A.partsSheet(e, k); },
  tap: d => { A.tap(e, d.q, d.o); again(); }, more: d => { A.more[e.id + d.q] = 1; again(); },
  none: () => { const was = page, undo = A.none(e, page); if (page < A.pagesOf(e).length - 1) goPage(page + 1); else again(); toast('Marked the rest as no', 'Undo', () => { undo(); if (e) { if (page !== was) goPage(was, true); else again(); } }); },
  then: d => { A.then(e, d.k, +d.v); again(); }, skipq: d => { A.skip(e, d.k); again(); },
  describe: d => { redraw = {draw: A.describeSheet(e, d.k, again)}; }, pd: d => { A.describe(e, d); redraw.draw(); },
  unit: d => { e.unit = d.v; const n = $('#durn').value; if (n) { e.dur = dur(n, d.v); touch(e); } $$('[data-a=unit]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === d.v)); },
  avpu: d => { e.v.avpu = d.v; touch(e); again(); }, o2: d => { e.v.o2 = !!d.v; touch(e); again(); },
  dv: d => { ui.dv = d.v; again(); }, wsel: d => { ui.sel = ui.sel === d.k ? null : d.k; again(); }, excl: d => { if (e.x[d.k]) delete e.x[d.k]; else e.x[d.k] = 1; touch(e); again(); }, ddx: () => { db.prefs.ddx = true; save(); again(); },
  nv: d => { ui.nv = d.v; again(); },
  patient: () => sheet('Patient', h`${V.patientForm(e)}<p class="hint">Use initials, never a full name. Age and sex adjust the differential.</p>`, {foot: h`<button type="button" class="b go" data-a="shut">Done</button>`, closed: again}),
  score: d => openScore(C.ref.SCORES.find(s => s.id === d.id), d.e ? e : null),
  sc: d => { const b = redraw.box(), id = redraw.s.id, st = b[id] || (b[id] = {v: {}}); st.t = 1; st.v[d.i] = +d.j; if (redraw.x) touch(redraw.x); redraw.draw(); },
  calc: d => openCalc(CALCS.find(c => c.id === d.id)),
  st: d => { ui.st = d.v; again(); }, rf: d => { ui.rf = d.v; again(); },
  copy: async () => toast((await copy(noteText())) ? 'Copied' : 'Could not copy'),
  edit: () => { sheet('Edit the note', h`<textarea id="ed" rows="16">${noteText()}</textarea><p class="hint">Your edited version is what gets copied and saved. New answers will not change it.</p>`, {foot: h`<button type="button" class="b" data-a="unedit">Use the automatic note</button><button type="button" class="b go" data-a="saveedit">Save</button>`, closed: again}); },
  saveedit: () => { e.edited = $('#ed').value; touch(e); shut(); }, unedit: () => { delete e.edited; touch(e); shut(); },
  pdf: async () => { try { await give(`${slug(e.pt.ref)}-${e.pid}-${S.day(e.t0)}.pdf`, casePDF(e), 'application/pdf'); } catch (x) { console.error(x); toast('Could not make the PDF'); } },
  book: async () => { try { await give(`logbook-${S.day(Date.now())}.pdf`, bookPDF(), 'application/pdf'); } catch (x) { console.error(x); toast('Could not make the PDF'); } },
  csv: () => give(`patients-${S.day(Date.now())}.csv`, '\ufeff' + S.csv(), 'text/csv'),
  backup: async () => { if (await give(`bedside-backup-${S.day(Date.now())}.json`, S.backup(), 'application/json')) { db.lastBackup = Date.now(); save(); again(); toast('Backup ready. Keep it somewhere safe, like Telegram saved messages.'); } },
  restore: () => $('#file').click(),
  del: d => { const undo = S.remove(d.id); again(); toast('Patient deleted', 'Undo', () => { undo(); again(); }); },
  size: d => { db.prefs.size = d.v; look(); save(); redraw.draw(); }, theme: d => { db.prefs.theme = d.v; look(); save(); redraw.draw(); }, accent: d => { db.prefs.accent = d.v; look(); save(); redraw.draw(); },
  ddxset: d => { db.prefs.ddx = !!d.v; save(); redraw.draw(); if (e) render(true); },
  review: () => count.hit('review-tap', 'Tapped Review the app')
};
const dur = (n, u) => (n === '' ? '' : `${+n} ${u}${+n === 1 ? '' : 's'}`);

/* ---- press and hold ---- */
let hold = 0, held = false, hx = 0, hy = 0;
const hideBubble = () => { $('#bubble').hidden = true; };
addEventListener('pointerdown', ev => {
  hideBubble(); held = false; const c = ev.target.closest?.('.chip[data-o]'); if (!c || !e || sheetOpen()) return;
  hx = ev.clientX; hy = ev.clientY; clearTimeout(hold);
  hold = setTimeout(() => { if (A.bubble(e, c)) { held = true; try { navigator.vibrate?.(12); } catch { /* not allowed */ } } }, 420);
}, true);
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => clearTimeout(hold), true);
addEventListener('pointermove', ev => { if (Math.abs(ev.clientX - hx) + Math.abs(ev.clientY - hy) > 10) clearTimeout(hold); }, true);
addEventListener('contextmenu', ev => { if (ev.target.closest?.('.chip')) ev.preventDefault(); });

addEventListener('click', ev => {
  if (held) { held = false; ev.preventDefault(); ev.stopPropagation(); return; }
  const el = ev.target.closest('[data-a]'); if (!el) return;
  act[el.dataset.a]?.(el.dataset, el);
}, true);
addEventListener('keydown', ev => {
  if (ev.key === 'Escape') { if (!$('#bubble').hidden) hideBubble(); else shut(); }
  if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches?.('g[data-a]')) { ev.preventDefault(); act[ev.target.dataset.a](ev.target.dataset); }
  if (ev.key === 'Tab' && sheetOpen()) { const f = $$('#sheet button,#sheet input,#sheet select,#sheet textarea,#sheet summary,#sheet a').filter(x => x.offsetParent), a = document.activeElement; if (ev.shiftKey && (a === f[0] || !$('#sheet').contains(a) || a.matches('.panel'))) { ev.preventDefault(); f.at(-1)?.focus(); } else if (!ev.shiftKey && a === f.at(-1)) { ev.preventDefault(); f[0]?.focus(); } }
});

/* ---- typing ---- */
function set(o, p, v) { const k = p.split('.'); while (k.length > 1) o = o[k[0]] = o[k.shift()] || {}; o[k[0]] = v; }
addEventListener('input', ev => {
  const t = ev.target, d = t.dataset; if (t.matches('textarea.grow')) grow(t);
  if (t.id === 'q') { ui.q = t.value; $('#picks').classList.toggle('on', t.value.trim().length > 1); put($('#list'), V.picks(t.value)); return; }
  if (t.id === 'lq') { ui.lq = t.value; put($('#ll'), V.logRows(t.value)); return; }
  if (t.id === 'sq') { ui.sq = t.value; put($('#sl'), V.studyList(ui)); return; }
  if (d.c !== undefined && calc) { calc.v[d.c] = t.value; $('#ans').textContent = calc.c.run(calc.v); return; }
  if (d.prof) { db.prof[d.prof] = t.value; save(); return; }
  if (!e) return;
  if (d.dur !== undefined) { e.dur = dur(t.value, e.unit || A.splitDur(e.dur)?.[1] || 'day'); touch(e); return; }
  if (d.pdt) { const c = e.pid; (e.pdt[c] = e.pdt[c] || {})[d.pdt] = t.value; touch(e); return; }
  if (!d.b) return;
  set(e, d.b, t.value);
  if (d.b === 'smk.c') e.smk.m = 'c';
  touch(e);
  if (d.b.startsWith('v.')) put($('#news'), V.newsHTML(e.v));
  if (d.b.startsWith('smk.')) { const p = packYears({...e.smk, m: e.smk.m || (e.smk.p ? 'p' : 'c')}); $('#py').textContent = p == null ? '' : p + ' pack-years'; }
  if ($('#paper') && !sheetOpen()) { put($('#paper'), V.paper(e, ui)); if (ui.nv === 'talk') $('#talk').textContent = V.timing(present(e, db.prefs.ddx)); }
});
$('#file').addEventListener('change', async ev => {
  const f = ev.target.files[0]; ev.target.value = ''; if (!f) return;
  try { const r = await S.restore(await f.text()); again(); toast(r.added || r.updated ? `Restored ${r.added} new, updated ${r.updated}` : 'Everything in that file is already here'); } catch (x) { toast(x.message.includes('backup') ? x.message : 'That file could not be read.'); }
});
addEventListener('pagehide', S.flush); document.addEventListener('visibilitychange', () => { if (document.hidden) S.flush(); });

/* ---- updates ---- */
async function worker() {
  if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
  try {
    const had = !!navigator.serviceWorker.controller, r = await navigator.serviceWorker.register('./sw.js');
    r.addEventListener('updatefound', () => { const w = r.installing; w?.addEventListener('statechange', () => { if (w.state === 'activated' && had) toast('A new version is ready', 'Reload', () => { S.flush(); location.reload(); }); }); });
    const nudge = () => r.waiting?.postMessage('take over');
    nudge(); setInterval(nudge, 2000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { nudge(); r.update().catch(() => {}); } });
  } catch { /* private mode */ }
}

(async () => {
  await S.load(); look();
  if (!history.state) history.replaceState({n: 0}, '', location.hash || '#/');
  render(); count.start(); worker(); navigator.storage?.persist?.().catch(() => {});
  if (S.status.problem) toast(S.status.problem);
  else if (db.seen.news < NEWS && path() === '/') news();
})();
export {scoreTotal, download};
