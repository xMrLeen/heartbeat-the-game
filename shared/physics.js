import RAPIER from '@dimforge/rapier3d-compat';
import { quatEuler } from './math.js';
import { MATERIALS } from './surfaces.js';
import { PROPS } from './props.js';
export { RAPIER };
export const initPhysics = () => RAPIER.init();
const G = { STATIC: 1, PLAYER: 2, TARGET: 4, DEBRIS: 8, RAIL: 16 }, grp = (m, f) => (m << 16) | f;
export const GROUP = {
  static: grp(G.STATIC, 0xffff), rail: grp(G.RAIL, G.PLAYER), door: grp(G.STATIC, 0xffff & ~G.PLAYER), // an open door gives way to people but still stops bullets and sight
   player: grp(G.PLAYER, 0xffff), target: grp(G.TARGET, 0xffff), debris: grp(G.DEBRIS, G.STATIC),
  moveQuery: grp(G.PLAYER, G.STATIC | G.RAIL), bulletQuery: grp(0xffff, G.STATIC | G.TARGET), worldQuery: grp(0xffff, G.STATIC),
};
/** Collision world of one map. `info(collider)` tells what a collider is made of. */
export class Physics {
  constructor(map) {
    this.world = new RAPIER.World({ x: 0, y: -9.81, z: 0 }); this.world.timestep = 1 / 60; this.meta = new Map();
    const add = (d, surface, group = GROUP.static, extra) => { const c = this.world.createCollider(d.setCollisionGroups(group).setFriction(.8)); this.meta.set(c.handle, { surface, ...extra }); return c; };
    for (const b of map.boxes) {
      if (b.ghost) continue; const d = RAPIER.ColliderDesc.cuboid(b.s[0] / 2, b.s[1] / 2, b.s[2] / 2).setTranslation(...b.p); if (b.r) d.setRotation(quatEuler(...b.r));
      add(d, MATERIALS[b.mat].surface, b.playerOnly ? GROUP.rail : GROUP.static, { mat: b.mat });
    }
    for (const m of map.mounds) add(RAPIER.ColliderDesc.trimesh(new Float32Array(m.pos), new Uint32Array(m.idx)), MATERIALS[m.mat].surface, GROUP.static, { mat: m.mat, thick: 1 });
    for (const p of map.props) {
      const k = PROPS[p.model]; if (!k?.size) continue; const [sx, sy, sz] = k.size, s = p.scale ?? 1;
      const d = k.round ? RAPIER.ColliderDesc.cylinder(sy / 2 * s, sx / 2 * s) : RAPIER.ColliderDesc.cuboid(sx / 2 * s, sy / 2 * s, sz / 2 * s);
      if (p.rx) d.setTranslation(...p.p).setRotation(quatEuler(p.rx, p.ry, 0)); else d.setTranslation(p.p[0], p.p[1] + sy / 2 * s, p.p[2]).setRotation(quatEuler(0, p.ry, 0));
      add(d, k.surface, GROUP.static, { prop: p.model, jmm: k.jmm });
    }
    this.world.step();
  }
  info(c) { return this.meta.get(c.handle); }
  /** Closest hit along a ray, or null. */
  ray(o, d, max, groups = GROUP.worldQuery, exclude) {
    const h = this.world.castRayAndGetNormal(new RAPIER.Ray(o, d), max, true, undefined, groups, exclude); if (!h) return null;
    const t = h.timeOfImpact; return { t, point: { x: o.x + d.x * t, y: o.y + d.y * t, z: o.z + d.z * t }, normal: h.normal, collider: h.collider, info: this.info(h.collider) };
  }
  blocked(a, b, groups) { const d = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z }, l = Math.hypot(d.x, d.y, d.z); return l > .001 && !!this.ray(a, { x: d.x / l, y: d.y / l, z: d.z / l }, l, groups); }
}
