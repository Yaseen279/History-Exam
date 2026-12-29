/* Answers saved by older versions of the content are re-keyed here. The tables are large and rarely needed, so they load on demand. */
export const CONTENT_VERSION = 7;
/* these answers now cover more than they did: an old yes is still true, an old no may not be, so it goes back to not asked */
const WIDER = ['htn.H1', 'htn.H18', 'joint.H14', 'rash.H32', 'headache.H6'];

export function migrate(list, from, T) {
  const each = (f, fn) => { const o = {}; for (const k in f) fn(o, k, f[k]); return o; };
  const item = k => k.match(/^(.+)\.([HE]\d+)$/);
  const tidy = x => (x ? x + '\n' : '');
  for (const e of list) {
    let f = e.f || {};
    if (from < 2) f = each(f, (o, k, v) => {
      let m = k.match(/^ros\.([a-z]+)(\d+)$/);
      if (m) { const r = T.ROSMIG[m[1]]?.[m[2]]; if (r !== '') o['ros.' + m[1] + (r ?? m[2])] = v; return; }
      m = item(k);
      if (m) { const r = T.MIG[m[1]]?.[m[2]]; if (r !== '') o[m[1] + '.' + (r ?? m[2])] = v; return; }
      o[k] = v;
    });
    if (from < 3) f = each(f, (o, k, v) => {
      const m = k.match(/^ros\.([a-z]+)(\d+)$/);
      if (!m) { o[k] = v; return; }
      const to = T.ROSMAP3[m[1] + '.' + (T.OLDROS[m[1]] || [])[+m[2]]]; if (!to) return;
      const ix = T.ROS.find(s => s.k === to[0])?.i.indexOf(to[1]) ?? -1, nk = 'ros.' + to[0] + ix;
      if (ix >= 0 && o[nk] == null) o[nk] = v;
    });
    if (from < 4) {
      const kept = {H: {y: [], n: []}, E: {y: [], n: []}};
      f = each(f, (o, k, v) => {
        const m = item(k);
        if (!m || k.startsWith('ros.') || k.startsWith('gen.')) { o[k] = v; return; }
        const r = T.MIG4[m[1]]?.[m[2]];
        if (r == null) { o[k] = v; return; }
        if (r[0] === '~') { kept[m[2][0]][v === 1 ? 'y' : 'n'].push(r.slice(1)); return; }
        o[m[1] + '.' + r] = v;
      });
      e.seq = (e.seq || []).map(k => { const m = item(k); if (!m) return k; const r = T.MIG4[m[1]]?.[m[2]]; return r && r[0] !== '~' ? m[1] + '.' + r : null; }).filter(Boolean);
      e.tx = e.tx || {};
      const say = (L, y, n) => [L.y.length && y + ': ' + L.y.join('; ') + '.', L.n.length && n + ': ' + L.n.join('; ') + '.'].filter(Boolean).join(' ');
      if (kept.H.y.length || kept.H.n.length) e.tx.hpc = tidy(e.tx.hpc) + say(kept.H, 'Recorded before the update, present', 'Absent');
      if (kept.E.y.length || kept.E.n.length) e.tx.exn = tidy(e.tx.exn) + say(kept.E, 'Recorded before the update, abnormal', 'Normal');
    }
    if (from < 5) {
      const mv = k => { const m = k.match(/^genhx\.H(\d+)$/); if (!m) return k; const i = +m[1]; return i === 4 ? null : 'genhx.H' + (i > 4 ? i - 1 : i); };
      f = each(f, (o, k, v) => { const n = mv(k); if (n) o[n] = v; });
      e.seq = (e.seq || []).map(mv).filter(Boolean);
    }
    if (from < 6 && e.ot) {
      const to = {5: 7, 6: 8, 7: 9, 8: 5, 9: 6};
      e.ot = each(e.ot, (o, k, v) => { const m = k.match(/^genhx_H(\d+)$/); o[m && to[m[1]] != null ? 'genhx_H' + to[m[1]] : k] = v; });
    }
    if (from < 7) for (const k of WIDER) if (f[k] === -1) delete f[k];
    e.f = f;
  }
  return list;
}
