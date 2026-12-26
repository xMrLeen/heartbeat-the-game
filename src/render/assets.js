import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'; import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { settings } from '../settings.js';
export const BASE = import.meta.env.BASE_URL + 'assets/';
const bmp = new THREE.ImageBitmapLoader(); bmp.setOptions({ imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); const gltf = new GLTFLoader();
export const progress = { total: 0, done: 0, on: null }; const track = p => { progress.total++; return p.then(r => { progress.done++; progress.on?.(progress.done / progress.total); return r; }); };
export async function tex(path, srgb = false, wrap = true) { const t = new THREE.Texture(await track(bmp.loadAsync(BASE + path))); t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = settings.aniso; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; return t; }
export const model = path => track(gltf.loadAsync(BASE + 'models/' + path));
export const bin = path => track(fetch(BASE + path).then(r => { if (!r.ok) throw new Error(path + ' ' + r.status); return r.arrayBuffer(); }));
export const json = path => fetch(BASE + path).then(r => r.json());
/** Loads the sky, turned so the sun matches the baked light. `cap` clamps the sun for the reflection version. */
export async function sky(res, rot, cap, name = 'sky') {
  const t = await track(new HDRLoader().loadAsync(`${BASE}sky/${name}_${res}.hdr`)), { width: W, height: H, data } = t.image, sh = ((Math.round(rot / (2 * Math.PI) * W) % W) + W) % W, out = new Uint16Array(data.length), c = cap ? THREE.DataUtils.toHalfFloat(cap) : 0;
  for (let y = 0; y < H; y++) { const r = y * W * 4; out.set(data.subarray(r, r + (W - sh) * 4), r + sh * 4); out.set(data.subarray(r + (W - sh) * 4, r + W * 4), r); }
  if (cap) for (let i = 0; i < out.length; i++) if (i % 4 < 3 && out[i] > c) out[i] = c;
  t.image.data = out; t.mapping = THREE.EquirectangularReflectionMapping; t.needsUpdate = true; return t;
}
