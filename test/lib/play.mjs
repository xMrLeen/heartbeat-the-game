// Plays a match bot against bot as fast as possible and returns statistics. Used by the match tests.
import { initPhysics, Physics } from '../../shared/physics.js'; import { Match, TICK } from '../../shared/match.js'; import { MAPS } from '../../shared/maps/index.js';
await initPhysics();
export function play(mode, seconds, o = {}) {
  const map = MAPS[o.map ?? 'yard'](), m = new Match({ mode, level: 'normal', size: 8, seed: 3, buyTime: 1, ...o, map }), ev = {}, zones = {}, bad = [], t0 = performance.now(); m.start(); const ready = performance.now(); let max = 0, still = 0, n = 0;
  for (let i = 0; i < seconds / TICK; i++) { const a = performance.now(); m.step(); const d = performance.now() - a; if (i > 120 && d > max) max = d; for (const e of m.take()) { ev[e.type] = (ev[e.type] ?? 0) + 1; if (e.type === 'act') ev['act:' + e.act] = (ev['act:' + e.act] ?? 0) + 1; if (e.type === 'hurt') zones[e.zone] = (zones[e.zone] ?? 0) + 1; o.onEvent?.(m, e); } if (i % 30 === 0) for (const p of m.players.values()) { if (!p.alive) continue; const s = p.s; if (![s.x, s.y, s.z, p.view.yaw, p.view.pitch, p.body.hp].every(Number.isFinite)) bad.push('NaN ' + p.id); if (s.y < -1) bad.push('fell through floor ' + p.id); n++; if (s.speed < .05) still++; } o.each?.(m, i); }
  const sim = performance.now() - ready; return { m, ev, zones, bad: [...new Set(bad)], setup: ready - t0, msPerTick: sim / (seconds / TICK), max, still: still / n, nodes: m.nav.main.length };
}
