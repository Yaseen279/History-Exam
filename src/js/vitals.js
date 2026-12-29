/* Vital signs, NEWS2 and the add-up scores */
export const num = x => { const n = parseFloat(x); return x === '' || x == null || !isFinite(n) ? null : n; };

export function news2(v) {
  const parts = {}, miss = [], g = k => num(v[k]);
  const add = (name, val, f) => { if (val == null) miss.push(name); else parts[name] = f(val); };
  add('Resp. rate', g('rr'), x => (x <= 8 ? 3 : x <= 11 ? 1 : x <= 20 ? 0 : x <= 24 ? 2 : 3));
  add('SpO2', g('spo2'), x => (x <= 91 ? 3 : x <= 93 ? 2 : x <= 95 ? 1 : 0));
  parts.Oxygen = v.o2 ? 2 : 0;
  add('Systolic', g('sbp'), x => (x <= 90 ? 3 : x <= 100 ? 2 : x <= 110 ? 1 : x <= 219 ? 0 : 3));
  add('Pulse', g('hr'), x => (x <= 40 ? 3 : x <= 50 ? 1 : x <= 90 ? 0 : x <= 110 ? 1 : x <= 130 ? 2 : 3));
  parts.Consciousness = v.avpu && v.avpu !== 'A' ? 3 : 0;
  add('Temperature', g('temp'), x => (x <= 35 ? 3 : x <= 36 ? 1 : x <= 38 ? 0 : x <= 39 ? 1 : 2));
  const total = Object.values(parts).reduce((a, b) => a + b, 0), red = Object.values(parts).includes(3);
  const text = total >= 7 ? 'High: emergency response and critical care review.' : total >= 5 ? 'Medium: urgent review by a clinician skilled in acute illness.' : red ? 'One sign scores 3: needs urgent ward review.' : total >= 1 ? 'Low: ward response, observations at least every 4 to 6 hours.' : 'Zero: routine monitoring.';
  const any = ['rr', 'spo2', 'sbp', 'hr', 'temp'].some(k => g(k) != null) || !!v.o2 || (!!v.avpu && v.avpu !== 'A');
  return {total, parts, miss, text, any, level: total >= 7 ? 3 : total >= 5 || red ? 2 : total >= 1 ? 1 : 0};
}
export const bmi = v => { const w = num(v.wt), h = num(v.ht); return w && h ? (w / (h / 100) ** 2).toFixed(1) : ''; };
export const map = v => { const s = num(v.sbp), d = num(v.dbp); return s && d ? Math.round((s + 2 * d) / 3) : ''; };
export function vitalFlags(v) {
  const o = [], g = k => num(v[k]), hr = g('hr'), s = g('sbp'), rr = g('rr'), sp = g('spo2'), t = g('temp');
  if (hr != null && hr > 100) o.push('Tachycardia');
  if (hr != null && hr < 60) o.push('Bradycardia');
  if (s != null && s < 90) o.push('Hypotension');
  if (s != null && s >= 180) o.push('Severe hypertension');
  if (rr != null && rr > 20) o.push('Tachypnoea');
  if (sp != null && sp < 94) o.push('Low SpO2');
  if (t != null && t >= 38) o.push('Fever');
  if (t != null && t <= 35) o.push('Hypothermia');
  if (hr != null && s && hr / s >= .9) o.push('Shock index ' + (hr / s).toFixed(2) + ' (raised)');
  return o;
}
export function vitalLine(v) {
  const o = [], g = k => num(v[k]);
  if (g('hr') != null) o.push('pulse ' + v.hr + '/min');
  if (g('sbp') != null) o.push('BP ' + v.sbp + '/' + (g('dbp') != null ? v.dbp : '?') + ' mmHg');
  if (g('rr') != null) o.push('respiratory rate ' + v.rr + '/min');
  if (g('spo2') != null) o.push('SpO2 ' + v.spo2 + '% ' + (v.o2 ? 'on oxygen' : 'on air'));
  if (g('temp') != null) o.push('temperature ' + v.temp + ' °C');
  if (v.avpu && v.avpu !== 'A') o.push({C: 'new confusion', V: 'responds to voice', P: 'responds to pain', U: 'unresponsive'}[v.avpu] || v.avpu);
  if (bmi(v)) o.push('BMI ' + bmi(v));
  return o.join(', ');
}
export const scoreTotal = (s, st) => s.items.reduce((t, it, i) => t + (it[1][st?.[i] || 0] || it[1][0])[1], 0);
export const scoreText = (s, t) => { let o = ''; s.interp.forEach(r => { if (t >= r[0]) o = r[1]; }); return o; };
export const packYears = h => { const p = h.m === 'c' ? (num(h.c) != null ? num(h.c) / 20 : null) : num(h.p), y = num(h.y); return p == null || y == null ? null : Math.round(p * y * 10) / 10; };
