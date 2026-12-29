// Room + stove + thermostat model. Units: °F, minutes, BTU.
// A classic script (no imports), so index.html works straight from disk; Node loads it for its side effect.
(function (root) {
  'use strict';

  const DEFAULTS = Object.freeze({
    setpoint: 68, // °F
    swing: 2, // °F, total: on at setpoint - swing/2, off at setpoint + swing/2
    minRun: 30, // minutes the thermostat must keep calling
    minRest: 20, // minutes it must stay quiet
    rate: 'med', // low | med | high
    outdoor: 30, // daily mean, °F
    outdoorAmp: 7, // half the day/night range, °F
    ua: 250, // room heat loss, BTU/h per °F
    capacity: 2500, // room heat storage, BTU per °F
  });

  const POWER = Object.freeze({ low: 12000, med: 20000, high: 30000 }); // BTU/h delivered
  const BTU_PER_LB = 6400; // delivered per pound of pellets
  const IGNITE_MIN = 5;
  const HIGH_START_MIN = 4; // manual: starts on High for about 4 minutes
  const SHUTDOWN_MIN = 18; // manual: exhaust blower runs about 18 minutes
  const BODY_TAU = 12; // minutes for the stove body to give up its heat

  function create(params) {
    const p = { ...DEFAULTS, ...params };
    return {
      p,
      t: 0,
      room: p.start ?? p.setpoint,
      body: 0, // BTU stored in the stove body
      phase: 'off', // off | ignite | burn | shutdown | dead
      phaseT: 0,
      call: false,
      callT: Infinity, // minutes since the call last changed
      power: true,
      stats: { starts: 0, smoke: 0, lbs: 0, burnMin: 0, lossBtu: 0, heatBtu: 0, min: Infinity, max: -Infinity },
    };
  }

  const outdoorAt = (p, t) => p.outdoor + p.outdoorAmp * Math.cos(((t / 60 - 15) / 24) * 2 * Math.PI);

  function setPhase(s, phase) {
    s.phase = phase;
    s.phaseT = 0;
    if (phase === 'ignite') s.stats.starts++;
  }

  function thermostat(s, dt) {
    s.callT += dt;
    const { setpoint, swing, minRun, minRest } = s.p;
    if (!s.call && s.room <= setpoint - swing / 2 && s.callT >= minRest) {
      s.call = true;
      s.callT = 0;
    } else if (s.call && s.room >= setpoint + swing / 2 && s.callT >= minRun) {
      s.call = false;
      s.callT = 0;
    }
  }

  function stove(s, dt) {
    s.phaseT += dt;
    if (!s.power) return;
    if (s.phase === 'off' && s.call) setPhase(s, 'ignite');
    else if ((s.phase === 'ignite' || s.phase === 'burn') && !s.call) setPhase(s, 'shutdown');
    else if (s.phase === 'ignite' && s.phaseT >= IGNITE_MIN) setPhase(s, 'burn');
    else if (s.phase === 'shutdown' && s.phaseT >= SHUTDOWN_MIN) setPhase(s, 'off');
  }

  function fuelPower(s) {
    if (!s.power || s.phase !== 'burn') return 0;
    return s.phaseT < HIGH_START_MIN ? POWER.high : POWER[s.p.rate];
  }

  // The thermostat has its own batteries, so it keeps calling through an outage.
  function setPower(s, on) {
    if (on === s.power) return;
    s.power = on;
    if (on) return setPhase(s, 'shutdown'); // manual: always a shutdown cycle before restarting
    if (s.phase === 'burn') s.stats.smoke++;
    setPhase(s, 'dead');
  }

  function step(s, dt) {
    thermostat(s, dt);
    stove(s, dt);
    const fuel = (fuelPower(s) * dt) / 60;
    const given = s.body * (1 - Math.exp(-dt / BODY_TAU));
    const loss = (s.p.ua * (s.room - outdoorAt(s.p, s.t)) * dt) / 60;
    s.body += fuel - given;
    s.room += (given - loss) / s.p.capacity;
    s.t += dt;
    const k = s.stats;
    k.lbs += fuel / BTU_PER_LB;
    k.heatBtu += fuel;
    k.lossBtu += loss;
    if (s.phase === 'burn') k.burnMin += dt;
    k.min = Math.min(k.min, s.room);
    k.max = Math.max(k.max, s.room);
    return s;
  }

  // Settle for a day, then measure.
  function measure(params, days = 7, dt = 0.5) {
    const s = create(params);
    const run = (n) => { for (let i = 0; i < n; i++) step(s, dt); };
    run(1440 / dt);
    s.stats = { ...create(params).stats };
    run((days * 1440) / dt);
    const k = s.stats;
    return {
      starts: k.starts / days,
      lbs: k.lbs / days,
      burnHours: k.burnMin / 60 / days,
      minutesPerStart: k.starts ? k.burnMin / k.starts : 0,
      min: k.min,
      max: k.max,
    };
  }

  root.Ember = Object.assign(root.Ember || {}, {
    DEFAULTS, POWER, SHUTDOWN_MIN, create, step, setPower, fuelPower, outdoorAt, measure,
  });
})(globalThis);
