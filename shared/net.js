/** Compact copies of a player's private state, used by the LAN server and its clients. */
const r2 = x => Math.round(x * 100) / 100;
export const packGun = g => g && ({ m: g.mag ? g.mag.n : -1, c: g.chamber, p: g.pouch.map(m => m.n), l: g.loose, a: g.act?.type ?? null, f: g.mode, s: g.spent });
export const sameGun = (g, q) => (g.mag ? g.mag.n : -1) === q.m && g.chamber === q.c && g.loose === q.l && g.pouch.map(m => m.n).join() === q.p.join();
export function applyGun(g, q) { g.mag = q.m < 0 ? null : { n: q.m }; g.chamber = q.c; g.pouch = q.p.map(n => ({ n })); g.loose = q.l; g.mode = q.f; g.spent = q.s; g.act = null; }
export const packBody = b => ({ hp: r2(b.hp), w: b.wounds, s: r2(b.stress), b: b.bandages, k: b.kits, bl: r2(b.blind), de: r2(b.deaf) });
export const applyBody = (b, q) => { b.hp = Math.max(.01, q.hp); b.wounds = q.w; b.stress = q.s; b.bandages = q.b; b.kits = q.k; b.blind = q.bl; b.deaf = q.de; };
