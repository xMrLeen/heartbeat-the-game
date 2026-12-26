import { Physics, GROUP } from './physics.js'; import { Bullets, zeroAngle } from './ballistics.js'; import { Player, NADES } from './player.js'; import { Doors } from './doors.js'; import { Nav } from './nav.js'; import { Bot } from './bots.js'; import { makeMode, MODES } from './modes.js'; import { rayBody, worldPose, VITALS } from './pose.js'; import { PRIMARIES, SIDEARMS, WEAPONS } from './weapons.js'; import { clamp, dirFrom, rng, v } from './math.js'; import { MONEY, freshKit, holdStill, purchase } from './shop.js'; import { packGun, nearDrop } from './net.js';
export const TICK = 1 / 60;
const NAMES = ['Brandt', 'Kowalski', 'Moreau', 'Ilves', 'Hansen', 'Novak', 'Reyes', 'Sato', 'Okafor', 'Lindqvist', 'Marek', 'Dietz', 'Costa', 'Varga', 'Petrov', 'Quinn'];
/** The authoritative game. Runs in the browser when playing alone and in Node for a LAN game; it knows nothing about graphics. */
export class Match {
  constructor(o) {
    this.o = { mode: 'tdm', level: 'normal', size: 8, seed: 1, ...o }; this.map = o.map; this.phys = o.phys ?? new Physics(o.map); this.rand = rng(this.o.seed); this.nav = this.o.nav ?? new Nav(this.phys, this.map.bounds); this.doors = new Doors(this.phys, this.map.doors);
    this.players = new Map(); this.nextId = 1; this.events = []; this.t = 0; this.tick = 0; this.teams = [0, 0]; this.nades = []; this.smokes = []; this.nadeId = 0; this.drops = []; this.dropId = 0; this.over = null; this.budget = 1; this.bullets = new Bullets(this.phys, this.o.seed + 5, (b, d, max) => this._actors(b, d, max));
    this.mode = makeMode(this, this.o.mode); this.started = false;
  }
  emit(e) { this.events.push(e); } take() { const e = this.events; this.events = []; return e; }
  hostile(a, b) { return a !== b && a.team !== 2 && b.team !== 2 && (!MODES[this.o.mode].teams || a.team !== b.team); }
  // ---- people
  add(o = {}) { const team = o.team ?? (MODES[this.o.mode].teams ? (this._count(0) <= this._count(1) ? 0 : 1) : 0), p = new Player(this.nextId++, { ...o, team }, this.phys, this.rand); this.players.set(p.id, p); if (o.bot) p.brain = new Bot(p, this.o.level, this.rand); if (this.started) { if (this.mode.canRespawn()) this.spawn(p); else if (this.mode.phase === 'buy') { this.spawn(p); this.mode.shop = true; } else p.respawn = 1e9; } return p; }
  _count(t) { let n = 0; for (const p of this.players.values()) if (p.team === t) n++; return n; }
  /** Keeps the match at the chosen size: bots leave when people join. */
  fill() { const real = [...this.players.values()].filter(p => p.team !== 2), want = this.o.size; for (let n = real.length; n < want; n++) { const w = this.rand(), used = new Set([...this.players.values()].map(p => p.name)); this.add({ bot: true, name: NAMES.find(x => !used.has(x)) ?? 'Bot ' + n, loadout: { primary: w < .55 ? 'akm' : w < .85 ? 'smg' : 'sniper', side: this.rand() < .8 ? 'pistol' : 'deagle' } }); } if (real.length > want) { const c = [this._count(0), this._count(1)], b = real.filter(p => p.bot).sort((a, q) => c[q.team] - c[a.team])[0]; if (b) this.remove(b.id); } }
  remove(id) { const p = this.players.get(id); if (!p) return; p.alive = false; p.remove(); this.players.delete(id); this.emit({ type: 'left', id }); }
  addCivilian(q, i) { const p = new Player(this.nextId++, { name: 'Hostage ' + (i + 1), bot: true, team: 2 }, this.phys, this.rand); p.civil = true; this.players.set(p.id, p); p.spawn(q.p, q.yaw ?? 0); this.emit({ type: 'spawn', id: p.id }); return p; }
  removeActor(p) { p.alive = false; p.remove(); this.players.delete(p.id); this.emit({ type: 'left', id: p.id }); }
  removeCivilians() { for (const p of [...this.players.values()]) if (p.civil) this.removeActor(p); }
  start() { this.fill(); this.started = true; this.mode.start(); this.respawnAll(); }
  respawnAll() { this.drops = []; this.nades = []; this.smokes = []; this.bullets.list = []; this.emit({ type: 'reset' }); for (const p of this.players.values()) if (!p.civil) this.spawn(p); }
  /** Buying phase: id of an article, or 'ready'. */
  buy(id, what) {
    const p = this.players.get(id); if (!p?.alive || this.mode.phase !== 'buy') return false; if (what === 'ready') { p.ready_ = true; return true; }
    const r = purchase(p.kit, p.paid, p.money, what); if (!r) return false; p.money -= r.cost; p.kit = r.kit; p.paid = r.paid; p.loadout = { ...r.kit }; const s = p.s; p.spawn([s.x, s.y, s.z], p.view.yaw); this.emit({ type: 'bought', id, what }); return true;
  }
  pay(p, n) { if (this.mode.def.rounds && p) p.money = clamp((p.money ?? MONEY.start) + n, 0, MONEY.max); }
  spawn(p) { if (this.mode.def.rounds) { p.money ??= MONEY.start; p.kit ??= freshKit(); p.paid = {}; p.ready_ = false; p.wish ??= p.loadout; p.loadout = { ...p.kit }; } const q = this._spot(p); p.spawn([q.x, q.y + .03, q.z], q.yaw); p.brain?.reset(); this.emit({ type: 'spawn', id: p.id }); }
  /** Rounds: fixed team areas. Otherwise the safest of several spots: far from enemies and out of their sight. */
  _spot(p) {
    const Z = this.map.zones, R = this.rand; if (this.mode.def.rounds) { const side = p.team === this.mode.atk ? 'atk' : 'def', a = Z.spawn[this.o.mode][side], n = this._idx = ((this._idx ?? 0) + 1) % 16, an = n * 2.4, r = .6 + (n % 5) * .55, k = this.nav.nearest({ x: a.p[0] + Math.cos(an) * r, y: a.p[1], z: a.p[2] + Math.sin(an) * r }); return { ...this.nav.pos(k), yaw: a.yaw }; }
    let best = null, bs = -1e9; const foes = [...this.players.values()].filter(q => q.alive && this.hostile(p, q)), pals = MODES[this.o.mode].teams ? [...this.players.values()].filter(q => q.alive && q.team === p.team && q !== p) : [];
    for (let i = 0; i < 22; i++) { const q = this.nav.pos(this.nav.random(R)); let sc = R() * 6; if (this.t < 2 && MODES[this.o.mode].teams) sc -= Math.hypot(q.x - Z.team[p.team].p[0], q.z - Z.team[p.team].p[2]) * 1.5; for (const f of foes) { const d = Math.hypot(f.s.x - q.x, f.s.z - q.z); if (d < 24) sc -= (24 - d) * 2; if (d < 60 && !this.phys.blocked(f.eye(), { x: q.x, y: q.y + 1.5, z: q.z }, GROUP.worldQuery)) sc -= 26; } for (const a of pals) { const d = Math.hypot(a.s.x - q.x, a.s.z - q.z); if (d < 16 && d > 2) sc += 3; } if (sc > bs) { bs = sc; best = q; } }
    const c = this.map.bounds, yaw = Math.atan2(-((c.x0 + c.x1) / 2 - best.x), -((c.z0 + c.z1) / 2 - best.z)); return { ...best, yaw };
  }
  input(id, cmd) { const p = this.players.get(id); if (p) p.cmd = cmd; }
  // ---- one tick
  step() {
    const dt = TICK; this.tick++; this.t += dt; this.budget = 1; if (this.over) { if ((this.over.t -= dt) <= 0) this.restart(); } else if (this.mode.phase !== 'end' && this.mode.phase !== 'buy') this.mode.time -= dt; this.doors.step(dt);
    for (const p of [...this.players.values()]) {
      if (!p.alive) { if (p.team !== 2 && this.mode.canRespawn() && (p.respawn -= dt) <= 0 && !this.over) this.spawn(p); continue; }
      const buy = this.mode.phase === 'buy'; let cmd = p.civil ? this._follow(p) : p.brain ? (buy ? { x: 0, z: 0, yaw: p.view.yaw, pitch: 0 } : p.brain.think(this, dt)) : p.cmd ?? { x: 0, z: 0, yaw: p.view.yaw, pitch: p.view.pitch }; if (this.over) Object.assign(cmd, { fire: false, nade: false }); if (buy) cmd = holdStill(cmd); const before = p.s.dist; for (const e of p.step(cmd, dt)) { this._player(p, e); if (!p.alive) break; } if (!p.alive) continue;
      if (cmd.useHit && !p.using) { const D = this.doors.near(p.s), W = p.civil || this.mode.wants?.(p) ? null : this.dropNear(p); if (W && (!D || W.d < 1)) this.pickUp(p, W.drop); else if (D) { this.doors.toggle(D, p.s); this.emit({ type: 'door', i: D.i, target: D.target, p: this.doors.at(D, 22) }); } }
      if (p.s.dist - before > .03 && Math.floor(p.s.dist / 1.1) !== Math.floor(before / 1.1) && !cmd.slow) this.noise(p.s, p.s.sprinting ? .42 : .2, p); p.hist.push(p.poseState()); if (p.hist.length > 40) p.hist.shift();
    }
    this.phys.world.step(); this.bullets.step(dt, h => this._hit(h)); this._close(); this._nades(dt); if (this.drops.length) { for (const d of this.drops) d.t += dt; if (!this.mode.def.rounds) this.drops = this.drops.filter(d => d.t < 60); } this.mode.tick(dt); this._end();
  }
  noise(q, loud, by) { for (const b of this.players.values()) if (b.brain && b.alive && b !== by) b.brain.hear(q, loud, !by || this.hostile(b, by)); }
  smoky(a, b) { const d = v.sub(b, a), l = v.len(d) || 1; for (const s of this.smokes) { const r = s.r * .82; if (r < .8) continue; const m = v.sub(s.p, a), t = clamp(v.dot(m, d) / l / l, 0, 1); if (v.len(v.sub(m, v.mul(d, t))) < r) return true; } return false; }
  friendNear(p, q, r) { for (const o of this.players.values()) if (o.alive && !this.hostile(p, o) && Math.hypot(o.s.x - q.x, o.s.z - q.z) < r) return true; return false; }
  _player(p, e) {
    switch (e.type) {
      case 'fire': { const d = p.def, a = p.aim(p.lag), right = v.norm({ x: Math.cos(p.view.yaw), y: 0, z: -Math.sin(p.view.yaw) }), up = { x: 0, y: 1, z: 0 }, sp = d.spread + p.unsteady + (d.hipSpread && !p.ads ? d.hipSpread : 0), za = zeroAngle(d), dir = v.norm(v.add(a.d, v.add(v.mul(up, Math.tan(za) + (this.rand() - .5) * 2 * sp), v.mul(right, (this.rand() - .5) * 2 * sp)))); const eye = p.eye(), to = v.sub(a.o, eye), l = v.len(to), o = l > .02 && this.phys.ray(eye, v.mul(to, 1 / l), l) ? eye : a.o; this.bullets.spawn(o, dir, d, p.id, undefined, p.lag ?? 0); this.bullets.list.at(-1).shooter = p; p.brain?.fired(this.t); this.noise(o, 1, p); this.emit({ type: 'fire', id: p.id, w: p.gun.id, o, d: dir, n: e.n, last: e.last });
        for (const q of this.players.values()) if (q.alive && q !== p) { const D = v.len(v.sub(q.s, p.s)); if (D < 30) q.body.scare(.007 * (1 - D / 30)); else continue; } p.body.scare(.004); break; }
      case 'throw': { const f = dirFrom(p.view.yaw, p.view.pitch + .12), o = v.mad(p.eye(), f, .35), s = p.s; this.nades.push({ id: ++this.nadeId, type: e.nade, by: p.id, p: o, v: { x: f.x * e.speed + s.vx * .6, y: f.y * e.speed, z: f.z * e.speed + s.vz * .6 }, t: e.fuse, rest: false }); this.emit({ type: 'throw', id: p.id, nade: e.nade, nid: this.nadeId, p: o, v: this.nades.at(-1).v }); break; }
      case 'stab': { const f = dirFrom(p.view.yaw, p.view.pitch), o = p.eye(); let best = null; for (const q of this.players.values()) { if (q === p || !q.alive) continue; for (const a of [0, .12, -.12, .24, -.24]) { const h = rayBody(q.poseState(), o, dirFrom(p.view.yaw + a, p.view.pitch), WEAPONS.knife.swing.range); if (h && (!best || h.t < best.t)) best = { ...h, q }; } } if (best) { this.emit({ type: 'impact', kind: 'flesh', s: 'flesh', p: best.point, n: v.mul(f, -1), d: f, e: 900 }); this._damage(best.q, best.zone === 'head' || best.zone === 'torso' ? 'torso' : best.zone, best.zone === 'head' || best.zone === 'torso' ? 3600 : 1500, p, 'knife', f, best.point); } else { const h = this.phys.ray(o, f, WEAPONS.knife.swing.range, GROUP.bulletQuery); if (h) { if (h.info.door !== undefined) this._door(h.info.door, h.info.cell, 1700, h.point); this.emit({ type: 'impact', kind: 'stop', s: h.info.surface, p: h.point, n: h.normal, d: f, e: 300 }); } } this.emit({ type: 'act', id: p.id, act: 'stab' }); break; }
      case 'bled': case 'fell': this.kill(p, p.lastHit && this.t - p.lastHit.t < 25 ? this.players.get(p.lastHit.by) : null, e.type === 'bled' ? 'bleeding' : 'fall'); break;
      default: this.emit({ type: 'act', id: p.id, act: e.type, text: e.text, empty: e.empty, zone: e.zone, to: e.to });
    }
  }
  _actors(b, d, max) { let best = null; for (const p of this.players.values()) { if (!p.alive || b.done?.includes(p) || (p.id === b.owner && b.dist < 3 && !b.hits)) continue; const s = b.lag && p.hist.length ? p.hist[Math.max(0, p.hist.length - 1 - b.lag)] : p.poseState(), h = rayBody(s, b.p, d, best ? best.t : max); if (h) best = { ...h, player: p }; } return best; }
  _hit(h) {
    if (h.kind === 'flesh') { this.emit({ type: 'impact', kind: 'flesh', s: 'flesh', p: h.point, n: h.normal, d: h.dir, e: h.energy, id: h.player.id }); this._damage(h.player, h.zone, h.energy, h.bullet.shooter, h.bullet.def.name, h.dir, h.point); return; }
    if (h.info.door !== undefined && h.kind !== 'exit') this._door(h.info.door, h.info.cell, h.energy, h.point, h.dir); this.onImpact?.(h); this.emit({ type: 'impact', kind: h.kind, s: h.info.surface, p: h.point, n: { x: h.normal.x, y: h.normal.y, z: h.normal.z }, d: h.dir, e: h.energy, target: h.info.target, by: h.bullet.owner, ...(h.info.door !== undefined && this._onDoor(h)) });
  }
  /** Where on the door the round hit, so that the hole can swing with it. */
  _onDoor(h) { const D = this.doors.list[h.info.door]; return { door: D.i, cell: h.info.cell, lp: this.doors.local(D, h.point), ln: this.doors.local(D, h.normal, true) }; }
  _door(i, cell, energy, p, d) { const out = this.doors.shot(i, cell, energy); if (out.length) this.emit({ type: 'break', i, cells: out, p, d }); }
  _damage(q, zone, energy, by, weapon, dir, point) {
    if (!q.alive || this.over) return; if (by && by !== q && !this.hostile(by, q) && !q.civil) return; if (q.spawnT < 1.2 && by !== q && !this.mode.def.rounds) return; const dmg = q.body.hit(zone, energy, this.rand); q.lastHit = { by: by?.id, t: this.t }; if (q.gun?.act && (zone === 'armL' || zone === 'armR')) q.body.scare(.2); if (q.dressing?.kit) q.dressing = null; q.brain?.hurt(by?.s); this.emit({ type: 'hurt', id: q.id, by: by?.id, zone, dmg: Math.round(dmg), d: dir, p: point }); if (q.body.hp <= 0) this.kill(q, by, weapon, zone, dir);
  }
  kill(q, by, weapon, zone, dir) { if (!q.alive) return; q.alive = false; q.body.hp = 0; q.killer = by ?? null; q.deaths++; q.respawn = this.mode.def.respawn ?? 1e9; q.using = null; if (by && by !== q && this.hostile(by, q)) { by.kills++; by.score += 100; this.pay(by, MONEY.kill); } this.emit({ type: 'kill', id: q.id, by: by?.id, weapon, zone, d: dir, pose: q.poseState() }); if (!q.civil) { const g = q.guns[0] ?? q.guns[1]; if (g) this.drop(q, g); this.mode.onKill(q, by); } }
  /** A weapon falls to the ground with everything that is still in it. */
  drop(p, gun) {
    gun.cancel(); const s = p.s, f = dirFrom(s.yaw, 0), o = { x: s.x, y: s.y + .7, z: s.z }, free = this.phys.ray(o, f, .75, GROUP.worldQuery)?.t ?? .75, at = v.mad(o, f, Math.max(0, Math.min(.5, free - .2))), g = this.phys.ray(at, { x: 0, y: -1, z: 0 }, 5, GROUP.worldQuery);
    this.drops.push({ id: ++this.dropId, gun: gun.id, g: packGun(gun), p: { x: at.x, y: g ? g.point.y : s.y, z: at.z }, yaw: s.yaw + 1.1 + this.rand() * .8, t: 0 }); if (this.drops.length > 18) this.drops.shift();
  }
  /** Closest weapon on the ground within reach. */
  dropNear(p) { return nearDrop(this.drops, p.s); }
  /** Takes a weapon and leaves the own one of that kind there. From the same model only the magazines are taken. */
  pickUp(p, drop) {
    if (!p.ready) return; const i = WEAPONS[drop.gun].slot, own = p.guns[i]; this.drops = this.drops.filter(d => d !== drop); let took = 0;
    if (own?.id === drop.gun) { own.cancel(); const all = [drop.g.m, ...drop.g.p].filter(n => n > 0), room = own.def.mags + 1 - own.pouch.filter(m => m.n > 0).length; own.pouch = own.pouch.filter(m => m.n > 0); for (const n of all.sort((a, b) => b - a).slice(0, Math.max(0, room))) { own.pouch.push({ n }); took++; } own.loose = Math.min(own.def.loose * 2, own.loose + drop.g.l); this.emit({ type: 'pickup', id: p.id, gun: drop.gun, took }); return; }
    if (own) this.drop(p, own); p.take(i, drop.gun, drop.g); this.emit({ type: 'pickup', id: p.id, gun: drop.gun });
  }
  /** Rounds that pass close by are frightening. */
  _close() { for (const b of this.bullets.list) { const a = b.last ?? b.from, seg = v.sub(b.p, a), l = v.len(seg); b.last = { ...b.p }; if (l < .01) continue; for (const p of this.players.values()) { if (!p.alive || p.id === b.owner || b.near?.includes(p.id)) continue; const e = p.eye(), t = clamp(v.dot(v.sub(e, a), seg) / l / l, 0, 1), d = v.len(v.sub(e, v.mad(a, seg, t))); if (d < 2.6 && t > 0 && t < 1) { (b.near ??= []).push(p.id); p.body.scare(.055 * (1.15 - d / 2.6)); this.emit({ type: 'crack', id: p.id, p: v.mad(a, seg, t), speed: v.len(b.v) }); } } } }
  _nades(dt) {
    for (const g of this.nades) { g.t -= dt; if (!g.rest) { g.v.y -= 9.81 * dt; let left = v.len(g.v) * dt; for (let i = 0; i < 3 && left > 1e-4; i++) { const sp = v.len(g.v), d = v.mul(g.v, 1 / sp), h = this.phys.ray(g.p, d, left + .035, GROUP.bulletQuery); if (!h || h.t < 1e-5) { g.p = v.mad(g.p, d, left); break; } g.p = v.mad(g.p, d, Math.max(0, h.t - .035)); left -= h.t; const n = h.normal, vn = v.dot(g.v, n); if (vn < 0) { g.v = v.mul(v.mad(g.v, n, -vn * 1.38), vn < -.8 ? .62 : .86); if (vn < -.9) this.emit({ type: 'bounce', nid: g.id, p: g.p, s: h.info?.surface, k: clamp(-vn / 7, .1, 1) }); } if (n.y > .7 && v.len(g.v) < .45) { g.rest = true; break; } } }
      if (g.t <= 0) { g.dead = true; const by = this.players.get(g.by); if (g.type === 'frag') this.explode({ x: g.p.x, y: g.p.y + .08, z: g.p.z }, by); else if (g.type === 'flash') this._flash(g.p, by); else { this.smokes.push({ id: g.id, p: { x: g.p.x, y: g.p.y + 1.1, z: g.p.z }, r: .2, t: 0 }); this.emit({ type: 'smoke', p: g.p, nid: g.id }); } } }
    this.nades = this.nades.filter(g => !g.dead); for (const s of this.smokes) { s.t += dt; s.r = 4.6 * (1 - Math.exp(-s.t * .9)) * clamp((20 - s.t) / 4, 0, 1); } this.smokes = this.smokes.filter(s => s.t < 20);
  }
  explode(p, by, power = 1) {
    this.emit({ type: 'explode', p, power }); this.noise(p, 1.4, by); const broken = this.doors.blast(p, power); for (const b of broken) this.emit({ type: 'break', ...b, p, blast: true });
    for (const q of [...this.players.values()]) { if (!q.alive) continue; const J = worldPose(q.poseState()), d0 = v.len(v.sub(J.chest, p)); if (d0 > 26 * power) continue; q.body.scare(.62 * (1 - d0 / (26 * power))); if (d0 < 10 * power) q.body.deaf = Math.max(q.body.deaf, 3.5 * (1 - d0 / (10 * power))); if (d0 > 14 * power || (by && by !== q && !this.hostile(by, q) && !q.civil)) continue;
      const seen = VITALS.filter(([, j]) => !this.phys.blocked(p, J[j], GROUP.worldQuery)); if (!seen.length) continue; const ex = seen.length / VITALS.length, blast = 270 * power * power / (1 + (d0 / (2.5 * power)) ** 2.6) * (.35 + .65 * ex); if (blast < 3) continue; const n = clamp(Math.round(blast / 26), 1, 4), dir = v.norm(v.sub(J.chest, p)); q.lastHit = { by: by?.id, t: this.t }; for (let i = 0; i < n; i++) { const [z] = seen[Math.floor(this.rand() * seen.length)]; q.body.wound(z, blast / n, .5 + this.rand() * .5); } this.emit({ type: 'hurt', id: q.id, by: by?.id, zone: seen[0][0], dmg: Math.round(blast), d: dir, p: J.chest, blast: true }); q.brain?.hurt(p); if (q.body.hp <= 0) this.kill(q, by, 'explosion', 'torso', v.mul(dir, 2.4)); }
  }
  _flash(p, by) { this.emit({ type: 'flash', p }); this.noise(p, 1.2, by); for (const q of this.players.values()) { if (!q.alive) continue; const e = q.eye(), to = v.sub(p, e), d = v.len(to); if (d > 24 || this.phys.blocked(e, { x: p.x, y: p.y + .12, z: p.z }, GROUP.worldQuery) || this.smoky(e, p)) { if (d < 7) q.body.deaf = Math.max(q.body.deaf, 1.5); continue; } const c = v.dot(v.mul(to, 1 / d), dirFrom(q.view.yaw, q.view.pitch)), k = clamp(1.15 - d / 24, 0, 1) * (c > .55 ? 1 : c > -.1 ? .55 : .18); q.body.blind = Math.max(q.body.blind, 4.6 * k); q.body.deaf = Math.max(q.body.deaf, 4 * clamp(1.1 - d / 16, 0, 1)); q.body.scare(.35 * k); this.emit({ type: 'blind', id: q.id, k }); } }
  /** Hostages stay put until freed, then follow their rescuer. */
  _follow(c) { const h = this.mode.host?.find(h => h.id === c.id), cmd = { x: 0, z: 0, yaw: c.view.yaw, pitch: 0, stance: h?.state === 'led' ? 0 : 1 }, l = h?.state === 'led' && this.players.get(h.by); if (!l?.alive) return cmd; const d = Math.hypot(l.s.x - c.s.x, l.s.z - c.s.z); if (d < 1.8 && Math.abs(l.s.y - c.s.y) < 1) return cmd; c.pt = (c.pt ?? 0) - TICK; if ((!c.path || c.pt < 0) && this.budget > 0) { this.budget--; c.pt = .8; c.path = this.nav.path(c.s, l.s, this.rand); } while (c.path?.length > 1 && Math.hypot(c.path[0].x - c.s.x, c.path[0].z - c.s.z) < .5) c.path.shift(); const w = c.path?.[0]; if (w) { cmd.yaw = Math.atan2(-(w.x - c.s.x), -(w.z - c.s.z)); cmd.z = 1; cmd.sprint = d > 5; const D = c.s.speed < .3 && this.doors.near(c.s, 1.4); if (D && Math.abs(D.target) < .3) cmd.useHit = true; } return cmd; }
  _end() { if (this.over) return; const M = this.mode, D = M.def; if (D.teams) { const w = this.teams.findIndex(s => s >= (this.o.limit ?? D.limit)); if (w >= 0 && (!D.rounds || M.phase === 'end')) this._finish(w); else if (!D.rounds && M.time <= 0) this._finish(this.teams[0] === this.teams[1] ? -1 : this.teams[0] > this.teams[1] ? 0 : 1); } else { const l = [...this.players.values()].sort((a, b) => b.kills - a.kills); if (l[0] && (l[0].kills >= (this.o.limit ?? D.limit) || M.time <= 0)) this._finish(l[0].id); } }
  _finish(w) { this.over = { winner: w, t: 12 }; this.emit({ type: 'over', winner: w, teams: !!this.mode.def.teams }); }
  restart() { this.over = null; this.teams = [0, 0]; for (const p of this.players.values()) p.kills = p.deaths = p.score = 0; this.mode = makeMode(this, this.o.mode); this.t = 0; this.doors.reset(); this.emit({ type: 'newmatch' }); this.mode.start(); this.respawnAll(); }
  dispose() { this.phys.world.free(); }
}
export { NADES, PRIMARIES, SIDEARMS };
