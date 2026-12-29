/* Visitor count with GoatCounter: no cookies, nothing personal. Hits wait in a small queue on the phone until there is internet. */
import {PREVIEW} from './store.js';
const CODE = 'yaseen279', Q = 'bhe.gcq', off = PREVIEW || location.protocol !== 'https:' || /localhost|127\./.test(location.hostname);
let ready = false, loading = false, last = '';
const read = () => { try { return JSON.parse(localStorage.getItem(Q) || '[]'); } catch { return []; } };
const write = q => { try { localStorage.setItem(Q, JSON.stringify(q.slice(-200))); } catch { /* full */ } };
function flush() {
  if (!ready) {
    if (loading || navigator.onLine === false) return;
    loading = true; window.goatcounter = {no_onload: true};
    const s = document.createElement('script'); s.async = true; s.src = 'https://gc.zgo.at/count.js'; s.dataset.goatcounter = `https://${CODE}.goatcounter.com/count`;
    s.onload = () => { loading = false; ready = !!window.goatcounter?.count; flush(); }; s.onerror = () => { loading = false; s.remove(); };
    document.head.append(s); return;
  }
  const q = read(); if (!q.length) return; write([]);
  q.forEach(x => { try { window.goatcounter.count({path: x.p, title: x.t, event: !!x.e}); } catch { /* blocked */ } });
}
export function hit(p, t, e = true) { if (off) return; const q = read(); q.push({p, t, e}); write(q); flush(); }
export const screen = n => { if (n !== last) { last = n; hit('screen-' + n, 'Screen: ' + n); } };
export function start() {
  if (off) return;
  const app = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  hit(app ? '/app' : '/web', app ? 'Opened the installed app' : 'Opened the website', false);
  addEventListener('online', flush); document.addEventListener('visibilitychange', () => { if (!document.hidden) flush(); });
}
