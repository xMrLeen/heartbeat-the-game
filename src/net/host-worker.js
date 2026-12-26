// The game server of an online match, running in the browser of the person who opened it. In a worker, because timers
// of a page in the background are slowed down, and the others would see the game freeze.
import { initPhysics } from '../../shared/physics.js'; import { Room } from '../../shared/room.js';
const people = new Map(); let room = null; const ready = initPhysics();
const wire = id => ({ readyState: 1, bufferedAmount: 0, send(s) { if (this.readyState === 1) postMessage({ id, s }); }, close() { if (this.readyState !== 1) return; this.readyState = 3; postMessage({ id, end: true }); }, terminate() { this.close(); } });
onmessage = async ({ data: d }) => {
  if (d.open) { await ready; room = new Room(d.open.code, d.open.o ?? {}, r => { r.close(); postMessage({ empty: true }); }); postMessage({ ready: true }); return; }
  if (!room) return; let p = people.get(d.id); if (d.gone) { if (p) { p.ws.readyState = 3; room.leave(p.ws); people.delete(d.id); } return; }
  // nobody may flood the host
  if (!p) { if (people.size > 24) return; people.set(d.id, p = { ws: wire(d.id), sec: 0, n: 0 }); } const s = Math.floor(performance.now() / 1000); if (p.sec !== s) { p.sec = s; p.n = 0; } if (++p.n > 400) return p.ws.close();
  let m; try { m = JSON.parse(d.s); } catch { return; } if (!m || typeof m !== 'object') return;
  if (m.t === 'join') { if (!room.clients.has(p.ws)) room.join(p.ws, m.name, m.gear); } else room.message(p.ws, m);
};
