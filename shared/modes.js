import { v } from './math.js'; import { BUY_TIME, MONEY, SHOP, freshKit } from './shop.js';
const near = (a, b, r, h = 2) => Math.hypot(a.x - b.x, a.z - b.z) < r && Math.abs(a.y - b.y) < h, P = a => ({ x: a[0], y: a[1], z: a[2] });
export const MODES = {
  ffa: { name: 'Free For All', text: 'Everyone for themselves.', teams: false, limit: 20, time: 600, respawn: 4 },
  tdm: { name: 'Team Deathmatch', text: 'The team with more kills wins.', teams: true, limit: 40, time: 600, respawn: 5 },
  hardpoint: { name: 'Hardpoint', text: 'Hold the zone. It moves every minute.', teams: true, limit: 150, time: 600, respawn: 5 },
  kc: { name: 'Kill Confirmed', text: 'Only collected dog tags count.', teams: true, limit: 30, time: 600, respawn: 5 },
  dom: { name: 'Domination', text: 'Hold three zones at once.', teams: true, limit: 150, time: 600, respawn: 5 },
  bomb: { name: 'Bomb', text: 'Plant or defuse. One life per round.', teams: true, limit: 5, time: 120, rounds: true },
  hostage: { name: 'Hostage Rescue', text: 'Lead the hostages to the extraction point, or stop it.', teams: true, limit: 5, time: 150, rounds: true },
};
class Base {
  constructor(m, id) { this.m = m; this.id = id; this.def = MODES[id]; this.zones = []; this.time = this.def.time; }
  start() {} tick() {} onKill(victim, killer) { if (killer && killer !== victim && this.m.hostile(killer, victim)) this.score(killer, 1); } goal() { return null; } canRespawn() { return true; }
  score(p, n) { if (this.def.teams) this.m.teams[p.team] += n; }
  hud() { return { zones: this.zones.map(z => ({ p: z.p, r: z.r, label: z.label, owner: z.owner ?? -1, prog: +(z.prog ?? 0).toFixed(2), by: z.by ?? -1, active: z.active !== false })) }; }
  inside(z) { const c = [0, 0]; for (const p of this.m.players.values()) if (p.alive && p.team < 2 && near(p.s, z.p, z.r)) c[p.team]++; return c; }
}
class Hardpoint extends Base {
  start() { this.zones = this.m.map.zones.hardpoint.map((z, i) => ({ p: P(z.p), r: z.r, label: String(i + 1) })); this.i = 0; this.t = 60; this.acc = 0; this._on(); }
  _on() { this.zones.forEach((z, i) => { z.active = i === this.i; z.owner = -1; }); }
  tick(dt) { if ((this.t -= dt) <= 0) { this.t = 60; this.i = (this.i + 1) % this.zones.length; this._on(); this.m.emit({ type: 'msg', text: 'The zone has moved' }); } const z = this.zones[this.i], c = this.inside(z); z.owner = c[0] && !c[1] ? 0 : c[1] && !c[0] ? 1 : -1; z.by = c[0] && c[1] ? 2 : -1; if (z.owner >= 0 && (this.acc += dt) >= 1) { this.acc = 0; this.m.teams[z.owner]++; } }
  onKill() {} goal(p) { const z = this.zones[this.i]; return { p: z.p, r: z.r, must: p.id % 3 !== 0 }; /* two of three go for the zone, the third hunts */ } hud() { return { ...super.hud(), next: Math.ceil(this.t) }; }
}
class Domination extends Base {
  start() { this.zones = this.m.map.zones.dom.map((z, i) => ({ p: P(z.p), r: z.r, label: 'ABC'[i], owner: -1, prog: 0, by: -1 })); this.acc = 0; }
  tick(dt) { for (const z of this.zones) { const c = this.inside(z), t = c[0] && !c[1] ? 0 : c[1] && !c[0] ? 1 : -1; if (t >= 0 && t !== z.owner) { if (z.by !== t) { z.by = t; z.prog = 0; } z.prog += dt / 7 * Math.min(2, .7 + c[t] * .3); if (z.prog >= 1) { z.owner = t; z.prog = 0; z.by = -1; this.m.emit({ type: 'zone', label: z.label, team: t }); } } else if (t < 0 && c[0] + c[1] === 0) z.prog = Math.max(0, z.prog - dt / 5); } if ((this.acc += dt) >= 2) { this.acc = 0; for (const z of this.zones) if (z.owner >= 0) this.m.teams[z.owner]++; } }
  onKill() {} goal(p) { let b = null, bs = 1e9; for (const [i, z] of this.zones.entries()) { const s = v.len(v.sub(z.p, p.s)) * (z.owner !== p.team ? 1 : p.id % 4 < 2 && this.zones.some(q => q.owner !== p.team) ? 40 : 2.6) + ((p.id * 5 + i * 11) % 17); if (s < bs) { bs = s; b = z; } } return b && { p: b.p, r: b.r }; }
}
class KillConfirmed extends Base {
  start() { this.tags = []; this.n = 0; }
  onKill(vic, k) { const s = vic.s; this.tags.push({ id: ++this.n, p: { x: s.x, y: s.y, z: s.z }, team: vic.team, t: 0 }); }
  tick(dt) { this.tags = this.tags.filter(t => { t.t += dt; if (t.t > 45) return false; for (const p of this.m.players.values()) if (p.alive && p.team < 2 && near(p.s, t.p, 1.2)) { const own = p.team === t.team; if (!own) { this.m.teams[p.team]++; p.score += 50; } this.m.emit({ type: 'tag', id: p.id, own }); return false; } return true; }); }
  goal(p) { let b = null, bd = 28; for (const t of this.tags) { const d = v.len(v.sub(t.p, p.s)); if (d < bd) { bd = d; b = t; } } return b && { p: b.p, r: .6, must: bd < 12 }; } hud() { return { zones: [], tags: this.tags.map(t => ({ id: t.id, p: t.p, team: t.team })) }; }
}
/** Shared round logic: buying phase, one life, sides swap at half time. */
class Rounds extends Base {
  start() { this.round = 0; this.atk = 0; for (const p of this.m.players.values()) { p.money = MONEY.start; p.kit = freshKit(); } this.newRound(true); }
  newRound(first) { this.round++; if (this.round === 5) { this.atk = 1 - this.atk; for (const p of this.m.players.values()) { p.money = MONEY.start; p.kit = freshKit(); } } this.time = this.def.time; this.phase = 'buy'; this.buyT = this.m.o.buyTime ?? BUY_TIME; this.shop = true; this.told = false; this.setup(); if (!first) this.m.respawnAll(); }
  /** Bots spend their money sensibly: the gun they like if they can pay it, then grenades. */
  botsBuy() { const m = this.m; for (const p of m.players.values()) { if (!p.brain || !p.alive || p.civil) continue; const cost = id => SHOP.find(o => o.id === id).price, w = p.wish?.primary ?? 'akm'; if (!p.kit.primary) { const g = [w, 'akm', 'smg'].find(id => cost(id) <= p.money); if (g) m.buy(p.id, g); } if (p.wish?.side === 'deagle' && p.money > 1500) m.buy(p.id, 'deagle'); for (const id of ['frag', 'flash', 'smoke']) if (p.money > 400 && m.rand() < .55) m.buy(p.id, id); } }
  /** Survivors keep what they carry, the dead start again with the pistol. */
  settle(team) { for (const p of this.m.players.values()) { if (p.team > 1) continue; this.m.pay(p, p.team === team ? MONEY.win : MONEY.loss); p.kit = p.alive ? { primary: p.guns[0]?.id ?? null, side: p.guns[1].id, nades: { ...p.nades } } : freshKit(); } }
  canRespawn() { return false; } onKill() {}
  win(team, text) { if (this.phase !== 'live') return; this.phase = 'end'; this.endT = 5; this.settle(team); this.m.teams[team]++; this.m.emit({ type: 'round', team, text }); }
  alive(team) { let n = 0; for (const p of this.m.players.values()) if (p.team === team && p.alive) n++; return n; }
  tick(dt) { if (this.phase === 'buy') { if (this.shop) { this.shop = false; this.botsBuy(); } const h = [...this.m.players.values()].filter(p => !p.bot && p.team < 2); if ((this.buyT -= dt) <= 0 || (h.length && h.every(p => p.ready_))) { this.phase = 'live'; this.m.emit({ type: 'go' }); } return; } if (this.phase === 'end') { if ((this.endT -= dt) <= 0 && !this.m.over) this.newRound(); return; } this.live(dt); if (this.phase !== 'live') return; const a = this.alive(this.atk), d = this.alive(1 - this.atk); if (!a && !this.bomb?.planted) this.win(1 - this.atk, 'Attackers eliminated'); else if (!d && !this.host) this.win(this.atk, 'Defenders eliminated'); else if ((!d || !a) && !this.told) { this.told = true; this.m.emit({ type: 'msg', text: this.host ? 'All defenders are down. Bring the hostages to EXIT' : 'All attackers are down. Defuse the bomb' }); } else if (this.time <= 0 && !this.bomb?.planted) this.win(1 - this.atk, 'Time is up'); }
}
export const PLANT = 3.5, DEFUSE = 6, FUSE = 40, FREE = 2.5;
class Bomb extends Rounds {
  setup() { this.zones = this.m.map.zones.bomb.map((z, i) => ({ p: P(z.p), r: z.r, label: 'AB'[i] })); this.site = this.m.rand() < .5 ? 0 : 1; this.bomb = { carrier: null, p: null, planted: false, t: FUSE, by: -1 }; this.give = true; }
  live(dt) {
    const b = this.bomb, m = this.m; if (this.give) { const c = [...m.players.values()].filter(p => p.alive && p.team === this.atk); if (!c.length) return; b.carrier = c[Math.floor(m.rand() * c.length)].id; this.give = false; }
    if (b.carrier !== null) { const c = m.players.get(b.carrier); if (!c?.alive) { const s = c?.mover ? c.s : null; b.p = s ? { x: s.x, y: s.y + .05, z: s.z } : P(m.map.zones.bomb[0].p); b.carrier = null; m.emit({ type: 'msg', text: 'The bomb was dropped', team: this.atk }); } else b.p = { x: c.s.x, y: c.s.y, z: c.s.z }; }
    else if (!b.planted) for (const p of m.players.values()) if (p.alive && p.team === this.atk && near(p.s, b.p, 1.2)) { b.carrier = p.id; m.emit({ type: 'msg', text: p.name + ' has the bomb', team: this.atk }); break; }
    for (const p of m.players.values()) { if (!p.alive) continue; const plant = p.id === b.carrier && this.zones.some(z => near(p.s, z.p, z.r)), defuse = b.planted && p.team !== this.atk && near(p.s, b.p, 1.6); if (p.lastCmd.use && (plant || defuse) && !p.busyHands) { p.using ??= { t: 0, what: plant ? 'plant' : 'defuse', need: plant ? PLANT : DEFUSE }; p.using.t += dt; if (p.using.t >= p.using.need) { p.using = null; if (plant) { const s = p.s; Object.assign(b, { planted: true, carrier: null, p: { x: s.x, y: s.y + .02, z: s.z }, t: FUSE }); p.score += 200; m.pay(p, MONEY.task); this.site = this.zones.findIndex(z => near(s, z.p, z.r)); m.emit({ type: 'planted', id: p.id, p: b.p, label: this.zones[this.site]?.label }); } else { p.score += 200; m.pay(p, MONEY.task); b.planted = false; m.emit({ type: 'defused', id: p.id }); this.win(1 - this.atk, 'Bomb defused'); } } } else p.using = null; }
    if (b.planted) { b.t -= dt; if (b.t <= 0) { m.explode({ x: b.p.x, y: b.p.y + .3, z: b.p.z }, null, 3); b.planted = false; b.gone = true; this.win(this.atk, 'The bomb went off'); } }
  }
  /** The F key is needed for the bomb here, not for a weapon on the ground. */
  wants(p) { const b = this.bomb; return b.planted ? p.team !== this.atk && near(p.s, b.p, 1.6) : p.id === b.carrier && this.zones.some(z => near(p.s, z.p, z.r)); }
  goal(p) { const b = this.bomb, z = this.zones[this.site]; if (p.team === this.atk) { if (b.planted) return { p: b.p, r: 7 }; if (b.carrier === p.id) return { p: z.p, r: z.r * .8, use: true, must: true }; if (b.carrier === null && b.p) return { p: b.p, r: .6, must: true }; return { p: z.p, r: z.r + 3 }; } if (b.planted) { let n = null, nd = 1e9; for (const q of this.m.players.values()) if (q.alive && q.team === p.team) { const d = v.len(v.sub(q.s, b.p)); if (d < nd) { nd = d; n = q; } } /* the nearest one defuses, the others cover; nobody hesitates once the attackers are dead */ return n === p || !this.alive(this.atk) ? { p: b.p, r: 1.2, use: true, must: true } : { p: b.p, r: 3 }; } const q = this.zones[p.id % 2]; return { p: q.p, r: q.r + 3 }; }
  hud() { const b = this.bomb; return { ...super.hud(), atk: this.atk, phase: this.phase, round: this.round, buyT: this.phase === 'buy' ? Math.max(0, +this.buyT.toFixed(1)) : 0, bomb: { p: b.p, carrier: b.carrier, planted: b.planted, t: +b.t.toFixed(1) } }; }
}
class Hostage extends Rounds {
  setup() { const z = this.m.map.zones.hostage; this.exit = { p: P(z.exit.p), r: z.exit.r, label: 'EXIT' }; this.zones = [this.exit]; this.m.removeCivilians(); this.host = z.spots.map((q, i) => ({ id: this.m.addCivilian(q, i).id, state: 'held', by: null })); }
  live(dt) {
    const m = this.m; for (const h of this.host) { const c = m.players.get(h.id); if (!c?.alive && h.state !== 'safe') { if (h.state !== 'dead') { h.state = 'dead'; const k = c?.killer; const t = k && k.team < 2 ? 1 - k.team : 1 - this.atk; this.win(t, 'A hostage was killed'); } continue; } if (h.state === 'led' && !m.players.get(h.by)?.alive) { h.state = 'held'; h.by = null; } if (h.state === 'led' && near(c.s, this.exit.p, this.exit.r)) { h.state = 'safe'; m.emit({ type: 'msg', text: 'Hostage is safe' }); m.removeActor(c); } }
    for (const p of m.players.values()) { if (!p.alive || p.team > 1) continue; const h = p.team === this.atk && this.host.find(h => h.state === 'held' && m.players.get(h.id)?.alive && near(m.players.get(h.id).s, p.s, 1.7)); if (p.lastCmd.use && h) { p.using ??= { t: 0, what: 'free', need: FREE }; p.using.t += dt; if (p.using.t >= FREE) { p.using = null; h.state = 'led'; h.by = p.id; p.score += 100; m.pay(p, MONEY.task); m.emit({ type: 'freed', id: p.id }); } } else p.using = null; }
    if (this.host.every(h => h.state === 'safe')) this.win(this.atk, 'All hostages rescued');
  }
  wants(p) { return p.team === this.atk && this.host.some(h => h.state === 'held' && this.m.players.get(h.id)?.alive && near(this.m.players.get(h.id).s, p.s, 1.7)); }
  goal(p) { if (p.team === this.atk) { const mine = this.host.some(h => h.state === 'led' && h.by === p.id); if (mine) return { p: this.exit.p, r: this.exit.r * .5, must: true }; const h = this.host.filter(h => h.state === 'held'); if (h.length) { const c = this.m.players.get(h[p.id % h.length].id); if (c?.mover) return { p: c.s, r: 1.4, use: true, must: near(c.s, p.s, 7) }; /* fight on the way in, hurry only at the end */ } return { p: this.exit.p, r: 6 }; } const h = this.host.filter(h => h.state === 'held' || h.state === 'led'), c = h.length && this.m.players.get(h[p.id % h.length].id); if (p.id % 4 < 2 && this.m.map.zones.guard) return { p: P(this.m.map.zones.guard.p), r: this.m.map.zones.guard.r }; return { p: c?.mover ? c.s : this.exit.p, r: 8 }; }
  hud() { return { ...super.hud(), atk: this.atk, phase: this.phase, round: this.round, buyT: this.phase === 'buy' ? Math.max(0, +this.buyT.toFixed(1)) : 0, host: this.host.map(h => ({ id: h.id, state: h.state })) }; }
}
export const makeMode = (m, id) => new ({ hardpoint: Hardpoint, dom: Domination, kc: KillConfirmed, bomb: Bomb, hostage: Hostage }[id] ?? Base)(m, id);
