// Runs every test at the same time. npm test
const {spawn} = require('child_process'), path = require('path');
const jobs = [['logic'], ['flow'], ['upgrade'], ['device'], ['golive'], ['live'], ['walk', '1/4'], ['walk', '2/4'], ['walk', '3/4'], ['walk', '4/4']];
Promise.all(jobs.map(([f, part]) => new Promise(ok => { const p = spawn(process.execPath, [path.join(__dirname, f + '.js')], {env: {...process.env, ...(part && {PART: part})}, stdio: ['ignore', 'inherit', 'inherit']}); p.on('exit', c => ok(c)); }))).then(r => { const bad = r.filter(Boolean).length; console.log(bad ? bad + ' of ' + jobs.length + ' test groups FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0); });
