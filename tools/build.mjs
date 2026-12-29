// node tools/build.mjs            builds the preview into next/
// node tools/build.mjs --live     builds the live app into the repository root
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {transform} from 'esbuild';
import {bundle} from './bundle.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), live = process.argv.includes('--live'), out = live ? root : path.join(root, 'next');
const rd = f => fs.readFileSync(path.join(root, f)), b64 = f => rd(f).toString('base64');
const font = 'node_modules/@fontsource-variable/atkinson-hyperlegible-next/files/atkinson-hyperlegible-next-latin-wght-normal.woff2';
let css = `@font-face{font-family:Hyper;font-weight:200 800;font-display:swap;src:url(data:font/woff2;base64,${b64(font)}) format("woff2")}` + rd('src/app.css').toString().replace('url(CREST)', `url(data:image/png;base64,${b64('src/assets/crest.png')})`);
css = (await transform(css, {loader: 'css', minify: true})).code.trim();
const js = (await bundle(path.join(root, 'src/js/app.js'), {minify: true})).trim().replace(/<\/script/g, '<\\/script');
const html = rd('src/index.html').toString().replace('/*CSS*/', () => css).replace('/*JS*/', () => js);
fs.mkdirSync(out, {recursive: true});
const legacy = rd('src/content/legacy.json'), hash = crypto.createHash('sha256').update(html).update(legacy).update(rd('src/sw.js')).digest('hex').slice(0, 10);
fs.writeFileSync(path.join(out, 'index.html'), html);
fs.writeFileSync(path.join(out, 'legacy.json'), legacy);
fs.writeFileSync(path.join(out, 'sw.js'), rd('src/sw.js').toString().replace('__HASH__', (live ? '' : 'next-') + hash));
const man = JSON.parse(rd('src/manifest.json'));
if (!live) { man.name += ' (preview)'; man.short_name = 'H&E preview'; man.id = './next'; for (const f of ['icon-192.png', 'icon-512.png', 'icon-maskable-192.png', 'icon-maskable-512.png']) fs.copyFileSync(path.join(root, f), path.join(out, f)); }
fs.writeFileSync(path.join(out, 'manifest.webmanifest'), JSON.stringify(man, null, 1));
console.log(`${live ? 'live' : 'preview'} build ${hash}: ${(html.length / 1024).toFixed(0)} KB`);
