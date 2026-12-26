import { rng } from './math.js';
/** Collects the pieces of a map. Pure data: the same map feeds collision, rendering, the light bake and later the server. */
export class MapKit {
  constructor(name, bounds) { Object.assign(this, { name, bounds, boxes: [], mounds: [], props: [], lamps: [], spawns: [], targets: [], scatter: [], doors: [], zones: null }); }
  /** Box from min corner to max corner. */
  box(x0, y0, z0, x1, y1, z1, mat, o = {}) { this.boxes.push({ p: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], s: [Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)], mat, ...o }); return this; }
  /** Rotated box by centre. r = Euler angles (XYZ, radians). */
  obox(p, s, r, mat, o = {}) { this.boxes.push({ p, s, r, mat, ...o }); return this; }
  /** Wall along 'x' or 'z' from a to b at `at`, with rectangular openings {a,b,y0,y1}. */
  wall(axis, a, b, at, y0, y1, th, mat, openings = [], o = {}) {
    const put = (u0, u1, v0, v1) => { if (u1 - u0 < .001 || v1 - v0 < .001) return; axis === 'x' ? this.box(u0, v0, at - th / 2, u1, v1, at + th / 2, mat, o) : this.box(at - th / 2, v0, u0, at + th / 2, v1, u1, mat, o); };
    let u = a; const ops = [...openings].sort((p, q) => p.a - q.a);
    for (let i = 0; i < ops.length;) { // openings sharing the same span are stacked vertically
      const g = [ops[i]]; let j = i + 1; while (j < ops.length && Math.abs(ops[j].a - ops[i].a) < .001) g.push(ops[j++]);
      g.sort((p, q) => p.y0 - q.y0); put(u, g[0].a, y0, y1); let h = y0;
      for (const w of g) { put(w.a, w.b, h, w.y0); h = w.y1; } put(g[0].a, g[0].b, h, y1); u = g[0].b; i = j;
    }
    put(u, b, y0, y1); return this;
  }
  /** Brick outside, plaster inside. `inn` = +1/-1: which side of the wall is the inside. */
  wall2(axis, a, b, at, y0, y1, inn, openings = [], outer = 'brick', inner = 'plaster') {
    this.wall(axis, a, b, at - inn * .02, y0, y1, .26, outer, openings); return this.wall(axis, a, b, at + inn * .13, y0, y1, .04, inner, openings);
  }
  /** Horizontal slab with rectangular holes {x0,x1,z0,z1}. */
  slab(x0, x1, z0, z1, y0, y1, mat, holes = []) {
    const xs = [...new Set([x0, x1, ...holes.flatMap(h => [h.x0, h.x1])])].sort((a, b) => a - b), zs = [...new Set([z0, z1, ...holes.flatMap(h => [h.z0, h.z1])])].sort((a, b) => a - b);
    for (let i = 0; i < xs.length - 1; i++) { let s = null; for (let j = 0; j < zs.length - 1; j++) {
      const cx = (xs[i] + xs[i + 1]) / 2, cz = (zs[j] + zs[j + 1]) / 2, open = holes.some(h => cx > h.x0 && cx < h.x1 && cz > h.z0 && cz < h.z1);
      if (open) { if (s !== null) this.box(xs[i], y0, s, xs[i + 1], y1, zs[j], mat); s = null; } else if (s === null) s = zs[j];
    } if (s !== null) this.box(xs[i], y0, s, xs[i + 1], y1, z1, mat); } return this;
  }
  /** Straight stairs rising from (x,z) along dir ('+x','-x','+z','-z'). Steps are visual, a hidden ramp keeps walking smooth. */
  stairs(x, y, z, dir, width, rise, run, n, mat) {
    const ax = dir[1] === 'x', s = dir[0] === '+' ? 1 : -1, H = rise * n, L = run * n;
    for (let i = 0; i < n; i++) { const a = i * run * s, b = (i + 1) * run * s, top = y + (i + 1) * rise, bot = Math.max(y, top - rise * 2.2);
      ax ? this.box(x + Math.min(a, b), bot, z - width / 2, x + Math.max(a, b), top, z + width / 2, mat, { ghost: 1 }) : this.box(x - width / 2, bot, z + Math.min(a, b), x + width / 2, top, z + Math.max(a, b), mat, { ghost: 1 }); }
    const ang = Math.atan2(H, L), len = Math.hypot(H, L), t = .2, cx = L / 2 * s, cy = H / 2 + rise * .5 - t / 2 / Math.cos(ang);
    return ax ? this.obox([x + cx, y + cy, z], [len, t, width], [0, 0, ang * s], mat, { hidden: 1 }) : this.obox([x, y + cy, z + cx], [width, t, len], [-ang * s, 0, 0], mat, { hidden: 1 });
  }
  /**
   * House with walls on all four sides. holes: { n, s, w, e } lists of [kind, position, width] with kinds
   * d = door (with a wooden leaf), o = open doorway, w = window, u = upper window, a = wide gate.
   * floors 1 or 2; stairs: [x, z, dir] of the flight to the upper floor.
   */
  house(x0, z0, x1, z1, { floors = 1, h = 3.1, y = .05, out = 'brick', inn = 'plaster', floor = 'floor', slab = 'concrete_b', roof = 'flat', holes = {}, stairs = null, top = 0, stairMat = 'planks' } = {}) {
    const H = floors * h, D = 2.12, ops = l => (l ?? []).map(([k, p, w = 1.2]) => ({ a: p - w / 2, b: p + w / 2, ...(k === 'w' ? { y0: y + .95, y1: y + 2.2 } : k === 'u' ? { y0: h + 1.05, y1: h + 2.3 } : k === 'a' ? { y0: y, y1: y + 2.6 } : { y0: y, y1: y + D }) }));
    this.box(x0, 0, z0, x1, y, z1, floor); this.wall2('x', x0, x1, z0, 0, H, 1, ops(holes.n), out, inn); this.wall2('x', x0, x1, z1, 0, H, -1, ops(holes.s), out, inn); this.wall2('z', z0, z1, x0, 0, H, 1, ops(holes.w), out, inn); this.wall2('z', z0, z1, x1, 0, H, -1, ops(holes.e), out, inn);
    for (const [side, l] of Object.entries(holes)) for (const [k, p, w = 1.2] of l) if (k === 'd') this.doors.push(side === 'n' || side === 's' ? { p: [p - w / 2, y, side === 'n' ? z0 : z1], ry: 0, w, h: D } : { p: [side === 'w' ? x0 : x1, y, p - w / 2], ry: -Math.PI / 2, w, h: D });
    if (floors > 1) { let hole = []; if (stairs) { const [sx, sz, dir] = stairs, n = 17, run = .28, L = n * run, a = dir[1] === 'x', s = dir[0] === '+' ? 1 : -1; this.stairs(sx, y, sz, dir, 1.3, (h + .02 - y) / n, run, n, stairMat); const u0 = L * .2 * s, u1 = L * s; hole = [a ? { x0: sx + Math.min(u0, u1), x1: sx + Math.max(u0, u1), z0: sz - .72, z1: sz + .72 } : { x0: sx - .72, x1: sx + .72, z0: sz + Math.min(u0, u1), z1: sz + Math.max(u0, u1) }]; } this.slab(x0, x1, z0, z1, h - .18, h, slab, hole); }
    if (roof === 'flat') { this.slab(x0 - .14, x1 + .14, z0 - .14, z1 + .14, H - .04, H + .22, slab); if (top) { this.wall('x', x0, x1, z0, H + .22, H + .22 + top, .24, out); this.wall('x', x0, x1, z1, H + .22, H + .22 + top, .24, out); this.wall('z', z0, z1, x0, H + .22, H + .22 + top, .24, out); this.wall('z', z0, z1, x1, H + .22, H + .22 + top, .24, out); } }
    if (roof === 'gable') this.gable(x0, z0, x1, z1, H, out, slab); return this;
  }
  /** Tiled roof along the longer side of a house, with closed gable ends. */
  gable(x0, z0, x1, z1, H, out, slab, mat = 'tiles') {
    const ax = x1 - x0 >= z1 - z0, W = ax ? z1 - z0 : x1 - x0, L = ax ? x1 - x0 : z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, an = .72, rise = W / 2 * Math.tan(an), len = W / 2 / Math.cos(an) + .35; this.slab(x0, x1, z0, z1, H - .02, H + .14, slab);
    for (const s of [-1, 1]) { const off = W / 4 + .13, y = H + rise / 2 - .05; ax ? this.obox([cx, y, cz + s * off], [L + .6, .12, len], [s * an, 0, 0], mat) : this.obox([cx + s * off, y, cz], [len, .12, L + .6], [0, 0, -s * an], mat); }
    for (const e of [-1, 1]) for (let i = 0; i < 7; i++) { const y0 = H + .1 + i * rise / 7, w = W / 2 * (1 - (i + .55) / 7); if (w < .1) continue; ax ? this.box(cx + e * (L / 2 - .13) - .12, y0, cz - w, cx + e * (L / 2 - .13) + .12, y0 + rise / 7 + .01, cz + w, out) : this.box(cx - w, y0, cz + e * (L / 2 - .13) - .12, cx + w, y0 + rise / 7 + .01, cz + e * (L / 2 - .13) + .12, out); } return this;
  }
  /** Breastwork of filled sacks, along 'x' or 'z' from a to b. */
  sacks(axis, a, b, at, y = 0, rows = 5) { for (let r = 0; r < rows; r++) { const n = Math.floor((b - a) / .62 + .3), o = r % 2 * .31; for (let i = 0; i < n; i++) { const u = a + .31 + i * .62 + o, j = ((i * 7 + r * 13) % 5 - 2) * .02; if (u > b) continue; axis === 'x' ? this.prop('cement', u, y + r * .165, at + j, Math.PI / 2 + j * 2) : this.prop('cement', at + j, y + r * .165, u, j * 2); } } return this; }
  /** Ceiling lamp: visible tube and the light it gives. */
  tube(x, y, z, color, power, angle = 1.35, along = 'x') { along === 'x' ? this.box(x - .6, y, z - .08, x + .6, y + .08, z + .08, 'concrete_b', { ghost: 1, glow: color }) : this.box(x - .08, y, z - .6, x + .08, y + .08, z + .6, 'concrete_b', { ghost: 1, glow: color }); this.lamps.push({ p: [x, y - .06, z], color, power, angle }); return this; }
  rail(axis, a, b, at, y) {
    const put = (u0, u1, v0, v1, w) => axis === 'x' ? this.box(u0, v0, at - w / 2, u1, v1, at + w / 2, 'sheet_rust', { ghost: 1 }) : this.box(at - w / 2, v0, u0, at + w / 2, v1, u1, 'sheet_rust', { ghost: 1 });
    const n = Math.max(1, Math.round((b - a) / 1.4)); for (let i = 0; i <= n; i++) { const u = a + (b - a) * i / n; put(u - .02, u + .02, y, y + 1.05, .04); }
    put(a, b, y + 1.03, y + 1.07, .05); put(a, b, y + .52, y + .55, .03); put(a, b, y, y + .1, .012);
    this.boxes.push(axis === 'x' ? { p: [(a + b) / 2, y + .53, at], s: [b - a, 1.06, .04], hidden: 1, playerOnly: 1, mat: 'sheet_rust' } : { p: [at, y + .53, (a + b) / 2], s: [.04, 1.06, b - a], hidden: 1, playerOnly: 1, mat: 'sheet_rust' }); return this;
  }
  prop(model, x, y, z, ry = 0, o = {}) { this.props.push({ model, p: [x, y, z], ry, ...o }); return this; }
  /** Irregular heap of rubble: a seeded height field that is both drawn and walked on. */
  mound(x, z, rx, rz, h, mat, seed, y = 0) {
    const N = 26, r = rng(seed), ph = Array.from({ length: 10 }, () => [r() * 6.28, r() * 6.28, 1.2 + r() * 5, 1.2 + r() * 5]), pos = [], idx = [];
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
      const u = i / N * 2 - 1, w = j / N * 2 - 1, d = Math.hypot(u, w); let n = 0; for (const [a, b, f, g] of ph) n += Math.sin(u * f * 2 + a) * Math.sin(w * g * 2 + b);
      const e = Math.max(0, 1 - d), k = e * e * (3 - 2 * e); pos.push(x + u * rx, y - .06 + Math.max(0, h * 1.12 * (1 - Math.exp(-2.2 * k * Math.max(.2, 1 + n * .16))) + (k > .02 ? n * .03 : 0)), z + w * rz);
    }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i; idx.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2); }
    this.mounds.push({ pos, idx, mat }); this.scatter.push({ x0: x - rx, x1: x + rx, z0: z - rz, z1: z + rz, n: Math.round(rx * rz * 26), big: .30, seed: seed + 1, round: 1 }); return this;
  }
  /** 20 ft shipping container. doors: which short ends are open. */
  container(x, y, z, ry, mat, open = '') {
    const L = 6.06, W = 2.44, H = 2.6, c = Math.cos(ry), s = Math.sin(ry), at = (lx, ly, lz) => [x + lx * c + lz * s, y + ly, z - lx * s + lz * c], b = (p, sz, m, o) => this.obox(at(...p), sz, [0, ry, 0], m, o);
    b([0, H / 2, -W / 2 + .03], [L, H, .05], mat); b([0, H / 2, W / 2 - .03], [L, H, .05], mat); b([0, H - .03, 0], [L, .05, W], mat); b([0, .08, 0], [L, .14, W], 'planks');
    for (const e of [-1, 1]) { const o = open.includes(e < 0 ? 'a' : 'b');
      if (!o) b([e * (L / 2 - .03), H / 2, 0], [.05, H, W], mat); else for (const q of [-1, 1]) this.obox(at(e * (L / 2 + .58), H / 2, q * (W / 2 + .22)), [1.2, H - .15, .05], [0, ry + e * q * -.32, 0], mat);
      for (const q of [-1, 1]) b([e * (L / 2 - .06), H / 2, q * (W / 2 - .06)], [.14, H + .02, .14], 'sheet_rust', { ghost: 1 }); b([e * (L / 2 - .06), H - .05, 0], [.14, .14, W], 'sheet_rust', { ghost: 1 }); b([e * (L / 2 - .06), .06, 0], [.14, .16, W], 'sheet_rust', { ghost: 1 }); }
    for (const q of [-1, 1]) { b([0, H - .05, q * (W / 2 - .04)], [L, .12, .1], 'sheet_rust', { ghost: 1 }); b([0, .07, q * (W / 2 - .04)], [L, .16, .1], 'sheet_rust', { ghost: 1 }); } return this;
  }
}
