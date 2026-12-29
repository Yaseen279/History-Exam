/* Patients and settings. Everything stays on this device.
   Live data: bhe.v2. The first time it runs it copies bhp.v1 (the previous app) and leaves the original untouched as a safety copy. */
import {byId, rank, C} from './engine.js';
import {migrate, CONTENT_VERSION} from './legacy.js';

export const PREVIEW = /\/next\//.test(location.pathname);
const KEY = PREVIEW ? 'bhe.preview' : 'bhe.v2', OLD = 'bhp.v1';
const ACCENT = {ward: 'tile', navy: 'blue', sage: 'green', plum: 'plum', stone: 'plum', graphite: 'graphite', black: 'graphite'};

const blank = () => ({v: 2, cv: CONTENT_VERSION, encs: [], cur: null, lastBackup: 0, prof: {name: '', module: ''}, prefs: {theme: '', accent: 'tile', size: 'm', ddx: true, group: 'Medicine', mode: 'short'}, seen: {news: 0, taps: 0, hold: 0}});
export const db = blank();
export const status = {saved: true, fresh: false, problem: ''};

const str = x => (typeof x === 'string' ? x : x == null ? '' : String(x));
/* any encounter, however old, in the shape the app expects */
export function tidy(e) {
  const pt = e.pt || {}, tx = e.tx || {};
  e.f = e.f && typeof e.f === 'object' ? e.f : {};
  e.pt = {...pt}; for (const k of ['ref', 'age', 'sex', 'loc', 'occ', 'mar', 'res', 'adm', 'hdt', 'mref', 'marr']) e.pt[k] = str(pt[k]);
  e.tx = {...tx}; for (const k of ['hpc', 'pmh', 'psh', 'dh', 'all', 'fh', 'sh', 'occ', 'ros', 'exn', 'dx', 'plan']) e.tx[k] = str(tx[k]);
  for (const k of ['x', 'v', 'sc', 'smk', 'chz', 'pd', 'pdt', 'ot']) e[k] = e[k] && typeof e[k] === 'object' ? e[k] : {};
  e.cc = str(e.cc); e.dur = str(e.dur); e.seq = Array.isArray(e.seq) ? e.seq : [];
  e.t0 = e.t0 || e.t || Date.now(); e.t = e.t || e.t0;
  return e;
}

const tables = async () => (await fetch('./legacy.json')).json();
async function adopt(list, from) {
  let L = list.filter(e => e && e.id && e.f);
  if (from < CONTENT_VERSION) L = migrate(L, from, from < 4 ? await tables() : {});
  return L.map(tidy);
}

export async function load() {
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch { status.saved = false; }
  if (raw) {
    try {
      const o = JSON.parse(raw), b = blank();
      Object.assign(db, b, o, {prefs: {...b.prefs, ...o.prefs}, seen: {...b.seen, ...o.seen}});
      db.encs = (await adopt((Array.isArray(o.encs) ? o.encs : []).filter(e => e && e.id).map(e => ({...e, f: e.f || {}})), o.cv || 6));
      if (o.cv !== CONTENT_VERSION) { db.cv = CONTENT_VERSION; saveNow(); }
      return;
    } catch { try { localStorage.setItem(KEY + '.damaged', raw); } catch { /* full */ } status.problem = 'Your saved data could not be read. A copy was kept.'; }
  }
  /* first run of this version: bring everything over from the previous app */
  let old = null;
  try { old = JSON.parse(localStorage.getItem(OLD) || 'null'); } catch { /* unreadable: start clean, the original stays where it is */ }
  if (old?.encs) {
    db.encs = await adopt(JSON.parse(JSON.stringify(old.encs)), old.cv || 1);
    db.prefs.theme = old.theme || ''; db.prefs.accent = ACCENT[old.accent] || 'tile'; db.prefs.size = old.fs || 'm';
    db.prefs.ddx = !old.hideDdx; db.prefs.group = old.spec || 'Medicine';
    db.lastBackup = old.lastBackup || 0; db.prof = {...db.prof, ...old.prof};
  } else status.fresh = true;
  saveNow();
}

let timer = 0;
export function saveNow() {
  clearTimeout(timer); timer = 0;
  try { localStorage.setItem(KEY, JSON.stringify(db)); status.saved = true; } catch { status.saved = false; }
}
export function save() { clearTimeout(timer); timer = setTimeout(saveNow, 300); }
export const flush = () => { if (timer) saveNow(); };

/* ---- encounters ---- */
export const uid = () => 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
let draft = null;
export const create = (pid, pt = {}, mode = 'short') => { draft = tidy({id: uid(), t0: Date.now(), t: Date.now(), pid, pt, mode, page: 0}); return draft; };
export const find = id => db.encs.find(e => e.id === id) || (draft?.id === id ? draft : null);
/* a new patient joins the log on the first answer, so opening a complaint to look at it leaves no trace */
export function touch(e) { e.t = Date.now(); if (e === draft) { db.encs.unshift(e); draft = null; } save(); }
export function remove(id) { const i = db.encs.findIndex(e => e.id === id); if (i < 0) return () => {}; const [e] = db.encs.splice(i, 1); save(); return () => { db.encs.splice(Math.min(i, db.encs.length), 0, e); save(); }; }
export const recent = () => db.encs.filter(e => byId[e.pid]).sort((a, b) => b.t - a.t);

/* ---- backup, restore, export ---- */
const pad = n => String(n).padStart(2, '0');
export const day = t => { const d = new Date(t); return isNaN(d) ? '' : d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
export const backup = () => JSON.stringify({app: 'bedside-hp', v: 3, cv: db.cv, saved: Date.now(), encs: db.encs, prefs: db.prefs, prof: db.prof});

export async function restore(textIn) {
  let o; try { o = JSON.parse(textIn); } catch { throw new Error('That file is not a Bedside H&E backup.'); }
  const list = Array.isArray(o) ? o : o?.encs;
  if (!Array.isArray(list)) throw new Error('That file is not a Bedside H&E backup.');
  const incoming = await adopt(list, (!Array.isArray(o) && o.cv) || 2);
  let added = 0, updated = 0, skipped = list.length - incoming.length;
  for (const e of incoming) {
    if (!byId[e.pid]) { skipped++; continue; }
    const i = db.encs.findIndex(x => x.id === e.id);
    if (i < 0) { db.encs.push(e); added++; } else if (e.t > db.encs[i].t) { db.encs[i] = e; updated++; }
  }
  saveNow();
  return {added, updated, skipped};
}

const cell = s => { s = String(s ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
export function csv() {
  const rows = [['Date', 'Ref', 'Age', 'Sex', 'Ward', 'Complaint', 'System', 'Working diagnosis', 'Top differential', 'Notes', 'Occupation', 'Marital status', 'Residence', 'Admission date']];
  [...recent()].sort((a, b) => a.t0 - b.t0).forEach(e => { const c = byId[e.pid], r = rank(e); rows.push([day(e.t0), e.pt.ref, e.pt.age, e.pt.sex, e.pt.loc, c.name, c.sys, e.tx.dx, r.asked ? r.list[0].d.n : '', e.tx.hpc, e.pt.occ, e.pt.mar, e.pt.res, e.pt.adm]); });
  return rows.map(r => r.map(cell).join(',')).join('\r\n');
}
export {C};
