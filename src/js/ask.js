/* The interview: one screen at a time. The large text is what the student says; the buttons are what the patient answers. */
import {C, byId, key, answer, setAnswer, cycle, rank, redFlags, nextQuestion, meaning, fullText, rosAllowed, suits, wordsFor} from './engine.js';
import {h, icon, sheet, put, $, toast} from './dom.js';
import {db, touch, save} from './store.js';
import {packYears} from './vitals.js';
import {present} from './note.js';

const STEPS = ['pc', 'cz', 'bg', 'ros', 'sum'];
export const more = {};            // which "+ more" have been opened, by encounter and block
const skipped = {};                // best-next-question suggestions waved away
const bid = b => (b.s != null ? 's' + b.s : b.c ? 'c' + b.c : b.b ? 'b' + b.b : b.r ? 'r' + b.r : b.open ? 'open' : 'sum');

export function pagesOf(e) {
  const c = byId[e.pid];
  const fits = b => (b.r ? rosAllowed(e, b.r) : b.s == null || c.S[b.s].items.some(it => suits(e, it.x) || answer(e, c, it)));
  return (e.mode === 'full' ? c.full : c.short).map(p => (p.b.every(fits) ? p : {...p, b: p.b.filter(fits)})).filter(p => p.b.length);
}
export const pageIndex = (e, i) => Math.max(0, Math.min(pagesOf(e).length - 1, i | 0));

/* one block = one question with its answers, whatever kind of data sits behind it */
function block(e, b) {
  const c = byId[e.pid];
  if (b.s != null) {
    const s = c.S[b.s];
    return {id: bid(b), label: s.t, say: wordsFor(e, s.say), one: s.mode === 'one', sec: s, only: b.only, opts: s.items.filter(it => suits(e, it.x) || answer(e, c, it)).map(it => ({id: it.k, text: it.c, flag: it.f, star: it.h, st: answer(e, c, it), it}))};
  }
  if (b.c) {
    const d = C.CHZ.find(x => x[0] === b.c), v = e.chz[b.c];
    return {id: bid(b), label: d[1].replace(/ \(.*/, ''), say: C.SAY.chz[b.c], one: !d[2], plain: 1, opts: d[3].map(t => ({id: t, text: t, st: (d[2] ? (v || []).includes(t) : v === t) ? 1 : 0}))};
  }
  const set = (b.b ? C.BGS : C.ROS).find(x => x.k === (b.b || b.r)), pre = b.b ? 'bg.' : 'ros.';
  return {id: bid(b), label: set.n, say: (b.b ? C.SAY.bg : C.SAY.ros)[set.k], only: b.only, bg: b.b, ph: set.ph, opts: set.i.map((t, i) => ({id: pre + set.k + i, i, text: t, st: e.f[pre + set.k + i] || 0})).filter(o => b.b || rosAllowed(e, b.r, o.i))};
}
const shown = (e, q) => (!q.only || more[e.id + q.id] ? q.opts : q.opts.filter(o => q.only.includes(o.i ?? o.id) || o.st));
const asked = (e, b) => { if (b.open) return !!(e.dur || e.cc.trim() || e.tx.hpc.trim()); if (b.sum) return false; const q = block(e, b); return q.opts.some(o => o.st) || (q.bg && !!e.tx[q.bg].trim()); };
export const pageDone = (e, p) => p.b.every(b => asked(e, b));
export const pageTitle = (e, p) => (p.b[0].open ? 'Listen first' : p.b[0].sum ? 'Wrap up' : p.b.map(b => block(e, b).label).join(' · '));

const words = t => { const i = t.indexOf('~'); if (i < 0) return h`<h1 class="say">${t}</h1>`; return h`${i > 0 && h`<h1 class="say">${t.slice(0, i).trim()}</h1>`}<h1 class="do">${t.slice(i + 1).trim()}</h1>`; };
const WORD = {1: 'yes', '-1': 'no', 0: 'not asked'};
const chip = (q, o) => h`<button type="button" class="chip${o.st === 1 ? ' yes' : o.st === -1 && !q.one ? ' no' : ''}${o.flag ? ' flag' : ''}${q.one && q.opts.some(x => x.st === 1) && o.st !== 1 ? ' dim' : ''}" data-a="tap" data-q="${q.id}" data-o="${o.id}" aria-label="${o.text}${o.flag ? ', red flag' : ''}: ${WORD[o.st]}">${o.flag ? h`<i class="fl">!</i>` : o.star ? icon('star') : ''}${o.text}</button>`;

/* the line under a question after a yes: the natural follow-up, and a place to describe the symptom */
function after(e, q, onPage) {
  if (!q.sec) return '';
  const c = byId[e.pid], last = [...e.seq].reverse().map(k => k.slice(c.id.length + 1)).find(k => q.sec.items.some(it => it.k === k && answer(e, c, it) === 1));
  if (!last) return '';
  const it = c.item[last], to = c.up[last] && c.item[c.up[last]], t = to && c.of[to.k], o = [];
  if (to && !answer(e, c, to) && suits(e, to.x) && !onPage.includes(t.ix) && !(t.mode === 'one' && t.items.some(x => answer(e, c, x) === 1)))
    o.push(h`<div class="then"><p><b>Then ask</b> ${wordsFor(e, t.say).split('~')[0].trim() || t.t}<strong>${to.c}</strong></p><span><button type="button" class="yn" data-a="then" data-k="${to.k}" data-v="1">Yes</button><button type="button" class="yn" data-a="then" data-k="${to.k}" data-v="-1">No</button></span></div>`);
  if (it.d != null) { const n = Object.values(e.pd[key(c, it)] || {}).some(v => (Array.isArray(v) ? v.length : v)) || (e.pdt[c.id] || {})[it.k]; o.push(h`<button type="button" class="desc" data-a="describe" data-k="${it.k}">${n ? icon('check') : '+'} ${n ? 'Described' : 'Describe'}: ${it.c.replace(/ \(.*/, '').toLowerCase()}</button>`); }
  return o;
}

function questionHTML(e, b, onPage) {
  const q = block(e, b), vis = shown(e, q), hid = q.opts.length - vis.length;
  return h`<section class="q" data-id="${q.id}">
    ${words(q.say)}
    <div class="chips" role="group" aria-label="${q.label}">${vis.map(o => chip(q, o))}${hid > 0 && h`<button type="button" class="chip more" data-a="more" data-q="${q.id}">+${hid} more</button>`}</div>
    ${after(e, q, onPage)}
    ${q.bg && h`<textarea rows="1" class="grow" data-b="tx.${q.bg}" placeholder="${q.ph}" aria-label="${q.label}: details">${e.tx[q.bg]}</textarea>`}
    ${q.bg === 'sh' && (e.f['bg.sh0'] === 1 || packYears(e.smk) != null) && smoke(e)}
  </section>`;
}
const smoke = e => { const m = e.smk.m === 'p' || (!e.smk.m && e.smk.p) ? 'p' : 'c', p = packYears({...e.smk, m}); return h`<div class="inline"><label>${m === 'c' ? 'Cigarettes a day' : 'Packs a day'}<input type="number" inputmode="decimal" min="0" data-b="smk.${m}" value="${e.smk[m] ?? ''}"></label><label>Years<input type="number" inputmode="decimal" min="0" data-b="smk.y" value="${e.smk.y ?? ''}"></label><output id="py">${p == null ? '' : p + ' pack-years'}</output></div>`; };

const UNITS = ['hour', 'day', 'week', 'month', 'year'];
export const splitDur = d => { const m = String(d).match(/^(\d+(?:\.\d+)?) (hour|day|week|month|year)s?$/); return m ? [m[1], m[2]] : null; };
function openHTML(e) {
  const c = byId[e.pid], d = splitDur(e.dur), free = e.dur && !d;
  return h`<section class="q"><h1 class="say">${C.SAY.open}</h1>
    <p class="hint">Put the phone down for a minute and listen. Then fill in what you heard.</p>
    <label class="f">How long has it been going on?</label>
    <div class="dur">${free ? h`<input type="text" data-b="dur" value="${e.dur}" aria-label="Duration">` : h`<input type="number" inputmode="numeric" min="0" id="durn" data-dur value="${d ? d[0] : ''}" aria-label="How many" placeholder="2"><div class="seg" role="group" aria-label="Unit">${UNITS.map(u => h`<button type="button" data-a="unit" data-v="${u}" aria-pressed="${(d ? d[1] : e.unit || 'day') === u}">${u}s</button>`)}</div>`}</div>
    <label class="f" for="cc">In the patient's own words</label>
    <textarea id="cc" rows="1" class="grow" data-b="cc" placeholder="“${c.id === 'chest' ? 'My chest feels tight' : 'What they said, exactly'}”">${e.cc}</textarea>
    <label class="f" for="hpc">The story</label>
    <textarea id="hpc" rows="3" class="grow" data-b="tx.hpc" placeholder="When they were last well, what happened first, and what happened next">${e.tx.hpc}</textarea></section>`;
}

function sumHTML(e) {
  const pg = pagesOf(e), left = pg.map((p, i) => [p, i]).filter(([p]) => !p.b[0].sum && !p.b[0].open && !pageDone(e, p)), rf = redFlags(e);
  const story = present({...e, tx: {...e.tx, plan: ''}}, false).parts.find(p => p[0] === 'History');
  return h`<section class="q"><h1 class="say">${C.SAY.steps.sum[1]}</h1>
    ${story ? h`<blockquote>${story[1]}</blockquote>` : h`<p class="hint">Nothing recorded yet.</p>`}
    ${rf.length > 0 && h`<p class="red"><b>Red flags:</b> ${rf.map(i => i.c.replace(/ \(.*/, '')).join(', ')}</p>`}
    <h1 class="say">What worries you most about this? Is there anything else you would like to tell me?</h1>
    ${left.length > 0 && h`<h3>Not asked yet</h3><div class="rows">${left.slice(0, 8).map(([p, i]) => h`<button type="button" data-a="page" data-i="${i}"><span>${pageTitle(e, p)}</span>${icon('next')}</button>`)}</div>${left.length > 8 && h`<p class="hint">and ${left.length - 8} more in “All parts”.</p>`}`}
  </section>`;
}

/* what this screen teaches, folded away until wanted */
function learn(e, p) {
  const c = byId[e.pid], secs = p.b.filter(b => b.s != null).map(b => c.S[b.s]), o = [];
  c.cz.filter(z => secs.some(s => s.kind === 'H' && z.secs.includes(s.t))).forEach(z => o.push(h`<div><b>${z.n}</b><p>${z.dd.map((k, i) => h`${i ? ', ' : ''}${c.dx[k].m ? h`<em>${c.dx[k].n}</em>` : c.dx[k].n}`)}</p><p class="eg">Example: ${z.eg}</p></div>`));
  secs.forEach(s => { for (const a of [s.gaid, s.aid]) if (a) o.push(h`<div><b>${a.t}</b>${a.x && h`<p>${a.x}</p>`}</div>`); if (s.note) o.push(h`<div><p>${s.note}</p></div>`); });
  return o.length ? h`<details class="learn"><summary>Why these questions?</summary>${o}</details>` : '';
}

export function view(e, i) {
  const pg = pagesOf(e), p = pg[i], first = i === 0 || pg[i - 1].st !== p.st, on = p.b.filter(b => b.s != null).map(b => b.s), sign = C.SAY.steps[p.st][1];
  if (p.b[0].open) return openHTML(e);
  if (p.b[0].sum) return sumHTML(e);
  return h`${first && sign && h`<p class="sign">Say: “${sign}”</p>`}${db.seen.taps < 4 && p.b[0].s != null && h`<p class="tipline">Tap = <b>yes</b>. Tap again = <b>no</b>. Hold = what it means.</p>`}${p.b.map(b => questionHTML(e, b, on))}${smart(e, p)}${learn(e, p)}`;
}
function smart(e, p) {
  if (!db.prefs.ddx || p.st !== 'cz') return '';
  const c = byId[e.pid], n = nextQuestion(e, skipped[e.id]);
  if (!n || p.b.some(b => b.s === n.s.ix)) return '';
  return h`<aside class="best"><header><b>Best next question</b><button type="button" class="lk" data-a="skipq" data-k="${n.it.k}">Skip</button></header><p>${wordsFor(e, n.s.say).split('~')[0].trim()} <q>${n.it.c}</q></p><small>A yes favours ${n.up[0].n} over ${n.up[1].n}.</small><span><button type="button" class="yn" data-a="then" data-k="${n.it.k}" data-v="1">Yes</button><button type="button" class="yn" data-a="then" data-k="${n.it.k}" data-v="-1">No</button></span></aside>`;
}

export function progress(e, i) {
  const pg = pagesOf(e), st = STEPS.filter(s => pg.some(p => p.st === s)), cur = pg[i].st;
  return h`<button type="button" class="prog" data-a="parts" aria-label="${C.SAY.steps[cur][0]}. Show all parts"><span class="bars">${st.map(s => { const ix = pg.map((p, k) => (p.st === s ? k : -1)).filter(k => k >= 0), done = ix.filter(k => k < i).length + (cur === s ? 1 : 0); return h`<i style="flex:${ix.length}"><b style="width:${Math.min(100, done / ix.length * 100)}%"></b></i>`; })}</span><span class="pl">${C.SAY.steps[cur][0]}</span><span class="pa">${icon('list')} All parts</span></button>`;
}
export function strip(e) {
  if (!db.prefs.ddx) return '';
  const r = rank(e), rf = redFlags(e).length;
  if (!r.asked) return '';
  return h`<button type="button" class="strip" data-a="stage" data-v="d" aria-label="Differential so far. Open">${rf > 0 && h`<span class="rf">${rf} red flag${rf > 1 ? 's' : ''}</span>`}${r.list.slice(0, 3).map((x, i) => h`<span class="${x.d.m ? 'm' : ''}"><b>${i + 1}</b> ${x.d.n.replace(/ \(.*/, '')}</span>`)}</button>`;
}
export function foot(e, i) {
  const pg = pagesOf(e), p = pg[i], last = i === pg.length - 1;
  const open = p.b.some(b => { if (b.open || b.sum) return false; const q = block(e, b); return !q.plain && !q.one && shown(e, q).some(o => !o.st); });
  return h`${strip(e)}<div class="bar"><button type="button" class="b sq" data-a="prev" aria-label="Back"${i ? '' : h` disabled`}>${icon('back')}</button>${open && h`<button type="button" class="b" data-a="none">None of ${p.b.length > 1 || p.b.some(b => { const q = !b.open && !b.sum && block(e, b); return q && q.opts.some(o => o.st); }) ? 'the rest' : 'these'}</button>`}<button type="button" class="b go" data-a="${last ? 'stage' : 'next'}" data-v="${db.prefs.ddx ? 'd' : 'n'}">${last ? (db.prefs.ddx ? 'See the differential' : 'Write the note') : 'Next'}</button></div>`;
}

/* ---- actions ---- */
export function tap(e, qid, oid) {
  const c = byId[e.pid];
  if (qid[0] === 's') { const s = c.S[+qid.slice(1)], it = c.item[oid]; setAnswer(e, c, it, cycle(s, answer(e, c, it))); }
  else if (qid[0] === 'c') { const k = qid.slice(1), d = C.CHZ.find(x => x[0] === k); if (d[2]) { const l = e.chz[k] || (e.chz[k] = []), i = l.indexOf(oid); if (i < 0) l.push(oid); else l.splice(i, 1); } else e.chz[k] = e.chz[k] === oid ? '' : oid; }
  else { const a = e.f[oid] || 0, n = a === 0 ? 1 : a === 1 ? -1 : 0; if (n) e.f[oid] = n; else delete e.f[oid]; }
  if (db.seen.taps < 4) db.seen.taps++;
  touch(e);
}
export function none(e, i) {
  const c = byId[e.pid], did = [];
  for (const b of pagesOf(e)[i].b) { const q = block(e, b); if (q.plain || q.one) continue; for (const o of shown(e, q)) if (!o.st) { const k = o.it ? key(c, o.it) : o.id; e.f[k] = -1; did.push(k); if (o.it) e.seq.push(k); } }
  touch(e);
  return () => { did.forEach(k => { delete e.f[k]; e.seq = e.seq.filter(x => x !== k); }); touch(e); };
}
export function then(e, k, v) { const c = byId[e.pid]; setAnswer(e, c, c.item[k], v); touch(e); }
export function skip(e, k) { (skipped[e.id] = skipped[e.id] || {})[k] = 1; }

export function partsSheet(e, i) {
  const pg = pagesOf(e);
  sheet('All parts', h`<div class="seg wide" role="group" aria-label="Length"><button type="button" data-a="mode" data-v="short" aria-pressed="${e.mode !== 'full'}">Short</button><button type="button" data-a="mode" data-v="full" aria-pressed="${e.mode === 'full'}">Full</button></div>
    ${STEPS.filter(s => pg.some(p => p.st === s)).map(s => h`<h3>${C.SAY.steps[s][0]}</h3><div class="rows">${pg.map((p, k) => p.st === s && h`<button type="button" data-a="page" data-i="${k}" class="${k === i ? 'on' : ''}"><span>${pageTitle(e, p)}</span>${pageDone(e, p) && icon('check', 'Asked')}</button>`)}</div>`)}`);
}
/* keep the student at the same question when the length changes */
export function setMode(e, i, mode) {
  const here = pagesOf(e)[i], ids = here.b.map(bid); e.mode = mode; db.prefs.mode = mode; save();
  const pg = pagesOf(e), k = pg.findIndex(p => p.b.some(b => ids.includes(bid(b))));
  return k >= 0 ? k : Math.max(0, pg.findIndex(p => p.st === here.st));
}

export function describeSheet(e, k, closed) {
  const c = byId[e.pid], it = c.item[k], id = key(c, it), draw = () => {
    const v = e.pd[id] || {};
    return h`${C.DESC[it.d].map(r => h`<h3>${r[1]}</h3><div class="chips">${r[2].map(o => h`<button type="button" class="chip${(r[3] ? (v[r[0]] || []).includes(o) : v[r[0]] === o) ? ' yes' : ''}" data-a="pd" data-k="${k}" data-r="${r[0]}" data-m="${r[3] ? 1 : 0}" data-o="${o}">${o}</button>`)}</div>`)}<label class="f" for="pdt">Anything else</label><textarea id="pdt" rows="2" data-pdt="${k}">${(e.pdt[c.id] || {})[k] || ''}</textarea>`;
  };
  sheet(it.c.replace(/ \(.*/, ''), draw(), {foot: h`<button type="button" class="b go" data-a="shut">Done</button>`, closed});
  return () => put($('#sheet .pbody'), draw());
}
export function describe(e, d) {
  const c = byId[e.pid], id = key(c, c.item[d.k]), v = e.pd[id] || (e.pd[id] = {});
  if (d.m === '1') { const l = v[d.r] || (v[d.r] = []), i = l.indexOf(d.o); if (i < 0) l.push(d.o); else l.splice(i, 1); } else v[d.r] = v[d.r] === d.o ? '' : d.o;
  touch(e);
}

/* press and hold: opens above the finger */
export function bubble(e, el) {
  const c = byId[e.pid], it = c.item[el.dataset.o];
  if (!it || el.dataset.q?.[0] !== 's') return false;
  const m = meaning(c, it), list = a => a.map((d, i) => h`${i ? ', ' : ''}${d.m ? h`<em>${d.n}</em>` : d.n}`), b = $('#bubble');
  const yes = [m.strong.length && h`strongly points to ${list(m.strong)}`, m.some.length && h`points to ${list(m.some)}`, m.weak.length && h`slightly supports ${list(m.weak)}`].filter(Boolean);
  put(b, h`<b>${fullText(c.of[it.k], it)}</b>${yes.length ? h`<p><span class="y">Yes</span> ${yes.map((y, i) => h`${i ? '; ' : ''}${y}`)}.</p><p><span class="n">No</span> ${m.against.length ? h`counts a little against ${list(m.against)}, but does not rule ${m.against.length > 1 ? 'them' : 'it'} out.` : 'changes little on its own.'}</p>` : h`<p>It completes the background. It does not change the differential.</p>`}`);
  b.hidden = false;
  const r = el.getBoundingClientRect(), w = Math.min(340, innerWidth - 24); b.style.width = w + 'px'; b.style.left = Math.max(12, Math.min(innerWidth - w - 12, r.left + r.width / 2 - w / 2)) + 'px';
  const H = b.offsetHeight; b.style.top = (r.top - 12 - H >= 8 ? r.top - 12 - H : Math.min(innerHeight - H - 8, r.bottom + 12)) + 'px';
  db.seen.hold++; save(); return true;
}
export {toast};
