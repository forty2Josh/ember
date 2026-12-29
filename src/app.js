(function () {
  'use strict';
  const E = globalThis.Ember;
  const $ = (id) => document.getElementById(id);
  const FIELDS = [
    ['setpoint', 'Set to', 55, 76, 1, (v) => `${v}°F`],
    ['swing', 'Temperature swing', 0.5, 5, 0.5, (v) => `${v}°F`],
    ['minRun', 'Minimum run', 0, 120, 5, (v) => `${v} min`],
    ['minRest', 'Minimum rest', 0, 120, 5, (v) => `${v} min`],
    ['outdoor', 'Outdoor average', -10, 55, 1, (v) => `${v}°F`],
  ];
  const sim = E.create({ start: 64 });
  sim.t = 17 * 60;
  const scene = E.createScene($('scene'));
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const history = [];
  let paused = false, last = performance.now(), carry = 0, lastDraw = 0, nextSample = sim.t, weekTimer;

  for (const [key, label, min, max, step, show] of FIELDS) {
    const el = document.createElement('label');
    el.innerHTML = `<span>${label}</span><output></output><input type="range" min="${min}" max="${max}" step="${step}" value="${sim.p[key]}">`;
    const [out, input] = [el.querySelector('output'), el.querySelector('input')];
    const sync = () => { sim.p[key] = Number(input.value); out.textContent = show(sim.p[key]); input.setAttribute('aria-valuetext', out.textContent); };
    input.addEventListener('input', () => { sync(); queueWeek(); });
    sync();
    $('controls').append(el);
  }
  const rate = document.createElement('label');
  rate.innerHTML = '<span>Burn rate</span><select><option value="low">Low</option><option value="med" selected>Medium</option><option value="high">High</option></select>';
  rate.querySelector('select').addEventListener('change', (e) => { sim.p.rate = e.target.value; queueWeek(); });
  $('controls').append(rate);
  $('controls').addEventListener('submit', (e) => e.preventDefault());

  $('pause').addEventListener('click', () => { paused = !paused; $('pause').textContent = paused ? 'Resume' : 'Pause'; });
  $('outage').addEventListener('click', () => {
    E.setPower(sim, !sim.power);
    $('outage').setAttribute('aria-pressed', String(!sim.power));
    $('outage').textContent = sim.power ? 'Cut the power' : 'Restore the power';
    status();
  });

  const queueWeek = () => { clearTimeout(weekTimer); weekTimer = setTimeout(week, 60); };
  function week() {
    const { start, ...p } = sim.p;
    const r = E.measure(p);
    const rows = [['Fires a day', r.starts.toFixed(1)], ['Minutes per fire', r.starts ? r.minutesPerStart.toFixed(0) : '–'], ['Pellets a day', `${r.lbs.toFixed(0)} lb`], ['Room range', `${r.min.toFixed(0)}–${r.max.toFixed(0)}°F`]];
    $('numbers').innerHTML = rows.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
  }

  const STATUS = {
    off: () => (sim.call ? 'Waiting to light' : 'Idle, room is warm enough'),
    ignite: () => 'Lighting',
    burn: () => (sim.phaseT < 4 ? 'Burning on High to get going' : 'Burning'),
    shutdown: () => 'Shutting down, blower still running',
    dead: () => (sim.stats.smoke && sim.body > 400 ? 'Power is out. No blower, so smoke can get into the room' : 'Power is out'),
  };
  let said = '';
  function status() {
    const text = STATUS[sim.phase]();
    if (text !== said) $('status').textContent = said = text;
  }

  function chart() {
    const el = $('chart'), d = devicePixelRatio || 1, w = el.clientWidth, h = el.clientHeight;
    if (el.width !== Math.round(w * d)) { el.width = Math.round(w * d); el.height = Math.round(h * d); }
    const c = el.getContext('2d');
    c.setTransform(d, 0, 0, d, 0, 0);
    c.clearRect(0, 0, w, h);
    c.font = '12px ui-monospace, Menlo, monospace';
    const L = 38, B = h - 30, t1 = Math.max(sim.t, (history[0]?.t ?? 0) + 1440), t0 = t1 - 1440;
    const temps = history.map((p) => p.room), { setpoint, swing } = sim.p;
    const lo = Math.floor(Math.min(setpoint - 3, ...temps)), hi = Math.ceil(Math.max(setpoint + 3, ...temps));
    const X = (t) => L + ((t - t0) / 1440) * (w - L), Y = (v) => 8 + ((hi - v) / (hi - lo)) * (B - 14);
    c.fillStyle = '#26323a';
    c.fillRect(L, Y(setpoint + swing / 2), w - L, Y(setpoint - swing / 2) - Y(setpoint + swing / 2));
    c.fillStyle = '#9fadb3';
    for (const v of new Set([lo, setpoint, hi])) c.fillText(`${v}°`, 0, Y(v) + 4);
    for (let t = Math.ceil(t0 / 360) * 360; t < t1; t += 360) {
      const hour = (t / 60) % 24, x = X(t);
      if (x < w - 40) c.fillText(hour === 0 ? '12am' : hour === 12 ? '12pm' : hour > 12 ? `${hour - 12}pm` : `${hour}am`, x, h - 2);
    }
    c.fillStyle = '#f0913a';
    for (const p of history) if (p.burn) c.fillRect(X(p.t), B, (5 / 1440) * (w - L) + 0.6, 6);
    c.strokeStyle = '#dfe5e6'; c.lineWidth = 1.75; c.beginPath();
    history.forEach((p, i) => (i ? c.lineTo(X(p.t), Y(p.room)) : c.moveTo(X(p.t), Y(p.room))));
    c.stroke();
  }

  function frame(now) {
    const gap = Math.min(now - last, 250);
    last = now;
    if (!paused) carry += (gap / 1000) * Number($('speed').value);
    while (carry >= 0.25) {
      E.step(sim, 0.25);
      carry -= 0.25;
      if (sim.t >= nextSample) {
        history.push({ t: sim.t, room: sim.room, burn: sim.phase === 'burn' });
        nextSample += 5;
        while (history[0].t < sim.t - 1440) history.shift();
      }
    }
    const still = calm.matches;
    if (now - lastDraw > (still ? 1000 : 45) && !(paused && lastDraw && !still)) {
      lastDraw = now;
      scene.draw(sim, still);
      chart();
      status();
    }
    requestAnimationFrame(frame);
  }
  week();
  requestAnimationFrame(frame);
})();
