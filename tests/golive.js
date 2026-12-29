// The day the new app replaces the live one: a phone that has the previous app installed must move over by itself, with its patients, and still open offline.
const {launch, serve, reporter, open, settled, ROOT, OLD_COMMIT} = require('./lib'), fs = require('fs'), os = require('os'), path = require('path'), {execFileSync} = require('child_process');
(async () => {
  const R = reporter('golive'), ok = R.ok, tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bhe-live-'));
  // build the live version in a throwaway copy, never in the repository
  for (const f of ['src', 'tools', 'package.json', 'icon-192.png', 'icon-512.png', 'icon-maskable-192.png', 'icon-maskable-512.png']) fs.cpSync(path.join(ROOT, f), path.join(tmp, f), {recursive: true});
  fs.symlinkSync(path.join(ROOT, 'node_modules'), path.join(tmp, 'node_modules')); execFileSync(process.execPath, [path.join(tmp, 'tools/build.mjs'), '--live']);
  const old = f => execFileSync('git', ['show', `${OLD_COMMIT}:${f}`], {cwd: ROOT, maxBuffer: 1e8}), names = ['index.html', 'sw.js', 'manifest.webmanifest', 'legacy.json'], files = {}; let live = false;
  for (const n of names) files['/' + n] = () => (live ? fs.readFileSync(path.join(tmp, n)) : n === 'legacy.json' ? null : old(n));
  for (const n of fs.readdirSync(ROOT).filter(x => x.endsWith('.png'))) files['/' + n] = () => fs.readFileSync(path.join(ROOT, n));
  for (const n of fs.readdirSync(path.join(ROOT, 'next'))) files['/next/' + n] = () => fs.readFileSync(path.join(ROOT, 'next', n));
  const s = serve(files, 'no-such-folder'), {b, ctx} = await launch({serviceWorkers: 'allow', reducedMotion: 'reduce'}); let pg = await ctx.newPage(); pg.setDefaultTimeout(6000);
  await pg.goto(s.url + '/'); await pg.evaluate(() => navigator.serviceWorker.ready); await settled(pg, k => k.some(x => /^bhe-v/.test(x)));
  await pg.goto(s.url + '/manifest.webmanifest'); await pg.evaluate(() => localStorage.setItem('bhp.v1', JSON.stringify({encs: [{id: 'a1', pid: 'chest', t: 5, t0: 5, f: {'chest.H0': 1}, pt: {ref: 'AB', age: '61', sex: 'M'}, tx: {dx: 'Angina'}}], cv: 6, theme: ''}))); await pg.close();
  // the preview, on the same phone
  const P = await open(ctx, s.url + '/next/'); await P.pg.evaluate(() => navigator.serviceWorker.ready); ok((await P.saved()).encs.length === 1, 'the preview shows a copy of the saved patient'); await P.a('tab', '[data-v="/log"]'); await P.a('del'); await P.wait(450);
  ok(JSON.parse(await P.pg.evaluate(() => localStorage.getItem('bhp.v1'))).encs.length === 1, 'deleting in the preview leaves the live patient alone'); ok(await P.pg.evaluate(async () => (await caches.keys()).some(k => /^bhe-v/.test(k))), 'the preview leaves the live app’s offline copy alone'); await P.pg.close();
  // go live
  live = true; const T = await open(ctx, s.url + '/'); ok(await T.has('.big'), 'the installed app becomes the new one on its next open'); const d = await T.saved(); ok(d.encs.length === 1 && d.encs[0].tx.dx === 'Angina' && d.encs[0].pt.ref === 'AB', 'the live patient comes across, even after the preview was used');
  ok(await T.pg.evaluate(() => !!localStorage.getItem('bhe.v2') && !!localStorage.getItem('bhp.v1')), 'the previous data is still there to fall back on'); ok(!/Preview of/.test(await T.text('#view')), 'no preview banner on the live app');
  await T.settled(k => !k.some(x => /^bhe-v/.test(x)) && k.some(x => /^bhe-(?!next)/.test(x))); const keys = await T.pg.evaluate(() => caches.keys()); ok(!keys.some(k => /^bhe-v/.test(k)) && keys.some(k => /^bhe-next/.test(k)), 'the old offline copy is cleared, the preview’s is kept ' + keys);
  await s.down(); await T.pg.reload().catch(() => {}); await T.pg.waitForSelector('.big'); ok(/Chest pain/.test(await T.text('#view')), 'and the new live app opens offline'); ok(!T.errs.length, 'no errors ' + T.errs.slice(0, 2));
  await b.close(); fs.rmSync(tmp, {recursive: true}); R.done();
})().catch(x => { console.log('FAILED golive:', x.message.slice(0, 500), (x.stack.match(/golive\.js:\d+/) || [])[0]); process.exit(1); });
