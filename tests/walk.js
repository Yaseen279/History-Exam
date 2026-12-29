// Opens every screen of every complaint, Short and Full, on a small phone. PART=1/3 runs a third of them.
const {launch, serve, reporter, open} = require('./lib');
(async () => {
  const [k, n] = (process.env.PART || '1/1').split('/').map(Number), R = reporter('walk ' + k + '/' + n), s = serve(), {b, ctx} = await launch({viewport: {width: 360, height: 640}, reducedMotion: 'reduce'});
  const T = await open(ctx, s.url + '/'), {pg} = T;
  const ids = await pg.evaluate(async () => { const o = []; for (const g of ['Medicine', 'Surgery']) { document.querySelector(`[data-a=group][data-v=${g}]`).click(); o.push(...[...document.querySelectorAll('#list [data-a=start]')].map(x => [x.dataset.id, g])); } return [...new Map(o)]; });
  R.ok(ids.length === 55, 'home lists all 55 complaints: ' + ids.length);
  let screens = 0; const bad = [], tall = [], len = {};
  for (const [id, g] of ids.filter((_, i) => i % n === k - 1)) for (const mode of id === 'genhx' ? ['full'] : ['short', 'full']) {
    if (!(await T.has('.big'))) await T.a('home'); await pg.waitForSelector('.big'); await pg.evaluate(g => document.querySelector(`[data-a=group][data-v=${g}]`).click(), g);
    await T.begin(id, {mode, sex: 'F', age: 40});
    const r = await pg.evaluate(async () => {
      const o = {n: 0, bad: [], h: []}, tick = () => new Promise(r => requestAnimationFrame(() => r()));
      for (let i = 0; i < 90; i++) {
        const v = document.querySelector('#view'), t = document.querySelector('.say,.do')?.innerText || ''; o.n++;
        if (!t || !document.querySelector('.chips,textarea,blockquote,.rows,.hint')) o.bad.push('empty screen ' + i); if (/undefined|\[object|NaN/.test(v.innerText)) o.bad.push('leftover text on ' + i);
        if (v.scrollWidth > v.clientWidth + 1 || document.documentElement.scrollWidth > innerWidth) o.bad.push('sideways scroll on ' + t); o.h.push(v.scrollHeight / v.clientHeight);
        const c = document.querySelector('.chip[data-o]'); if (c && i % 3 === 0) { c.click(); await tick(); if (!document.querySelector('.chip.yes')) o.bad.push('tap did nothing on ' + t); }
        const x = document.querySelector('[data-a=next]'); if (!x) break; x.click(); await tick();
      }
      return o;
    });
    screens += r.n; (len[mode] = len[mode] || []).push(r.n); r.bad.forEach(x => bad.push(id + ' ' + mode + ': ' + x)); r.h.forEach(x => x > 2.6 && tall.push(id + ' ' + mode + ' ' + x.toFixed(1)));
    await T.a('home');
  }
  const avg = a => (a.reduce((x, y) => x + y, 0) / a.length).toFixed(1);
  R.ok(!bad.length, screens + ' screens open and work ' + bad.slice(0, 6).join(' | ')); R.ok(tall.length < screens * .02, 'few screens need long scrolling ' + tall.length + ' ' + tall.slice(0, 5));
  R.ok(!T.errs.length, 'no errors ' + T.errs.slice(0, 3)); console.log(`  screens per history: short ${avg(len.short)}, full ${avg(len.full)}`);
  await b.close(); s.close(); R.done();
})().catch(x => { console.log('FAILED walk:', x.message.slice(0, 400)); process.exit(1); });
