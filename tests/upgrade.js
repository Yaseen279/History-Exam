// Patients made in the previous app, by tapping in the previous app, must arrive whole. The original copy must stay untouched.
const {launch, serve, reporter, open, oldApp} = require('./lib');
(async () => {
  const R = reporter('upgrade'), ok = R.ok; let html; const s = serve({'/index.html': () => html, '/legacy.json': undefined}), fs = require('fs'), path = require('path'), NEW = fs.readFileSync(path.join(__dirname, '../next/index.html')).toString();
  const {b, ctx} = await launch({reducedMotion: 'reduce'}); let pg = await ctx.newPage(); pg.setDefaultTimeout(6000);
  html = oldApp(); await pg.goto(s.url + '/'); const shut = async () => { const x = await pg.$('.wnft [data-act=wnClose]'); if (x) await x.click(); }; await shut();
  const ids = ['cough', 'headache', 'groin'], made = {};
  for (const id of ids) {
    const n = await pg.$('[data-act=newEnc]'); if (n) await n.click(); let p = await pg.$(`[data-act=pick][data-id=${id}]`); if (!p) { await pg.click('[data-act=spec][aria-pressed=false]'); p = await pg.waitForSelector(`[data-act=pick][data-id=${id}]`); } await p.click(); await pg.waitForSelector('.fcpg');
    for (let i = 0; i < 14; i++) { const c = await pg.$$('.fcpg .pk[data-act=chip]'); if (c.length) await c[i % c.length].click(); await pg.click('.fcnx'); await pg.waitForTimeout(25); }
  }
  await pg.click('[data-act=stage][data-s=vit]'); await pg.fill('[data-b="v.hr"]', '88'); await pg.click('[data-act=stage][data-s=note]').catch(() => {}); await pg.waitForTimeout(500);
  await pg.goto(s.url + '/manifest.webmanifest'); // leave the old app first: it saves once more on the way out
  // add the things older versions could store: exam ticks, an “other” answer, a note, the old settings
  await pg.evaluate(() => { const d = JSON.parse(localStorage.getItem('bhp.v1')); const e = d.encs.find(x => x.pid === 'cough'); Object.assign(e.pt, {ref: 'AB', age: '61', sex: 'M'}); e.tx.hpc = 'Smoker for forty years'; e.tx.dx = 'COPD'; e.ot = {cough_H2: 'worse in dusty rooms'}; const E = Object.keys(e.f)[0]; e.f['cough.E0'] = 1; e.f['cough.E1'] = -1; e.pd = {'cough.H20': {max: '38.5 to 39.5 °C'}}; d.theme = 'dark'; d.accent = 'plum'; d.fs = 'l'; d.hideDdx = false; d.lastBackup = 1760000000000; localStorage.setItem('bhp.v1', JSON.stringify(d)); });
  const raw = await pg.evaluate(() => localStorage.getItem('bhp.v1')), O = JSON.parse(raw); ok(O.encs.length === 3, 'three patients made in the previous app'); const oldTop = {}; await pg.close();
  html = NEW; const T = await open(ctx, s.url + '/'); const N = await T.saved();
  ok(N.encs.length === 3 && O.encs.every(o => JSON.stringify(N.encs.find(n => n.id === o.id)?.f) === JSON.stringify(o.f)), 'every answer arrives unchanged'); ok((await T.pg.evaluate(() => localStorage.getItem('bhp.v1'))) === raw, 'the original data is untouched');
  ok(N.prefs.theme === 'dark' && N.prefs.accent === 'plum' && N.prefs.size === 'l' && N.lastBackup === 1760000000000, 'settings arrive too');
  await T.a('tab', '[data-v="/log"]'); ok((await T.pg.locator('.lr').count()) === 3, 'all three in the log'); await T.pg.click('.lr:has-text("Cough") [data-a=open]'); await T.pg.waitForSelector('.stages'); await T.a('stage', '[data-v=n]'); const t = await T.text('#paper');
  for (const [n, re] of [['details', /61-year-old man/], ['typed story', /Smoker for forty years/], ['“other” answer', /dusty rooms/], ['diagnosis', /COPD/], ['old exam findings', /EXAMINATION|Examination/]]) ok(re.test(t), 'note keeps the ' + n);
  await T.a('home'); await T.pg.waitForSelector('.big'); await T.pg.reload(); await T.pg.waitForSelector('.big'); ok((await T.saved()).encs.length === 3, 'opening again does not import twice');
  // a dormant phone with the oldest data, and an old backup file
  const v1 = {encs: [{id: 'old1', pid: 'chest', t: 1, t0: 1, f: {'chest.H0': 1, 'ros.cvs0': 1}, pt: {ref: 'Z'}, tx: {hpc: 'pain'}}], cv: 1, theme: ''};
  const c2 = await b.newContext({viewport: {width: 390, height: 844}}); await c2.addInitScript(d => { if (!localStorage.getItem('bhp.v1')) localStorage.setItem('bhp.v1', d); }, JSON.stringify(v1)); const U = await open(c2, s.url + '/'); const u = await U.saved(); ok(u.encs.length === 1 && u.encs[0].pt.ref === 'Z' && u.encs[0].tx.hpc.includes('pain'), 'data from the very first version loads'); ok(!U.errs.length, 'without errors ' + U.errs);
  await U.a('tab', '[data-v="/log"]'); await U.pg.setInputFiles('#file', {name: 'old.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({app: 'bedside-hp', v: 2, cv: 6, encs: O.encs}))}); await U.pg.waitForFunction(() => document.querySelectorAll('.lr').length === 4); ok(true, 'a backup file from the previous app restores');
  // trouble
  const c3 = await b.newContext(); await c3.addInitScript(() => { if (!sessionStorage.x) { sessionStorage.x = 1; localStorage.setItem('bhe.v2', '{broken'); } }); const W = await open(c3, s.url + '/'); ok(await W.pg.evaluate(() => localStorage.getItem('bhe.v2.damaged') === '{broken'), 'damaged data is set aside, not erased'); ok(/could not be read/.test(await W.text('#view')), 'and the student is told');
  const c4 = await b.newContext(); await c4.addInitScript(() => { Storage.prototype.setItem = () => { throw new Error('full'); }; }); const X = await open(c4, s.url + '/'); ok(await X.has('.nosave'), 'a phone that cannot save says so'); await X.begin('chest', {age: 50}); await X.a('next'); await X.chip('Central'); ok(await X.has('.chip.yes'), 'but the app still works');
  ok(!T.errs.length, 'no errors ' + T.errs.slice(0, 2)); await b.close(); s.close(); R.done();
})().catch(x => { console.log('FAILED upgrade:', x.message.slice(0, 500), (x.stack.match(/upgrade\.js:\d+/) || [])[0]); process.exit(1); });
