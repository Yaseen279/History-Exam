/* The thinking: how likely each diagnosis is, what is dangerous, and which question to ask next. No screen code here. */
import C from 'content';

export const byId = Object.fromEntries(C.P.map(c => [c.id, c]));
C.P.forEach(c => {
  c.dx = Object.fromEntries(c.dd.map(d => [d.k, d]));
  c.item = {}; c.of = {};
  c.S.forEach(s => s.items.forEach(it => { c.item[it.k] = it; c.of[it.k] = s; }));
});
export const key = (c, it) => c.id + '.' + it.k;
export const answer = (e, c, it) => e.f[key(c, it)] || 0;
const lc = t => (/^[A-Z][a-z]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t);
export const fullText = (s, it) => (s.pre ? s.pre + ' ' + lc(it.c) : it.c);

/* age and sex change how likely a diagnosis is before anything is asked */
export function prior(c, d, pt) {
  const r = C.DEMO[c.id + '.' + d.k], out = {m: 1, no: false, scale: 1};
  if (!r || !pt) return out;
  const sex = pt.sex, age = parseFloat(pt.age), known = isFinite(age) && age >= 0;
  if (r.sex && (sex === 'M' || sex === 'F') && sex !== r.sex) { out.no = true; return out; }
  if (r.sx?.[sex] != null) out.m *= r.sx[sex];
  if (r.sm?.[sex] != null) out.scale = r.sm[sex];
  if (r.fy && sex === 'F' && isFinite(age) && age < 50) out.m *= r.fy;
  if (r.a && known) { const band = (typeof r.a === 'string' ? C.AGE[r.a] : r.a).find(b => age <= b[0]); if (band) out.m *= band[1]; }
  return out;
}

export function rank(e) {
  const c = byId[e.pid], rows = {}, list = [];
  let asked = 0;
  for (const d of c.dd) {
    const p = prior(c, d, e.pt);
    if (p.no) continue;
    const r = {d, m: p.m, base: d.p * p.m, s: d.p * p.m * 1.5, scale: p.scale, yes: [], no: [], strong: 0};
    rows[d.k] = r; list.push(r);
  }
  for (const s of c.S) for (const it of s.items) {
    const a = answer(e, c, it);
    if (!a) continue;
    asked++;
    for (const k in it.w) {
      const r = rows[k], w = it.w[k];
      if (!r) continue;
      if (a === 1) { r.s += w; r.yes.push(it); if (w >= 3 || (it.f && w >= 2)) r.strong++; }
      else if (w >= 2) { r.s -= w * .5; r.no.push(it); }
    }
  }
  for (const r of list) {
    if (r.d.m && r.strong >= 2 && r.m >= .2) { r.s += 1.5; r.urgent = true; }
    r.s = Math.max(0, r.s * r.scale * (r.m < .5 ? Math.sqrt(r.m * 2) : 1));
  }
  list.sort((a, b) => b.s - a.s || b.base - a.base);
  return {list, asked: list.length ? asked : 0};
}

export function fit(r, top, i) {
  if (!i) return 'Leading';
  const q = r.s / Math.max(top, .01);
  return q >= .7 ? 'Strong' : q >= .4 ? 'Possible' : q >= .15 ? 'Less likely' : 'Unlikely';
}

export const redFlags = e => { const c = byId[e.pid], o = []; c.S.forEach(s => s.items.forEach(it => { if (it.f && answer(e, c, it) === 1) o.push(it); })); return o; };
export const mustExclude = e => { const c = byId[e.pid]; return c.dd.filter(d => d.m && !prior(c, d, e.pt).no); };

/* the unanswered history question that best separates the leading diagnosis from its rivals */
export function nextQuestion(e, skip = {}) {
  const c = byId[e.pid], r = rank(e), top = r.list.slice(0, 4);
  if (r.asked < 3 || top.length < 2 || !top[0].s) return null;
  let best = null;
  for (const s of c.S) {
    if (s.kind !== 'H') continue;
    if (s.mode === 'one' && s.items.some(it => answer(e, c, it) === 1)) continue;
    for (const it of s.items) {
      if (answer(e, c, it) || skip[it.k] || !suits(e, it.x)) continue;
      const lead = it.w[top[0].d.k] || 0;
      let score = it.f ? .75 : 0, rival = null, gap = 0;
      for (const o of top.slice(1)) { const g = Math.abs(lead - (it.w[o.d.k] || 0)) * (o.s / top[0].s); score += g; if (g > gap) { gap = g; rival = o; } }
      if (rival && score >= 2 && (!best || score > best.score)) best = {s, it, score, up: lead >= (it.w[rival.d.k] || 0) ? [top[0].d, rival.d] : [rival.d, top[0].d]};
    }
  }
  return best;
}

/* press and hold: what a yes and a no mean */
export function meaning(c, it) {
  const ws = Object.entries(it.w).map(([k, w]) => ({d: c.dx[k], w})).sort((a, b) => b.w - a.w);
  const names = f => ws.filter(f).map(x => x.d);
  return {strong: names(x => x.w >= 3), some: names(x => x.w === 2 || (x.w > 1 && x.w < 3)), weak: names(x => x.w <= 1), against: names(x => x.w >= 2)};
}

/* tapping an answer. A choose-one question fills in the others as no. */
export function setAnswer(e, c, it, v) {
  const s = c.of[it.k], k = key(c, it);
  e.seq = (e.seq || []).filter(x => x !== k);
  if (s.mode === 'one' && v === 1) { s.items.forEach(x => { e.f[key(c, x)] = x === it ? 1 : -1; }); e.seq.push(k); }
  else if (s.mode === 'one' && v === 0) s.items.forEach(x => delete e.f[key(c, x)]);
  else if (v) { e.f[k] = v; e.seq.push(k); } else delete e.f[k];
}
/* yes, then no, then clear */
export const cycle = (s, a) => (s.mode === 'one' ? (a === 1 ? 0 : 1) : a === 0 ? 1 : a === 1 ? -1 : 0);

/* questions that only make sense for some patients: x is F (women), P (could be pregnant), M (men). Not knowing the sex hides nothing. */
export function suits(e, x) {
  const s = e.pt.sex, a = parseFloat(e.pt.age);
  if (!x || !s) return true;
  return x === 'M' ? s === 'M' : s === 'F' && (x === 'F' || !isFinite(a) || (a >= 10 && a <= 58));
}
/* the spoken words, without the sentence that does not fit this patient */
export function wordsFor(e, t) {
  if (!e.pt.sex) return t;
  const o = (t.match(/[^.?!]+[.?!]*/g) || [t]).filter(x => (/period|pregnan|had a baby/i.test(x) ? suits(e, 'P') : /testis|testes/i.test(x) && !/undescended/.test(x) ? suits(e, 'M') : true)).join('').trim();
  return o || t;
}

export function rosAllowed(e, k, i) {
  const x = e.pt.sex;
  if (k === 'men') return x !== 'M';
  if (k === 'gu' && i != null) {
    const n = C.ROS.find(r => r.k === 'gu').i[i];
    if (x === 'M' && /vaginal|hot flush/i.test(n)) return false;
    if (x === 'F' && /^(urethral|erectile|poor stream)/i.test(n)) return false;
  }
  return true;
}
export {C};
