import { clamp } from './math.js';
/** Hit zones, wounds, bleeding and stress. Identical for people and bots. */
export const ZONES = ['head', 'torso', 'armL', 'armR', 'legL', 'legR', 'footL', 'footR'];
export const ZONE_NAMES = { head: 'Head', torso: 'Torso', armL: 'Left arm', armR: 'Right arm', legL: 'Left leg', legR: 'Right leg', footL: 'Left foot', footR: 'Right foot' };
// dmg = blood lost at once by a full-power rifle hit (2000 J), bleed = blood per second until bandaged.
// Head: always fatal. Torso: sniper 1 hit, rifle and .50 pistol 2, 9 mm 3.
const Z = { head: { dmg: 260, bleed: 2.4 }, torso: { dmg: 82, bleed: 1.5 }, arm: { dmg: 36, bleed: .7 }, leg: { dmg: 42, bleed: 1.0 }, foot: { dmg: 26, bleed: .5 } };
const kind = z => z.replace(/[LR]$/, '');
export const BANDAGE_TIME = 3.2, KIT_TIME = 5, KIT_HEAL = 50;
export class Body {
  constructor() { this.reset(); }
  reset() { this.hp = 100; this.wounds = {}; this.stress = 0; this.bandages = 4; this.kits = 1; this.blind = 0; this.deaf = 0; this.pain = 0; }
  get alive() { return this.hp > 0; }
  get bleeding() { let b = 0; for (const z in this.wounds) if (!this.wounds[z].dressed) b += this.wounds[z].bleed; return Math.min(b, 5); }
  /** Applies a hit and returns the blood lost. rand decides whether a helmet deflects a weak head hit. */
  hit(zone, energy, rand = Math.random) {
    const k = Z[kind(zone)], power = clamp((energy / 2000) ** .5, .3, 1.3); let dmg = k.dmg * power;
    if (zone === 'head' && energy < 200 && rand() < .35) dmg = 38; // a nearly spent round (after a wall or a ricochet) on the helmet
    this.wound(zone, dmg, k.bleed * power); return dmg;
  }
  wound(zone, dmg, bleed) { const w = this.wounds[zone] ??= { hits: 0, bleed: 0, dressed: false }; w.hits++; w.bleed = Math.min(w.bleed * (w.dressed ? 0 : 1) + bleed, 3); w.dressed = false; this.hp -= dmg; this.pain = 1; this.scare(.18 + dmg / 160); }
  scare(x) { this.stress = clamp(this.stress + x * (1 - this.stress * .45), 0, 1); }
  /** calm: 0 in the open, 1 in good cover. Returns true when the player bled out in this step. */
  update(dt, calm = 0) {
    if (this.hp <= 0) return false; this.stress = clamp(this.stress - dt * (.03 + calm * .085) * (this.bleeding ? .5 : 1), this.bleeding ? .25 : 0, 1);
    this.blind = Math.max(0, this.blind - dt); this.deaf = Math.max(0, this.deaf - dt); this.pain = Math.max(0, this.pain - dt * .7);
    const b = this.bleeding; if (b) { this.hp -= b * dt; if (this.hp <= 0) return true; } return false;
  }
  legs() { const w = this.wounds; return [!!(w.legL || w.footL), !!(w.legR || w.footR)]; }
  arms() { const w = this.wounds; return (w.armL ? 1 : 0) + (w.armR ? 1 : 0); }
  /** What the injuries still allow. gait: 0 healthy, -1/+1 limping on that side, 2 crawling. */
  limits() { const [l, r] = this.legs(); if (l && r) return { gait: 2, maxSpeed: .55, noSprint: true, noJump: true, crawl: true }; if (l || r) return { gait: l ? -1 : 1, maxSpeed: 1.55, noSprint: true, noJump: true }; return { gait: 0 }; }
  /** Handling speed of the hands: reloading, drawing, bandaging. */
  get hands() { return [1, .68, .48][this.arms()]; }
  get sway() { return 1 + this.arms() * 1.1 + this.stress * 1.7; }
  /** Chance that a magazine misses the well. Calm hands never miss. */
  get fumble() { return clamp((this.stress - .45) * .9 + this.arms() * .1, 0, .6); }
  worst() { let b = null; for (const z in this.wounds) if (!this.wounds[z].dressed && (!b || this.wounds[z].bleed > this.wounds[b].bleed)) b = z; return b; }
  /** One med kit per life. It needs a calm moment: bleeding is bandaged first, and a hit interrupts it. */
  get canHeal() { return this.kits > 0 && (this.hp < 95 || Object.keys(this.wounds).length > 0) && (!this.worst() || this.bandages <= 0); }
  heal() { if (this.kits <= 0) return; this.kits--; this.hp = Math.min(100, this.hp + KIT_HEAL); this.wounds = {}; this.stress *= .5; this.pain = 0; }
  bandage() { const z = this.worst(); if (!z || this.bandages <= 0) return null; this.wounds[z].dressed = true; this.bandages--; return z; }
}
