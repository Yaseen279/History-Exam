// Reads src/content and turns it into the data the app runs on. Every inconsistency is an error, so a typo cannot ship.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'content');
const text = f => fs.readFileSync(path.join(DIR, f), 'utf8');
const json = f => JSON.parse(text(f));

export const lcFirst = t => (/^[A-Z][a-z]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t);

/* complaints.txt: one complaint per @block.
   @id|Name|System|Group   SC scores   I investigations   D key|Diagnosis|!|prior   Y cause|dx keys|section titles
   G group   H title|mode|prefix (history)   E title|mode|prefix (examination)   M aid|text   N note
   - question {dx:weight} @key      ! red flag      * high-yield */
export function parseComplaints(raw) {
  const out = [];
  let c = null, s = null, group = null, kind = '', fresh = false, gAid = null, gNote = '';
  const auto = {};
  for (const line0 of raw.split('\n')) {
    const line = line0.trimEnd();
    if (!line) continue;
    const tag = line[0], rest = line.slice(2);
    if (tag === '@') {
      const [id, name, sys, g] = line.slice(1).split('|');
      c = {id, name, sys, g, sc: [], inv: '', dd: [], cz: [], S: []};
      out.push(c); s = null; group = null; kind = ''; gAid = null; gNote = ''; auto.H = auto.E = 0;
      continue;
    }
    if (!c) continue;
    if (/^SC( |$)/.test(line)) { c.sc = line.slice(2).trim().split(',').filter(Boolean); continue; }
    if (line.startsWith('I ')) { c.inv = rest.trim(); continue; }
    if (line.startsWith('D ')) { const [k, n, m, p] = rest.split('|'); c.dd.push({k, n, m: m === '!' ? 1 : 0, p: parseFloat(p) || 1}); continue; }
    if (line === 'G' || line.startsWith('G ')) { group = rest.trim() || null; fresh = true; gAid = null; continue; }
    if (line.startsWith('Y ')) {
      const [n, dd, secs] = rest.split('|'), list = x => (x || '').split(',').map(y => y.trim()).filter(Boolean);
      c.cz.push({n: n.trim(), dd: list(dd), secs: list(secs)}); continue;
    }
    if (line.startsWith('M ')) {
      const [t, x] = rest.split('|'), aid = {t: t.trim(), x: (x || '').trim()};
      if (fresh || !s) gAid = aid; else s.aid = aid; continue;
    }
    if (line.startsWith('R ')) continue;
    if (line.startsWith('N ')) {
      if (fresh || !s) gNote = (gNote ? gNote + ' ' : '') + rest.trim(); else s.note = (s.note ? s.note + ' ' : '') + rest.trim();
      continue;
    }
    if (/^[HE]( |$)/.test(line)) {
      if (kind && kind !== tag && !fresh) group = null;
      kind = tag; fresh = false;
      const [t, mode, pre] = rest.split('|');
      s = {kind: tag, t: (t || '').trim() || (tag === 'H' ? 'History' : 'Examination'), mode: (mode || 'yn').trim(), pre: (pre || '').trim(), g: group, items: [], ix: c.S.length};
      if (gAid) { s.gaid = gAid; gAid = null; }
      if (gNote) { s.note = gNote; gNote = ''; }
      c.S.push(s); continue;
    }
    if ('-!*'.includes(tag) && s) {
      let t = rest.trim(), key = null; const w = {};
      const mk = t.match(/\s+@(x?\d+)\s*$/); if (mk) { key = mk[1]; t = t.slice(0, mk.index); }
      const mw = t.match(/\s*\{([^}]*)\}\s*$/);
      if (mw) { t = t.slice(0, mw.index).trim(); for (const p of mw[1].split(',')) { const [a, b] = p.split(':'); if (b !== undefined) w[a.trim()] = parseFloat(b); } }
      const it = {k: s.kind + (key ?? auto[s.kind]++), c: t, w};
      if (tag === '!') it.f = 1;
      if (tag === '*') it.h = 1;
      s.items.push(it);
    }
  }
  return out;
}

function parseSay(raw) {
  const say = {}; let id = null;
  raw.split('\n').forEach((l, n) => {
    if (!l || l[0] === '#') return;
    if (l[0] === '@') { id = l.slice(1).trim(); say[id] = {}; return; }
    const i = l.indexOf('|');
    if (i < 0 || !id) throw new Error('say.txt line ' + (n + 1) + ': ' + l);
    say[id][l.slice(0, i)] = l.slice(i + 1).trim();
  });
  return say;
}

/* ---- how tall a block is on a 360 px phone, so that a screen holds what fits and no more ---- */
const WIDTH = 328, ROW = 46;
const chipW = it => Math.min(WIDTH, 30 + it.c.length * 7.1 + (it.f || it.h ? 16 : 0));
const chipsH = items => { let rows = 1, x = 0; for (const it of items) { const w = chipW(it); if (x && x + w > WIDTH) { rows++; x = 0; } x += w + 7; if (it.c.length * 7.1 + 30 > WIDTH) rows += .45; } return rows * ROW; };
const sayH = t => Math.ceil(t.length / 34) * 26 + 18;
const BUDGET = 470;

const maxW = it => Math.max(0, ...Object.values(it.w));

/* the answers worth asking about when time is short: red flags, high-yield, strong pointers, topped up to three */
function coreKeys(c, s) {
  const marked = c.S.some(x => x.kind === 'H' && x.items.some(i => i.h));
  const core = new Set(s.items.filter(i => i.f || i.h || (!marked && maxW(i) >= 3)).map(i => i.k));
  if (s.mode === 'one') return s.items.map(i => i.k);
  const need = Math.min(3, s.items.length);
  for (const i of [...s.items].sort((a, b) => maxW(b) - maxW(a))) { if (core.size >= need) break; core.add(i.k); }
  return s.items.filter(i => core.has(i.k)).map(i => i.k);
}
const matters = s => s.items.some(i => i.f || i.h || maxW(i) >= 2);

const CHZ_SHORT = ['dur', 'course', 'prev', 'trt'];
export const QUICK = {
  bg: [['pmh', [0, 1, 2, 3]], ['dh', [0]], ['all', [0]], ['sh', [0, 1]]],
  gen: [0, 1, 3, 9]
};

function plan(c, der, base, short) {
  const pages = [];
  const push = (st, blocks) => pages.push({st, b: blocks});
  const h = b => sayH(b.say || '') + chipsH(b.items);
  const pack = (st, blocks) => {
    let cur = null, used = 0;
    for (const b of blocks) {
      const x = h(b);
      if (cur && used + x + 14 <= BUDGET && cur.length < 3) { cur.push(b.ref); used += x + 14; }
      else { cur = [b.ref]; used = x; push(st, cur); }
    }
  };
  const sec = (ix, trim) => {
    const s = c.S[ix], only = trim ? coreKeys(c, s) : null, cut = only && only.length < s.items.length;
    return {ref: cut ? {s: ix, only} : {s: ix}, say: s.say, items: cut ? s.items.filter(i => only.includes(i.k)) : s.items};
  };
  const chz = k => { const d = base.CHZ.find(x => x[0] === k); return {ref: {c: k}, say: base.SAY.chz[k], items: d[3].map(t => ({c: t}))}; };
  const bg = (k, only) => { const d = base.BGS.find(x => x.k === k), its = d.i.map((t, i) => ({c: t, i})).filter(x => !only || only.includes(x.i)); return {ref: only ? {b: k, only} : {b: k}, say: base.SAY.bg[k], items: its}; };
  const ros = (k, only) => { const d = base.ROS.find(x => x.k === k), its = d.i.map((t, i) => ({c: t, i})).filter(x => !only || only.includes(x.i)); return {ref: only ? {r: k, only} : {r: k}, say: base.SAY.ros[k], items: its}; };
  const steps = Object.fromEntries(der.steps), special = c.id === 'genhx';

  if (!special) push('pc', [{open: 1}]);
  const story = (steps.pc || []).filter(ix => !short || matters(c.S[ix]));
  const chzK = der.chz.filter(k => k !== 'dur' && (!short || CHZ_SHORT.includes(k)));
  pack('pc', [...story.map(ix => sec(ix, short)), ...chzK.map(chz)]);

  /* cause screens: in the order of the causes, then whatever belongs to none of them */
  const mids = steps.cz || [], seen = new Set(), order = [];
  c.cz.forEach(z => mids.forEach(ix => { if (!seen.has(ix) && z.secs.includes(c.S[ix].t)) { seen.add(ix); order.push(ix); } }));
  mids.forEach(ix => { if (!seen.has(ix)) order.push(ix); });
  pack('cz', order.filter(ix => !short || matters(c.S[ix])).map(ix => sec(ix, short)));

  const bgS = steps.bg || [];
  if (short) {
    pack('bg', bgS.filter(ix => matters(c.S[ix])).map(ix => sec(ix, true)));
    if (!special) {
      const has = re => bgS.some(ix => re.test(c.S[ix].t));
      const quick = QUICK.bg.filter(([k]) => !(k === 'pmh' && has(/past|risk/i)) && !(k === 'dh' && has(/drug/i))).map(([k, o]) => bg(k, o));
      pack('bg', [...quick, ros('gen', QUICK.gen)]);
    }
  } else {
    pack('bg', bgS.map(ix => sec(ix)));
    if (!special) { pack('bg', base.BGS.map(x => bg(x.k))); pack('ros', base.ROS.filter(x => x.k !== 'men').map(x => ros(x.k))); push('ros', [{r: 'men'}]); }
  }
  push('sum', [{sum: 1}]);
  return pages;
}

export function compile() {
  const P = parseComplaints(text('complaints.txt')), say = parseSay(text('say.txt')), der = json('derived.json');
  const base = {...json('background.json'), SAY: json('say-shared.json')}, meta = json('meta.json');
  const ups = json('followups.json'), pats = json('patients.json'), demo = json('demographics.json'), sex = json('sex.json'), errs = [];
  const bad = (...m) => errs.push(m.join(' '));

  for (const c of P) {
    const keys = {}, dx = new Set(c.dd.map(d => d.k)), titles = new Set(c.S.map(s => s.t));
    if (dx.size !== c.dd.length) bad(c.id, 'has a repeated diagnosis key');
    for (const s of c.S) {
      for (const it of s.items) {
        if (keys[it.k]) bad(c.id, 'uses the key', it.k, 'twice');
        keys[it.k] = s;
        for (const k in it.w) if (!dx.has(k)) bad(c.id, it.k, 'points to an unknown diagnosis', k);
      }
      if (s.kind === 'H') { s.say = say[c.id]?.[s.ix]; if (!s.say) bad(c.id, 'section', s.ix, s.t, 'has no words to say'); }
    }
    c.cz.forEach(z => { z.dd.forEach(k => dx.has(k) || bad(c.id, 'cause', z.n, 'lists unknown', k)); z.secs.forEach(t => titles.has(t) || bad(c.id, 'cause', z.n, 'lists unknown section', t)); });
    c.up = ups[c.id] || {};
    for (const a in c.up) {
      if (!keys[a] || !keys[c.up[a]]) bad(c.id, 'follow-up', a, c.up[a], 'does not exist');
      else if (keys[a] === keys[c.up[a]] && keys[a].mode === 'one') bad(c.id, 'follow-up', a, c.up[a], 'would wipe the answer it follows');
    }
    c.cz.forEach(z => { z.eg = pats[c.id]?.[z.n]; if (!z.eg) bad(c.id, 'cause', z.n, 'has no typical patient'); });
    for (const n in pats[c.id] || {}) if (!c.cz.some(z => z.n === n)) bad(c.id, 'typical patient for unknown cause', n);
    for (const g in sex) for (const k of sex[g][c.id] || []) { const it = keys[k]?.items.find(i => i.k === k); if (it) it.x = g; else bad(c.id, 'sex.json names unknown question', k); }
    /* a dangerous diagnosis must be reachable by asking alone. Trauma is left out: its primary survey is an examination. */
    if (c.id !== 'trauma') for (const x of c.dd) if (x.m && !c.S.some(s => s.kind === 'H' && s.items.some(i => i.w[x.k] >= 2))) bad(c.id, x.n, 'must not be missed, but no question clearly points to it');
    const d = der.by[c.id];
    if (!d) { bad(c.id, 'is missing from derived.json'); continue; }
    for (const ix in d.describe) for (const s of [c.S[ix]]) s.items.forEach(it => { if (d.describe[ix][it.k] != null) it.d = d.describe[ix][it.k]; });
    if (meta.verified[c.id]) c.ok = 1;
    c.hook = meta.hooks[c.id]?.[0] || '';
    c.syn = meta.syn[c.id] || '';
    c.short = plan(c, d, base, true);
    c.full = plan(c, d, base, false);
    delete c.cz.secs;
  }
  for (const id in say) if (!P.some(c => c.id === id)) bad('say.txt has unknown complaint', id);
  if (errs.length) throw new Error('Content errors:\n  ' + errs.join('\n  '));
  return {P, BGS: base.BGS, ROS: base.ROS, CHZ: base.CHZ, PAIN: base.PAIN, SAY: base.SAY, DESC: der.lib, ...demo, ref: json('reference.json')};
}
