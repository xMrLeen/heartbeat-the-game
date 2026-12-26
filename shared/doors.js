import { RAPIER, GROUP } from './physics.js'; import { quatEuler, clamp, rng } from './math.js';
/** Wooden doors made of separate pieces: bullets knock pieces out, explosions tear the door apart or throw it open. */
export const DOOR = { nx: 5, ny: 10, th: .045 };
export class Doors {
  constructor(phys, list) { this.phys = phys; this.src = list ?? []; this.list = this.src.map((d, i) => this._make(d, i)); }
  /** Whole, closed doors for a new match. */
  reset() { this.list.forEach((D, i) => { this.phys.world.removeRigidBody(D.body); D.cells.forEach(c => c.c && this.phys.meta.delete(c.c.handle)); this.list[i] = this._make(this.src[i], i); }); }
  _make(d, i) {
    const { nx, ny, th } = DOOR, D = { i, ...d, w: d.w ?? 1.1, h: d.h ?? 2.1, a: d.a ?? 0, target: d.a ?? 0, vel: 0, cells: [] }; D.body = this.phys.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(...d.p).setRotation(quatEuler(0, d.ry + D.a, 0)));
    const cw = D.w / nx, ch = D.h / ny; for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const c = this.phys.world.createCollider(RAPIER.ColliderDesc.cuboid(cw / 2, ch / 2, th / 2).setTranslation((x + .5) * cw, (y + .5) * ch, 0).setCollisionGroups(GROUP.static), D.body); this.phys.meta.set(c.handle, { surface: 'wood', door: i, cell: y * nx + x, jmm: 3.4 }); D.cells.push({ hp: 1, c }); } return D;
  }
  /** A point or direction (dir = true) in the door's own space, and back. Whatever sticks to a door is kept in this space. */
  local(D, p, dir) { const a = D.ry + D.a, c = Math.cos(a), s = Math.sin(a), x = p.x - (dir ? 0 : D.p[0]), z = p.z - (dir ? 0 : D.p[2]); return { x: x * c - z * s, y: p.y - (dir ? 0 : D.p[1]), z: x * s + z * c }; }
  world(D, q, dir) { const a = D.ry + D.a, c = Math.cos(a), s = Math.sin(a); return { x: q.x * c + q.z * s + (dir ? 0 : D.p[0]), y: q.y + (dir ? 0 : D.p[1]), z: -q.x * s + q.z * c + (dir ? 0 : D.p[2]) }; }
  /** Centre of a piece in the world. */
  at(D, i) { const { nx, ny } = DOOR, x = (i % nx + .5) * D.w / nx, y = (Math.floor(i / nx) + .5) * D.h / ny, a = D.ry + D.a; return { x: D.p[0] + Math.cos(a) * x, y: D.p[1] + y, z: D.p[2] - Math.sin(a) * x }; }
  breakCell(D, i) { const c = D.cells[i]; if (!c.c) return false; this.phys.meta.delete(c.c.handle); this.phys.world.removeCollider(c.c, false); c.c = null; c.hp = 0; return true; }
  /** Bullet through a piece. Returns the pieces that broke off. */
  shot(i, cell, energy) { const D = this.list[i], c = D.cells[cell]; if (!c.c) return []; c.hp -= clamp(energy / 2300, .15, .95); D.vel += .15; const out = []; if (c.hp <= 0 && this.breakCell(D, cell)) out.push(cell); out.push(...this._loose(D)); return out; }
  /** Pieces without any connection to the hinge side or a neighbour fall out. */
  _loose(D) { const { nx, ny } = DOOR, ok = new Set(), q = []; for (let y = 0; y < ny; y++) if (D.cells[y * nx].c) { ok.add(y * nx); q.push(y * nx); } while (q.length) { const i = q.pop(), x = i % nx, y = Math.floor(i / nx); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + a, Y = y + b, j = Y * nx + X; if (X < 0 || Y < 0 || X >= nx || Y >= ny || ok.has(j) || !D.cells[j].c) continue; ok.add(j); q.push(j); } } const out = []; D.cells.forEach((c, i) => { if (c.c && !ok.has(i) && this.breakCell(D, i)) out.push(i); }); return out; }
  blast(p, power = 1) {
    const res = []; for (const D of this.list) { const out = []; D.cells.forEach((c, i) => { if (!c.c) return; const q = this.at(D, i), d = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z); if (d < 1.9 * power) out.push(i); else if (d < 3.4 * power) { c.hp -= .55; if (c.hp <= 0) out.push(i); } }); out.forEach(i => this.breakCell(D, i)); out.push(...this._loose(D));
      const m = this.at(D, DOOR.nx * 5 + 2), dd = Math.hypot(m.x - p.x, m.z - p.z); if (dd < 6 * power) { const n = { x: Math.sin(D.ry + D.a), z: Math.cos(D.ry + D.a) }, side = Math.sign((m.x - p.x) * n.x + (m.z - p.z) * n.z) || 1; D.target = clamp(D.a - side * 1.9, -1.9, 1.9); D.speed = 11; } if (out.length) res.push({ i: D.i, cells: out }); } return res;
  }
  /** Nearest door a person at p can reach. */
  near(p, r = 1.7) { let b = null, bd = r; for (const D of this.list) { const a = D.ry + D.a, m = { x: D.p[0] + Math.cos(a) * D.w * .55, z: D.p[2] - Math.sin(a) * D.w * .55 }, d = Math.min(Math.hypot(m.x - p.x, m.z - p.z), Math.hypot(D.p[0] + Math.cos(D.ry) * D.w * .5 - p.x, D.p[2] - Math.sin(D.ry) * D.w * .5 - p.z)); if (Math.abs(D.p[1] - p.y) < 1.2 && d < bd) { bd = d; b = D; } } return b; }
  /** Swings away from the person who pushes it. */
  toggle(D, p) { D.speed = 4.2; if (Math.abs(D.target) > .3) D.target = 0; else { const n = { x: Math.sin(D.ry), z: Math.cos(D.ry) }, side = Math.sign((D.p[0] - p.x) * n.x + (D.p[2] - p.z) * n.z) || 1; D.target = -side * 1.65; } return D; }
  step(dt) { for (const D of this.list) { const open = Math.abs(D.a) > .4; if (open !== !!D.open) { D.open = open; for (const c of D.cells) c.c?.setCollisionGroups(open ? GROUP.door : GROUP.static); } if (Math.abs(D.a - D.target) < .002) { D.moving = false; continue; } D.moving = true; const sp = (D.speed ?? 4) * dt, d = D.target - D.a; D.a += clamp(d, -sp, sp) * Math.min(1, .35 + Math.abs(d)); const q = quatEuler(0, D.ry + D.a, 0); D.body.setRotation(q, true); D.body.setNextKinematicRotation(q); } }
  state() { return this.list.map(D => [+D.a.toFixed(3), +D.target.toFixed(2), ...[0, 25].map(o => D.cells.slice(o, o + 25).reduce((s, c, i) => c.c ? s : s | 1 << i, 0))]); }
  apply(st) { st.forEach(([a, t, lo, hi], i) => { const D = this.list[i]; if (!D) return; if (Math.abs(D.target - t) > .01) { D.target = t; } if (Math.abs(D.a - a) > .5) D.a = a; D.cells.forEach((c, k) => { if ((k < 25 ? lo >>> k : hi >>> (k - 25)) & 1 && c.c) this.breakCell(D, k); }); }); }
}
