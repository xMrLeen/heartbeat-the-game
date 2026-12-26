export const PRESETS = {
  low:    { scale: .72, tex: '1k', shadow: 1536, shadowSoft: false, ao: false, ssr: false, volumetric: 0, taa: false, motionBlur: false, bloom: false, debris: .25, aniso: 2, sky: '2k', props: '1k' },
  medium: { scale: .8, tex: '1k', shadow: 2048, shadowSoft: true, ao: true, ssr: false, volumetric: 10, taa: true, motionBlur: true, bloom: true, debris: .6, aniso: 4, sky: '2k', props: '1k' },
  high:   { scale: 1, tex: '2k', shadow: 4096, shadowSoft: true, ao: true, ssr: true, volumetric: 18, taa: true, motionBlur: true, bloom: true, debris: 1, aniso: 8, sky: '4k', props: '2k' },
  ultra:  { scale: 1, tex: '4k', shadow: 8192, shadowSoft: true, ao: true, ssr: true, volumetric: 36, taa: true, motionBlur: true, bloom: true, debris: 1.6, aniso: 16, sky: '4k', props: '2k' },
};
/** The published version comes without the 4K files. */
export const HAS4K = typeof __HAS4K__ === 'undefined' || __HAS4K__; if (!HAS4K) for (const p of Object.values(PRESETS)) { if (p.tex === '4k') p.tex = '2k'; if (p.sky === '4k') p.sky = '2k'; }
const LOOK = { distortion: true, grain: true, aberration: true, vignette: true, autoExposure: true, sway: true, blood: true, crosshair: true };
const BASE = { preset: null, renderer: 'auto', play: { mode: 'tdm', map: 'yard', level: 'normal', size: 8, primary: 'akm', side: 'pistol' }, name: '', fov: 76, brightness: 1, sens: 1, volume: .8, showFps: true, dynRes: false, ...LOOK };
const KEY = 'heartbeat.settings.1', OLD = 'kalt' + 'front.settings.1'; // settings from before the game was renamed are taken over
try { const o = localStorage.getItem(OLD); if (o) { if (!localStorage.getItem(KEY)) localStorage.setItem(KEY, o); localStorage.removeItem(OLD); } } catch { /* private mode */ }
export const settings = { ...BASE, ...PRESETS.medium, preset: null };
try { Object.assign(settings, JSON.parse(localStorage.getItem(KEY) ?? '{}')); } catch { /* corrupt storage: keep defaults */ }
const q = new URLSearchParams(location.search); if (PRESETS[q.get('preset')]) Object.assign(settings, PRESETS[q.get('preset')], { preset: q.get('preset'), dynRes: q.get('preset') === 'low' }); if (q.get('gl')) settings.renderer = 'webgl2'; if (q.get('map')) settings.play = { ...settings.play, map: q.get('map') };
if (!HAS4K) for (const k of ['tex', 'sky']) if (settings[k] === '4k') settings[k] = '2k';
export const save = () => { try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* private mode */ } };
export const applyPreset = name => { Object.assign(settings, PRESETS[name], { preset: name, dynRes: name === 'low' }); save(); };
/** First guess from the GPU name; the menu then measures real frame times and steps down if needed. */
export function guessPreset(gpu) {
  const s = gpu.toLowerCase(), n = +(s.match(/(?:rtx|gtx|rx|arc)\s*a?(\d{3,4})/)?.[1] ?? 0);
  if (/swiftshader|llvmpipe|basic render|software/.test(s)) return 'low';
  if (/rtx/.test(s)) return n >= 5080 || n === 4090 ? 'ultra' : n % 100 >= 60 || n >= 3070 ? 'high' : 'medium';
  if (/gtx/.test(s)) return n >= 1070 ? 'medium' : 'low';
  if (/rx\s*\d/.test(s)) return n >= 7800 || (n >= 6800 && n < 7000) || (n >= 9060 && n < 9999) ? 'high' : n >= 5600 ? 'medium' : 'low';
  if (/arc/.test(s)) return n >= 580 ? 'medium' : 'low';
  if (/apple m\d+ (pro|max|ultra)/.test(s)) return 'high'; if (/apple/.test(s)) return 'medium';
  return 'low'; // Intel UHD/Iris, Radeon Graphics, phones, unknown
}
export function gpuName() { try { const gl = document.createElement('canvas').getContext('webgl2', { powerPreference: 'high-performance' }), e = gl.getExtension('WEBGL_debug_renderer_info'), n = gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER); gl.getExtension('WEBGL_lose_context')?.loseContext(); return n; } catch { return 'unknown'; } }
