// The thinking, checked against the previous app: rankings, NEWS2, scores, calculators, follow-ups and the re-keying of old answers.
const {launch, serve, reporter, oldApp, ROOT} = require('./lib'), path = require('path'), fs = require('fs'), os = require('os');
(async () => {
  const R = reporter('logic'), {bundle} = await import(path.join(ROOT, 'tools/bundle.mjs'));
  const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'bhe-')), 'x.js');
  fs.writeFileSync(tmp, ['engine', 'note', 'vitals', 'store', 'calc', 'legacy'].map(m => `export * as ${m} from ${JSON.stringify(path.join(ROOT, 'src/js', m + '.js'))};`).join('\n'));
  const code = await bundle(tmp, {globalName: 'NEW'});
  const hook = 'window.OLD={getP,ddxScores,news2,migEncs,newEnc,CA,SCORES,scoreTotal,PRES};\n/* ================= boot ================= */';
  const s = serve({'/index.html': () => oldApp().replace('/* ================= boot ================= */', () => hook)}), {b, ctx} = await launch(), pg = await ctx.newPage();
  await pg.goto(s.url + '/'); await pg.addScriptTag({content: code});
  const legacy = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/content/legacy.json')));
  const r = await pg.evaluate(T => {
    let seed = 11; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280, out = {rank: [], news: [], mig: [], calc: [], n: 0};
    const {engine: E, vitals: V, store: S, calc: K, legacy: L} = NEW;
    // The medicine has been corrected since the previous app (sources.json). To compare the thinking alone, give the new engine the old weights for this part.
    const undo = [], swap = (o, k, v) => { const was = o[k]; undo.push(() => { o[k] = was; }); o[k] = v; };
    for (const c of E.C.P) { const p = OLD.getP(c.id), old = {}; p.sections.forEach(x => x.items.forEach(i => { old[i.k] = i; })); swap(c, 'dd', c.dd.filter(d => p.dmap[d.k])); c.S.forEach(x => { swap(x, 'items', x.items.filter(i => old[i.k])); x.items.forEach(i => { swap(i, 'w', old[i.k].w); swap(i, 'f', old[i.k].flag ? 1 : 0); }); }); }
    // 1. rankings: 12 random patients for each complaint
    for (const c of E.C.P) for (let k = 0; k < 12; k++) {
      const pt = {sex: ['', 'M', 'F'][Math.floor(rnd() * 3)], age: rnd() < .25 ? '' : String(Math.floor(rnd() * 95))}, f = {};
      c.S.forEach(x => { if (rnd() < .4) return; if (x.mode === 'one') { const h = Math.floor(rnd() * x.items.length); x.items.forEach((i, j) => f[c.id + '.' + i.k] = j === h ? 1 : -1); } else x.items.forEach(i => { const z = rnd(); if (z < .3) f[c.id + '.' + i.k] = 1; else if (z < .7) f[c.id + '.' + i.k] = -1; }); });
      const o = OLD.newEnc(c.id); Object.assign(o.pt, pt); o.f = f; const n = S.tidy({id: 'x', pid: c.id, pt: {...pt}, f: {...f}});
      const a = OLD.ddxScores(o), d = E.rank(n), A = a.res.map(x => x.d.k + ':' + x.s.toFixed(4)).join(), D = d.list.map(x => x.d.k + ':' + x.s.toFixed(4)).join();
      out.n++; if (A !== D || a.nF !== d.asked) out.rank.push(c.id);
    }
    undo.reverse().forEach(f => f());
    // 2. NEWS2 across every threshold
    for (let k = 0; k < 4000; k++) { const p = (lo, hi, d = 0) => (rnd() < .1 ? '' : (lo + rnd() * (hi - lo)).toFixed(d)), v = {rr: p(5, 32), spo2: p(85, 100), sbp: p(70, 230), hr: p(30, 145), temp: p(34, 40.5, 1), o2: rnd() < .3, avpu: 'ACVPU'[Math.floor(rnd() * 5)]}, a = OLD.news2(v), d = V.news2(v); if (a.tot !== d.total || a.miss.length !== d.miss.length) out.news.push(JSON.stringify(v)); }
    // 3. calculators
    const names = {BMI: 'bmi', 'Mean arterial pressure': 'map', 'Shock index': 'shock', 'Corrected calcium': 'ca', 'Anion gap': 'gap', 'Serum osmolality': 'osm', 'Creatinine clearance': 'crcl', 'Corrected QT': 'qtc', 'Pack-years': 'py', 'Alcohol units': 'alc', 'Maintenance fluids': 'fluid', 'Drip rate': 'drip', 'Burn fluids': 'burn', 'Ascites gradient': 'saag', 'Expected delivery date': 'edd'};
    const num = t => (t.match(/-?\d+(\.\d+)?/g) || []).slice(0, 1).map(Number)[0];
    for (const c of OLD.CA) { const n = K.CALCS.find(x => x.id === names[c[0]]); if (!n) { out.calc.push('missing ' + c[0]); continue; } if (n.run({})) out.calc.push(n.id + ' answers with nothing typed'); for (let k = 0; k < 30; k++) { const v = {}, w = {}; c[2].forEach(f => { v[f[0]] = f[0] === 'lmp' ? '2026-0' + (1 + k % 9) + '-15' : f[0] === 'sex' ? (k % 2 ? 'm' : 'f') : String(Math.round(20 + rnd() * 120)); w[f[0]] = f[0] === 'sex' ? (k % 2 ? 'Male' : 'Female') : v[f[0]]; }); const a = c[3](v), d = n.run(w); if (Math.abs((num(a) ?? 0) - (num(d) ?? 0)) > .11 || !a !== !d) out.calc.push(n.id + ': ' + a + ' | ' + d); } }
    // 4. answers saved by every older version of the content
    for (let from = 1; from < 6; from++) for (const c of E.C.P) {
      const f = {}, ot = {}; for (let i = 0; i < 60; i++) for (const k of ['H', 'E']) if (rnd() < .4) f[c.id + '.' + k + i] = rnd() < .5 ? 1 : -1;
      for (const g of ['gen', 'cvs', 'res', 'git', 'gu', 'cns', 'msk', 'men', 'end', 'hae', 'muc']) for (let i = 0; i < 17; i++) if (rnd() < .3) f['ros.' + g + i] = rnd() < .5 ? 1 : -1;
      for (let i = 0; i < 10; i++) if (rnd() < .5) ot[c.id + '_H' + i] = 't' + i;
      const mk = () => ({id: 'q', pid: c.id, f: {...f}, ot: {...ot}, seq: Object.keys(f).filter(k => f[k] === 1), pt: {}, tx: {hpc: 'said', exn: ''}});
      const a = mk(), d = mk(); OLD.migEncs([a], from); L.migrate([d], from, T); ['htn.H1', 'htn.H18', 'joint.H14', 'rash.H32', 'headache.H6'].forEach(k => a.f[k] === -1 && delete a.f[k]);
      const sort = o => JSON.stringify(Object.entries(o).sort()); if (sort(a.f) !== sort(d.f) || sort(a.ot) !== sort(d.ot) || JSON.stringify(a.seq) !== JSON.stringify(d.seq) || (a.tx.hpc || '').trim() !== d.tx.hpc.trim() || (a.tx.exn || '').trim() !== d.tx.exn.trim()) out.mig.push(from + ':' + c.id);
    }
    // an answer whose meaning was widened later keeps its yes and loses its no
    { const e = v => [{id: 'w', pid: 'joint', f: {'joint.H14': v, 'joint.H10': -1}, pt: {}, tx: {}}]; if (L.migrate(e(-1), 6, T)[0].f['joint.H14'] !== undefined || L.migrate(e(1), 6, T)[0].f['joint.H14'] !== 1 || L.migrate(e(-1), 6, T)[0].f['joint.H10'] !== -1 || L.migrate(e(-1), 7, T)[0].f['joint.H14'] !== -1) out.mig.push('widened answers'); }
    // 5. scores
    out.score = OLD.SCORES.filter(x => !x.special).filter(x => { const n = E.C.ref.SCORES.find(y => y.id === x.id); for (let k = 0; k < 40; k++) { const v = {}; x.items.forEach((it, i) => v[i] = Math.floor(rnd() * it[1].length)); if (OLD.scoreTotal(x, v) !== V.scoreTotal(n, v)) return true; } return false; }).map(x => x.id);
    // 6. every note for every complaint is readable: no leftovers
    out.note = []; for (const c of E.C.P) for (let k = 0; k < 6; k++) { const e = S.tidy({id: 'n', pid: c.id, pt: {sex: 'F', age: '40'}, f: {}}); c.S.filter(x => x.kind === 'H').forEach(x => x.items.forEach(i => { if (rnd() < .35) E.setAnswer(e, c, i, rnd() < .5 ? 1 : (x.mode === 'one' ? 1 : -1)); })); const t = NEW.note.sheetText(e) + NEW.note.present(e).parts.map(p => p[1]).join('\n'); if (/undefined|NaN|\[object|\.\.|, ,|: \.|  \w/.test(t.replace(/\d\. .*/g, ''))) out.note.push(c.id + ' ' + t.match(/.{0,30}(undefined|NaN|\[object|\.\.|, ,|: \.).{0,20}/)?.[0]); }
    // 7. no question leads to a dead end
    out.next = E.C.P.filter(c => { const e = S.tidy({id: 'n', pid: c.id, pt: {}, f: {}}); for (let k = 0; k < 400; k++) { const q = E.nextQuestion(e); if (!q) { const u = c.S.flatMap(x => x.items).find(i => !E.answer(e, c, i)); if (!u || E.rank(e).asked > 6) return false; E.setAnswer(e, c, u, 1); continue; } E.setAnswer(e, c, q.it, k % 2 ? 1 : -1); } return true; }).map(c => c.id);
    return out;
  }, legacy);
  R.ok(!r.rank.length, `${r.n} random patients rank exactly as in the previous app ${[...new Set(r.rank)]}`);
  R.ok(!r.news.length, '4000 sets of vitals give the same NEWS2 ' + r.news.slice(0, 2)); R.ok(!r.calc.length, 'calculators agree ' + r.calc.slice(0, 3)); R.ok(!r.score.length, 'scores add up the same ' + r.score);
  R.ok(!r.mig.length, 'answers from content versions 1 to 5 are re-keyed the same ' + r.mig.slice(0, 5)); R.ok(!r.note.length, 'notes have no leftovers ' + r.note.slice(0, 3)); R.ok(!r.next.length, 'best next question always ends ' + r.next);
  await b.close(); s.close(); R.done();
})().catch(x => { console.log('FAILED logic:', x.message); process.exit(1); });
