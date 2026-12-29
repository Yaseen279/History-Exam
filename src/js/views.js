/* Every screen that is not the interview: home, vitals, exam notice, differential, note, log, study, settings. */
import {C, byId, rank, fit, mustExclude, redFlags, answer, nextQuestion, wordsFor} from './engine.js';
import {h, icon, sheet, raw} from './dom.js';
import {db, recent, day, status, PREVIEW} from './store.js';
import {news2, vitalFlags, bmi, map, scoreTotal, scoreText} from './vitals.js';
import {sheet as blocks, present, heading, who} from './note.js';
import {CALCS} from './calc.js';

const HUE = [[/cardi/i, 352], [/respir/i, 205], [/gastro|upper gi|colorectal|hernia/i, 28], [/neuro/i, 268], [/haemat/i, 330], [/renal|genito|urolog/i, 46], [/endocr|thyroid/i, 160], [/vascular/i, 8], [/rheumat|musculo/i, 188], [/dermat|skin|breast/i, 300], [/head and neck/i, 240], [/emergency|trauma/i, 0]];
export const hue = s => (HUE.find(x => x[0].test(s)) || [0, 215])[1];
const GROUP = [[/cardio/i, 'Heart'], [/^vascular/i, 'Blood vessels'], [/respir/i, 'Lungs'], [/upper gi|gastro|colorectal|hernia|general surg|acute/i, 'Abdomen and bowel'], [/renal|genito|urolog/i, 'Kidney and urine'], [/neuro/i, 'Brain and nerves'], [/haemat/i, 'Blood'], [/endocr|thyroid/i, 'Hormones'], [/rheumat|musculo/i, 'Joints and back'], [/dermat|skin|soft/i, 'Skin'], [/breast|head|neck/i, 'Neck and breast']];
const PLACE = {skinlump: 'Skin', acuteabd: 'Abdomen and bowel', obstr: 'Abdomen and bowel', mass: 'Abdomen and bowel', trauma: 'Injury and after surgery', postop: 'Injury and after surgery', drain: 'Injury and after surgery', dysph: 'Abdomen and bowel'};
const groupOf = c => PLACE[c.id] || (GROUP.find(x => x[0].test(c.sys)) || [0, 'General'])[1];
export const title = c => heading(c);
export const mark = c => c.ok ? h`<span class="crest" title="Checked against the college sources" role="img" aria-label="Checked against the college sources"></span>` : '';
const ago = t => { const m = Math.round((Date.now() - t) / 6e4); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : m < 11520 ? Math.round(m / 1440) + ' d ago' : day(t); };
const person = e => [e.pt.ref, [e.pt.sex, e.pt.age].filter(Boolean).join(' ')].filter(Boolean).join(', ') || 'No details';

/* ---- home ---- */
const norm = s => s.toLowerCase().replace(/haem/g, 'hem').replace(/oed/g, 'ed').replace(/oes/g, 'es').replace(/dyspnoea/g, 'dyspnea').replace(/diarrhoea/g, 'diarrhea').replace(/[^a-z0-9 ]/g, ' ');
const INDEX = C.P.filter(c => c.id !== 'genhx').map(c => ({c, name: norm(c.name), syn: norm(c.syn + ' ' + c.sys), dx: norm(c.dd.map(d => d.n).join(' ') + ' ' + c.cz.map(z => z.n).join(' '))}));
export function search(q) {
  const w = norm(q).split(/\s+/).filter(x => x.length > 1); if (!w.length) return [];
  const pts = (t, x) => (t.split(' ').some(y => y === x) ? 3 : t.split(' ').some(y => y.startsWith(x)) ? 2 : x.length > 3 && t.includes(x) ? 1 : 0);
  return INDEX.map(x => { let s = 0, all = true; for (const k of w) { const p = Math.max(pts(x.name, k) * 4, pts(x.syn, k) * 2, pts(x.dx, k)); if (!p) all = false; s += p; } return {c: x.c, s: all ? s + 10 : s}; }).filter(x => x.s >= 2).sort((a, b) => b.s - a.s).slice(0, 12).map(x => x.c);
}
const pill = c => h`<button type="button" class="pill" data-a="start" data-id="${c.id}">${title(c)}${mark(c)}</button>`;
export function picks(q) {
  if (q.trim().length > 1) { const r = search(q); return r.length ? h`<div class="pills">${r.map(pill)}</div>` : h`<p class="empty">Nothing matches “${q.trim()}”. Try a symptom, or <button type="button" class="lk" data-a="start" data-id="other">start a general history</button>.</p>`; }
  const g = db.prefs.group, L = C.P.filter(c => c.g === g), names = [...new Set([...GROUP.map(x => x[1]), 'Injury and after surgery', 'General'])];
  return h`${names.map(n => { const l = L.filter(c => groupOf(c) === n).sort((a, b) => (a.name < b.name ? -1 : 1)); return l.length && h`<h3>${n}</h3><div class="pills">${l.map(pill)}</div>`; }).filter(Boolean)}<h3>Anything else</h3><div class="pills">${['other', 'genhx'].map(id => h`<button type="button" class="pill" data-a="start" data-id="${id}">${id === 'other' ? 'Another complaint' : 'Full history, no complaint'}</button>`)}</div>`;
}
export function homeView(q = '') {
  const r = recent().slice(0, 3);
  return h`${PREVIEW && h`<p class="note">Preview of the rebuilt app. It works on a copy of your saved patients, so nothing here changes the live app.</p>`}
  ${status.problem && h`<p class="note bad">${status.problem}</p>`}
  <h1 class="big">Who are you seeing?</h1>
  <label class="find">${icon('search')}<input type="search" id="q" value="${q}" placeholder="Search a symptom or a diagnosis" aria-label="Search complaints" autocomplete="off"></label>
  <div id="picks" class="${q.trim().length > 1 ? 'on' : ''}">
  ${r.length > 0 && h`<div class="rest"><h3>Continue</h3><div class="rows">${r.map(e => h`<button type="button" data-a="open" data-id="${e.id}"><span><b>${title(byId[e.pid])}</b><small>${person(e)} · ${ago(e.t)}</small></span>${icon('next')}</button>`)}</div></div>`}
  <div class="seg wide rest" role="group" aria-label="Specialty">${['Medicine', 'Surgery'].map(g => h`<button type="button" data-a="group" data-v="${g}" aria-pressed="${db.prefs.group === g}">${g}</button>`)}</div>
  <div id="list">${picks(q)}</div></div>
  <div class="pair"><button type="button" data-a="news">${icon('news')}<span>What’s new</span>${db.seen.news < 4 && h`<i aria-label="New"></i>`}</button><a href="https://t.me/YaseenOmarLutfi" target="_blank" rel="noopener" data-a="review">${icon('star')}<span>Review the app</span></a></div>
  ${about()}`;
}
export const about = () => h`<p class="fine">${mark({ok: 1})} marks complaints checked against the College of Medicine, University of Baghdad sources. This app is a companion, not a source: compare everything with your textbooks and your supervisor.</p><p class="fine">Made by <b>Yaseen Omar Lutfi</b> · <a href="https://t.me/YaseenOmarLutfi" target="_blank" rel="noopener">Telegram</a></p>`;

export function startSheet(c, d) {
  sheet(title(c), h`<h3>Patient</h3><div class="who"><div class="seg" role="group" aria-label="Sex">${[['M', 'Male'], ['F', 'Female']].map(([v, n]) => h`<button type="button" data-a="dsex" data-v="${v}" aria-pressed="${d.sex === v}">${n}</button>`)}</div><input type="number" inputmode="numeric" min="0" max="120" id="dage" placeholder="Age" aria-label="Age" value="${d.age}"><input type="text" id="dref" maxlength="24" placeholder="Initials or bed" aria-label="Initials or bed" value="${d.ref}"></div><p class="hint">Age and sex change which diagnoses are likely. Never use a full name.</p>
  ${c.id !== 'genhx' && h`<h3>How long do you have?</h3><div class="len" role="group" aria-label="Length">${[['short', 'Short', 'The questions that matter most, about 10 minutes'], ['full', 'Full', 'Everything, for a complete case sheet']].map(([v, n, t]) => h`<button type="button" data-a="dmode" data-v="${v}" aria-pressed="${d.mode === v}"><b>${n}</b><small>${t}</small></button>`)}</div>`}`, {foot: h`<button type="button" class="b go" data-a="begin" data-id="${c.id}">Start</button>`});
}

/* ---- vitals ---- */
const NUM = [['hr', 'Pulse', '/min'], ['rr', 'Resp. rate', '/min'], ['sbp', 'Systolic', 'mmHg'], ['dbp', 'Diastolic', 'mmHg'], ['spo2', 'SpO₂', '%'], ['temp', 'Temperature', '°C'], ['wt', 'Weight', 'kg'], ['ht', 'Height', 'cm']];
export function vitalsView(e) {
  const v = e.v, sc = byId[e.pid].sc.map(id => C.ref.SCORES.find(s => s.id === id)).filter(s => s && !s.special);
  return h`<div id="news">${newsHTML(v)}</div><div class="vit">${NUM.map(([k, n, u]) => h`<label><span>${n}</span><span class="u"><input type="number" inputmode="decimal" step="any" data-b="v.${k}" value="${v[k] ?? ''}"><em>${u}</em></span></label>`)}</div>
  <h3>Consciousness</h3><div class="seg wrap" role="group" aria-label="Consciousness">${[['A', 'Alert'], ['C', 'New confusion'], ['V', 'Voice'], ['P', 'Pain'], ['U', 'None']].map(([k, n]) => h`<button type="button" data-a="avpu" data-v="${k}" aria-pressed="${(v.avpu || 'A') === k}">${n}</button>`)}</div>
  <h3>Breathing</h3><div class="seg" role="group" aria-label="Oxygen"><button type="button" data-a="o2" data-v="" aria-pressed="${!v.o2}">Room air</button><button type="button" data-a="o2" data-v="1" aria-pressed="${!!v.o2}">On oxygen</button></div>
  ${sc.length > 0 && h`<h3>Scores for this complaint</h3><div class="rows">${sc.map(s => scoreRow(s, e.sc[s.id], e.id))}</div>`}`;
}
export function newsHTML(v) {
  const n = news2(v), f = vitalFlags(v), x = [map(v) && 'MAP ' + map(v), bmi(v) && 'BMI ' + bmi(v)].filter(Boolean);
  if (!n.any && !x.length) return h`<p class="hint">NEWS2 works itself out as you type.</p>`;
  return h`<div class="nw l${n.any ? n.level : 0}"><b>${n.any ? n.total + (n.miss.length ? '+' : '') : '–'}</b><div><strong>NEWS2</strong><p>${n.any ? n.text : ''}${n.any && n.miss.length > 0 && ' Still needs: ' + n.miss.join(', ') + '.'}</p>${(f.length > 0 || x.length > 0) && h`<p>${[...f, ...x].join(' · ')}</p>`}</div></div>`;
}
const scoreRow = (s, st, who) => h`<button type="button" data-a="score" data-id="${s.id}" data-e="${who || ''}"><span>${s.name}</span><b class="tot">${st?.t ? scoreTotal(s, st.v) : ''}</b>${icon('next')}</button>`;
export function scoreHTML(s, st) {
  const t = scoreTotal(s, st?.v);
  return h`<div class="nw"><b>${st?.t ? t : '–'}</b><div><p>${st?.t ? scoreText(s, t) : 'Tap the answers below.'}</p></div></div>${s.items.map((it, i) => h`<div class="si"><p>${it[0]}</p><div class="seg wrap">${it[1].map((o, j) => h`<button type="button" data-a="sc" data-i="${i}" data-j="${j}" aria-pressed="${!!st?.t && (st.v[i] || 0) === j}">${o[0]}${it[1].length > 2 || o[1] ? h` <small>${o[1] > 0 ? '+' + o[1] : o[1]}</small>` : ''}</button>`)}</div></div>`)}${s.note && h`<p class="hint">${s.note}</p>`}`;
}

/* ---- examination ---- */
export const examView = e => h`<div class="soon">${icon('tool')}<h2>The examination is being rebuilt</h2><p>It will come back in a later update, to the same standard as the history.</p></div><label class="f" for="exn">Until then, write your findings here</label><textarea id="exn" rows="6" class="grow" data-b="tx.exn" placeholder="General look, hands, face, neck, chest, abdomen, legs. It goes into your note.">${e.tx.exn}</textarea>`;

/* ---- differential ---- */
export function dxView(e, ui) {
  const c = byId[e.pid], r = rank(e), top = r.list[0]?.s || .01;
  if (!c.dd.length) return h`<p class="empty">This template has no differential.</p>`;
  if (!db.prefs.ddx) return h`<div class="soon"><h2>The differential is hidden</h2><p>Write your own list first, then compare.</p><button type="button" class="b go" data-a="ddx">Show it</button></div>`;
  if (!r.asked) return h`<p class="empty">Answer a few questions in the history and the differential ranks itself here.</p>`;
  const n = nextQuestion(e), me = mustExclude(e), left = me.filter(d => !e.x[d.k]);
  return h`<div class="seg wide" role="group" aria-label="View"><button type="button" data-a="dv" data-v="list" aria-pressed="${ui.dv !== 'web'}">Ranked</button><button type="button" data-a="dv" data-v="web" aria-pressed="${ui.dv === 'web'}">Reasoning web</button></div>
  ${ui.dv === 'web' ? web(e, ui.sel) : h`
  ${n && h`<aside class="best"><header><b>To separate the top two, ask</b></header><p>${wordsFor(e, n.s.say).split('~')[0]} <q>${n.it.c}</q></p><small>A yes favours ${n.up[0].n} over ${n.up[1].n}.</small><span><button type="button" class="yn" data-a="then" data-k="${n.it.k}" data-v="1">Yes</button><button type="button" class="yn" data-a="then" data-k="${n.it.k}" data-v="-1">No</button></span></aside>`}
  <ol class="dx">${r.list.map((x, i) => h`<li class="${x.d.m ? 'm' : ''}"><details ${i === 0 ? raw('open') : ''}><summary><b>${x.d.n}</b><small>${fit(x, top, i)}</small><i><u style="width:${Math.max(2, x.s / top * 100).toFixed(0)}%"></u></i></summary>${x.yes.length > 0 && h`<p><span class="y">For</span> ${x.yes.map(t => t.c.replace(/ \(.*/, '')).join('; ')}</p>`}${x.no.length > 0 && h`<p><span class="n">Against</span> no ${x.no.map(t => t.c.replace(/ \(.*/, '').toLowerCase()).join('; ')}</p>`}${!x.yes.length && !x.no.length && h`<p>Nothing recorded for or against it yet.</p>`}</details></li>`)}</ol>
  ${me.length > 0 && h`<h3>Must not miss</h3><p class="hint">${left.length ? 'Tick each one when you can say how you excluded it.' : 'All excluded.'}</p><div class="ticks">${me.map(d => h`<button type="button" data-a="excl" data-k="${d.k}" aria-pressed="${!!e.x[d.k]}">${icon('check')}<span>${d.n}</span></button>`)}</div>`}
  <h3>First investigations</h3><p class="inv">${c.inv}</p>`}
  <p class="hint">This ranks how well your answers fit teaching patterns. It is not a diagnosis.</p>`;
}
function web(e, sel) {
  const c = byId[e.pid], r = rank(e), dx = r.list.slice(0, 6), top = Math.max(dx[0].s, .01), has = k => dx.some(x => x.d.k === k);
  const seen = []; for (const k of e.seq) { const it = c.item[k.slice(c.id.length + 1)]; if (it && k.startsWith(c.id + '.')) seen.push(it); }
  const f = seen.map(it => ({it, a: answer(e, c, it)})).filter(x => x.a && Object.entries(x.it.w).some(([k, w]) => has(k) && (x.a === 1 || w >= 3))).slice(-9);
  if (!f.length) return h`<p class="empty">Nothing recorded yet links to a diagnosis.</p>`;
  const R = 50, n = Math.max(f.length, dx.length), H = n * R + 8, fy = i => 4 + (i + .5) * (H - 8) / f.length, dy = i => 4 + (i + .5) * (H - 8) / dx.length, cut = (t, m) => (t.length > m ? t.slice(0, m - 1).trimEnd() + '…' : t);
  const two = (t, m) => { const w = t.replace(/ \(.*/, '').split(' '), l = ['', '']; let k = 0; for (const x of w) { if (!k && (l[0] + ' ' + x).trim().length > m && l[0]) k = 1; l[k] = (l[k] + ' ' + x).trim(); } return [l[0], cut(l[1], m)].filter(Boolean); };
  const lines = f.flatMap((x, i) => dx.map((d, j) => { const w = x.it.w[d.d.k]; if (!w || (x.a !== 1 && w < 3)) return ''; const on = !sel || sel === d.d.k; return h`<path d="M168 ${fy(i).toFixed(1)}C200 ${fy(i).toFixed(1)} 200 ${dy(j).toFixed(1)} 232 ${dy(j).toFixed(1)}" class="${x.a === 1 ? 'p' : 'a'}" stroke-width="${(.8 + w * .6).toFixed(1)}" opacity="${on ? (sel ? 1 : Math.min(1, .3 + w * .14).toFixed(2)) : .06}"/>`; }));
  const label = (t, x, y) => t.map((s, k) => h`<text x="${x}" y="${(y + (t.length > 1 ? (k ? 11 : -3) : 4)).toFixed(1)}">${s}</text>`);
  const lead = dx[0].d, ex = mustExclude(e).filter(d => !e.x[d.k] && d.k !== lead.k).map(d => d.n);
  return h`<p class="hint">Your findings on the left, the diagnoses on the right. Thicker is stronger; dashed red counts against. Tap a diagnosis to follow it.</p>
  <svg class="web" viewBox="0 0 360 ${H}" role="group" aria-label="Reasoning web">${lines}${f.map((x, i) => h`<g class="${x.a === 1 ? 'fy' : 'fn'}"><rect x="1" y="${(fy(i) - 19).toFixed(1)}" width="167" height="38" rx="9"/>${label(two((x.a === 1 ? '' : 'No ') + (x.a === 1 ? x.it.c : x.it.c[0].toLowerCase() + x.it.c.slice(1)), 25), 10, fy(i))}</g>`)}${dx.map((d, j) => h`<g class="d${d.d.m ? ' m' : ''}${sel === d.d.k || (!sel && !j) ? ' on' : ''}" data-a="wsel" data-k="${d.d.k}" role="button" tabindex="0" aria-label="${d.d.n}"><rect x="232" y="${(dy(j) - 21).toFixed(1)}" width="127" height="42" rx="9"/>${label(two(d.d.n, 18), 241, dy(j) - 2)}<rect class="t" x="241" y="${(dy(j) + 14).toFixed(1)}" width="109" height="3" rx="1.5"/><rect class="v" x="241" y="${(dy(j) + 14).toFixed(1)}" width="${Math.max(2, 109 * d.s / top).toFixed(1)}" height="3" rx="1.5"/></g>`)}</svg>
  <p class="end"><b>Where this leads:</b> ${lead.n}${dx[1] && ', then ' + dx[1].d.n}. ${ex.length > 0 && 'Still to exclude: ' + ex.join(', ') + '.'}</p>`;
}

/* ---- note ---- */
const PT = [['ref', 'Initials or ID'], ['age', 'Age', 'number'], ['loc', 'Ward or bed'], ['occ', 'Occupation'], ['res', 'Residence'], ['adm', 'Admitted', 'date'], ['hdt', 'History taken', 'date']];
const SEL = [['sex', 'Sex', [['', ''], ['M', 'Male'], ['F', 'Female']]], ['mar', 'Marital status', ['', 'Single', 'Married', 'Divorced', 'Widowed'].map(x => [x, x])], ['mref', 'Referred by', ['', 'Self', 'Primary care', 'Another hospital', 'Outpatient clinic', 'Emergency'].map(x => [x, x])], ['marr', 'Arrived by', ['', 'Walked in', 'Ambulance', 'Private car', 'Wheelchair or stretcher'].map(x => [x, x])]];
export const patientForm = e => h`<div class="form">${PT.slice(0, 2).map(p => field(e, p))}${SEL.map(([k, n, o]) => h`<label><span>${n}</span><select data-b="pt.${k}">${[...o, ...(e.pt[k] && !o.some(x => x[0] === e.pt[k]) ? [[e.pt[k], e.pt[k]]] : [])].map(([v, t]) => h`<option value="${v}" ${e.pt[k] === v ? raw('selected') : ''}>${t}</option>`)}</select></label>`)}${PT.slice(2).map(p => field(e, p))}</div>`;
const field = (e, [k, n, t]) => h`<label><span>${n}</span><input type="${t || 'text'}" ${t === 'number' ? raw('inputmode="numeric" min="0"') : ''} data-b="pt.${k}" value="${e.pt[k]}"></label>`;
export const blocksHTML = B => B.map(b => (b.k === 'h' ? h`<h4>${b.text}</h4>` : b.k === 'kv' ? h`<p>${b.rows.map((r, i) => h`${i ? ' · ' : ''}<span class="k">${r[0]}</span> ${r[1]}`)}</p>` : b.k === 'b' ? h`<p class="bul">${b.text}</p>` : h`<p class="${b.k === 'flag' ? 'red' : ''}">${b.label && h`<b>${b.label.replace(/:$/, '')}:</b> `}${b.text}</p>`));
export function noteView(e, ui) {
  const p = present(e, db.prefs.ddx), talk = ui.nv === 'talk';
  return h`<div class="seg wide" role="group" aria-label="Kind of note"><button type="button" data-a="nv" data-v="sheet" aria-pressed="${!talk}">Case sheet</button><button type="button" data-a="nv" data-v="talk" aria-pressed="${talk}">Present it</button></div>
  <div class="two"><label class="f" for="wdx">Your diagnosis</label><input type="text" id="wdx" data-b="tx.dx" value="${e.tx.dx}" placeholder="What do you think it is?" autocomplete="off"><label class="f" for="wpl">Your plan</label><textarea id="wpl" rows="1" class="grow" data-b="tx.plan" placeholder="Investigations, treatment, who to call">${e.tx.plan}</textarea></div>
  <details class="pd"><summary>Patient details for the case sheet</summary>${patientForm(e)}</details>
  <article class="paper" id="paper">${paper(e, ui)}</article>
  <p class="hint" id="talk">${talk ? timing(p) : 'Written from your answers. Read it and check it before you hand it in.'}</p>`;
}
export const timing = p => p.words + ' words, about ' + p.seconds + ' seconds to say.' + (p.seconds > 90 ? ' Too long: drop the weaker negatives.' : '');
export const paper = (e, ui) => (e.edited ? h`<p class="hint">You edited this note. <button type="button" class="lk" data-a="edit">Change it</button></p><p class="pre">${e.edited}</p>` : ui.nv === 'talk' ? present(e, db.prefs.ddx).parts.map(p => h`<h4>${p[0]}</h4><p>${p[1]}</p>`) : blocksHTML(blocks(e, db.prefs.ddx)));

/* ---- log ---- */
export function logView(q = '') {
  const n = db.encs.length, stale = n > 0 && Date.now() - (db.lastBackup || 0) > 14 * 864e5;
  return h`<h1 class="big">Your patients</h1>${n > 3 && h`<label class="find">${icon('search')}<input type="search" id="lq" value="${q}" placeholder="Search initials, complaint or diagnosis" aria-label="Search your patients" autocomplete="off"></label>`}
  ${stale && h`<div class="note"><b>${db.lastBackup ? 'Last backup ' + ago(db.lastBackup) + '.' : 'You have never backed up.'}</b> Your patients live only on this phone. <button type="button" class="b go" data-a="backup">Back up now</button></div>`}
  <div class="rows" id="ll">${logRows(q)}</div>
  <h3>Backup and export</h3><div class="acts">${n > 0 && h`<button type="button" class="b" data-a="backup">Back up</button>`}<button type="button" class="b" data-a="restore">Restore a backup</button>${n > 0 && h`<button type="button" class="b" data-a="book">Logbook PDF</button><button type="button" class="b" data-a="csv">Spreadsheet</button>`}</div>
  ${n > 0 && h`<div class="form"><label><span>Your name (for the logbook)</span><input type="text" data-prof="name" value="${db.prof.name}"></label><label><span>Module</span><input type="text" data-prof="module" value="${db.prof.module}"></label></div>`}`;
}
export function logRows(q) {
  const w = q.trim().toLowerCase(), L = recent().filter(e => !w || [e.pt.ref, title(byId[e.pid]), e.tx.dx, e.pt.loc, day(e.t0)].join(' ').toLowerCase().includes(w));
  if (!L.length) return h`<p class="empty">${db.encs.length ? 'No patient matches.' : 'Patients you see appear here by themselves.'}</p>`;
  return L.map(e => { const r = rank(e), dx = e.tx.dx || (db.prefs.ddx && r.asked ? r.list[0].d.n : ''); return h`<div class="lr"><button type="button" data-a="open" data-id="${e.id}"><span><b>${title(byId[e.pid])}</b><small>${person(e)} · ${day(e.t0)}</small>${dx && h`<small class="dxl">${dx}</small>`}</span></button><button type="button" class="ib" data-a="del" data-id="${e.id}" aria-label="Delete this patient">${icon('trash')}</button></div>`; });
}

/* ---- study ---- */
const has = (q, ...t) => q.every(w => t.join(' ').toLowerCase().includes(w));
const acc = (t, s, body) => h`<details class="acc"><summary><b>${t}</b>${s && h`<small>${s}</small>`}</summary>${body}</details>`;
const aid = c => acc(h`${title(c)}${mark(c)}`, c.hook || c.cz.map(z => z.n).join(' · '), h`${c.cz.map(z => h`<div class="cz"><b>${z.n}</b><p>${z.dd.map((k, i) => h`${i ? ', ' : ''}${c.dx[k].m ? h`<em>${c.dx[k].n}</em>` : c.dx[k].n}`)}</p><p class="eg">${z.eg}</p></div>`)}${aidsOf(c).map(a => h`<div class="mem"><b>${a.t}</b><p>${a.x}</p></div>`)}<button type="button" class="b" data-a="start" data-id="${c.id}">Take this history</button>`);
const aidsOf = c => { const o = [], s = new Set(); c.S.forEach(x => { if (x.kind === 'H') [x.gaid, x.aid].forEach(a => { if (a && a.x && !s.has(a.t)) { s.add(a.t); o.push(a); } }); }); return o.slice(0, 6); };
const card = m => acc(m[0], m[1], h`<p>${m[2]}</p>${m[3] && h`<p class="eg">${m[3].replace(/ ?(The|Your) app (already )?has the (full )?(Alvarado )?calculator[^.]*\./g, '')}</p>`}`);
const REF = [['scores', 'Scores'], ['calc', 'Calculators'], ['norm', 'Normal values'], ['crit', 'Criteria and grades'], ['mnem', 'Mnemonics']];
const refs = {
  scores: q => C.ref.SCORES.filter(s => !s.special && has(q, s.name)).map(s => scoreRow(s, null, '')),
  calc: q => CALCS.filter(c => has(q, c.n, c.sub)).map(c => h`<button type="button" data-a="calc" data-id="${c.id}"><span>${c.n} <small>${c.sub}</small></span>${icon('next')}</button>`),
  norm: q => C.ref.NORMAL.map(([g, L]) => { const l = L.filter(x => has(q, x[0], g)); return l.length && h`<h3>${g}</h3><table>${l.map(x => h`<tr><th scope="row">${x[0]}</th><td><b>${x[1]}</b>${x[2] && h`<small>${x[2]}</small>`}</td></tr>`)}</table>`; }).filter(Boolean),
  crit: q => C.ref.CRITERIA.map(([g, L]) => { const l = L.filter(x => has(q, ...x)); return l.length && h`<h3>${g}</h3>${l.map(card)}`; }).filter(Boolean),
  mnem: q => C.ref.MNEMONICS.map(([g, L]) => { const l = L.filter(x => has(q, ...x)); return l.length && h`<h3>${g}</h3>${l.map(card)}`; }).filter(Boolean)
};
const rowWrap = (k, x) => (k === 'scores' || k === 'calc' ? h`<div class="rows">${x}</div>` : x);
export function studyView(ui) {
  return h`<h1 class="big">Study</h1><label class="find">${icon('search')}<input type="search" id="sq" value="${ui.sq || ''}" placeholder="Search everything here" aria-label="Search study material" autocomplete="off"></label><div id="sl">${studyList(ui)}</div>`;
}
export function studyList(ui) {
  const q = (ui.sq || '').toLowerCase().split(/\s+/).filter(Boolean), cs = C.P.filter(c => c.cz.length);
  if (q.length) {
    const a = cs.filter(c => has(q, c.name, c.syn, c.hook, c.dd.map(d => d.n).join(' '))), o = REF.map(([k, n]) => [n, k, refs[k](q)]).filter(x => x[2].length);
    return a.length || o.length ? h`${a.length > 0 && h`<h3>Memory aids</h3>${a.slice(0, 12).map(aid)}`}${o.map(([n, k, x]) => h`${k !== 'norm' && h`<h3>${n}</h3>`}${rowWrap(k, x)}`)}` : h`<p class="empty">Nothing matches.</p>`;
  }
  return h`<div class="seg wide" role="group" aria-label="Section"><button type="button" data-a="st" data-v="aids" aria-pressed="${ui.st !== 'ref'}">Memory aids</button><button type="button" data-a="st" data-v="ref" aria-pressed="${ui.st === 'ref'}">Reference</button></div>${ui.st === 'ref'
    ? h`<div class="tabs" role="group" aria-label="Reference">${REF.map(([k, n]) => h`<button type="button" data-a="rf" data-v="${k}" aria-pressed="${(ui.rf || 'scores') === k}">${n}</button>`)}</div>${rowWrap(ui.rf || 'scores', refs[ui.rf || 'scores']([]))}<p class="hint">From general medical knowledge. Check against your textbook or your lab’s own range.</p>`
    : h`<p class="hint">The causes to think of, an example patient for each, and the memory hooks. <em>Red</em> means must not miss. The example patients were written for this app.</p>${['Medicine', 'Surgery'].map(g => h`<h3>${g}</h3>${cs.filter(c => c.g === g).sort((a, b) => (a.name < b.name ? -1 : 1)).map(aid)}`)}`}`;
}

/* ---- settings ---- */
export const ACCENTS = [['tile', 'Baghdad tile'], ['blue', 'Blue'], ['plum', 'Plum'], ['green', 'Green'], ['graphite', 'Graphite']];
export const SIZES = [['s', 'Small', 90], ['m', 'Normal', 100], ['l', 'Large', 112.5], ['xl', 'Extra large', 125]];
export const settings = () => { const p = db.prefs; return h`<h3>Text size</h3><div class="seg wide sz" role="group" aria-label="Text size">${SIZES.map(([k, n], i) => h`<button type="button" data-a="size" data-v="${k}" aria-pressed="${p.size === k}" aria-label="${n}" style="font-size:${.8 + i * .16}rem">A</button>`)}</div>
  <h3>Light or dark</h3><div class="seg wide" role="group" aria-label="Theme">${[['', 'Automatic'], ['light', 'Light'], ['dark', 'Dark']].map(([k, n]) => h`<button type="button" data-a="theme" data-v="${k}" aria-pressed="${p.theme === k}">${n}</button>`)}</div>
  <h3>Colour</h3><div class="sw" role="group" aria-label="Colour">${ACCENTS.map(([k, n]) => h`<button type="button" data-a="accent" data-v="${k}" aria-pressed="${p.accent === k}"><i data-accent="${k}"></i>${n}</button>`)}</div>
  <h3>Differential</h3><div class="seg wide" role="group" aria-label="Differential"><button type="button" data-a="ddxset" data-v="1" aria-pressed="${p.ddx}">Show as I go</button><button type="button" data-a="ddxset" data-v="" aria-pressed="${!p.ddx}">Hide it, I’ll think first</button></div>
  <h3>Help</h3>${acc('Taking a history', '', h`<ul><li>The large text is what you say. The buttons are what the patient answers.</li><li>Tap once for <b>yes</b>, again for <b>no</b>, a third time to clear.</li><li><b>None of the rest</b> marks what you did not tap as no, and moves on.</li><li><b>Hold</b> a button to see what a yes or a no means.</li><li>Red <b>!</b> is a red flag. A star is a high-yield question.</li><li><b>All parts</b> jumps anywhere, and switches between Short and Full.</li></ul>`)}${acc('Your patients', '', h`<p>Everything is saved on this phone as you go. Nothing is sent anywhere. Use initials, never full names, and back up from the Log.</p>`)}${acc('Where the content comes from', '', h`<p>${mark({ok: 1})} marks complaints checked against the college sources. Cardiovascular complaints, and the general history, also follow Macleod’s Clinical Examination. In December 2026 every complaint was checked, with AI help, against search summaries of published guidance (NICE, ESC, WHO, BSG and review articles), not the full documents, and more than 200 answers, red flags and tests were added or corrected. Those changes are newer than the college sources, and no clinician has reviewed them yet, so confirm with your supervisor. The weights behind the differential, the example patients and the reference tables come from general medical knowledge. Check them.</p>`)}
  ${about()}`; };
export {redFlags, who};
