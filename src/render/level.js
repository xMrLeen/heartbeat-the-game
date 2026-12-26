import * as THREE from 'three/webgpu';
import { texture, uv, positionWorld, normalWorldGeometry, normalMap, vec2, vec3, float, mix, smoothstep, step } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MATERIALS } from '../../shared/surfaces.js'; import { quatEuler, rng } from '../../shared/math.js'; import { settings } from '../settings.js'; import { tex, model } from './assets.js';
let noiseTex; export const getNoise = () => noiseTex;
/** Surface material with world-scale texturing, large-scale variation, grime and puddles to hide tiling. */
async function surface(name) {
  const d = MATERIALS[name], r = settings.tex, [diff, nor, arm] = await Promise.all([tex(`tex/${d.tex}/diff_${r}.webp`, true), tex(`tex/${d.tex}/nor_${r}.jpg`), tex(`tex/${d.tex}/arm_${r}.webp`)]);
  const m = new THREE.MeshStandardNodeMaterial(), u = uv(), up = normalWorldGeometry.y, wall = float(1).sub(smoothstep(.2, .6, up.abs()));
  const pl = mix(positionWorld.xz, vec2(positionWorld.x.add(positionWorld.z), positionWorld.y), step(.5, wall)), n1 = texture(noiseTex, pl.mul(.021)), n2 = texture(noiseTex, pl.mul(.13));
  const vary = mix(.62, 1.22, n1.r.mul(.65).add(n2.g.mul(.35))), streak = texture(noiseTex, vec2(pl.x.mul(.31), pl.y.mul(.017))).g, grime = wall.mul(mix(float(1).sub(smoothstep(0, 1.1, positionWorld.y.add(n2.r.mul(.8)).sub(.25))).mul(.45), float(1), 0).add(smoothstep(.52, .78, streak).mul(.32)));
  const a = texture(arm, u), base = texture(diff, u).rgb.mul(vec3(...(d.tint ?? [1, 1, 1]))); let col = base.mul(vary).mul(float(1).sub(grime)), rough = a.g, norm = normalMap(texture(nor, u), vec2(1.15));
  if (d.wet) { const w = smoothstep(.545, .62, n1.r.mul(.72).add(n2.r.mul(.28)).add(d.flood ?? 0)).mul(smoothstep(.9, .99, up)).mul(d.wet), pud = smoothstep(.45, .8, w.add(a.r.sub(.8).mul(-.6))); col = col.mul(mix(1, .42, w)); rough = mix(mix(rough, rough.mul(.72), w), .035, pud); norm = normalMap(mix(texture(nor, u), vec3(.5, .5, 1), pud.mul(.97)), vec2(1.15)); }
  m.colorNode = col; m.roughnessNode = rough.clamp(.03, 1); m.metalnessNode = a.b; m.normalNode = norm; m.aoNode = a.r; m.name = name; return m;
}
function boxGeo(b) {
  const g = new THREE.BoxGeometry(...b.s), sz = MATERIALS[b.mat].size, u = g.attributes.uv, p = g.attributes.position, n = g.attributes.normal, o = b.r ? [b.p[0] * .37, b.p[1] * .53, b.p[2] * .71] : b.p; // unrotated boxes share a world-aligned grid, so split walls stay seamless
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) + o[0], y = p.getY(i) + o[1], z = p.getZ(i) + o[2]; Math.abs(n.getX(i)) > .5 ? u.setXY(i, z / sz, y / sz) : Math.abs(n.getY(i)) > .5 ? u.setXY(i, x / sz, z / sz) : u.setXY(i, x / sz, y / sz); }
  const M = new THREE.Matrix4(); if (b.r) { const q = quatEuler(...b.r); M.makeRotationFromQuaternion(new THREE.Quaternion(q.x, q.y, q.z, q.w)); } M.setPosition(...b.p); return g.applyMatrix4(M);
}
export async function buildLevel(map, phys) {
  const root = new THREE.Group(); noiseTex = await tex('tex/gen/noise.png'); const by = {}, glow = [];
  for (const b of map.boxes) { if (b.hidden) continue; if (b.glow) { glow.push(b); continue; } const k = b.mat + (b.far ? '|far' : ''); (by[k] ??= []).push(boxGeo(b)); }
  for (const m of map.mounds) { const g = new THREE.BufferGeometry(), s = MATERIALS[m.mat].size; g.setAttribute('position', new THREE.Float32BufferAttribute(m.pos, 3)); g.setIndex(m.idx); const uvs = []; for (let i = 0; i < m.pos.length; i += 3) uvs.push(m.pos[i] / s, m.pos[i + 2] / s); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.computeVertexNormals(); (by[m.mat] ??= []).push(g); }
  const mats = {}; await Promise.all([...new Set(['concrete_a', 'rubble', ...Object.keys(by).map(k => k.split('|')[0])])].map(async k => { mats[k] = await surface(k); }));
  for (const [k, gs] of Object.entries(by)) { const g = mergeGeometries(gs), mesh = new THREE.Mesh(g, mats[k.split('|')[0]]); mesh.castShadow = mesh.receiveShadow = !k.endsWith('far'); mesh.name = k; mesh.matrixAutoUpdate = false; root.add(mesh); }
  for (const b of glow) { const m = new THREE.Mesh(new THREE.BoxGeometry(...b.s), new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(...b.glow).multiplyScalar(14) })); m.position.set(...b.p); root.add(m); }
  // loose debris: small angular chunks, placed by ray so they sit on whatever is below
  const chunks = [1, 2, 3].map(s => { const r = rng(s * 77), g = new THREE.IcosahedronGeometry(1, 0), p = g.attributes.position, seen = {}; for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(x => x.toFixed(2)).join(); const f = seen[k] ??= [.55 + r() * .7, .3 + r() * .45, .5 + r() * .8]; p.setXYZ(i, p.getX(i) * f[0], p.getY(i) * f[1], p.getZ(i) * f[2]); } g.computeVertexNormals(); return g; });
  const inst = [[], [], []], M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (const s of map.scatter) { const r = rng(s.seed), n = Math.round(s.n * settings.debris), y = s.y ?? 0; for (let i = 0; i < n; i++) { let x = s.x0 + r() * (s.x1 - s.x0), z = s.z0 + r() * (s.z1 - s.z0); const size = s.big * (.12 + Math.pow(r(), 3) * .9), rot = [r() * 6.3, r() * 6.3, r() * 6.3], k = i % 3; if (s.round && Math.hypot((x - s.x0) / (s.x1 - s.x0) * 2 - 1, (z - s.z0) / (s.z1 - s.z0) * 2 - 1) > .95) continue;
    const h = phys.ray({ x, y: y + 2.3, z }, { x: 0, y: -1, z: 0 }, 2.6); if (!h || (!s.round && Math.abs(h.point.y - y) > .1)) continue; M.compose(new THREE.Vector3(x, h.point.y + size * .12, z), q.setFromEuler(e.set(rot[0] * .1, rot[1], rot[2] * .1)), new THREE.Vector3(size, size, size)); inst[k].push(M.clone()); } }
  inst.forEach((l, k) => { if (!l.length) return; const m = new THREE.InstancedMesh(chunks[k], mats[k === 0 ? 'rubble' : 'concrete_a'], l.length); l.forEach((x, i) => m.setMatrixAt(i, x)); m.castShadow = k !== 1; m.receiveShadow = true; m.frustumCulled = false; root.add(m); });
  await buildProps(map, root); return { root, mats };
}
async function buildProps(map, root) {
  const by = {}; for (const p of map.props) (by[p.model + (p.on ? '|on' : '')] ??= []).push(p);
  await Promise.all(Object.entries(by).map(async ([key, list]) => {
    const [name, on] = key.split('|'), g = await model(`${name}_${settings.props}.glb`); g.scene.updateMatrixWorld(true);
    g.scene.traverse(o => { if (!o.isMesh) return; let mat = o.material; for (const t of [mat.map, mat.normalMap, mat.roughnessMap]) if (t) t.anisotropy = settings.aniso;
      if (/wire/.test(mat.name)) { mat.transparent = false; mat.alphaTest = .42; mat.side = THREE.DoubleSide; mat.depthWrite = true; } else if (/glass|bulb/.test(mat.name)) { mat = new THREE.MeshStandardNodeMaterial({ color: on ? 0xffffff : 0x3a3a36, roughness: .15, metalness: 0 }); if (on) { mat.emissive = new THREE.Color(1, .74, .42); mat.emissiveIntensity = 22; } } else if (name === 'cement') { const src = mat; mat = new THREE.MeshStandardNodeMaterial({ roughness: .97 }); const l = texture(src.map, uv()).rgb.dot(vec3(.2, .5, .3)); mat.colorNode = vec3(.30, .245, .165).mul(l.mul(.12).add(.82)).mul(texture(noiseTex, uv().mul(3)).r.mul(.5).add(.72)); if (src.normalMap) mat.normalNode = normalMap(texture(src.normalMap, uv()), vec2(.35)); /* plain sandbags instead of printed cement bags */ } else mat.transparent = false;
      const m = new THREE.InstancedMesh(o.geometry, mat, list.length), M = new THREE.Matrix4(), q = new THREE.Quaternion();
      list.forEach((p, i) => { const k = quatEuler(p.rx ?? 0, p.ry, 0); M.compose(new THREE.Vector3(...p.p), q.set(k.x, k.y, k.z, k.w), new THREE.Vector3().setScalar(p.scale ?? 1)); if (name === 'tyre') M.multiply(new THREE.Matrix4().makeTranslation(0, -.3, 0)); m.setMatrixAt(i, M.multiply(o.matrixWorld)); });
      m.castShadow = !/glass|bulb/.test(mat.name); m.receiveShadow = true; m.frustumCulled = false; root.add(m); });
  }));
}
