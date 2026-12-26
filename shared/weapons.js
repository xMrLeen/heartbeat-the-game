/** Weapon data. Real-world figures where they exist (AKM: 7.62x39, 7.9 g, 715 m/s, 600 rpm).
 *  Times are seconds. `reload` in/out/end = tactical swap, rack/rackEnd = extra steps when the gun ran dry. */
export const WEAPONS = {
  akm: {
    name: 'AKM', slot: 0, kind: 'rifle', caliber: '7.62×39', mass: .0079, speed: 715, drag: .00088, diameter: 7.9, rpm: 600, modes: ['auto', 'semi'], mag: 30, mags: 4, loose: 30, holdOpen: false, zero: 50,
    sight: .0506, // height of the sight line above the bore
    spread: .0008, recoil: { pitch: .0125, yaw: .0055, rise: .55, back: .034, roll: .05, first: 1.25 },
    reload: { out: .62, in: 1.72, end: 2.45, rack: 2.75, rackEnd: 3.35 }, check: { out: .55, in: 1.95, end: 2.55 }, topup: { out: .6, per: .5, in: .55, end: 1.1 }, rackTime: .75,
    sound: { near: 'ak_near', far: 'ak_far', gain: 1 }, length: .88, adsTime: .28, draw: .55, weight: 1, zoom: .74,
  },
  smg: {
    name: 'Micro 9', slot: 0, kind: 'smg', caliber: '9×19', mass: .0080, speed: 350, drag: .0011, diameter: 9, rpm: 950, modes: ['auto', 'semi'], mag: 32, mags: 5, loose: 32, holdOpen: false, zero: 25,
    sight: .044, spread: .0045, recoil: { pitch: .0075, yaw: .0075, rise: .5, back: .018, roll: .05, first: 1.05 },
    reload: { out: .45, in: 1.25, end: 1.8, rack: 2.05, rackEnd: 2.5 }, check: { out: .45, in: 1.7, end: 2.2 }, topup: { out: .5, per: .42, in: .45, end: .9 }, rackTime: .6,
    sound: { near: 'smg_near', far: 'smg_far', gain: .8 }, length: .42, adsTime: .2, draw: .4, weight: .6, zoom: .82,
  },
  sniper: {
    name: 'M91 Scout', slot: 0, kind: 'sniper', caliber: '7.62×54R', mass: .0098, speed: 830, drag: .00062, diameter: 7.9, rpm: 60, modes: ['bolt'], mag: 5, mags: 4, loose: 15, holdOpen: false, zero: 100,
    sight: .030, spread: .0002, hipSpread: .02, recoil: { pitch: .042, yaw: .010, rise: .6, back: .07, roll: .07, first: 1 }, bolt: { open: .42, close: .82, time: 1.2 },
    reload: { out: .85, in: 2.35, end: 3.2, rack: 3.6, rackEnd: 4.35 }, check: { out: .75, in: 2.35, end: 3.1 }, topup: { out: .8, per: .75, in: .7, end: 1.4 }, rackTime: 1.1,
    sound: { near: 'rifle_near', far: 'rifle_far', gain: 1.15 }, length: 1.1, adsTime: .42, draw: .75, weight: 1.35, zoom: .22, scope: true,
  },
  pistol: {
    name: 'P9 Service', slot: 1, kind: 'pistol', caliber: '9×19', mass: .0080, speed: 365, drag: .0011, diameter: 9, rpm: 420, modes: ['semi'], mag: 8, mags: 4, loose: 16, holdOpen: true, zero: 25,
    sight: .0150, spread: .0018, recoil: { pitch: .016, yaw: .006, rise: .42, back: .02, roll: .04, first: 1 },
    reload: { out: .32, in: 1.05, end: 1.5, rack: 1.55, rackEnd: 1.9 }, check: { out: .35, in: 1.55, end: 2 }, topup: { out: .4, per: .45, in: .4, end: .85 }, rackTime: .5,
    sound: { near: 'pistol_near', far: 'pistol_far', gain: .8 }, length: .2, adsTime: .18, draw: .32, weight: .35, zoom: .84,
  },
  deagle: {
    name: 'Eagle .50', slot: 1, kind: 'pistol', caliber: '.50 AE', mass: .0194, speed: 470, drag: .0012, diameter: 12.7, rpm: 210, modes: ['semi'], mag: 7, mags: 3, loose: 14, holdOpen: true, zero: 25,
    sight: .0235, spread: .0015, recoil: { pitch: .046, yaw: .013, rise: .45, back: .045, roll: .08, first: 1 },
    reload: { out: .38, in: 1.2, end: 1.7, rack: 1.75, rackEnd: 2.2 }, check: { out: .4, in: 1.6, end: 2.1 }, topup: { out: .45, per: .5, in: .45, end: .9 }, rackTime: .6,
    sound: { near: 'magnum_near', far: 'magnum_far', gain: 1.05 }, length: .27, adsTime: .23, draw: .4, weight: .5, zoom: .82,
  },
  knife: { name: 'Combat knife', slot: 2, kind: 'melee', melee: true, modes: ['melee'], rpm: 100, length: .3, adsTime: .2, draw: .3, weight: .1, zoom: 1, swing: { hit: .16, time: .55, range: 1.55 }, recoil: { pitch: 0, yaw: 0, rise: 0, back: 0, roll: 0, first: 1 } },
};
export const PRIMARIES = Object.keys(WEAPONS).filter(k => WEAPONS[k].slot === 0), SIDEARMS = Object.keys(WEAPONS).filter(k => WEAPONS[k].slot === 1);

/** Magazine, chamber and action logic of one gun. Rounds are never pooled: every magazine remembers what is left in it. */
export class Gun {
  constructor(id, rand = Math.random) {
    this.id = id; const d = this.def = WEAPONS[id]; this.rand = rand; this.mag = { n: d.mag }; this.pouch = Array.from({ length: d.mags - 1 }, () => ({ n: d.mag })); this.loose = d.loose;
    this.chamber = true; this.mode = 0; this.cool = 0; this.act = null; this.held = false; this.shots = 0; this.since = 9; this.spent = false;
  }
  get busy() { return !!this.act; }
  /** Pistols lock their slide back on an empty magazine. */
  get lockedOpen() { return this.def.holdOpen && !this.chamber; }
  start(type) { this.act = { type, t: 0, done: 0, tries: 0 }; }
  cancel() { if (this.act) { if (this.act.old && !this.mag) this.mag = this.act.old; this.act = null; } }
  /** Next magazine = the fullest one in the pouch. */
  best() { let b = -1; this.pouch.forEach((m, i) => { if (m.n > 0 && (b < 0 || m.n > this.pouch[b].n)) b = i; }); return b; }
  /** input: { fire, reload, check, topup, mode, blocked }; rate < 1 slows handling (injured arm); fumble = chance to miss the magazine well (stress). */
  update(dt, input, rate = 1, fumble = 0) {
    const ev = [], d = this.def, pressed = input.fire && !this.held; this.held = input.fire; this.cool -= dt; this.since += dt; if (this.since > .35) this.shots = 0; this.fumble = fumble;
    if (this.act) { if (this.act.type === 'topup' && (pressed || input.reload || input.topup)) this.act.stop = true; this._act(dt * rate, ev); return ev; }
    if (this.spent && this.since > .16) { this.start('cycle'); this.spent = false; ev.push({ type: 'cycle' }); return ev; }
    if (input.mode && d.modes.length > 1) { this.mode = (this.mode + 1) % d.modes.length; ev.push({ type: 'mode' }); }
    if (input.reload) {
      if (this.best() >= 0 && !(this.mag?.n === d.mag)) { this.start('reload'); this.act.empty = !this.chamber; ev.push({ type: 'reload', empty: this.act.empty }); return ev; }
      if (!this.chamber && this.mag?.n) { this.start('rack'); return ev; }
    }
    if (input.topup && this.mag && this.mag.n < d.mag && this.loose > 0) { this.start('topup'); this.act.phase = 0; this.act.empty = !this.chamber; ev.push({ type: 'topup' }); return ev; }
    if (input.check) { this.start('check'); ev.push({ type: 'check' }); return ev; }
    if (input.fire && !input.blocked && this.cool <= 0 && (pressed || d.modes[this.mode] === 'auto')) {
      if (!this.chamber) { if (pressed) ev.push({ type: 'dry' }); return ev; }
      this.cool = Math.max(60 / d.rpm + Math.max(this.cool, -dt), .01); this.chamber = false;
      if (d.bolt) this.spent = true; else if (this.mag?.n > 0) { this.mag.n--; this.chamber = true; }
      this.shots++; this.since = 0; ev.push({ type: 'fire', n: this.shots, last: d.bolt ? !this.mag?.n : !this.chamber });
    }
    return ev;
  }
  /** Tries to seat the magazine. Shaking hands can miss the well: the hand pulls back and tries again. */
  _seat(a, T, ev, f) { if (a.tries < 2 && this.rand() < this.fumble) { a.tries++; a.t = T.in - .42; ev.push({ type: 'fumble' }); return false; } f(); ev.push({ type: 'magin' }); return true; }
  _act(dt, ev) {
    const a = this.act, d = this.def; a.t += dt; const at = (k, t, f) => { if (!(a.done & k) && a.t >= t) { a.done |= k; f(); } };
    if (a.type === 'cycle') { at(1, d.bolt.open, () => ev.push({ type: 'eject' })); at(2, d.bolt.close, () => { this._rack(); ev.push({ type: 'boltclose' }); }); if (a.t >= d.bolt.time) this.act = null; return; }
    if (a.type === 'rack') { at(1, d.rackTime * .5, () => { this._rack(); ev.push({ type: 'rack' }); }); if (a.t >= d.rackTime) this.act = null; return; }
    if (a.type === 'topup') return this._topup(a, d.topup, at, ev);
    const T = a.type === 'check' ? d.check : d.reload;
    at(1, T.out, () => { a.old = this.mag; this.mag = null; ev.push({ type: 'magout' }); });
    if (a.type === 'reload') {
      if (!(a.done & 2) && a.t >= T.in) { if (this._seat(a, T, ev, () => { const i = this.best(); this.mag = i >= 0 ? this.pouch.splice(i, 1)[0] : null; if (a.old) this.pouch.push(a.old); a.old = null; })) a.done |= 2; else return; }
      if (a.empty) { at(4, T.rack, () => { this._rack(); ev.push({ type: 'rack' }); }); if (a.t >= T.rackEnd) this.act = null; } else if (a.t >= T.end) this.act = null;
    } else {
      at(2, T.out + .55, () => ev.push({ type: 'look', text: this.estimate(a.old) }));
      if (!(a.done & 4) && a.t >= T.in) { if (this._seat(a, T, ev, () => { this.mag = a.old; a.old = null; })) a.done |= 4; else return; }
      if (a.t >= T.end) this.act = null;
    }
  }
  /** Magazine out, loose rounds pressed in one by one, magazine back. Firing or R ends the loading early. */
  _topup(a, T, at, ev) {
    if (a.phase === 0) { at(1, T.out, () => { a.old = this.mag; this.mag = null; ev.push({ type: 'magout' }); }); if (a.t >= T.out + .4) { a.phase = 1; a.t = 0; } }
    else if (a.phase === 1) { if (a.stop || a.old.n >= this.def.mag || this.loose <= 0) { a.phase = 2; a.t = 0; } else if (a.t >= T.per) { a.t -= T.per; a.old.n++; this.loose--; ev.push({ type: 'round' }); } }
    else {
      if (!(a.done & 2) && a.t >= T.in) { if (this._seat(a, { in: T.in }, ev, () => { this.mag = a.old; a.old = null; })) a.done |= 2; else return; }
      if (a.empty) { at(4, T.end, () => { this._rack(); ev.push({ type: 'rack' }); }); if (a.t >= T.end + .45) this.act = null; } else if (a.t >= T.end) this.act = null;
    }
  }
  _rack() { if (!this.chamber && this.mag?.n > 0) { this.mag.n--; this.chamber = true; } }
  /** You cannot count rounds at a glance: a check gives an honest estimate. */
  estimate(m = this.mag) { if (!m) return 'No magazine'; const f = m.n / this.def.mag; return m.n === 0 ? 'Empty' : f >= .97 ? 'Full' : f > .72 ? 'Nearly full' : f > .55 ? 'More than half' : f > .42 ? 'About half' : f > .2 ? 'Less than half' : 'Almost empty'; }
}
