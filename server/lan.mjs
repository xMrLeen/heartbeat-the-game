// LAN side of the server. The game is only reachable from other computers after somebody on this PC opens a LAN game.
import http from 'node:http'; import os from 'node:os'; import { WebSocketServer } from 'ws'; import { initPhysics } from '../shared/physics.js'; import { Room } from '../shared/room.js';
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ', local = a => a === '127.0.0.1' || a === '::1' || a === '::ffff:127.0.0.1';
/** Addresses in private networks; virtual adapters last. */
export const addresses = () => Object.entries(os.networkInterfaces()).flatMap(([n, l]) => l.filter(a => a.family === 'IPv4' && !a.internal && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address)).map(a => [a.address, /virtual|vethernet|wsl|vmware|hyper|tailscale|docker/i.test(n) ? 1 : 0])).sort((a, b) => a[1] - b[1]).map(a => a[0]);
export class Lan {
  constructor(handler, port) { this.handler = handler; this.port = port; this.rooms = new Map(); this.wss = new WebSocketServer({ noServer: true, maxPayload: 16384 }); this.wss.on('connection', (ws, q) => this._client(ws, q)); this.ready = initPhysics(); this.server = null; }
  attach(server) { server.on('upgrade', (q, s, head) => { let ok = false; try { ok = new URL(q.headers.origin).host === q.headers.host && new URL(q.url, 'http://x').pathname === '/play'; } catch { /* no or bad origin */ } if (!ok || this.wss.clients.size > 40) { s.destroy(); return; } this.wss.handleUpgrade(q, s, head, ws => this.wss.emit('connection', ws, q)); }); return server; }
  /** Starts listening on the network. */
  open() { if (process.env.HEARTBEAT_NO_LAN) return Promise.resolve(); return this.opening ??= new Promise((res, rej) => { const s = this.attach(http.createServer(this.handler)); s.once('error', e => { this.opening = null; rej(e); }); s.listen(this.port, '0.0.0.0', () => { this.server = s; console.log(`LAN game open: ${addresses().map(a => `http://${a}:${this.port}`).join('  ')}`); res(); }); }); }
  info() { return { open: !!this.server, port: this.port, ips: this.server ? addresses() : [], rooms: [...this.rooms.values()].map(r => r.info()) }; }
  _client(ws, q) {
    let room = null; ws.alive = true; const count = { t: 0, n: 0 }; ws.on('error', () => {}); ws.on('close', () => room?.leave(ws));
    ws.on('message', async raw => { const s = Math.floor(performance.now() / 1000); if (count.t !== s) { count.t = s; count.n = 0; } if (++count.n > 400) return ws.terminate(); let m; try { m = JSON.parse(raw); } catch { return; } if (!m || typeof m !== 'object') return; const no = why => ws.send(JSON.stringify({ t: 'no', why })); try {
      if (m.t === 'host' && !room) { if (!local(q.socket.remoteAddress)) return no('Only the computer that runs the server can open a game.'); if (this.rooms.size >= 4) return no('Too many games are open.'); await this.ready; if (m.lan !== false) await this.open(); let code; do code = Array.from({ length: 4 }, () => LETTERS[Math.random() * LETTERS.length | 0]).join(''); while (this.rooms.has(code)); room = new Room(code, m.o ?? {}, r => { r.close(); this.rooms.delete(r.code); }); this.rooms.set(code, room); room.join(ws, m.name, m.gear); }
      else if (m.t === 'join' && !room) { const r = this.rooms.get(String(m.code ?? '').toUpperCase().trim()); if (!r) return no('There is no game with this code.'); room = r; r.join(ws, m.name, m.gear); if (!r.clients.has(ws)) room = null; }
      else room?.message(ws, m); } catch (e) { console.error(e); no(e.code === 'EADDRINUSE' ? `Port ${this.port} is already in use.` : 'The server had a problem.'); } });
  }
  close() { for (const r of this.rooms.values()) r.close(); this.rooms.clear(); this.server?.close(); this.wss.close(); }
}
