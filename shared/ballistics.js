import { SURFACES } from './surfaces.js';
import { GROUP, RAPIER } from './physics.js';
import { v, rng } from './math.js';
/** Simulates every bullet in flight: gravity, air drag, ricochet and energy-based penetration. */
export class Bullets {
  /** actors(bullet, dir, max) may return the closest person hit: { t, point, zone, player }. */
  constructor(phys, seed = 1, actors = null) { this.phys = phys; this.actors = actors; this.list = []; this.rand = rng(seed); }
  spawn(p, dir, def, owner, exclude, lag = 0) { this.list.push({ lag,  p: { ...p }, v: v.mul(v.norm(dir), def.speed), def, owner, exclude, dist: 0, age: 0, hits: 0, from: { ...p } }); }
  /** onHit(event): { bullet, point, normal, info, energy, speed, dir, kind: 'enter'|'exit'|'ricochet'|'stop' } */
  step(dt, onHit) {
    for (const b of this.list) {
      const sp = v.len(b.v), k = b.def.drag * sp; b.v.x -= b.v.x * k * dt; b.v.y -= (b.v.y * k + 9.81) * dt; b.v.z -= b.v.z * k * dt; b.age += dt; let left = v.len(b.v) * dt, ex = b.exclude;
      for (let i = 0; i < 12 && left > 0 && !b.dead; i++) {
        const speed = v.len(b.v), d = v.mul(b.v, 1 / speed), h = this.phys.ray(b.p, d, left, GROUP.bulletQuery, ex), man = this.actors?.(b, d, h ? h.t : left);
        if (man) { // flesh: the round loses energy and may go on behind the body
          const E = .5 * b.def.mass * speed * speed, cost = man.zone === 'torso' ? 900 : man.zone === 'head' ? 700 : 420; b.dist += man.t; left -= man.t; (b.done ??= []).push(man.player); onHit({ bullet: b, point: man.point, normal: v.mul(d, -1), info: { surface: 'flesh' }, energy: E, speed, dir: d, kind: 'flesh', zone: man.zone, player: man.player }); if (E <= cost * 1.05) { b.dead = true; break; } b.v = v.mul(d, Math.sqrt(2 * (E - cost) / b.def.mass)); b.p = v.mad(man.point, d, .002); continue;
        }
        if (!h) { b.p = v.mad(b.p, d, left); b.dist += left; break; }
        left -= h.t; b.dist += h.t; b.hits++; const E = .5 * b.def.mass * speed * speed, S = SURFACES[h.info.surface], n = h.normal, c = -v.dot(d, n), base = { bullet: b, point: h.point, normal: n, info: h.info, collider: h.collider, energy: E, speed, dir: d };
        if (c > 0 && c < .24 && this.rand() < S.ricochet * (1.6 - c * 4) * 1.6) { // shallow angle: skip off
          onHit({ ...base, kind: 'ricochet' }); const r = v.mad(d, n, 2 * c * (.35 + this.rand() * .4)), j = .05; b.v = v.mul(v.norm({ x: r.x + (this.rand() - .5) * j, y: r.y + (this.rand() - .5) * j, z: r.z + (this.rand() - .5) * j }), speed * (.45 + this.rand() * .25)); b.p = v.mad(h.point, n, .004); left *= .5; ex = undefined; continue;
        }
        const thick = h.info.thick ? 9 : h.collider.castRay(new RAPIER.Ray(v.mad(h.point, d, .001), d), 9, false); const cost = (thick < 0 ? 9 : thick) * 1000 * (h.info.jmm ?? S.jmm);
        if (cost >= E * .97) { onHit({ ...base, kind: 'stop' }); b.dead = true; break; }
        onHit({ ...base, kind: 'enter' }); const e2 = E - cost, w = .06 * cost / E, q = v.norm({ x: d.x + (this.rand() - .5) * w, y: d.y + (this.rand() - .5) * w, z: d.z + (this.rand() - .5) * w }), s2 = Math.sqrt(2 * e2 / b.def.mass), out = v.mad(h.point, d, thick + .001);
        b.v = v.mul(q, s2); b.p = v.mad(out, d, -.0004); left -= thick; ex = h.collider; onHit({ ...base, point: out, normal: d, energy: e2, speed: s2, kind: 'exit' });
      }
      if (b.age > 3 || b.p.y < -5 || Math.abs(b.p.x) > 400 || Math.abs(b.p.z) > 400 || v.len(b.v) < 60) b.dead = true;
    }
    if (this.list.some(b => b.dead)) this.list = this.list.filter(b => !b.dead);
  }
}
/** Launch angle above the sight line so that point of aim = point of impact at the zero distance. */
export function zeroAngle(def) { const t = def.zero / (def.speed * (1 - def.drag * def.zero / 2)); return Math.atan2(def.sight + .5 * 9.81 * t * t, def.zero); }
