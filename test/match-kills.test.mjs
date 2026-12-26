import test from 'node:test'; import assert from 'node:assert/strict'; import { play } from './lib/play.mjs';
const sane = r => { assert.deepEqual(r.bad, []); assert.ok(r.msPerTick < 3, `tick ${r.msPerTick}`); assert.ok(r.still < .75, `idle ${r.still}`); };
test('free for all: everyone fights, all hit zones occur, grenades and bandages are used', () => { const r = play('ffa', 150); sane(r); assert.ok(r.ev.kill > 20, `${r.ev.kill}`); for (const z of ['head', 'torso', 'armL', 'armR']) assert.ok(r.zones[z], z); assert.ok(r.zones.torso > r.zones.head); assert.ok(r.ev.throw > 3 && r.ev['act:dressed'] > 2 && r.ev['act:reload'] > 5); });
test('team deathmatch ends at the score limit and starts again', () => { const r = play('tdm', 150, { limit: 8 }); sane(r); assert.ok(r.ev.over >= 1 && r.ev.newmatch >= 1); });
test('kill confirmed: only collected tags score', () => { const r = play('kc', 120); sane(r); assert.ok(r.ev.tag > 5); assert.ok(r.m.teams[0] + r.m.teams[1] <= r.ev.tag); });
test('hard bots beat easy bots', () => { const r = play('tdm', 200, { limit: 999, each: (m, i) => { if (i === 0) for (const p of m.players.values()) if (p.team === 1) p.brain.L = LEVELS.easy; else p.brain.L = LEVELS.hard; } }); assert.ok(r.m.teams[0] > r.m.teams[1] * 1.6, `${r.m.teams}`); });
import { LEVELS } from '../shared/bots.js';
