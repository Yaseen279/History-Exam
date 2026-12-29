// Shared helpers for the tests. Run everything with: npm test
const path = require('path'), fs = require('fs'), http = require('http'), {execFileSync} = require('child_process');
const ROOT = path.resolve(__dirname, '..');
// the last version of the previous app, used as the reference for rankings, scores and saved patients
const OLD_COMMIT = '86b2a62';
let old; const oldApp = () => (old ||= execFileSync('git', ['show', OLD_COMMIT + ':index.html'], {cwd: ROOT, maxBuffer: 1e8}).toString());

function playwright() { for (const p of ['playwright', '/opt/node22/lib/node_modules/playwright']) { try { return require(p); } catch { /* next */ } } throw new Error('playwright not found'); }
function chrome() { if (process.env.CHROME) return process.env.CHROME; const b = '/opt/pw-browsers'; try { for (const d of fs.readdirSync(b).sort().reverse()) for (const s of ['chrome-linux64/chrome', 'chrome-linux/chrome']) { const f = path.join(b, d, s); if (fs.existsSync(f)) return f; } } catch { /* use the default */ } }
/* files: extra or replaced paths, as {'/x.html': 'text' | () => 'text' | null for 404} */
function serve(files = {}, dir = process.env.DIR || 'next') {
  const type = {'.html': 'text/html', '.js': 'application/javascript', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json'};
  const srv = http.createServer((q, r) => {
    let u = decodeURIComponent(q.url.split('?')[0]); if (u.endsWith('/')) u += 'index.html';
    let body = u in files ? files[u] : undefined; if (typeof body === 'function') body = body();
    if (body === undefined) { const f = path.join(ROOT, dir, u); if (f.startsWith(ROOT) && fs.existsSync(f) && fs.statSync(f).isFile()) body = fs.readFileSync(f); }
    if (body == null) { r.writeHead(404); return r.end(); }
    r.writeHead(200, {'Content-Type': type[path.extname(u)] || 'application/octet-stream', 'Cache-Control': 'no-store'}); r.end(body);
  }).listen(0);
  return {url: 'http://127.0.0.1:' + srv.address().port, close: () => { srv.closeAllConnections?.(); srv.close(); }, down() { return new Promise(ok => { srv.closeAllConnections?.(); srv.close(ok); }); }};
}
async function launch(opts = {}) {
  const b = await playwright().chromium.launch({executablePath: chrome()});
  const ctx = await b.newContext({viewport: {width: 390, height: 844}, hasTouch: true, serviceWorkers: 'block', acceptDownloads: true, ...opts});
  await ctx.route(/gc\.zgo\.at|goatcounter\.com|t\.me|fonts\.g/, r => r.abort());
  return {b, ctx};
}
function reporter(name) { let bad = 0, n = 0; return {ok(c, m) { n++; if (!c) { bad++; console.log(`FAIL [${name}] ${m}`); } else if (process.env.V) console.log(`pass [${name}] ${m}`); return c; }, done() { console.log(`${bad ? 'FAILED' : 'ok'} ${name}: ${n - bad}/${n} checks`); process.exitCode = bad ? 1 : 0; }}; }
/* waits until the offline copies look right; false after 8 seconds */
async function settled(pg, f) { for (let i = 0; i < 80; i++) { if (f(await pg.evaluate(() => caches.keys()))) return true; await pg.waitForTimeout(100); } return false; }
/* a page with short, readable verbs */
async function open(ctx, url, {news = false} = {}) {
  const pg = await ctx.newPage(), errs = []; pg.setDefaultTimeout(5000);
  pg.on('pageerror', x => errs.push(x.message)); pg.on('console', m => m.type() === 'error' && !/ERR_FAILED|404/.test(m.text()) && errs.push(m.text()));
  await pg.goto(url); await pg.waitForSelector('#foot > *');
  const T = {pg, errs, settled: f => settled(pg, f), wait: ms => pg.waitForTimeout(ms), a: (a, x = '') => pg.click(`[data-a="${a}"]${x}`), chip: t => pg.locator('.chip', {hasText: t}).first().click(), text: q => pg.locator(q).innerText(), has: q => pg.locator(q).count().then(n => n > 0),
    saved: () => pg.evaluate(() => new Promise(r => setTimeout(() => r(JSON.parse(localStorage.getItem('bhe.v2') || localStorage.getItem('bhe.preview'))), 380))),
    async begin(id, {sex, age, ref, mode = 'short'} = {}) { const surg = `[data-a=start][data-id="${id}"]`; if (!(await T.has('#picks ' + surg))) await T.a('group', '[aria-pressed=false]'); await pg.click('#picks ' + surg); if (sex) await T.a('dsex', `[data-v=${sex}]`); if (age) await pg.fill('#dage', String(age)); if (ref) await pg.fill('#dref', ref); if (await T.has('[data-a=dmode]')) await T.a('dmode', `[data-v=${mode}]`); await T.a('begin'); await pg.waitForSelector('.stages'); }};
  if (!news && await T.has('.panel')) { await pg.click('.panel footer [data-a=shut]'); await pg.waitForSelector('#sheet', {state: 'hidden'}); }
  return T;
}
module.exports = {ROOT, OLD_COMMIT, serve, launch, reporter, open, settled, oldApp};
