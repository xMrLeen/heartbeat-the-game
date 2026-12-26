import { Mover, STAND, CROUCH, PRONE } from './movement.js'; import { Gun, WEAPONS } from './weapons.js'; import { Body, BANDAGE_TIME, KIT_TIME } from './body.js'; import { clamp, dirFrom, rng, v } from './math.js'; import { applyGun } from './net.js';
export const NADES = { frag: { name: 'Frag grenade', fuse: 4.0, count: 2 }, flash: { name: 'Flashbang', fuse: 1.7, count: 2 }, smoke: { name: 'Smoke grenade', fuse: 1.5, count: 1 } }, NADE_KEYS = Object.keys(NADES);
const PIN = .5, THROW = .22; // seconds: pulling the pin, arm movement until the grenade leaves the hand
/** One fighter: movement, weapons, wounds and actions. People and bots are the same class; only the source of `cmd` differs. */
export class Player {
  constructor(id, o, phys, rand) { Object.assign(this, { id, phys, rand, name: o.name ?? 'Player ' + id, bot: !!o.bot, team: o.team ?? 0, loadout: { primary: 'akm', side: 'pistol', ...o.loadout } }); this.body = new Body(); this.mover = null; this.alive = false; this.kills = this.deaths = this.score = 0; this.hist = []; this.respawn = 0; this.lastCmd = {}; this.view = { yaw: 0, pitch: 0 }; }
  get s() { return this.mover?.s; }
  get gun() { return this.guns[this.slot]; }
  get def() { return this.gun?.def ?? WEAPONS.knife; }
  spawn(p, yaw) {
    if (this.mover) this.mover.dispose(); this.mover = new Mover(this.phys, p, yaw); this.body.reset(); const r = this.dice = rng(this.id * 977 + (this.spawns = (this.spawns ?? 0) + 1) * 131); this.guns = [this.loadout.primary ? new Gun(this.loadout.primary, r) : null, new Gun(this.loadout.side, r), null]; // own dice per life: client and server see the same fumbles
    this.slot = this.guns[0] ? 0 : 1; this.last = this.guns[0] ? 1 : 2; this.swap = null; this.nades = Object.fromEntries(NADE_KEYS.map(k => [k, this.loadout.nades?.[k] ?? NADES[k].count])); this.nade = NADE_KEYS.find(k => this.nades[k] > 0) ?? 'frag'; this.throwing = null; this.dressing = null; this.melee = null;
    this.alive = true; this.spawnT = 0; this.view = { yaw, pitch: 0 }; this.hist.length = 0; this.stance = STAND; this.calm = 0; this.ads = false; this.calmK = (this.id * 7) % 20; this.using = null;
  }
  /** Puts a gun into slot i and brings it up. state: see packGun. */
  take(i, id, state) { const g = this.guns[i] = new Gun(id, this.dice); if (state) applyGun(g, state); if (this.slot !== i) this.last = this.slot; this.slot = i; const half = .16 + g.def.weight * .12; this.swap = { t: half, to: i, half, done: true }; this.dressing = null; }
  remove() { this.mover?.dispose(); this.mover = null; }
  /** Light weapons make fast legs. */
  get pace() { return clamp(1.08 - this.def.weight * .13, .88, 1.08); }
  /** Inaccuracy from moving and jumping, in radians. Standing still or crouching is precise. */
  get unsteady() { const s = this.s, k = clamp((s.speed - .9) / 2.6, 0, 1), w = .6 + this.def.weight * .4; return ((k * k * .020 + (s.grounded ? 0 : .05)) * (this.ads ? .6 : 1) + (this.ads ? 0 : [.0035, .0022, .0014][s.stance])) * w; }
  /** Hands are free for shooting. */
  get ready() { return !this.swap && !this.throwing && !this.dressing && !this.melee && !this.using; }
  /** What the renderer and the hit test need. */
  poseState() { const s = this.mover.s; return { x: s.x, y: s.y, z: s.z, vx: s.vx, vz: s.vz, yaw: s.yaw, pitch: this.view.pitch, eye: s.eye, lean: s.lean, speed: s.speed, dist: s.dist, sprinting: s.sprinting, grounded: s.grounded, gait: this.body.limits().gait, kind: this.def.kind, low: this.swap || this.throwing || this.dressing ? .6 : 0, act: !!(this.gun?.act || this.dressing), t: this.spawnT }; }
  eye() { return this.mover.eye(); }
  /** cmd: { x, z, yaw, pitch, lean, sprint, jump, slow, stance, fire, ads, reload, check, topup, mode, slot, nade, nadeType, bandage, blocked, aim } */
  step(cmd, dt) {
    const ev = [], B = this.body; this.spawnT += dt; this.lastCmd = cmd; this.view.yaw = cmd.yaw; this.view.pitch = clamp(cmd.pitch, -1.45, 1.45);
    if ((this.calmK = (this.calmK + 1) % 20) === 0) this.calm = this._cover(); if (B.update(dt, this.calm)) { ev.push({ type: 'bled' }); return ev; }
    const lim = B.limits(), armed = this.ready, st = lim.crawl ? PRONE : cmd.stance; if (this.dressing || this.throwing || this.using) lim.noSprint = true; if (this.dressing) lim.maxSpeed = Math.min(lim.maxSpeed ?? 9, 1.1); if (this.using) lim.maxSpeed = .01; if (lim.crawl) lim.noStand = true; lim.pace = this.pace;
    const busy = this.gun?.busy; this.mover.step({ ...cmd, stance: st, sprint: cmd.sprint && !cmd.ads && !cmd.fire && !busy && !this.dressing, slow: cmd.slow || cmd.ads }, dt, lim); this.ads = !!cmd.ads && armed && !this.s.sprinting;
    const s = this.s; if (s.land > 5.4) { const d = (s.land - 5) * 13; B.wound(this.rand() < .5 ? 'legL' : 'legR', d, .25); if (s.land > 7.5) B.wound('footL', d * .6, .2); ev.push({ type: 'fallhurt' }); if (B.hp <= 0) { ev.push({ type: 'fell' }); return ev; } }
    // switching weapons
    if (cmd.slot !== undefined && cmd.slot !== null && !this.swap && !this.throwing) { const n = cmd.slot === -1 ? this.last : cmd.slot; if (n !== this.slot && n >= 0 && n <= 2 && (n !== 0 || this.guns[0])) { this.gun?.cancel(); this.dressing = null; this.swap = { t: 0, to: n, half: .16 + this.def.weight * .12, done: false }; ev.push({ type: 'swap', to: n }); } }
    if (this.swap) { const w = this.swap; w.t += dt * B.hands; if (!w.done && w.t >= w.half) { w.done = true; this.last = this.slot; this.slot = w.to; } if (w.t >= w.half + this.def.draw) this.swap = null; }
    // grenades: hold to pull the pin and cook, release to throw
    if (cmd.nadeType && NADES[cmd.nadeType]) this.nade = cmd.nadeType; if (cmd.nade && !this.throwing && !this.swap && !this.dressing && !this.melee && this.nades[this.nade] > 0) { this.gun?.cancel(); this.throwing = { t: 0, type: this.nade, cook: 0, out: false }; ev.push({ type: 'pinstart' }); }
    if (this.throwing) { const T = this.throwing; T.t += dt * B.hands; if (!T.pin && T.t >= PIN) { T.pin = true; ev.push({ type: 'pin' }); }
      if (T.pin && !T.out) { if (T.type === 'frag') T.cook += dt; if (!cmd.nade && T.rel === undefined) T.rel = 0; if (T.cook >= NADES.frag.fuse - .02) { T.out = true; T.end = 0; this.nades[T.type]--; ev.push({ type: 'throw', nade: T.type, fuse: .01, speed: 0 }); } }
      if (T.rel !== undefined && !T.out) { T.rel += dt; if (T.rel >= THROW) { T.out = true; T.end = 0; this.nades[T.type]--; ev.push({ type: 'throw', nade: T.type, fuse: Math.max(.05, NADES[T.type].fuse - T.cook), speed: (cmd.slow || cmd.ads ? 7 : 14.5) * (B.arms() ? .8 : 1) }); } }
      if (T.out && (T.end += dt) > .35) { this.throwing = null; if (!this.nades[this.nade]) this.nade = NADE_KEYS.find(k => this.nades[k] > 0) ?? 'frag'; } }
    // bandaging: slow, and the weapon is down
    if (cmd.bandage && !this.dressing && armed && !busy && B.worst() && B.bandages > 0) { this.dressing = { t: 0, zone: B.worst(), need: BANDAGE_TIME }; ev.push({ type: 'dress', zone: this.dressing.zone }); } else if (cmd.bandage && !this.dressing && armed && !busy && B.canHeal) { this.dressing = { t: 0, zone: 'torso', kit: true, need: KIT_TIME }; ev.push({ type: 'dress', zone: 'kit' }); } if (this.dressing) { if (cmd.fire || cmd.sprint) { this.dressing = null; ev.push({ type: 'dressstop' }); } else if ((this.dressing.t += dt * B.hands) >= this.dressing.need) { const z = this.dressing.kit ? (B.heal(), 'kit') : B.bandage(); this.dressing = null; ev.push({ type: 'dressed', zone: z }); } }
    // weapon
    const can = this.ready; if (this.slot === 2) { if (this.melee) { const m = this.melee, S = WEAPONS.knife.swing; m.t += dt; if (!m.hit && m.t >= S.hit) { m.hit = true; ev.push({ type: 'stab' }); } if (m.t >= S.time) this.melee = null; } else if (can && cmd.fire && !this.heldK) { this.melee = { t: 0, n: (this.swings = (this.swings ?? 0) + 1) }; ev.push({ type: 'swing' }); } this.heldK = cmd.fire; }
    else for (const e of this.gun.update(dt, { fire: can && cmd.fire, reload: can && cmd.reload, check: can && cmd.check, topup: can && cmd.topup, mode: can && cmd.mode, blocked: cmd.blocked || s.sprinting }, B.hands, B.fumble)) ev.push(e);
    return ev;
  }
  /** 0..1: how well walls and objects around the player protect. */
  _cover() { const s = this.s, o = { x: s.x, y: s.y + .75, z: s.z }; let n = 0; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; if (this.phys.ray(o, { x: Math.cos(a), y: 0, z: Math.sin(a) }, 1.25)) n++; } return clamp(n / 3 + (s.stance ? .35 : 0) - (n ? 0 : .35), 0, 1); }
  /** Direction and origin of a shot. The client reports where its barrel points; the server only believes plausible values. */
  aim(lag) { const c = this.lastCmd, e = this.eye(), f = dirFrom(this.view.yaw, this.view.pitch), a = c.aim; if (a && [a.o.x, a.o.y, a.o.z, a.d.x, a.d.y, a.d.z].every(Number.isFinite) && v.len(v.sub(a.o, e)) < (lag ? 2 : 1.4)) { const d = v.norm(a.d); if (v.dot(d, f) > .93) return { o: a.o, d }; } return { o: v.mad(e, f, .35), d: f }; }
}
export { STAND, CROUCH, PRONE };
