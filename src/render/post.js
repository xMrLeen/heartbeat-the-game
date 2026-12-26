import * as THREE from 'three/webgpu';
import { pass, mrt, output, normalView, velocity, metalness, roughness, vec2, vec3, vec4, float, uniform, uv, texture, Fn, Loop, If, mix, smoothstep, rtt, getViewPosition, lightShadowMatrix, interleavedGradientNoise, screenCoordinate, packNormalToRGB, unpackRGBToNormal, renderOutput, hash, sample, projectionDepth, exp, dot, max } from 'three/tsl';
import { ao } from 'three/addons/tsl/display/GTAONode.js'; import { ssr } from 'three/addons/tsl/display/SSRNode.js'; import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { traa } from 'three/addons/tsl/display/TRAANode.js'; import { taau } from 'three/addons/tsl/display/TAAUNode.js'; import { settings } from '../settings.js'; import { probes } from './probes.js'; import { soldierFill, thermal, HEAT } from './soldiers.js';
/** The bodycam image: scene -> occlusion, reflections, light-aware fog -> temporal AA -> motion blur -> lens, exposure, film. */
export class Post {
  constructor(renderer, scene, camera, sun) {
    Object.assign(this, { renderer, scene, camera, sun }); this.exposure = 1; this.target = 1; this.frame = 0; this.busy = false;
    this.u = { exposure: uniform(1), time: uniform(0), frame: uniform(0), stress: uniform(0), blur: uniform(1), camPos: uniform(new THREE.Vector3()), camWorld: uniform(new THREE.Matrix4()), projInv: uniform(new THREE.Matrix4()), near: uniform(.03), far: uniform(500), sun: uniform(new THREE.Vector3()), sunDir: uniform(new THREE.Vector3()), fog: uniform(.0048), aspect: uniform(1.78), blind: uniform(0), low: uniform(0), hurt: uniform(0) };
    this.meter = new THREE.RenderTarget(48, 27, { type: THREE.HalfFloatType, depthBuffer: false }); this.build();
  }
  build() {
    this.pipeline?.dispose(); for (const n of this.nodes ?? []) n.dispose?.(); this.nodes = []; const s = settings, u = this.u, cam = this.camera, full = s.ao || s.ssr || s.taa || s.motionBlur, keep = n => (this.nodes.push(n), n);
    const sp = this.scenePass = keep(pass(this.scene, cam)); sp.setResolutionScale(s.scale);
    if (full) { const t = { output }; if (s.ao || s.ssr) t.normal = packNormalToRGB(normalView); if (s.taa || s.motionBlur) t.velocity = velocity; if (s.ssr) t.mr = vec4(metalness, roughness, 0, 1); const M = mrt(t); for (const k of Object.keys(t)) if (k !== 'output') M.setBlendMode(k, new THREE.BlendMode(THREE.MaterialBlending)); sp.setMRT(M); for (const k of ['normal', 'mr']) if (t[k]) sp.getTexture(k).type = THREE.UnsignedByteType; }
    const color = sp.getTextureNode('output'), depth = sp.getTextureNode('depth'); let c = color.rgb;
    const nrm = (s.ao || s.ssr) && sample(p => unpackRGBToNormal(sp.getTextureNode('normal').sample(p)));
    if (s.ao) { const a = keep(ao(depth, nrm, cam)); a.resolutionScale = .5; a.radius.value = .55; a.thickness.value = .8; a.samples.value = s.preset === 'ultra' ? 24 : 12; a.useTemporalFiltering = s.taa; const k = a.getTextureNode().r; c = c.mul(mix(k, k.mul(k), .35)); }
    if (s.ssr) { const mr = sp.getTextureNode('mr'), r = keep(ssr(color, depth, nrm, { metalnessNode: mr.r, roughnessNode: mr.g, reflectNonMetals: true, camera: cam })); r.resolutionScale = .5; r.maxDistance.value = 14; r.thickness.value = .12; r.quality.value = s.preset === 'ultra' ? .7 : .28; const k = r.getTextureNode ? r.getTextureNode() : r; c = c.add(k.rgb.mul(k.a).mul(float(1).sub(smoothstep(.12, .5, mr.g))).mul(.9)); }
    if (s.volumetric && probes() && this.sun.shadow.map) { const v = keep(rtt(this._fog(depth, s.volumetric), null, null, { type: THREE.HalfFloatType, resolutionScale: s.scale * .5 })); const t = v.sample ? p => v.sample(p) : p => texture(v, p), px = vec2(1).div(vec2(this.sizeU ??= uniform(new THREE.Vector2(1920, 1080)))).mul(2.2 / s.scale); const uvn = uv(); const f = t(uvn).mul(2).add(t(uvn.add(px))).add(t(uvn.sub(px))).add(t(uvn.add(px.mul(vec2(1, -1))))).add(t(uvn.add(px.mul(vec2(-1, 1))))).div(6); c = c.mul(f.a).add(f.rgb); }
    else { const z = getViewPosition(uv(), projectionDepth(depth.r, u.near, u.far), u.projInv).length().min(110), T = exp(z.mul(u.fog).negate()), o = probes()?.ambient(u.camPos) ?? vec3(1); c = mix(o.mul(.06), c, T); }
    let img = keep(rtt(vec4(c.min(26), 1), /* a blast must not burn itself into the temporal history */ null, null, { type: THREE.HalfFloatType, resolutionScale: s.scale }));
    if (s.taa) { const t = keep((s.scale < .999 ? taau : traa)(img, depth, sp.getTextureNode('velocity'), cam)); img = keep(rtt(t.max(0), null, null, { type: THREE.HalfFloatType })); }
    this.hdr = img;
    if (s.motionBlur) { const vel = sp.getTextureNode('velocity'), src = img, n = s.preset === 'ultra' ? 14 : 8; img = keep(rtt(Fn(() => { const p = uv(), v = vel.sample(p).xy.mul(vec2(.5, -.5)).mul(u.blur).toVar(), l = v.length(); v.mulAssign(float(.035).div(l.max(1e-5)).min(1)); const acc = vec3(0).toVar(), j = interleavedGradientNoise(screenCoordinate.add(u.frame.mul(5.588))).sub(.5); Loop(n, ({ i }) => { acc.addAssign(src.sample(p.add(v.mul(float(i).add(j).add(.5).div(n).sub(.5)))).rgb); }); return vec4(acc.div(n), 1); })(), null, null, { type: THREE.HalfFloatType })); }
    const gl = s.bloom && keep(bloom(img, .028, .7, 0));
    const final = Fn(() => {
      const p = uv().sub(.5).toVar(), r2 = p.mul(vec2(u.aspect, 1)).dot(p.mul(vec2(u.aspect, 1))).toVar(), rm = u.aspect.mul(u.aspect).add(1).mul(.25), k = s.distortion ? .23 : 0, warp = q => p.mul(r2.mul(k).mul(q).add(1).div(rm.mul(k).add(1))).add(.5);
      const g = vec3(0).toVar(); if (s.aberration) { const e = r2.mul(.0052); const f = q => p.mul(r2.mul(k).add(1).div(rm.mul(k).add(1.0))).mul(float(1).add(e.mul(q))).add(.5); g.assign(vec3(img.sample(f(-1)).r, img.sample(f(0)).g, img.sample(f(1)).b)); } else g.assign(img.sample(warp(1)).rgb);
      // heat view: people are coded as pure blue light (see soldiers.js); the rest is cold and only hints at shapes
      const heat = g.b.sub(g.r.max(g.g)).div(HEAT).clamp(0, 1), cold = dot(g.min(12), vec3(.35, .6, .05)).mul(u.exposure).toVar(); cold.assign(cold.div(cold.add(.55)).mul(.40)); const th = max(cold, smoothstep(.05, .85, heat).mul(.62).add(.38).mul(smoothstep(.04, .12, heat))).toVar();
      const iron = mix(mix(mix(vec3(.012, .010, .045), vec3(.20, .05, .42), smoothstep(0, .30, th)), vec3(.93, .30, .10), smoothstep(.34, .62, th)), vec3(1, .95, .62), smoothstep(.62, .98, th)).toVar(); const ir = iron.mul(hash(screenCoordinate.floor().dot(vec2(1, 4096)).add(u.frame.mul(7.7))).sub(.5).mul(.10).add(1));
      if (gl) g.addAssign(gl.getTextureNode ? gl.getTextureNode().sample(warp(1)).rgb : gl.rgb);
      g.mulAssign(u.exposure); if (s.vignette) g.mulAssign(mix(1, .42, smoothstep(.18, 1.05, r2.mul(u.stress.mul(1.5).add(1)))));
      g.mulAssign(mix(1, .04, smoothstep(float(1.15).sub(u.stress.mul(.95)), float(1.75).sub(u.stress.mul(.75)), r2.sqrt().mul(2)).mul(u.stress))); // tunnel vision
      g.assign(mix(g, g.mul(vec3(1.1, .16, .12)), smoothstep(.25, 1.0, r2.mul(1.6)).mul(u.hurt).mul(.85))); 
      const l = dot(g, vec3(.2126, .7152, .0722)); g.assign(mix(vec3(l), g, float(.94).sub(u.low.mul(.72))).mul(vec3(.985, 1.0, 1.015))); // small sensor: slightly washed, slightly cool
      const o = renderOutput(vec4(g, 1), THREE.AgXToneMapping, THREE.SRGBColorSpace).rgb.toVar(); o.assign(mix(o, o.mul(o).mul(float(3).sub(o.mul(2))), .32).mul(.975).add(.012));
      if (s.grain) { const q = screenCoordinate.floor().add(u.frame.mul(vec2(17.13, 9.71)).mod(4096)), n = hash(q.x.add(q.y.mul(4096))).add(hash(q.x.add(1.7).mul(1.31).add(q.y.mul(3571)))).sub(1), d = float(.05).mul(float(1).sub(dot(o, vec3(.33)).mul(.65))); o.addAssign(n.mul(d)); }
      o.assign(mix(o, ir, thermal)); o.assign(mix(o, vec3(.97, .98, 1), u.blind)); return vec4(o.clamp(0, 1), 1);
    })();
    this.pipeline = new THREE.RenderPipeline(this.renderer, final); this.pipeline.outputColorTransform = false;
    const mm = new THREE.NodeMaterial(); mm.outputNode = Fn(() => { const p = uv(), acc = vec3(0).toVar(); for (const [x, y] of [[-.25, -.25], [.25, -.25], [-.25, .25], [.25, .25]]) acc.addAssign(texture(this.hdr.value ?? this.hdr.renderTarget?.texture, p.add(vec2(x / 48, y / 27))).rgb.min(60)); return vec4(acc.mul(.25), 1); })(); mm.depthTest = mm.depthWrite = false; this.quad = new THREE.QuadMesh(mm);
  }
  /** Ray-marched haze lit by the sun (through the shadow map) and by the baked probes. Returns scattered light + transmittance. */
  _fog(depth, steps) {
    const u = this.u, P = probes(), light = this.sun, map = light.shadow.map.depthTexture;
    return Fn(() => {
      const d = projectionDepth(depth.sample(uv()).r, u.near, u.far), vp = getViewPosition(uv(), d, u.projInv), end = u.camWorld.mul(vec4(vp, 1)).xyz, ray = end.sub(u.camPos), len = ray.length().toVar(), dir = ray.div(len).toVar(), far = len.min(95).toVar(), T = float(1).toVar(), L = vec3(0).toVar();
      const j = interleavedGradientNoise(screenCoordinate.add(u.frame.mod(64).mul(5.588238))), mu = dot(dir, u.sunDir), g = .62, ph = float((1 - g * g) / 12.566).div(float(1 + g * g).sub(mu.mul(2 * g)).pow(1.5)).add(.025), prev = float(0).toVar();
      Loop(steps, ({ i }) => {
        const f = float(i).add(j).div(steps), t = f.mul(f).mul(far), dt = t.sub(prev).max(0); prev.assign(t); const p = u.camPos.add(dir.mul(t)).toVar(), dens = u.fog.mul(exp(p.y.max(0).mul(-.09))).mul(1.25);
        const sc = lightShadowMatrix(light).mul(vec4(p, 1)).xyz, q = vec3(sc.x, sc.y.oneMinus(), sc.z).toVar(), inb = q.xy.greaterThan(0).all().and(q.xy.lessThan(1).all()), lit = float(1).toVar(); If(inb, () => { lit.assign(texture(map, q.xy).compare(q.z).r); });
        const S = u.sun.mul(lit).mul(ph).add(P.ambient(p).mul(.085)).mul(dens), a = exp(dens.mul(dt).negate()); L.addAssign(S.mul(T).mul(dt)); T.mulAssign(a);
      });
      T.mulAssign(exp(len.sub(far).max(0).min(60).mul(u.fog).mul(.8).negate())); return vec4(L, T);
    })();
  }
  resize(w, h) { this.u.aspect.value = w / h; this.sizeU?.value.set(w, h); }
  render(dt) {
    const u = this.u, c = this.camera; this.frame++; u.frame.value = this.frame % 1024; u.time.value += dt; c.updateMatrixWorld(); u.camPos.value.setFromMatrixPosition(c.matrixWorld); u.camWorld.value.copy(c.matrixWorld); u.projInv.value.copy(c.projectionMatrixInverse); u.near.value = c.near; u.far.value = c.far; u.blur.value = Math.min(1.6, .5 / Math.max(dt, .002) / 60);
    this.exposure += (this.target - this.exposure) * (1 - Math.exp(-dt * (this.target < this.exposure ? 3.2 : 1.5))); u.exposure.value = (settings.autoExposure ? this.exposure : 1) * (settings.brightness ?? 1); soldierFill.value = 1 / u.exposure.value;
    this.pipeline.render(); if (settings.autoExposure && this.frame % 6 === 0 && !this.busy) this._measure();
  }
  async _measure() {
    this.busy = true; const r = this.renderer, old = r.getRenderTarget();
    try {
      r.setRenderTarget(this.meter); this.quad.render(r); r.setRenderTarget(old); const px = await r.readRenderTargetPixelsAsync(this.meter, 0, 0, 48, 27), h = px instanceof Uint16Array ? THREE.DataUtils.fromHalfFloat : x => x, stride = Math.round(px.length / 27 / 4) * 4; let s = 0, w = 0;
      for (let y = 0; y < 27; y++) for (let x = 0; x < 48; x++) { const i = y * stride + x * 4, l = .2126 * h(px[i]) + .7152 * h(px[i + 1]) + .0722 * h(px[i + 2]); if (!Number.isFinite(l)) continue; const k = 1 - .65 * Math.min(1, Math.hypot(x / 47 - .5, y / 26 - .5) * 1.6); s += Math.log(l + 1e-4) * k; w += k; }
      const key = Math.exp(s / w); this.key = key; this.target = (this.ev ?? 1) * Math.min(16, Math.max(.12, .23 / Math.pow(key + .004, .87)));
    } catch (e) { this.meterError = String(e); } finally { this.busy = false; }
  }
}
