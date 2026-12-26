/** Compact copies of a player's private state, used by the LAN server and its clients. */
const r2 = x => Math.round(x * 100) / 100;
export const packGun = g => g && ({ m: g.mag ? g.mag.n : -1, c: g.chamber, p: g.pouch.map(m => m.n), l: g.loose, a: g.act?.type ?? null, f: g.mode, s: g.spent });
export const sameGun = (g, q) => (g.mag ? g.mag.n : -1) === q.m && g.chamber === q.c && g.loose === q.l && g.pouch.map(m => m.n).join() === q.p.join();
export function applyGun(g, q) { g.mag = q.m < 0 ? null : { n: q.m }; g.chamber = q.c; g.pouch = q.p.map(n => ({ n })); g.loose = q.l; g.mode = q.f; g.spent = q.s; g.act = null; }
/** Closest weapon on the ground within reach of somebody at s. */
export function nearDrop(drops, s, r = 1.9) { let b = null, bd = r; for (const d of drops) { const k = Math.hypot(d.p.x - s.x, d.p.z - s.z); if (k < bd && Math.abs(d.p.y - s.y) < 1.3) { bd = k; b = d; } } return b && { drop: b, d: bd }; }
export const packBody = b => ({ hp: r2(b.hp), w: b.wounds, s: r2(b.stress), b: b.bandages, k: b.kits, bl: r2(b.blind), de: r2(b.deaf) });
export const applyBody = (b, q) => { b.hp = Math.max(.01, q.hp); b.wounds = q.w; b.stress = q.s; b.bandages = q.b; b.kits = q.k; b.blind = q.bl; b.deaf = q.de; };
