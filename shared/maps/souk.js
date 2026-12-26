import { MapKit } from '../mapkit.js'; import { PROBE, far, props, ring } from './common.js';
/** Desert town at noon: a covered market in the middle, three lanes, courtyards and flat roofs. */
export function souk() {
  const m = new MapKit('souk', { x0: -32, x1: 32, z0: -22, z1: 22, y1: 8.4 }); m.view = { p: [26, 1.75, 3.4], yaw: 1.42, pitch: .06 };
  m.sky = { hdr: 'souk', sunAzimuth: 232, sunColor: [10.5, 9.1, 6.9], lampScale: .1, fog: .0042, probe: PROBE }; m.box(-32, -1, -22, 32, 0, 22, 'sand'); ring(m, 'adobe', 4.4);
  const A = { out: 'adobe', inn: 'adobe', floor: 'clay', slab: 'clay' }, S = { ...A, out: 'sandstone' };
  // houses
  m.house(-27, -19, -14, -8, { ...A, floors: 2, stairs: [-26.2, -9, '-z'], stairMat: 'clay', top: .8, holes: { s: [['d', -18], ['w', -23], ['u', -23], ['u', -18]], e: [['o', -11.5], ['w', -16], ['u', -16], ['u', -11.5]], w: [['u', -16]] } });
  m.wall('x', -25.2, -14.2, -13.3, .05, 2.92, .2, 'adobe', [{ a: -20, b: -18.8, y0: .05, y1: 2.15 }]);
  m.house(-8, -19, 4, -9, { ...S, h: 3.4, top: .9, holes: { s: [['a', -2, 2.4], ['w', -6], ['w', 2]], e: [['o', -14]], w: [['d', -14]] } });
  m.house(10, -18, 21, -8, { ...A, floors: 2, stairs: [20.2, -9, '-z'], stairMat: 'clay', top: .8, holes: { s: [['d', 13], ['w', 17], ['u', 17], ['u', 13]], w: [['o', -13], ['u', -13]], e: [['o', -16.3], ['u', -11]] } });
  m.house(-27, 8, -14, 19, { ...S, h: 3.6, top: .7, holes: { n: [['a', -20.5, 2.6], ['w', -25], ['w', -16]], e: [['d', 13], ['w', 16.5]] } });
  m.house(-8, 10, 5, 19, { ...A, h: 3.3, top: .8, holes: { n: [['d', -5], ['w', -1.5], ['o', 2.5]], w: [['o', 15]], e: [['o', 15.5]] } });
  m.house(11, 9, 22, 19, { ...A, floors: 2, stairs: [21.2, 18, '-z'], stairMat: 'clay', top: .8, holes: { n: [['w', 14], ['u', 14], ['d', 18.4], ['u', 18.4]], w: [['o', 13], ['u', 13], ['u', 17]] } });
  // gates across the side lanes
  for (const [a, b, z] of [[-14, -8, -8.7], [4, 10, -8.7], [-14, -8, 9.4], [5, 11, 9.6]]) { const c = (a + b) / 2; m.wall('x', a, b, z, 0, 4, .55, 'sandstone', [{ a: c - 1.35, b: c + 1.35, y0: 0, y1: 2.75 }]); }
  // market hall
  for (const x of [-6, -1.7, 2.6, 7]) for (const z of [-4, 5]) { m.box(x - .26, 0, z - .26, x + .26, 3.3, z + .26, 'sandstone'); m.box(x - .36, 3.05, z - .36, x + .36, 3.3, z + .36, 'sandstone'); }
  m.slab(-6.6, 7.6, -4.6, 5.6, 3.3, 3.42, 'planks', [{ x0: -4.6, x1: -2.8, z0: -3, z1: 4 }, { x0: -.4, x1: 1.4, z0: -3, z1: 4 }, { x0: 3.9, x1: 5.6, z0: -3, z1: 4 }]); for (const z of [-2.2, .5, 3.2]) m.box(-6.6, 3.14, z - .08, 7.6, 3.3, z + .08, 'planks', { ghost: 1 });
  for (const [x, z, w] of [[-4.2, -1.4, 2.6], [.5, 2, 2.8], [4.6, -1.2, 2.4]]) { m.box(x - w / 2, 0, z - .42, x + w / 2, .92, z + .42, 'planks'); m.box(x - w / 2 - .08, .92, z - .5, x + w / 2 + .08, .98, z + .5, 'planks'); props(m, [['basket', x - .8, z, .3, .98], ['basket', x, z + .1, 1.2, .98], ['basket', x + .75, z - .05, 2, .98]]); }
  // awnings over the shop fronts
  for (const [x, z, s] of [[-18, -7, 1], [-2, -8, 1], [13.5, -7, 1], [-5, 9.1, -1], [2.5, 9.1, -1], [17, 8.1, -1]]) { m.obox([x, 2.72, z], [3, .05, 2], [s * .22, 0, 0], 'planks', { ghost: 1 }); for (const q of [-1.4, 1.4]) m.box(x + q - .04, 0, z + s * .92 - .04, x + q + .04, 2.52, z + s * .92 + .04, 'planks', { ghost: 1 }); }
  // courtyards: fountain in the west, well in the east
  m.box(-21.5, 0, -1.5, -18.5, .62, -1.15, 'sandstone'); m.box(-21.5, 0, 1.15, -18.5, .62, 1.5, 'sandstone'); m.box(-21.5, 0, -1.15, -21.15, .62, 1.15, 'sandstone'); m.box(-18.85, 0, -1.15, -18.5, .62, 1.15, 'sandstone'); m.box(-20.3, 0, -.3, -19.7, 1.5, .3, 'sandstone'); m.box(-21.15, 0, -1.15, -18.85, .3, 1.15, 'clay');
  m.box(15.2, 0, -.8, 16.8, .85, .8, 'sandstone'); for (const z of [-.7, .7]) m.box(15.93, .85, z - .06, 16.07, 2.5, z + .06, 'planks'); m.box(15.9, 2.4, -.9, 16.1, 2.55, .9, 'planks');
  m.box(-13, 0, -2.6, -12.5, 1.15, 1.2, 'sandstone'); m.box(10.6, 0, 2.6, 11.1, 1.15, 6, 'sandstone'); m.box(22.6, 0, -5.4, 23.1, 1.15, -1.8, 'sandstone'); m.sacks('z', -4.6, -1.6, -27.2); m.sacks('x', 24, 27, 6.4); m.mound(8.4, 18.6, 2, 2.4, .8, 'sand', 5); m.mound(-30, 20, 2.4, 2.4, .9, 'sand', 9);
  props(m, [['car', 25.5, -12, .15], ['wine', -12.7, -6.8], ['wine', -12, -7.5], ['wine', 8.8, -7.4], ['wine', 9.4, 8.3], ['wine', -13, 7.7], ['wine', -15, 18, 0, .05], ['wine', -15.1, 17.2, 0, .05], ['crate_wood', -23.6, 2.8, .4], ['crate_wood', -23.4, 3.6, 1.7], ['crate_mil', -16.2, 3.4, .1], ['crate_mil', -16.2, 3.4, .2, .46], ['crate_mil', 13, -3.4, 1.4], ['crate_wood', -22.8, 16.4, .2, .05], ['crate_mil', -18.2, 11.2, .1, .05], ['crate_mil', -18.2, 11.2, .16, .51], ['crate_green', -24, 12, .5, .05], ['table', -23, -16.8, .1, .05], ['table', -5, -16.8, 1.5, .05], ['table', 0, 17, .1, .05], ['table', 14, -15.6, .3, .05], ['basket', -22.8, -16.8, .4, .85], ['planter', -9.4, -6.6], ['planter', 20.6, 7.9], ['planter', -28.6, 7], ['jerrycan', 12, -9, .5, .05], ['propane', 3.4, -17.8, 0, .05], ['barrel_a', 28.4, -8.4], ['barrel_b', 29, -7.6], ['barrel_b', -28.5, -20.3], ['ladder', -8.7, 17, 1.57], ['tyre', 27.4, -14.4, .3]]);
  for (const p of m.props) if (p.model === 'tyre') p.p[1] = .3;
  m.tube(-19, 2.84, -16.4, [1, .82, .55], 46); m.tube(-20.5, 3.5, 13.5, [1, .84, .60], 80); m.tube(-2, 3.3, -14, [1, .84, .60], 60); m.tube(-1.5, 3.2, 14.6, [1, .82, .55], 56); m.tube(15.6, 2.84, -13, [1, .82, .55], 46); m.tube(16, 2.84, 14, [1, .82, .55], 46);
  m.scatter.push({ x0: -31, x1: 31, z0: -21, z1: 21, n: 900, big: .06, seed: 15 }); far(m, [[-46, -34, 18, 9, 14], [-12, -40, 22, 7.5, 12], [22, -38, 16, 11, 14], [52, -14, 14, 8, 22], [50, 22, 16, 12, 14], [12, 42, 26, 8, 14], [-26, 40, 18, 10, 12], [-52, 10, 16, 8, 26]], 'adobe'); m.box(36, 0, -47, 40, 27, -43, 'sandstone', { ghost: 1, far: 1 }); m.box(35.4, 27, -47.6, 40.6, 28.4, -42.4, 'sandstone', { ghost: 1, far: 1 });
  m.spawns.push({ p: [28, .05, 1], yaw: 1.57 }, { p: [-29, .05, 3], yaw: -1.57 }, { p: [0, .05, 7.6], yaw: 0 });
  m.zones = { team: [{ p: [-29, .05, 2] }, { p: [29, 0, 0] }], hardpoint: [{ p: [.5, 0, .4], r: 4 }, { p: [-19.6, 0, 3.4], r: 4 }, { p: [15.6, .05, -13], r: 3.6 }, { p: [-1.5, .05, 14.6], r: 3.4 }, { p: [-2, .05, -14], r: 3.4 }], dom: [{ p: [-19.6, 0, 3.4], r: 4 }, { p: [.5, 0, .4], r: 4 }, { p: [16, .05, 14], r: 3.4 }], bomb: [{ p: [-19.6, 0, 3.4], r: 3.6 }, { p: [-20.5, .05, 14], r: 3.2 }],
    hostage: { spots: [{ p: [-17, .05, -16.6], yaw: 3.3 }, { p: [-19.2, .05, -17.4], yaw: 2.9 }], exit: { p: [28.6, 0, 17.6], r: 3 } }, guard: { p: [-20.5, 0, -5], r: 6 },
    spawn: { bomb: { atk: { p: [28.4, .05, 1], yaw: 1.57 }, def: { p: [-25.5, .05, 4.4], yaw: -1.57 } }, hostage: { atk: { p: [28.4, .05, 1], yaw: 1.57 }, def: { p: [-22.5, .05, -5], yaw: -1.57 } } } }; return m;
}
