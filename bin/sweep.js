#!/usr/bin/env node
// Compare thermostat settings: npm run sweep -- [outdoor °F] [low|med|high]
import '../src/model.js';
const { measure, POWER } = globalThis.Ember;
const outdoor = Number(process.argv[2] ?? 30);
const rate = process.argv[3] ?? 'med';
if (!Number.isFinite(outdoor) || !(rate in POWER)) {
  console.error('usage: npm run sweep -- [outdoor °F] [low|med|high]');
  process.exit(1);
}
console.log(`Outdoor average ${outdoor}°F, ${rate} burn, 68°F setpoint, 20 min minimum rest\n`);
console.log('swing  min run  starts/day  min/fire  lb/day  room range');
for (const swing of [0.5, 1, 2, 3, 4]) {
  for (const minRun of [0, 30, 60]) {
    const r = measure({ outdoor, rate, swing, minRun });
    console.log([
      `${swing}°`.padEnd(5), `${minRun} min`.padStart(7), r.starts.toFixed(1).padStart(10),
      r.minutesPerStart.toFixed(0).padStart(8), r.lbs.toFixed(1).padStart(6), ` ${r.min.toFixed(1)}–${r.max.toFixed(1)}°F`,
    ].join('  '));
  }
}
