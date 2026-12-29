/* Turns the taps into a case sheet a student can hand in, and a one-minute presentation. */
import {C, byId, key, answer, rank, redFlags, mustExclude} from './engine.js';
import {vitalLine, news2, scoreTotal, scoreText, packYears} from './vitals.js';
import {day} from './store.js';

const lc = t => (/^[A-Z][a-z' ,-]/.test(t) || /^[A-Z]$/.test(t) ? t[0].toLowerCase() + t.slice(1) : t).replace(/^(marfan|crohn|parkinson|barrett|wolff|english|african|mediterranean)/, m => m[0].toUpperCase() + m.slice(1));
const up = t => t.charAt(0).toUpperCase() + t.slice(1);
/* hints written for the student, not for the record: "(duodenal)", "(ask the LMP)" */
const plain = t => t.replace(/ \((?!\d)[^)]*\)/g, '').replace(/ \((\d+) to (\d+) of 10\)/, ' ($1 to $2 out of 10)').trim();
const busy = x => /,| or | and /.test(x);
export const and = (a, w = 'and') => (a.length < 2 ? a.join('') : a.length === 2 ? a[0] + (a.some(busy) ? ', ' : ' ') + w + ' ' + a[1] : a.some(x => x.includes(',')) ? a.slice(0, -1).join('; ') + '; ' + w + ' ' + a.at(-1) : a.slice(0, -1).join(', ') + (a.some(busy) ? ',' : '') + ' ' + w + ' ' + a.at(-1));
const stop = t => { t = t.trim(); return !t ? '' : /[.!?؟]$/.test(t) ? t : t + '.'; };

/* one sentence per kind of question; anything not listed reads "Label: a and b." */
const adverb = x => { let m; return (m = x.match(/^sudden(?:ly)?,? ?(?:and )?(.*)$/i)) ? 'It started suddenly' + (m[1] ? (/^(severe|painful)/.test(m[1]) ? ' and was ' : /^(over|within)/.test(m[1]) ? ' ' : ', ') + m[1] : '') : (m = x.match(/^(gradual(?:ly)?|progressive(?:ly)?),? ?(.*)$/i)) ? (/worsen/.test(m[2]) ? 'It has been gradually ' + m[2] : 'It came on gradually' + (m[2] ? (/^over/.test(m[2]) ? ' ' : ', ') + m[2] : '')) : /^(over|after|within|since)/.test(x) ? (x.startsWith('since') ? 'It has been present ' : 'It came on ') + x : /^builds? up|^built up/.test(x) ? 'It built up ' + x.replace(/^\w+ up /, '') : /^comes and goes/.test(x) ? 'It ' + x : null; };
const where = x => (/^(central|one side|both sides|all over|generalised|epigastric|around|behind|between|above|under|in |near|over|midline|suprapubic|trunk first|left or right|back of|front of)/.test(x) ? (/^(back of|front of)/.test(x) ? 'at the ' : '') + x : /^one spot/.test(x) ? 'in one spot' : /^(one|band)/.test(x) ? 'in ' + x : 'in the ' + x);
const to = x => (/^(through|around|below|both|loin to groin)/.test(x) ? x : 'the ' + x);
const WAYS = {
  'Onset:': a => a.map(x => adverb(x) || 'Onset: ' + x).join('. '),
  'Site:': a => 'It is ' + and(a.map(where)),
  'Character:': a => { const v = a.filter(x => /^shooting/.test(x)), n = a.filter(x => !/^shooting/.test(x)); return [n.length && 'It is described as ' + and(n), v.length && 'It shoots ' + v[0].replace('shooting ', '')].filter(Boolean).join('. '); },
  'Radiates to:': a => { const mv = a.filter(x => /^moved/.test(x)), r = a.filter(x => !/^moved/.test(x)); const lg = r.includes('loin to groin'), q = r.filter(x => x !== 'loin to groin'); return [mv.length && 'It ' + mv[0], lg && 'It spreads from the loin to the groin', q.length && 'It spreads to ' + and(q.map(to)).replace(/to (through|around|below)/g, '$1')].filter(Boolean).join('. '); },
  'Severity:': a => 'Severity: ' + and(a),
  'Worse with:': a => 'It is made worse by ' + and(a),
  'Brought on by:': a => 'It is brought on by ' + and(a.map(x => x.replace(/^at rest/, 'nothing, coming on at rest'))),
  'Triggered by:': a => 'It is triggered by ' + and(a),
  'Relieved by:': a => (a.some(x => /^nothing/.test(x)) ? 'Nothing relieves it' : a.some(x => /relieves/.test(x)) ? up(and(a)) : 'It is relieved by ' + and(a)),
  'Better with:': a => (a.some(x => /^nothing/.test(x)) ? 'Nothing relieves it' : 'It is eased by ' + and(a)),
  'Timing:': a => up(and(a)), 'Course:': a => up(and(a)), 'Pattern:': a => up(and(a)), 'Pain:': a => up(and(a)),
  'Exercise tolerance:': a => (a[0] === 'not limited' ? 'Exercise tolerance is not limited' : 'Exercise tolerance: ' + a[0]),
  'Duration:': a => 'Duration: ' + a[0], 'Present for:': a => 'It has been present for ' + a[0], 'Fever for:': a => 'The fever has lasted ' + a[0], 'Episodes last:': a => 'Each episode lasts ' + a[0]
};

/* what was added in the "describe it" box under a yes */
function detail(e, c, it) {
  const k = key(c, it), v = e.pd?.[k], own = (e.pdt?.[c.id] || {})[it.k], o = [];
  if (v && it.d != null) for (const r of C.DESC[it.d]) { const x = v[r[0]]; if (Array.isArray(x) ? x.length : x) o.push(({when: 'started ', course: ''}[r[0]] ?? r[1].toLowerCase() + ': ') + (Array.isArray(x) ? and(x.map(lc)) : lc(x))); }
  if (own) o.push(own.trim());
  return o.length ? ' (' + o.join('; ') + ')' : '';
}

const weightOf = it => Math.max(0, ...Object.values(it.w));
const pertinent = it => it.f || it.h || weightOf(it) >= 2;

export function findings(e) {
  const c = byId[e.pid], steps = {}, story = [], assoc = [], deny = [], back = [], backNo = [], abn = [], norm = [];
  for (const p of c.full) for (const b of p.b) if (b.s != null) steps[b.s] = p.st;
  for (const s of c.S) {
    const yes = [], no = [], other = (e.ot?.[c.id + '_' + s.kind + s.ix] || '').trim();
    for (const it of s.items) { const a = answer(e, c, it); if (a === 1) yes.push(lc(plain(it.c)) + (s.kind === 'H' ? detail(e, c, it) : '')); else if (a === -1 && s.mode !== 'one' && (s.kind === 'E' || pertinent(it))) no.push(lc(plain(it.c))); }
    if (other) yes.push(other);
    if (s.kind === 'E') { const lab = s.pre ? s.pre.replace(/:$/, '') : s.t; if (yes.length) abn.push(lab + ': ' + and(yes)); if (no.length) norm.push(lab + ': no ' + and(no, 'or')); continue; }
    const st = steps[s.ix];
    if (st === 'bg') { yes.forEach(x => back.push([s.t, x.replace(/^family history of /, '')])); no.forEach(x => backNo.push([s.t, x])); }
    else if (st === 'cz') { assoc.push(...yes); deny.push(...no); }
    else { if (yes.length) story.push(stop((WAYS[s.pre] || (a => (s.pre ? s.pre.replace(/:$/, '') : s.t) + ': ' + and(a)))(yes))); if (!s.pre && !/^(where|moves|site|who|patient)/i.test(s.t)) deny.push(...no); }
  }
  return {story, assoc, deny: [...new Set(deny)], back, backNo, abn, norm};
}

function rows(list, v, f) { return list.map(d => { const x = v?.[d[0]]; return (Array.isArray(x) ? x.length : x) ? f(d, Array.isArray(x) ? and(x.map(lc)) : lc(x)) : ''; }).filter(Boolean); }
const chzLine = {onset: x => 'It started ' + (/^sudden/.test(x) ? 'suddenly' : /^gradual/.test(x) ? 'gradually' : x), dur: x => 'It has lasted ' + x, course: x => 'Since then it has been ' + x.replace('unchanged', 'unchanged'), pat: x => 'It is ' + x.replace('comes and goes', 'intermittent'), agg: x => 'It is made worse by ' + x, rel: x => (/nothing/.test(x) ? 'Nothing relieves it' : 'It is relieved by ' + x), sev: x => 'Severity: ' + x, imp: x => 'Effect on daily life: ' + x, prev: x => (/^first time$/.test(x) ? 'There were no previous episodes' : 'Previously: ' + x), trt: x => ({none: 'No treatment has been tried', helped: 'Treatment so far has helped', 'partly helped': 'Treatment so far has partly helped', 'did not help': 'Treatment so far has not helped'}[x])};

/* "No a, b or c", with answers that are not nouns kept apart so the sentence still reads */
const VERB = /^(moves|swells|looks|feels|goes|comes|appears|has|is|drives|worked|sits|getting|stops|settles|passes|needs|craves|drinks|hard to|only|worse|better|off |young|others|after|can )/;
const noLine = a => { a = a.map(x => x.replace(/^smoker$/, 'smoking').replace(/^smoker \(/, 'smoking (').replace(/^known /, '')); const n = a.filter(x => !VERB.test(x)), v = a.filter(x => VERB.test(x)); return [n.length ? 'No ' + and(n, 'or') + '.' : '', v.length ? 'Not present: ' + v.join('; ') + '.' : ''].filter(Boolean).join(' '); };

export function backgroundLine(e, k, short) {
  const s = C.BGS.find(b => b.k === k), yes = [], no = [];
  s.i.forEach((t, i) => { const a = e.f['bg.' + k + i]; if (a === 1) yes.push(lc(plain(t))); else if (a === -1) no.push(lc(plain(t))); });
  const o = [];
  if (yes.length) o.push(up(and(yes)));
  else if (no.length === s.i.length && s.nil) o.push(s.nil);
  if (no.length && (no.length < s.i.length || !s.nil) && !short) o.push(noLine(no));
  if (e.tx[k].trim()) o.push(e.tx[k].trim());
  if (k === 'sh') { const p = packYears(e.smk || {}); if (p != null) o.push('Smoking: ' + p + ' pack-years'); }
  return o.map(stop).join(' ');
}
export function systemsLine(e) {
  const o = [];
  for (const s of C.ROS) { const yes = [], no = []; s.i.forEach((t, i) => { const a = e.f['ros.' + s.k + i]; if (a === 1) yes.push(lc(plain(t))); else if (a === -1) no.push(t); }); if (yes.length) o.push(s.n + ': ' + and(yes) + '.'); else if (no.length) o.push(s.n + ': no symptoms.'); }
  if (e.tx.ros.trim()) o.push(stop(e.tx.ros));
  return o;
}
const SECTION = {Drugs: 'dh', 'Family history': 'fh', Exposure: 'sh', Habits: 'sh', Diet: 'sh', Social: 'sh', Work: 'occ', Alcohol: 'sh', Substances: 'sh', Contacts: 'sh'};
const home = t => SECTION[t] || (/^drugs and habits/i.test(t) ? 'dh' : /drug|painkiller/i.test(t) ? 'dh' : /family/i.test(t) ? 'fh' : /habit|exposure|travel|diet|contact|alcohol/i.test(t) ? 'sh' : /occupation|work/i.test(t) ? 'occ' : 'pmh');

export const who = e => { const a = e.pt.age, s = {M: 'man', F: 'woman'}[e.pt.sex] || 'patient'; if (a !== '' && +a < 16) return a + '-year-old ' + ({M: 'boy', F: 'girl'}[e.pt.sex] || 'child'); return (a ? a + '-year-old ' : '') + s; };
const an = t => (/^(8|11|18|[aeiou])/i.test(t) ? 'an ' : 'a ') + t;
const complaint = c => c.name.replace(/ \/.*$/, '').replace(/ \(.*\)$/, '');
export const heading = c => complaint(c);
const presents = (e, c) => up(an(who(e))) + (c.id === 'other' ? ' presents' : ' presents with ' + lc(complaint(c)).replace(/^(change|goitre|breast lump|neck lump|groin lump|leg ulcer|skin rash|abdominal mass|seizure|headache$)/, m => (m === 'headache' ? m : 'a ' + m))) + (e.dur ? ' for ' + e.dur.replace(/^for /i, '') : '') + '.';

export function scoresUsed(e) { return C.ref.SCORES.filter(s => !s.special && e.sc?.[s.id]?.t).map(s => { const t = scoreTotal(s, e.sc[s.id].v); return s.name.replace(/ \(.*\)/, '') + ' ' + t + '. ' + scoreText(s, t); }); }

/* blocks: h heading, p paragraph (label, text), kv rows, b bullet, flag red line. The same blocks make the screen, the text and the PDF. */
export function sheet(e, showDx = true) {
  const c = byId[e.pid], B = [], f = findings(e), r = rank(e), v = e.v || {};
  const H = t => B.push({k: 'h', text: t}), P = (t, label) => t && B.push(label ? {k: 'p', label, text: t} : {k: 'p', text: t});
  const kv = [['Name / ID', e.pt.ref], ['Age', e.pt.age && e.pt.age + ' years'], ['Sex', {M: 'Male', F: 'Female'}[e.pt.sex]], ['Occupation', e.pt.occ], ['Marital status', e.pt.mar], ['Residence', e.pt.res], ['Ward / bed', e.pt.loc], ['Admitted', e.pt.adm], ['History taken', e.pt.hdt || day(e.t0)], ['Referred by', e.pt.mref], ['Arrived by', e.pt.marr]].filter(x => x[1]);
  H('Patient'); B.push({k: 'kv', rows: kv});
  H('Chief complaint'); P((c.id === 'other' && e.cc ? up(e.cc) : complaint(c)) + (e.dur ? ', ' + e.dur : '') + (e.cc && c.id !== 'other' ? '. In the patient\'s words: "' + e.cc.trim() + '"' : '') + '.');
  H('History of presenting illness');
  P([presents(e, c), stop(e.tx.hpc), ...f.story, ...rows(C.CHZ, e.chz, (d, x) => stop((chzLine[d[0]] || (y => d[1] + ': ' + y))(x)))].filter(Boolean).join(' '));
  if (e.pa?.on) { const p = rows(C.PAIN, e.pa, (d, x) => d[1].toLowerCase() + ' ' + x); P(stop(up(['pain as well', ...p].join(', ')) + (e.pa.oth ? '; ' + e.pa.oth : ''))); }
  if (f.assoc.length) P('Associated with ' + and(f.assoc) + '.');
  if (f.deny.length) P(noLine(f.deny));
  const rf = redFlags(e); if (rf.length) B.push({k: 'flag', label: 'Red flags:', text: and(rf.map(i => lc(plain(i.c)))) + '.'});
  const sys = systemsLine(e); if (sys.length) { H('Systems review'); P(sys.join(' ')); }
  const bg = C.BGS.map(s => { const a = f.back.filter(x => home(x[0]) === s.k).map(x => x[1]), n = f.backNo.filter(x => home(x[0]) === s.k).map(x => x[1]); return [s.n, [a.length && stop(up(and(a))), backgroundLine(e, s.k), n.length && noLine(n)].filter(Boolean).join(' ')]; }).filter(x => x[1]);
  if (bg.length) { H('Background'); bg.forEach(([n, t]) => P(t, n)); }
  const vit = vitalLine(v), n = news2(v);
  if (vit || f.abn.length || f.norm.length || e.tx.exn.trim()) {
    H('Examination');
    if (vit) P(up(vit) + '.' + (n.any && !n.miss.length ? ' NEWS2 ' + n.total + '.' : ''), 'Vital signs');
    P(stop(e.tx.exn)); f.abn.forEach(t => B.push({k: 'b', text: t})); if (f.norm.length) P(f.norm.join('; ') + '.', 'Normal or absent');
  }
  const sc = scoresUsed(e); if (sc.length) { H('Scores'); sc.forEach(t => B.push({k: 'b', text: t})); }
  const dx = e.tx.dx.trim(), show = showDx && r.asked > 0;
  if (dx || show) {
    H('Assessment');
    if (dx) P(stop(dx), 'Working diagnosis');
    if (show) { P(r.list.slice(0, 4).map((x, i) => i + 1 + '. ' + x.d.n).join('  ') , 'Differential (from the findings)'); const m = mustExclude(e), left = m.filter(d => !e.x[d.k]).map(d => d.n), out = m.filter(d => e.x[d.k]).map(d => d.n); if (out.length) P(out.join('; ') + '.', 'Excluded'); if (left.length) P(left.join('; ') + '.', 'Still to exclude'); }
  }
  if (e.tx.plan.trim()) { H('Plan'); P(stop(e.tx.plan)); }
  return B;
}
export const sheetText = (e, showDx) => { const c = byId[e.pid], o = [complaint(c).toUpperCase()]; for (const b of sheet(e, showDx)) { if (b.k === 'h') o.push('', b.text.toUpperCase()); else if (b.k === 'kv') o.push(b.rows.map(r => r[0] + ': ' + r[1]).join('\n')); else if (b.k === 'b') o.push('- ' + b.text); else o.push((b.label ? b.label.replace(/:?$/, ': ') : '') + b.text); } return o.join('\n').trim() + '\n'; };

/* about one minute of speech, in the order a consultant expects */
export function present(e, showDx = true) {
  const c = byId[e.pid], f = findings(e), r = rank(e), S = [], cap = (a, n) => a.slice(0, n);
  const pmh = f.back.filter(x => home(x[0]) === 'pmh').map(x => x[1]), own = C.BGS[0].i.filter((t, i) => e.f['bg.pmh' + i] === 1).map(t => lc(plain(t)));
  const past = [...new Set([...pmh, ...own])];
  S.push(['Opening', 'This is ' + an(who(e)) + (past.length ? ' with a background of ' + and(cap(past, 4)) + ',' : '') + ' who ' + presents(e, c).replace(/^.*? presents/, 'presents')]);
  const h = [stop(e.tx.hpc), ...cap(f.story, 7), f.assoc.length ? 'It is associated with ' + and(cap(f.assoc, 5)) + '.' : '', f.deny.length ? noLine(cap(f.deny.filter(x => !VERB.test(x)), 5)) : ''].filter(Boolean);
  if (h.length) S.push(['History', h.join(' ')]);
  const b = [['dh', 'Medicines'], ['all', 'Allergies'], ['fh', 'Family'], ['sh', 'Social']].map(([k, n]) => { const a = f.back.filter(x => home(x[0]) === k).map(x => x[1]), t = backgroundLine(e, k, true); const x = [a.length ? stop(up(and(a))) : '', t].filter(Boolean).join(' '); return x && n + ': ' + lc(x); }).filter(Boolean);
  if (b.length) S.push(['Background', b.join(' ')]);
  const x = [vitalLine(e.v || {}) && up(vitalLine(e.v)) + '.', stop(e.tx.exn), cap(f.abn, 5).join('; ') && cap(f.abn, 5).join('; ') + '.'].filter(Boolean);
  if (x.length) S.push(['Examination', x.join(' ')]);
  const lead = e.tx.dx.trim() || (showDx && r.asked ? r.list[0].d.n : '');
  if (lead) { const alt = showDx && r.asked ? r.list.map(q => q.d.n).filter(q => q !== lead).slice(0, 3) : [], ex = showDx ? mustExclude(e).filter(d => !e.x[d.k] && d.n !== lead && !alt.includes(d.n)).map(d => d.n).slice(0, 3) : []; S.push(['Impression', 'My impression is ' + lc(lead).replace(/\.$/, '') + '.' + (alt.length ? ' I would also consider ' + and(alt.map(lc)) + '.' : '') + (ex.length ? ' I want to exclude ' + and(ex.map(lc)) + '.' : '')]); }
  if (e.tx.plan.trim()) S.push(['Plan', stop(e.tx.plan)]);
  const words = S.reduce((n, p) => n + p[1].split(/\s+/).length, 0);
  return {parts: S, words, seconds: Math.round(words / 2.5)};
}
