/** Things every map needs: wall around it and the grid of the light bake. */
export const PROBE = { x0: -34.3, y0: -.1, z0: -24.5, nx: 98, ny: 14, nz: 70, s: .7 };
export function ring(m, mat, h, th = .4, X = 32, Z = 22) { m.wall('x', -X, X, -Z, 0, h, th, mat); m.wall('x', -X, X, Z, 0, h, th, mat); m.wall('z', -Z, Z, -X, 0, h, th, mat); m.wall('z', -Z, Z, X, 0, h, th, mat); }
export const far = (m, list, mat) => { for (const [x, z, w, h, d] of list) m.box(x - w / 2, -1, z - d / 2, x + w / 2, h, z + d / 2, mat, { ghost: 1, far: 1 }); };
export const props = (m, list) => { for (const [n, x, z, r = 0, y = 0] of list) m.prop(n, x, y, z, r); };
