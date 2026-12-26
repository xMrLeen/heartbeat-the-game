import { WEAPONS } from './weapons.js'; import { NADES } from './player.js';
/** Money and equipment of the round modes. Everybody starts a round with a pistol and a knife; the rest is bought. */
export const MONEY = { start: 3000, win: 3250, loss: 2200, kill: 300, task: 300, max: 12000 }, BUY_TIME = 15;
export const SHOP = [
  { id: 'smg', kind: 'primary', price: 1250 }, { id: 'akm', kind: 'primary', price: 2700 }, { id: 'sniper', kind: 'primary', price: 4300, note: 'scope with heat view' }, { id: 'deagle', kind: 'side', price: 650 },
  { id: 'frag', kind: 'nade', price: 300 }, { id: 'flash', kind: 'nade', price: 200 }, { id: 'smoke', kind: 'nade', price: 300 },
].map(o => ({ ...o, name: (WEAPONS[o.id] ?? NADES[o.id]).name }));
export const freshKit = () => ({ primary: null, side: 'pistol', nades: { frag: 0, flash: 0, smoke: 0 } });
/** What a purchase would do: { cost, kit, paid } or null when it is not possible. A gun bought a moment ago is taken back at full price. */
export function purchase(kit, paid, money, id) {
  const o = SHOP.find(o => o.id === id); if (!o) return null; const k = { ...kit, nades: { ...kit.nades } }, b = { ...paid }; let cost = o.price;
  if (o.kind === 'nade') { if (k.nades[id] >= NADES[id].count) return null; k.nades[id]++; } else { if (k[o.kind] === id) return null; cost -= b[o.kind] ?? 0; b[o.kind] = o.price; k[o.kind] = id; }
  return cost > money ? null : { cost, kit: k, paid: b };
}
/** Nobody moves or shoots while buying; looking around, reloading and changing weapons is allowed. */
export const holdStill = c => ({ ...c, x: 0, z: 0, sprint: false, jump: false, fire: false, nade: false, use: false, useHit: false, bandage: false, lean: 0 });
