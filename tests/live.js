// The live build at the real address (simulated): the visitor count, What’s new for someone who used the previous app, and the review link. Run after: node tools/build.mjs --live
const {launch, reporter, ROOT} = require('./lib'), fs = require('fs'), path = require('path');
(async () => {
  const R = reporter('live'), ok = R.ok, U = 'https://yaseen279.github.io/History-Exam/', {b, ctx} = await launch({reducedMotion: 'reduce'}), errs = [];
  await ctx.route('https://yaseen279.github.io/**', r => { let f = new URL(r.request().url()).pathname.replace('/History-Exam/', ''); if (!f || f.endsWith('/')) f += 'index.html'; const p = path.join(ROOT, f); return fs.existsSync(p) ? r.fulfill({path: p}) : r.fulfill({status: 404}); });
  let net = false; await ctx.route('https://gc.zgo.at/count.js', r => net ? r.fulfill({contentType: 'application/javascript', body: 'window.HITS=window.HITS||[];window.goatcounter.count=x=>HITS.push(x.path);window.GCURL=document.querySelector("[data-goatcounter]").dataset.goatcounter'}) : r.abort());
  await ctx.addInitScript(() => { if (!localStorage.getItem('bhp.v1')) localStorage.setItem('bhp.v1', JSON.stringify({encs: [{id: 'a', pid: 'chest', t: 1, t0: 1, f: {'chest.H0': 1}, pt: {ref: 'AB'}, tx: {}}], cv: 6, theme: ''})); });
  const pg = await ctx.newPage(); pg.on('pageerror', x => errs.push(x.message)); pg.setDefaultTimeout(5000);
  await pg.goto(U); await pg.waitForSelector('.panel'); const n = await pg.innerText('.panel'); ok(/The words to say/.test(n), 'someone from the previous app sees What’s new'); ok(!/preview/i.test(n + await pg.innerText('#view')), 'nothing calls itself a preview'); await pg.screenshot({path: process.env.SHOT || '/dev/null', type: 'png'}).catch(() => {});
  await pg.click('.panel footer [data-a=shut]'); await pg.waitForTimeout(150); ok(/Chest pain/.test(await pg.innerText('#view')), 'and their patient');
  const q = await pg.evaluate(() => JSON.parse(localStorage.getItem('bhe.gcq')).map(x => x.p)); ok(q.includes('/web') && q.includes('screen-home'), 'no internet: visits wait on the phone ' + q);
  net = true; await pg.evaluate(() => dispatchEvent(new Event('online'))); await pg.waitForFunction(() => window.HITS?.length); const h = await pg.evaluate(() => [HITS.join(), GCURL, localStorage.getItem('bhe.gcq')]); ok(h[0].split(',').sort().join() === '/web,screen-home' && h[1] === 'https://yaseen279.goatcounter.com/count' && h[2] === '[]', 'and are sent once to the right counter ' + h);
  const link = await pg.getAttribute('[data-a=review]', 'href'); ok(link === 'https://t.me/YaseenOmarLutfi', 'review opens Telegram'); ok(!errs.length, 'no errors ' + errs); await b.close(); R.done();
})().catch(x => { console.log('FAILED live:', x.message.slice(0, 400)); process.exit(1); });
