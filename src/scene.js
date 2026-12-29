// Draws the room at 208x112; CSS scales it up.
(function (root) {
  'use strict';
  const { createFire, palette } = root.Ember;
  const FLOOR = 88, GLASS = { x: 104, y: 57, w: 44, h: 25 };
  const mix = (a, b, f) => a.map((v, i) => Math.round(v + (b[i] - v) * f));
  const css = (c) => `rgb(${c.join(',')})`;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  // 3x5 digits, row by row
  const FONT = ['111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001', '111100111001111', '111100111101111', '111001001001001', '111101111101111', '111101111001111'];

  const BED = 54, FIRE = 90, STROLL = 0.45, CROSSING = 8; // pixels, pixels a frame, simulated minutes from bed to fire
  // The cat goes to the fire while the stove is warm, and back to bed when it cools.
  // It hurries when time runs fast, so it can make the trip both ways within a cycle.
  function moveCat(cat, s, still) {
    const cosy = s.body > 900 && s.power;
    const target = cosy ? (s.room > s.p.setpoint + 2.2 ? 78 : FIRE) : BED;
    const pace = Math.max(STROLL, ((FIRE - BED) * (s.t - (cat.t ?? s.t))) / CROSSING), dx = target - cat.x;
    cat.t = s.t;
    if (Math.abs(dx) <= 1) { cat.rest++; return false; }
    cat.dir = Math.sign(dx); cat.rest = 0;
    cat.x += still ? dx : cat.dir * Math.min(pace, Math.abs(dx));
    cat.frame += Math.min(1, (0.2 * pace) / STROLL);
    return true;
  }

  function createScene(canvas) {
    const c = canvas.getContext('2d');
    const fire = createFire(GLASS.w, GLASS.h);
    const glass = document.createElement('canvas');
    glass.width = GLASS.w; glass.height = GLASS.h;
    const gc = glass.getContext('2d'), img = gc.createImageData(GLASS.w, GLASS.h);
    const flakes = Array.from({ length: 34 }, () => ({ x: Math.random() * 46, y: Math.random() * 38, v: 0.15 + Math.random() * 0.3 }));
    const smoke = [];
    const cat = { x: BED, dir: 1, rest: 0, frame: 0 };
    const box = (x, y, w, h, color) => { c.fillStyle = color; c.fillRect(Math.round(x), Math.round(y), w, h); };
    const number = (n, x, y, color) => [...String(n)].forEach((d, i) => [...(FONT[d] ?? '')].forEach((on, k) => on === '1' && box(x + i * 4 + (k % 3), y + Math.floor(k / 3), 1, 1, color)));

    function drawWindow(hour, outdoor, still) {
      const day = clamp((Math.cos(((hour - 12.5) / 12) * Math.PI) + 0.15) / 0.5);
      const dusk = 1 - Math.abs(day - 0.45) / 0.45;
      let sky = mix([13, 20, 42], [134, 170, 190], day);
      if (dusk > 0) sky = mix(sky, [206, 122, 96], dusk * 0.45);
      box(24, 14, 52, 44, '#4a3527');
      box(27, 17, 46, 38, css(sky));
      if (day < 0.3) for (const [x, y] of [[33, 21], [45, 27], [61, 20], [68, 31], [38, 34]]) box(x, y, 1, 1, '#c8d2e4');
      const snowy = outdoor <= 34;
      const ground = snowy ? mix([84, 98, 126], [226, 234, 238], day) : mix([20, 30, 28], [84, 104, 70], day);
      box(27, 48, 46, 7, css(ground));
      for (const [x, h] of [[33, 13], [41, 9], [62, 16]]) for (let i = 0; i < h; i++) {
        const w = 1 + Math.floor(i / 2.4) * 2;
        box(x - (w - 1) / 2, 49 - h + i, w, 1, css(snowy && i % 5 < 2 ? ground : mix([12, 26, 26], [38, 74, 58], day)));
      }
      if (snowy) for (const f of flakes) {
        if (!still) { f.y += f.v; f.x += Math.sin(f.y / 5) * 0.12; if (f.y > 37) { f.y = 0; f.x = Math.random() * 46; } }
        box(27 + clamp(f.x, 0, 45), 17 + f.y, 1, 1, '#eef3f6');
      }
      box(49, 17, 2, 38, '#4a3527');
      box(27, 35, 46, 2, '#4a3527');
      box(22, 57, 56, 3, '#5c4331');
      return day;
    }

    function drawStove(s, still) {
      box(88, 20, 76, 68, '#58352c');
      for (let y = 0; y < 17; y++) for (let x = -1; x < 10; x++) {
        const bx = 88 + x * 8 + (y % 2) * 4, l = Math.max(88, bx), r = Math.min(164, bx + 7);
        if (r > l) box(l, 20 + y * 4, r - l, 3, ['#7b4a3a', '#70432f', '#85523f'][(x * 7 + y * 5 + 40) % 3]);
      }
      box(82, 15, 88, 6, '#4b3323'); box(82, 15, 88, 1, '#6a4a34');
      box(96, 46, 60, 42, '#17191b'); box(98, 48, 56, 1, '#34393c');
      for (let i = 0; i < 9; i++) box(103 + i * 5, 51, 3, 2, '#2b3033'); // hot-air louvres
      box(102, 55, 48, 29, '#282d30');
      fire.cells.forEach((v, i) => { const p = palette[v]; img.data.set([p[0], p[1], p[2], 255], i * 4); });
      gc.putImageData(img, 0, 0);
      c.drawImage(glass, GLASS.x, GLASS.y);
      box(116, 82, 20, 2, '#0c0d0e');
      box(125, 55, 1, 29, '#1d2123');
      box(152, 84, 2, 2, s.call && s.power ? '#ff3b22' : '#431511'); // the red call light
      if (s.phase === 'dead' && s.body > 400 && !still && smoke.length < 40) smoke.push({ x: 112 + Math.random() * 30, y: 54, a: 0.5 });
      for (let i = smoke.length - 1; i >= 0; i--) {
        const p = smoke[i];
        box(p.x, p.y, 2, 2, `rgba(150,150,150,${p.a})`);
        p.y -= 0.35; p.x += Math.random() - 0.5; p.a -= 0.006;
        if (p.a <= 0 || p.y < 2) smoke.splice(i, 1);
      }
      if (s.phase !== 'dead' && s.body < 50) smoke.length = 0;
    }

    function drawCat(s, still) {
      const walking = moveCat(cat, s, still);
      const x = Math.round(cat.x), y = 100, fur = '#c98544', dark = '#8f5626', step = Math.floor(cat.frame) % 2;
      if (walking) {
        const hx = cat.dir > 0 ? x + 6 : x - 9;
        box(x - 6, y - 8, 12, 5, fur); box(x - 3, y - 8, 1, 3, dark); box(x + 1, y - 8, 1, 3, dark);
        for (const [lx, k] of [[-5, step], [-2, 1 - step], [2, step], [4, 1 - step]]) box(x + lx + k - 0.5, y - 3, 1, 3, dark);
        box(cat.dir > 0 ? x - 8 : x + 6, y - 13, 2, 6, fur);
        box(hx - 1 + (cat.dir < 0 ? 1 : 0), y - 12, 5, 5, fur); box(hx, y - 14, 1, 2, fur); box(hx + 3, y - 14, 1, 2, fur);
        box(cat.dir > 0 ? hx + 2 : hx + 1, y - 10, 1, 1, '#1b1b16');
      } else {
        const breathe = !still && Math.floor(cat.rest / 22) % 2;
        box(x - 6, y - 5 - breathe, 13, 5 + breathe, fur); box(x - 4, y - 6 - breathe, 9, 1, fur);
        box(x - 2, y - 6 - breathe, 1, 3, dark); box(x + 1, y - 6 - breathe, 1, 3, dark);
        box(x + 4, y - 6, 5, 5, fur); box(x + 4, y - 8, 1, 2, fur); box(x + 8, y - 8, 1, 2, fur);
        box(x + 5, y - 3, 1, 1, '#1b1b16'); box(x + 7, y - 3, 1, 1, '#1b1b16');
        box(x - 7, y - 1, 9, 1, dark);
        if (cat.rest > 90 && !still) { const k = Math.floor(cat.rest / 14) % 4; box(x + 10 + k, y - 9 - k * 2, 2, 1, '#cfd6d8'); }
      }
    }

    function draw(s, still) {
      const flame = clamp(root.Ember.fuelPower(s) / root.Ember.POWER.high);
      const goal = s.phase === 'ignite' ? 0.22 * clamp(s.phaseT / 4) : flame ? 0.5 + flame * 0.5 : s.phase === 'shutdown' ? 0.35 * clamp(1 - s.phaseT / 6) : 0;
      if (still) for (let i = 0; i < 12; i++) fire.update(goal); else fire.update(goal);
      const hour = (s.t / 60) % 24;
      const warm = clamp((s.room - 60) / 12);
      box(0, 0, 208, FLOOR, css(mix([52, 68, 78], [96, 82, 72], warm)));
      box(0, FLOOR - 3, 208, 3, '#3b2b22');
      box(0, FLOOR, 208, 24, '#5a3d2a');
      for (let i = 0; i < 4; i++) { box(0, FLOOR + 5 + i * 6, 208, 1, '#4a3122'); for (let j = 0; j < 5; j++) box(((j * 47 + i * 23) % 208), FLOOR + i * 6, 1, 5, '#4a3122'); }
      const day = drawWindow(hour, s.p.outdoor, still);
      drawStove(s, still);
      box(180, 42, 18, 12, '#d6d3c6'); box(182, 44, 14, 8, '#23312c');
      number(Math.round(clamp(s.room, 0, 99)), Math.round(s.room) < 10 ? 187 : 185, 46, s.call ? '#ffa24d' : '#9fd6b4');
      box(177, 66, 24, 22, '#8a5a34'); box(177, 72, 24, 9, '#e3d3a4'); // bag of pellets
      box(183, 75, 12, 3, '#a8482c'); box(179, 64, 20, 2, '#6f4626');
      box(BED - 16, 97, 34, 9, '#4d5f72'); box(BED - 14, 98, 30, 7, '#64798e'); // cat bed
      const night = (1 - day) * (s.power ? 0.3 : 0.62);
      c.fillStyle = `rgba(8,12,26,${night})`; c.fillRect(0, 0, 208, 112);
      const lit = fire.level;
      if (lit > 0.02) {
        c.globalCompositeOperation = 'lighter';
        const g = c.createRadialGradient(126, 72, 4, 126, 72, 92);
        const k = lit * (0.2 + night * 0.55) * (still ? 1 : 0.94 + Math.random() * 0.06);
        g.addColorStop(0, `rgba(255,140,50,${k})`); g.addColorStop(1, 'rgba(255,90,20,0)');
        c.fillStyle = g; c.fillRect(0, 0, 208, 112);
        c.globalCompositeOperation = 'source-over';
      }
      drawCat(s, still);
    }
    return { draw };
  }
  Object.assign(root.Ember, { createScene, moveCat });
})(globalThis);
