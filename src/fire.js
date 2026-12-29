// The classic "Doom fire": each cell copies the one below it, a little cooler and nudged sideways.
(function (root) {
  'use strict';
  const LEVELS = 36;

  function createFire(w, h, random = Math.random) {
    const cells = new Uint8Array(w * h);
    let level = 0;
    return {
      w, h, cells,
      update(target) {
        level += (target - level) * 0.08;
        for (let x = 0; x < w; x++) {
          const edge = Math.min(1, (Math.min(x, w - 1 - x) + 1) / (w * 0.22)); // pellets burn in a small pot
          cells[(h - 1) * w + x] = Math.round(LEVELS * Math.min(1, level * 1.15) * edge * (0.75 + random() * 0.25));
        }
        for (let y = 0; y < h - 1; y++) {
          for (let x = 0; x < w; x++) {
            const from = Math.max(0, Math.min(w - 1, x + Math.floor(random() * 3) - 1));
            const below = cells[(y + 1) * w + from];
            cells[y * w + x] = Math.max(0, below - Math.floor(random() * 2.7));
          }
        }
      },
      get level() { return level; },
    };
  }

  const STOPS = [[0, 18, 12, 12], [6, 74, 18, 10], [14, 176, 48, 12], [22, 232, 112, 22], [30, 250, 188, 70], [36, 255, 244, 206]];
  const palette = Array.from({ length: LEVELS + 1 }, (_, i) => {
    const k = Math.max(1, STOPS.findIndex((s) => s[0] >= i));
    const [a, b] = [STOPS[k - 1], STOPS[k]];
    const f = (i - a[0]) / (b[0] - a[0]);
    return [1, 2, 3].map((c) => Math.round(a[c] + (b[c] - a[c]) * f));
  });

  root.Ember = Object.assign(root.Ember || {}, { createFire, palette, FIRE_LEVELS: LEVELS });
})(globalThis);
