import test from 'node:test';
import assert from 'node:assert/strict';
import '../src/model.js';
import '../src/fire.js';
const E = globalThis.Ember;

const rng = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const run = (s, minutes, dt = 0.5) => { for (let i = 0; i < minutes / dt; i++) E.step(s, dt); return s; };

test('energy is conserved', () => {
  const s = E.create({ start: 60 });
  run(s, 3 * 1440);
  const stored = (s.room - 60) * s.p.capacity + s.body;
  assert.ok(Math.abs(s.stats.heatBtu - s.stats.lossBtu - stored) < 1);
});

test('an unheated room drifts to the outdoor temperature', () => {
  const s = E.create({ start: 68, setpoint: -100, outdoor: 30, outdoorAmp: 0 });
  run(s, 10 * 1440);
  assert.ok(Math.abs(s.room - 30) < 0.01);
  assert.equal(s.stats.starts, 0);
});

test('a wider swing never means more starts', () => {
  const starts = [0.5, 1, 2, 3, 4].map((swing) => E.measure({ swing, minRun: 0 }).starts);
  for (let i = 1; i < starts.length; i++) assert.ok(starts[i] <= starts[i - 1] + 0.15, starts.join(', '));
});

test('minimum run and rest times are honoured', () => {
  const s = E.create({ swing: 0.5, minRun: 40, minRest: 25 });
  let last = s.call, since = Infinity;
  for (let i = 0; i < 5 * 2880; i++) {
    E.step(s, 0.5);
    since += 0.5;
    if (s.call !== last) {
      assert.ok(since >= (last ? 40 : 25), `changed after ${since} min`);
      last = s.call;
      since = 0;
    }
  }
});

test('losing power mid-burn stops the fire; it runs a shutdown cycle, then relights', () => {
  const s = E.create({ start: 60 });
  run(s, 30);
  assert.equal(s.phase, 'burn');
  E.setPower(s, false);
  E.setPower(s, false);
  assert.equal(s.stats.smoke, 1);
  run(s, 60);
  assert.equal(E.fuelPower(s), 0);
  assert.equal(s.phase, 'dead');
  E.setPower(s, true);
  run(s, E.SHUTDOWN_MIN - 1);
  assert.equal(s.phase, 'shutdown');
  run(s, 10);
  assert.equal(s.phase, 'burn');
  assert.equal(s.stats.starts, 2);
});

test('results barely depend on the time step', () => {
  const a = E.measure({}, 7, 0.5), b = E.measure({}, 7, 0.1);
  assert.ok(Math.abs(a.lbs - b.lbs) / b.lbs < 0.02, `${a.lbs} vs ${b.lbs}`);
  assert.ok(Math.abs(a.starts - b.starts) <= 0.5);
});

test('random settings and outages never produce nonsense', () => {
  const r = rng(7);
  for (let n = 0; n < 60; n++) {
    const s = E.create({ setpoint: 55 + r() * 20, swing: 0.5 + r() * 4, minRun: r() * 90, minRest: r() * 60,
      outdoor: -10 + r() * 60, rate: ['low', 'med', 'high'][Math.floor(r() * 3)] });
    for (let i = 0; i < 2880; i++) {
      if (r() < 0.002) E.setPower(s, !s.power);
      E.step(s, 0.5);
      assert.ok(Number.isFinite(s.room) && s.room > -40 && s.room < 160 && s.body >= 0);
      if (!s.power) assert.equal(E.fuelPower(s), 0);
    }
  }
});

test('fire stays in range, burns when fed and dies when starved', () => {
  const f = E.createFire(40, 24, rng(1));
  const sum = () => f.cells.reduce((a, b) => a + b, 0);
  assert.equal(E.palette.length, E.FIRE_LEVELS + 1);
  for (let i = 0; i < 200; i++) f.update(1);
  assert.ok(sum() > 3000);
  assert.ok(Math.max(...f.cells) <= E.FIRE_LEVELS);
  for (let i = 0; i < 400; i++) f.update(0);
  assert.equal(sum(), 0);
});
