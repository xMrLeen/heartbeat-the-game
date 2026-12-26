// Downloads the CC0 source assets from Poly Haven. Usage: node tools/fetch-assets.mjs <rawDir> [new] (new = only the assets added for the maps souk, harbour and village)
import fs from 'node:fs'; import path from 'node:path';
const raw = process.argv[2]; if (!raw) throw new Error('usage: fetch-assets.mjs <rawDir>');
const UA = { 'User-Agent': 'asset-fetcher/1.0' };
export const TEXTURES = ['concrete_wall_006','concrete_wall_007','damaged_plaster','factory_brick','asphalt_02','damaged_concrete_floor','concrete_debris','worn_corrugated_iron','rusty_metal_04','green_metal_rust','metal_grate_rusty','weathered_brown_planks'];
export const MODELS = ['concrete_road_barrier_02','Barrel_01','barrel_03','wooden_crate_02','old_military_crate','wooden_military_crate','ammo_box','covered_car','old_tyre','metal_trash_can','modular_chainlink_fence','street_lamp_02','industrial_wall_lamp','hanging_industrial_lamp','rollershutter_door','trashbag','metal_jerrycan_green','cardboard_box_01','propane_tank','tool_cart','plastic_monobloc_chair_01','metal_tool_chest'];
const HDRI = 'kloofendal_28d_misty_puresky';
export const TEXTURES2 = ['sandy_gravel_02','clay_plaster','sandstone_blocks_05','cobblestone_floor_04','clay_roof_tiles_02','pavement_02','brown_mud_dry','white_stucco_02'], MODELS2 = ['cement_bag','wine_barrel_01','wooden_table_02','fire_hydrant','exterior_aircon_unit','dead_tree_trunk','utility_box_01','wicker_basket_01','planter_box_01','wooden_ladder','street_lamp_01','water_manhole_cover'], HDRI2 = { souk: 'kloofendal_43d_clear_puresky', harbour: 'qwantani_night_puresky', village: 'kloofendal_overcast_puresky' };
const only = process.argv[3] === 'new', TX = only ? TEXTURES2 : [...TEXTURES, ...TEXTURES2], MD = only ? MODELS2 : [...MODELS, ...MODELS2];
const jobs = [];
const api = async k => (await fetch('https://api.polyhaven.com/files/' + k, { headers: UA })).json();
const add = (url, out) => jobs.push([url, path.join(raw, out)]);
await Promise.all([
  ...TX.map(async t => { const f = await api(t); for (const r of ['1k','2k','4k']) for (const [m,n] of [['Diffuse','diff'],['nor_gl','nor'],['arm','arm']]) { const u = f[m]?.[r]?.jpg?.url; if (!u) { console.log('MISSING', t, m, r); continue; } add(u, `tex/${t}/${n}_${r}.jpg`); } }),
  ...MD.map(async m => { const g = (await api(m)).gltf['2k'].gltf; add(g.url, `models/${m}/${m}.gltf`); for (const [n, i] of Object.entries(g.include)) { if (n.includes('..')) throw new Error('bad path'); add(i.url, `models/${m}/${n}`); } }),
  ...[...(only ? [] : [['', HDRI]]), ...Object.entries(HDRI2)].map(async ([n, h]) => { const f = await api(h); for (const r of ['1k','2k','4k']) add(f.hdri[r].hdr.url, `hdri/${n ? n + '_' : 'sky_'}${r}.hdr`); }),
]);
let done = 0, bytes = 0; const q = jobs.filter(([, o]) => !fs.existsSync(o));
await Promise.all(Array.from({ length: 12 }, async () => { for (let j; (j = q.shift());) {
  const [u, o] = j; fs.mkdirSync(path.dirname(o), { recursive: true });
  for (let t = 0; t < 4; t++) try { const r = await fetch(u, { headers: UA }); if (!r.ok) throw new Error(r.status); const b = Buffer.from(await r.arrayBuffer()); fs.writeFileSync(o + '.part', b); fs.renameSync(o + '.part', o); done++; bytes += b.length; break; } catch (e) { if (t === 3) console.log('FAIL', u, e.message); }
} }));
console.log(`${done} files, ${(bytes / 1e6).toFixed(0)} MB`);
