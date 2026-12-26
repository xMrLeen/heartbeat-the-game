// node test/aim.mjs : crosshair test for all guns, three browsers at the same time
import fs from 'node:fs'; import { spawn } from 'node:child_process';
const s = fs.readFileSync(new URL('./aim.js', import.meta.url), 'utf8'), groups = process.argv.length > 2 ? [process.argv.slice(2)] : [['akm', 'smg'], ['sniper'], ['pistol', 'deagle']];
await Promise.all(groups.map(G => new Promise(res => { let o = ''; const c = spawn(process.execPath, ['test/shot.mjs', 'aim_' + G[0], 'auto=ffa&preset=low', s.replace('__GUNS__', JSON.stringify(G)), '800', '450']); c.stdout.on('data', d => { o += d; }); c.on('exit', () => { console.log(o.split('\n').filter(l => /hit,|ERROR|TIMEOUT|not ready|Could not start|stopped/.test(l)).join('\n')); res(); }); })));
