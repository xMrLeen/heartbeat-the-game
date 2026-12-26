import { MapKit } from '../mapkit.js';
// Phase 1 test map: an abandoned plant. Hall in the west, open yard, a shelled house in the east, a firing lane in the north.
export function yard() {
  const m = new MapKit('yard', { x0: -34, x1: 34, z0: -24, z1: 24, y1: 9.8 });
  m.sky = { sunAzimuth: 128, sunBoost: 4.2, lampScale: .1, probe: { x0: -34.3, y0: -.1, z0: -24.5, nx: 98, ny: 14, nz: 70, s: .7 } };
  m.box(-34, -1, -24, 34, 0, 24, 'asphalt');
  // perimeter
  m.wall('x', -34, 34, -22.2, 0, 3.4, .3, 'concrete_a'); m.wall('x', -34, 34, 22.2, 0, 3.4, .3, 'concrete_a'); m.wall('z', -22, 22, 33.5, 0, 3.4, .3, 'concrete_a'); m.wall('z', -22, 22, -33.5, 0, 3.4, .3, 'concrete_a');
  for (let x = -30; x <= 30; x += 6) for (const z of [-21.95, 21.95]) m.box(x - .18, 0, z - .14, x + .18, 3.6, z + .14, 'concrete_b');
  // hall
  const hx0 = -30, hx1 = -4, hz0 = -16, hz1 = 10, H = 8, hi = { y0: 5, y1: 7 };
  m.box(hx0, 0, hz0, hx1, .05, hz1, 'floor');
  const win = (a, n, w, gap, y) => Array.from({ length: n }, (_, i) => ({ a: a + i * (w + gap), b: a + i * (w + gap) + w, ...y }));
  m.wall2('z', hz0, hz1, hx0, 0, H, 1, win(-13.5, 5, 2.4, 2, hi));
  m.wall2('x', hx0, hx1, hz0, 0, H, 1, win(-28, 6, 2.4, 1.6, hi));
  m.wall2('x', hx0, hx1, hz1, 0, H, -1, [...win(-28, 6, 2.4, 1.6, hi), { a: -20, b: -17.6, y0: 1, y1: 2.6 }, { a: -16, b: -13.6, y0: 1, y1: 2.6 }, { a: -11.6, b: -10.4, y0: .05, y1: 2.2 }].filter((w, i, A) => !(w.y0 > 4 && A.some(q => q.y0 < 4 && q !== w && q.a < w.b && q.b > w.a && q.a !== w.a))));
  m.wall2('z', hz0, hz1, hx1, 0, H, -1, [{ a: -6, b: -.5, y0: .05, y1: 4.4 }, { a: 5, b: 6.2, y0: .05, y1: 2.2 }, { a: -13.4, b: -11, ...hi }, { a: 1.5, b: 3.9, ...hi }]);
  m.slab(hx0 - .3, hx1 + .3, hz0 - .3, hz1 + .3, H, H + .3, 'concrete_b', [{ x0: -26, x1: -24, z0: -9, z1: -3 }, { x0: -18.2, x1: -15.8, z0: -10, z1: -3 }, { x0: -10.6, x1: -8.2, z0: -6, z1: 3 }]);
  m.wall('x', hx0 - .3, hx1 + .3, hz1 + .15, H + .3, H + .8, .3, 'concrete_b'); m.wall('z', hz0 - .3, hz1 + .3, hx1 + .15, H + .3, H + .8, .3, 'concrete_b');
  for (const x of [-21.4, -13]) for (const z of [-9, -2, 5]) { m.box(x - .24, .05, z - .24, x + .24, H, z + .24, 'concrete_a'); m.box(x - .3, .05, z - .3, x + .3, .35, z + .3, 'concrete_b'); }
  for (const z of [-9, -2, 5]) { m.box(hx0, H - .55, z - .09, hx1, H - .5, z + .09, 'sheet_rust', { ghost: 1 }); m.box(hx0, H - .06, z - .09, hx1, H, z + .09, 'sheet_rust', { ghost: 1 }); m.box(hx0, H - .5, z - .012, hx1, H - .06, z + .012, 'sheet_rust', { ghost: 1 }); }
  for (const x of [-27, -17, -7]) { m.box(x - .07, H - .72, hz0, x + .07, H - .55, hz1, 'sheet_rust', { ghost: 1 }); }
  m.box(-29.7, 4.55, -15.8, -4.3, 4.75, -15.6, 'sheet_rust', { ghost: 1 }); m.box(-29.7, 4.3, -15.75, -4.3, 4.42, -15.63, 'green', { ghost: 1 }); // pipes
  // gallery above the offices, catwalk along the north wall
  m.box(hx0, 3.4, hz0, -22, 3.65, hz1, 'concrete_b'); m.rail('z', -13.9, 3.2, -22.05, 3.65); m.rail('z', 4.6, 9.8, -22.05, 3.65);
  m.box(-22, 3.55, -15.8, -5, 3.65, -14, 'grate'); m.rail('x', -22, -6.6, -14.05, 3.65); m.rail('z', -15.8, -14, -4.95, 3.65);
  for (const x of [-18, -12, -6]) m.box(x - .06, .05, -14.2, x + .06, 3.55, -14.08, 'sheet_rust');
  m.stairs(-5.8, .05, -8.4, '-z', 1.5, .18, .28, 20, 'grate');
  m.stairs(-21.2, .05, -1.7, '+z', 1.5, .18, .28, 20, 'concrete_b'); m.box(-22, 3.4, 3.9, -20.4, 3.65, 5.2, 'concrete_b'); m.rail('z', 3.9, 5.2, -20.45, 3.65); m.rail('x', -22, -20.4, 5.15, 3.65);
  // offices under the gallery
  m.wall('z', hz0, hz1, -22.1, .05, 3.4, .16, 'plaster', [{ a: -14, b: -12.8, y0: .05, y1: 2.15 }, { a: -11.5, b: -8.5, y0: 1.05, y1: 2.3 }, { a: -5.4, b: -4.2, y0: .05, y1: 2.15 }, { a: 5.6, b: 6.8, y0: .05, y1: 2.15 }]);
  m.wall('x', hx0, -22.1, -7, .05, 3.4, .16, 'plaster', [{ a: -25, b: -23.8, y0: .05, y1: 2.15 }]); m.wall('x', hx0, -22.1, 1.5, .05, 3.4, .16, 'plaster');
  // yard
  m.container(8, 0, -8.5, 0, 'green'); m.container(8.2, 0, -5.4, .04, 'sheet', 'ab'); m.container(8.6, 2.61, -8.2, -.05, 'sheet'); m.container(20.5, 0, -9.5, Math.PI / 2 - .1, 'sheet');
  m.mound(5.2, 12.5, 3.6, 3, 1.35, 'rubble', 11); m.mound(26.2, 13.8, 3.2, 3.2, 1.7, 'rubble', 21); m.mound(-1.5, -14, 2, 2.6, .8, 'rubble', 31);
  // shelled house
  const ax = 16, bx = 28, az = 4, bz = 16;
  m.box(ax, 0, az, bx, .06, bz, 'floor');
  m.wall2('x', ax, bx, az, 0, 6.2, 1, [{ a: 17.4, b: 18.8, y0: 1, y1: 2.4 }, { a: 17.4, b: 18.8, y0: 4, y1: 5.3 }, { a: 21.2, b: 22.4, y0: .06, y1: 2.2 }, { a: 24.4, b: 25.8, y0: 1, y1: 2.4 }, { a: 24.4, b: 25.8, y0: 4, y1: 5.3 }]);
  m.wall2('z', az, bz, ax, 0, 6.2, 1, [{ a: 6, b: 7.4, y0: 1, y1: 2.4 }, { a: 6, b: 7.4, y0: 4, y1: 5.3 }, { a: 10, b: 11.2, y0: .06, y1: 2.2 }, { a: 13, b: 14.4, y0: 1, y1: 2.4 }, { a: 13, b: 14.4, y0: 4, y1: 5.3 }]);
  m.wall2('x', ax, 23.2, bz, 0, 6.2, -1, [{ a: 18, b: 19.4, y0: 1, y1: 2.4 }, { a: 18, b: 19.4, y0: 4, y1: 5.3 }]);
  m.wall2('z', az, 10.5, bx, 0, 6.2, -1, [{ a: 6.4, b: 7.8, y0: 1, y1: 2.4 }, { a: 6.4, b: 7.8, y0: 4, y1: 5.3 }]);
  for (const [w, h] of [[.5, 4.9], [.45, 3.7], [.6, 2.3], [.5, 1.2], [.7, .6]].reduce((a, [w, h]) => (a.push([w, h, (a.at(-1)?.[2] ?? 0) + w]), a), []).map(([w, h, e]) => [[e - w, e], h])) { m.wall2('x', 23.2 + w[0], 23.2 + w[1], bz, 0, h, -1); m.wall2('z', 10.5 + w[0], 10.5 + w[1], bx, 0, h * .92, -1); }
  m.slab(ax, bx, az, bz, 3, 3.2, 'concrete_b', [{ x0: 16.3, x1: 21.2, z0: 14.2, z1: 15.8 }, { x0: 24.6, x1: 28, z0: 11.4, z1: 16 }, { x0: 23.6, x1: 24.6, z0: 12.6, z1: 16 }, { x0: 26.6, x1: 28, z0: 10.4, z1: 11.4 }]);
  m.obox([25.4, 1.75, 12.6], [2.6, .2, 2.3], [.62, .15, -.3], 'concrete_b'); m.obox([27, .8, 11.6], [1.6, .2, 1.4], [-.4, .5, .9], 'concrete_b');
  m.slab(ax, bx, az, bz, 6.2, 6.42, 'concrete_b', [{ x0: 22.6, x1: 28, z0: 9.6, z1: 16 }, { x0: 21.4, x1: 22.6, z0: 12.2, z1: 16 }, { x0: 26, x1: 28, z0: 8.6, z1: 9.6 }]);
  m.stairs(16.6, .06, 15, '+x', 1.4, .184, .28, 16, 'concrete_b');
  m.wall('z', az, 12.4, 22.8, .06, 3, .16, 'plaster', [{ a: 8, b: 9.1, y0: .06, y1: 2.15 }]); m.wall('x', 16, 22.8, 9, .06, 3, .16, 'plaster', [{ a: 19.8, b: 20.9, y0: .06, y1: 2.15 }]); m.wall('z', az, 10, 21.6, 3.2, 6.2, .16, 'plaster', [{ a: 7.4, b: 8.5, y0: 3.2, y1: 5.3 }]);
  // props
  const P = (...a) => m.prop(...a);
  P('car', 1.6, 0, 16.2, 1.2); P('car', 27.5, 0, -2.5, .25); for (const [x, z, r] of [[13, 2.6, .08], [11.3, 2.5, -.05], [14.2, -12.5, 1.45], [2.6, -1, 1.5], [2.7, 2.2, 1.66], [-1.4, 14.6, .5]]) P('barrier', x, 0, z, r);
  for (const [n, x, z] of [['barrel_a', -5.2, 7.8], ['barrel_b', -5.8, 8.7], ['barrel_a', 5, -10.8], ['barrel_b', 4.3, -10.3], ['barrel_b', 12.4, 4.4], ['barrel_a', 29.8, 3.2], ['barrel_b', -2.9, 1.2]]) P(n, x, x < -4 ? .05 : 0, z, x * 7);
  for (const [n, x, y, z, r] of [['crate_mil', -15.3, .05, -6.4, .15], ['crate_mil', -15.2, .51, -6.35, .06], ['crate_mil', -15.4, .05, -5.75, -.05], ['crate_wood', -9.6, .05, 6.4, .5], ['crate_wood', -10.3, .05, 5.2, 1.7], ['crate_green', -14.1, .05, -6.2, 1.2], ['crate_mil', 18.2, .06, 5, 0], ['crate_wood', 20, 3.2, 12.2, .3], ['crate_mil', 9.2, .16, -5.9, .1], ['crate_green', 7.2, .16, -5.5, 1.5], ['crate_mil', 26.9, 0, -18.6, 0], ['crate_mil', 25.6, 0, -18.7, .1], ['ammo_box', 26.7, .46, -18.6, .4], ['ammo_box', 27.1, .46, -18.5, 1.3], ['ammo_box', 25.5, .46, -18.7, 1.6],
    ['tool_cart', -18.5, .05, 8.4, 0], ['tool_chest', -18.6, 1.0, 8.4, 3.1], ['chair', -26, .05, -10.4, 2.2], ['chair', -27.5, .05, 4.6, -.6], ['cardboard', -28.6, .05, -13.6, .4], ['cardboard', -28.2, .05, -14.4, 1.1], ['cardboard', -28.5, .38, -14.1, .7], ['trashbag', 14.9, 0, 10.4, 0], ['trashbag', 15, 0, 11.3, 1.9], ['trashbag', -2.8, 0, 8.2, .8], ['trash_can', 15.1, 0, 12.6, .4], ['jerrycan', -13.8, .05, -8.2, .8], ['jerrycan', 23.4, .06, 5, 2], ['propane', -17.4, .05, 9.1, 0], ['propane', -28.9, .05, 8.8, 1], ['tyre', 3.4, .08, 9.4, 0, { rx: Math.PI / 2 }], ['tyre', 3.5, .25, 9.35, 0, { rx: Math.PI / 2 }], ['tyre', 30.6, .3, -1.6, 1.4, { rx: -.25 }]]) P(n, x, y, z, r, ...[]);
  for (const p of m.props) if (p.model === 'tyre' && p.p[1] < .28) p.rx = Math.PI / 2;
  for (let i = 0; i < 6; i++) P('fence', 21.8 + i * 1.95, 0, -13.6, 0); for (const x of [-26, 0, 16]) { P('street_lamp', x, 4.6, 21.92, 0); m.box(x - .05, 0, 21.92, x + .05, 5.9, 22.02, 'sheet_rust', { ghost: 1 }); }
  P('wall_lamp', -3.85, 2.7, 5.6, Math.PI / 2); P('wall_lamp', -3.85, 4.9, -3.25, Math.PI / 2); P('shutter', -29.6, .05, -1.8, Math.PI / 2);
  for (const [x, z, on] of [[-17, -5.5, 1], [-9.4, 5.6, 1], [-17, 1.6, 1], [-9.4, -10, 1]]) P('hang_lamp', x, H - .72, z, 0, { on });
  // practical lights: warm sodium lamps that still work
  m.lamps.push({ p: [-17, 5.95, -5.5], color: [1, .74, .42], power: 190, angle: 1.15 }, { p: [-9.4, 5.95, 5.6], color: [1, .74, .42], power: 170, angle: 1.15 }, { p: [-17, 5.95, 1.6], color: [1, .74, .42], power: 150, angle: 1.15 }, { p: [-9.4, 5.95, -10], color: [1, .78, .48], power: 170, angle: 1.15 }, { p: [-26, 3.25, -11], color: [.80, .92, 1], power: 80, angle: 1.4 }, { p: [-26, 3.25, -2.7], color: [.80, .92, 1], power: 80, angle: 1.4 }, { p: [-26, 3.25, 6], color: [1, .86, .62], power: 70, angle: 1.4 }, { p: [19.4, 2.85, 6.5], color: [1, .80, .52], power: 46, angle: 1.35 }, { p: [25.4, 2.85, 7.4], color: [1, .84, .60], power: 46, angle: 1.35 }, { p: [19, 2.85, 11.6], color: [1, .80, .52], power: 40, angle: 1.35 });
  for (const [x, y, z, c] of [[-26, 3.3, -11, [.8, .92, 1]], [-26, 3.3, -2.7, [.8, .92, 1]], [-26, 3.3, 6, [1, .86, .62]], [19.4, 2.9, 6.5, [1, .8, .52]], [25.4, 2.9, 7.4, [1, .84, .6]], [19, 2.9, 11.6, [1, .8, .52]]]) m.box(x - .6, y, z - .08, x + .6, y + .08, z + .08, 'concrete_b', { ghost: 1, glow: c });
  m.scatter.push({ x0: -4, x1: 33, z0: -21.8, z1: 21.8, n: 900, big: .07, seed: 5 }, { x0: -29.6, x1: -4.4, z0: -15.6, z1: 9.6, n: 500, big: .06, seed: 6, y: .05 }, { x0: 16.3, x1: 27.8, z0: 4.3, z1: 15.8, n: 520, big: .11, seed: 7, y: .06 }, { x0: 16.3, x1: 24, z0: 4.3, z1: 12, n: 160, big: .08, seed: 8, y: 3.2 });
  // distant silhouettes behind the wall
  for (const [x, z, w, h, d] of [[62, -30, 18, 22, 14], [70, 6, 14, 30, 16], [58, 44, 22, 15, 14], [-10, 66, 26, 17, 14], [-58, 40, 16, 26, 16], [-66, -8, 14, 19, 26], [-30, -64, 34, 14, 12], [18, -70, 16, 27, 14], [44, -62, 10, 18, 10]]) m.box(x - w / 2, -1, z - d / 2, x + w / 2, h, z + d / 2, 'concrete_b', { ghost: 1, far: 1 });
  m.box(-49, 0, -47, -46, 44, -44, 'brick', { ghost: 1, far: 1 }); m.box(86, 0, -58, 88.4, 52, -55.6, 'concrete_b', { ghost: 1, far: 1 });
  // targets: steel on the lane, falling silhouettes in the hall and house
  for (const [x, z] of [[16.5, -19.6], [16.5, -17.6], [1.5, -20], [1.5, -18.6], [1.5, -17.4], [-22.5, -19.8], [-22.5, -18.2]]) m.targets.push({ kind: 'plate', p: [x, 1.35, z], ry: Math.PI / 2 });
  for (const [x, y, z, ry] of [[-14.4, .05, -8, 1.57], [-20.2, .05, 7.6, 1.9], [-23.4, 3.65, -9.5, 1.57], [-12, 3.65, -14.9, 0], [-26.4, .05, -9, 1.2], [18.6, 3.2, 8, -.6], [25.4, 3.2, 6.4, -.4], [19.6, .06, 11.4, -1.2], [9.4, 0, 9.4, 1.0]]) m.targets.push({ kind: 'man', p: [x, y, z], ry });
  m.spawns.push({ p: [13.4, .05, -.6], yaw: 1.62 }, { p: [27, .05, -19.8], yaw: Math.PI / 2 }, { p: [-26, 3.7, 7], yaw: -.9 });
  // doors: p = hinge at floor level, ry = direction of the closed door
  const Q = Math.PI / 2, dz = (x, y, z, w = 1.2) => m.doors.push({ p: [x, y, z], ry: -Q, w, h: 2.12 }), dx = (x, y, z, w = 1.2) => m.doors.push({ p: [x, y, z], ry: 0, w, h: 2.12 });
  dx(-11.6, .05, 10); dz(-4, .05, 5); dz(-22.1, .05, -14); dz(-22.1, .05, -5.4); dz(-22.1, .05, 5.6); dx(21.2, .06, 4); dz(16, .06, 10); dz(22.8, .06, 8, 1.1); dx(19.8, .06, 9, 1.1); dz(21.6, 3.2, 7.4, 1.1);
  m.zones = {
    team: [{ p: [-26, .05, 0] }, { p: [27, 0, 6] }],
    hardpoint: [{ p: [-12, .05, -2], r: 4 }, { p: [19.4, .06, 6.5], r: 3 }, { p: [4.5, 0, 3.5], r: 4 }, { p: [-26, .05, -2.7], r: 3.4 }, { p: [12, 0, -17], r: 4 }],
    dom: [{ p: [-26, .05, -2.7], r: 3.2 }, { p: [4.5, 0, 3.5], r: 4 }, { p: [19.4, .06, 6.5], r: 3 }],
    bomb: [{ p: [-9.5, .05, -11], r: 3 }, { p: [-26, .05, -2.7], r: 3 }],
    hostage: { spots: [{ p: [-16.6, .05, -13.4], yaw: 3.3 }, { p: [-14.8, .05, -13.2], yaw: 2.9 }], exit: { p: [30.4, 0, -18.6], r: 3 } },
    guard: { p: [-24, .05, 4], r: 7 },
    spawn: { bomb: { atk: { p: [30.4, .05, 9], yaw: 1.57 }, def: { p: [-18, .05, 2], yaw: -1.57 } }, hostage: { atk: { p: [30.4, .05, -14], yaw: 1.57 }, def: { p: [-20, .05, 3], yaw: -1.57 } } },
  };
  return m;
}
