import * as THREE from 'three/webgpu';
import { instanceIndex, hash, uniform, vec2, vec3, vec4, float, positionGeometry, texture, mod, uv, smoothstep, mrt, varying } from 'three/tsl';
import { probes } from './probes.js'; import { GROUP } from '../../shared/physics.js';
const SIZE = 22, TALL = 11, N = 2600;
/** Falling rain around the camera. A height map of the roofs keeps houses dry. */
export class Rain {
  constructor(scene, map, phys) {
    const b = map.bounds, st = .5, w = Math.ceil((b.x1 - b.x0) / st), h = Math.ceil((b.z1 - b.z0) / st), d = new Float32Array(w * h * 4); for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) { const r = phys.ray({ x: b.x0 + (x + .5) * st, y: 30, z: b.z0 + (z + .5) * st }, { x: 0, y: -1, z: 0 }, 32, GROUP.worldQuery); d[(z * w + x) * 4] = r ? 30 - r.t : 0; }
    const roof = new THREE.DataTexture(d, w, h, THREE.RGBAFormat, THREE.FloatType); roof.needsUpdate = true; this.t = uniform(0); this.zoom = uniform(1); this.cam = uniform(new THREE.Vector3());
    const i = instanceIndex, R = k => hash(i.add(k * 7919)), c = this.cam, box = vec3(SIZE, TALL, SIZE), seed = vec3(R(1), R(2), R(3)).mul(box), fall = vec3(this.t.mul(.9), this.t.mul(R(4).mul(2).add(9)).negate(), 0), p = mod(seed.add(fall).sub(c), box).sub(box.mul(vec3(.5, .42, .5))).add(c);
    const at = vec2(p.x.sub(b.x0).div(b.x1 - b.x0), p.z.sub(b.z0).div(b.z1 - b.z0)), dry = p.y.greaterThan(texture(roof, at).level(0).r).select(float(1), float(0)), to = p.sub(c), right = vec3(to.z, 0, to.x.negate()).normalize(), dist = to.length();
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }); m.positionNode = p.add(right.mul(positionGeometry.x.mul(.0075).mul(this.zoom).mul(dist.mul(.16).add(1))).add(vec3(-.03, .34, 0).mul(positionGeometry.y)).mul(dry));
    const L = varying(probes()?.ambient(p) ?? vec3(.2)); m.colorNode = L.mul(1.15).add(.006); m.opacityNode = smoothstep(0, .5, uv().y).mul(smoothstep(1, .5, uv().y)).mul(varying(smoothstep(.5, 1.6, dist).mul(smoothstep(SIZE * .5, SIZE * .3, dist)))).mul(.55); m.mrtNode = mrt({ velocity: vec4(0), normal: vec4(0), mr: vec4(0) });
    const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), m, N); mesh.frustumCulled = false; mesh.renderOrder = 5; const I = new THREE.Matrix4(); for (let k = 0; k < N; k++) mesh.setMatrixAt(k, I); scene.add(mesh);
  }
  update(dt, cam) { this.t.value = (this.t.value + dt) % 3600; this.cam.value.setFromMatrixPosition(cam.matrixWorld); this.zoom.value = Math.min(1, cam.fov / 76) ** 1.2; /* drops stay thin in the scope */ }
}
