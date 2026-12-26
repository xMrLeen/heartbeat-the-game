import * as THREE from 'three/webgpu';
import { texture3D, uniform, vec3, vec4, dot, positionWorld, normalWorld, cameraPosition, float } from 'three/tsl';
const { EnvironmentNode } = THREE;
let P = null; const orig = EnvironmentNode.prototype.setup;
/** Baked light volume: L1 spherical harmonics in three 3D textures, one per colour channel. */
export class ProbeVolume {
  constructor(buf, sky, g) {
    this.g = g; const n = g.nx * g.ny * g.nz * 4, all = new Uint16Array(buf); this.data = all; this.open = (sky.open[0] + sky.open[1] + sky.open[2]) || 1;
    this.tex = [0, 1, 2].map(i => { const t = new THREE.Data3DTexture(all.slice(i * n, (i + 1) * n), g.nx, g.ny, g.nz); t.format = THREE.RGBAFormat; t.type = THREE.HalfFloatType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t; });
    this.min = uniform(new THREE.Vector3(g.x0 - g.s / 2, g.y0 - g.s / 2, g.z0 - g.s / 2)); this.inv = uniform(new THREE.Vector3(1 / (g.nx * g.s), 1 / (g.ny * g.s), 1 / (g.nz * g.s))); P = this;
  }
  fetch(p) { const u = p.sub(this.min).mul(this.inv).clamp(0, 1); return this.tex.map(t => texture3D(t, u).level(0)); }
  /** Irradiance at p for normal n (TSL). */
  irradiance(p, n) { const c = this.fetch(p), b = vec4(1, n); return vec3(dot(c[0], b), dot(c[1], b), dot(c[2], b)).max(0); }
  ambient(p) { const c = this.fetch(p); return vec3(c[0].x, c[1].x, c[2].x).max(0); }
  /** Same lookup on the CPU (nearest probe), for particles and audio. */
  cpu(x, y, z) { const g = this.g, f = (v, o, n) => Math.max(0, Math.min(n - 1, Math.round((v - o) / g.s))), i = (f(x, g.x0, g.nx) + g.nx * (f(y, g.y0, g.ny) + g.ny * f(z, g.z0, g.nz))) * 4, N = g.nx * g.ny * g.nz * 4, h = THREE.DataUtils.fromHalfFloat; return [h(this.data[i]), h(this.data[N + i]), h(this.data[2 * N + i])]; }
}
export const probes = () => P;
const LIFT = .05; // share of the open sky's light added in complete darkness
// Every lit material asks the environment for soft light. With a probe volume loaded, the diffuse part comes from the
// probes and the sky reflection is dimmed by how much sky the place can see, so interiors are properly dark.
EnvironmentNode.prototype.setup = function (builder) {
  if (!P) return orig.call(this, builder);
  const ctx = builder.context, irr = ctx.irradiance, rad = ctx.radiance, r = vec3(0).toVar(), i = vec3(0).toVar();
  ctx.irradiance = i; ctx.radiance = r; orig.call(this, builder); ctx.irradiance = irr; ctx.radiance = rad;
  const toEye = cameraPosition.sub(positionWorld), bias = normalWorld.mul(.55).add(toEye.normalize().mul(toEye.length().mul(.5).min(.5))).mul(P.g.s);
  const c = P.fetch(positionWorld.add(bias)).map(x => x.toVar()), b = vec4(1, normalWorld), e = vec3(dot(c[0], b), dot(c[1], b), dot(c[2], b)).toVar(), a = c[0].x.add(c[1].x).add(c[2].x).div(P.open).clamp(0, 1), dark = a.oneMinus();
  e.addAssign(vec3(.95, .98, 1).mul(P.open * LIFT / 3).mul(dark.mul(dark).mul(dark)).mul(normalWorld.y.mul(.35).add(.85))); irr.addAssign(e); // rooms get extra soft light so that people stay visible, daylight stays as it is
  rad.addAssign(r.mul(a.mul(a.add(.25)).min(1)));
};
export const occlusionAt = p => P ? P.ambient(p).dot(vec3(1)).div(P.open).clamp(0, 1) : float(1);
