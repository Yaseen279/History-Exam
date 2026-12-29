import {build} from 'esbuild';
import {compile} from './content.mjs';
export const contentPlugin = data => ({name: 'content', setup(b) { b.onResolve({filter: /^content$/}, () => ({path: 'content', namespace: 'c'})); b.onLoad({filter: /.*/, namespace: 'c'}, () => ({contents: 'export default ' + JSON.stringify(data), loader: 'js'})); }});
export async function bundle(entry, opts = {}) {
  const r = await build({entryPoints: [entry], bundle: true, write: false, format: 'iife', target: ['es2020', 'safari14'], charset: 'utf8', legalComments: 'none', plugins: [contentPlugin(compile())], ...opts});
  return r.outputFiles[0].text;
}
