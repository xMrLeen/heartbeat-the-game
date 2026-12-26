// Games over the internet without a server of our own. The public PeerJS service only introduces the browsers to each
// other; after that they talk directly (WebRTC). There is no relay: two very strict networks cannot reach each other.
import { Peer } from 'peerjs';
const VERSION = 'heartbeat' + __VERSION__.replace(/\D/g, ''), LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ', name = code => `${VERSION}-${code}`, LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname);
/** Address for friends. A game opened from localhost is joined through the public page. */
export const PAGE = LOCAL ? 'https://xmrleen.github.io/heartbeat-the-game/' : location.origin + location.pathname, invite = code => `${PAGE}?join=${code}`;
export const cleanCode = c => String(c ?? '').toUpperCase().replace(/[^A-Z]/g, '');
const TEXT = { 'peer-unavailable': 'There is no game with this code. The host may have closed it or uses another version: reload the page.', network: 'No connection to the internet.', 'server-error': 'The service that connects the players does not answer. Try again in a minute.', 'browser-incompatible': 'This browser cannot connect to other players.' };
/** The part of a WebSocket that NetSession needs. */
class Wire { constructor(send, close) { this.readyState = 1; this._s = send; this._c = close; } send(s) { if (this.readyState === 1) this._s(s); } close() { if (this.readyState !== 1) return; this.readyState = 3; this._c?.(); this.onclose?.(); } lost() { if (this.readyState !== 1) return; this.readyState = 3; this.onclose?.(); } }
const NET = { config: { iceServers: [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }] } }; // they only tell a computer its own public address
let host = null;
/** The game opened in this browser, if any: { code, people }. */
export const hosting = () => host && { code: host.code, people: host.conns.size + 1 };
export function stopHosting() { if (!host) return; const h = host; host = null; removeEventListener('beforeunload', h.warn); h.peer.destroy(); h.worker.terminate(); h.local?.lost(); }
const open = id => new Promise((res, rej) => { const p = id ? new Peer(id, NET) : new Peer(NET), t = setTimeout(() => { p.destroy(); rej(new Error(TEXT['server-error'])); }, 12000); p.once('open', () => { clearTimeout(t); res(p); }); p.once('error', e => { clearTimeout(t); p.destroy(); rej(Object.assign(new Error(TEXT[e.type] ?? 'No connection: ' + e.type), { type: e.type })); }); });
/** Opens a game for others. Returns the wire of the host's own player. */
export async function openGame(o) {
  stopHosting(); let peer, code; for (let i = 0; ; i++) { code = Array.from(crypto.getRandomValues(new Uint32Array(5)), x => LETTERS[x % LETTERS.length]).join(''); try { peer = await open(name(code)); break; } catch (e) { if (e.type !== 'unavailable-id' || i > 3) throw e; } }
  const worker = new Worker(new URL('./host-worker.js', import.meta.url), { type: 'module' }), conns = new Map(), h = host = { code, peer, worker, conns, local: null, warn: e => { if (h.conns.size) e.preventDefault(); } }; let n = 1; addEventListener('beforeunload', h.warn);
  await new Promise((res, rej) => { const t = setTimeout(() => { stopHosting(); rej(new Error('The game could not be started.')); }, 20000); worker.onerror = e => { clearTimeout(t); stopHosting(); rej(new Error('The game could not be started: ' + e.message)); }; worker.onmessage = ({ data: d }) => { if (d.ready) { clearTimeout(t); res(); } }; worker.postMessage({ open: { code, o } }); });
  worker.onerror = e => console.error('host', e.message);
  worker.onmessage = ({ data: d }) => { if (d.empty) { if (host === h) stopHosting(); return; } if (d.id === 0) { d.end ? h.local?.lost() : h.local?.onmessage?.({ data: d.s }); return; } const c = conns.get(d.id); if (!c) return; if (d.end) return setTimeout(() => c.close(), 300); /* somebody who cannot keep up loses the connection instead of slowing down the host */ if ((c.dataChannel?.bufferedAmount ?? 0) > 1.5e6) return c.close(); if (c.open) c.send(d.s); };
  peer.on('connection', c => { const id = n++; if (conns.size >= 16) { c.on('open', () => c.close()); return; } conns.set(id, c); const gone = () => { if (conns.delete(id)) worker.postMessage({ id, gone: true }); }; c.on('data', s => { if (typeof s === 'string' && s.length < 16384) worker.postMessage({ id, s }); }); c.on('close', gone); c.on('error', gone); c.on('iceStateChanged', s => { if (s === 'failed' || s === 'closed') gone(); }); });
  peer.on('disconnected', () => { if (host === h && !peer.destroyed) setTimeout(() => { if (host === h && !peer.destroyed) peer.reconnect(); }, 2000); }); peer.on('error', e => console.warn('online', e.type)); // running games go on without the service; only new players need it
  return own();
}
/** The host's player is connected without a network. */
function own() { const h = host; h.local?.lost(); const w = h.local = new Wire(s => h.worker.postMessage({ id: 0, s }), () => h.worker.postMessage({ id: 0, gone: true })); return w; }
export async function joinGame(code) {
  code = cleanCode(code); if (host?.code === code) return own(); const peer = await open(), c = peer.connect(name(code), { reliable: true, serialization: 'raw' });
  return new Promise((res, rej) => {
    const t = setTimeout(() => { peer.destroy(); rej(new Error('The other computer cannot be reached. One of the two networks may block direct connections: try another network, or let somebody else open the game.')); }, 20000), w = new Wire(s => { if (c.open) c.send(s); }, () => { setTimeout(() => peer.destroy(), 200); });
    peer.on('error', e => { if (w.up) return; clearTimeout(t); peer.destroy(); rej(new Error(TEXT[e.type] ?? 'No connection: ' + e.type)); }); c.on('open', () => { clearTimeout(t); w.up = true; res(w); }); c.on('data', s => w.onmessage?.({ data: s })); const lost = () => w.lost(); c.on('close', lost); c.on('error', lost); c.on('iceStateChanged', s => { if (s === 'failed' || s === 'closed') lost(); });
  });
}
