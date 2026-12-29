import test from 'node:test';
import assert from 'node:assert/strict';
import '../src/model.js';
import '../src/fire.js';
import '../src/scene.js';

const E = globalThis.Ember;

for (const speed of [2, 10, 60]) test(`at ${speed} simulated minutes a second, the cat reaches the fire and its bed in every cycle`, () => {
  const s = E.create({ start: 64 }), cat = { x: 54, dir: 1, rest: 0, frame: 0 }, trips = [];
  let warm = null, nearest = 0, carry = 0;
  while (s.t < 3 * 1440) {
    for (carry += speed * 0.05; carry >= 0.25; carry -= 0.25) E.step(s, 0.25); // the page draws about 20 times a second
    const now = s.body > 900;
    if (now !== warm) { if (warm !== null) trips.push([warm, nearest]); warm = now; nearest = cat.x; }
    E.moveCat(cat, s, false);
    nearest = now ? Math.max(nearest, cat.x) : Math.min(nearest, cat.x);
  }
  assert.ok(trips.length > 10, `${trips.length} spells`);
  for (const [hot, x] of trips) assert.ok(hot ? x >= 77 : x <= 55, `${hot ? 'fire' : 'bed'}: only got to ${x}`);
  assert.ok(trips.filter(([hot, x]) => hot && x >= 89).length > 5, 'gets right up to the hearth');
});
