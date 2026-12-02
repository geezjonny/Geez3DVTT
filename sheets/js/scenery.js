// Backdrop for the character pages: dusk mountains, a river, pine woods and a dragon on the wing, all drawn in code.
// One scene for both table themes: Pixel draws it a quarter size with a stepped palette, Dark draws it full size.
(() => {
  const root = document.documentElement;
  const layer = (css) => { const c = document.createElement('canvas'); c.setAttribute('aria-hidden', 'true'); c.style.cssText = 'position:fixed;pointer-events:none;z-index:-1;' + css; return c; };
  const back = layer('inset:0;width:100%;height:100%'), dragon = layer('left:0;top:9vh');
  let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const shape = (g, fill, points) => { g.beginPath(); points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fillStyle = fill; g.fill(); };
  const fade = (g, y0, y1, ...stops) => { const f = g.createLinearGradient(0, y0, 0, y1); stops.forEach((c, i) => f.addColorStop(i / (stops.length - 1), c)); return f; };

  function range(g, w, h, base, tall, peaks, fill, snow) {
    const step = w / peaks, pts = [[-step, h]];
    const tops = [];
    for (let i = -1; i <= peaks; i++) {
      const x = i * step + rnd() * step * .5, y = base - tall * (.45 + rnd() * .55);
      pts.push([x, base - tall * rnd() * .2], [x + step * .5, y]); tops.push([x + step * .5, y, x, pts[pts.length - 2][1]]);
    }
    pts.push([w + step, base], [w + step, h]);
    shape(g, fill, pts);
    if (snow) for (const [x, y, lx, ly] of tops) {
      const k = .3, dx = (x - lx) * k, dy = (ly - y) * k;
      shape(g, snow, [[x, y], [x - dx, y + dy], [x - dx * .4, y + dy * .7], [x, y + dy * 1.15], [x + dx * .35, y + dy * .65], [x + dx * .8, y + dy * .95]]);
    }
  }
  function pine(g, x, y, tall, fill) {
    g.fillStyle = '#1a100b'; g.fillRect(x - tall * .04, y - tall * .18, tall * .08, tall * .2);
    for (let i = 0; i < 3; i++) { const top = y - tall + i * tall * .22, wide = tall * (.17 + i * .07); shape(g, fill, [[x, top], [x + wide, top + tall * .42], [x - wide, top + tall * .42]]); }
  }

  function scene(g, w, h) {
    seed = 20261202;
    const horizon = h * .62, unit = Math.min(w, h);
    g.fillStyle = fade(g, 0, horizon, '#0b1030', '#2b2358', '#7a3f6a', '#d9794f'); g.fillRect(0, 0, w, h);
    for (let i = 0; i < 110; i++) { g.fillStyle = `rgba(255,244,214,${.25 + rnd() * .65})`; const r = unit * (.001 + rnd() * .0022); g.fillRect(rnd() * w, rnd() * h * .4, r * 2, r * 2); }
    const mx = w * .8, my = h * .2, mr = unit * .065;
    const halo = g.createRadialGradient(mx, my, mr * .6, mx, my, mr * 4); halo.addColorStop(0, '#ffe9b866'); halo.addColorStop(1, '#ffe9b800');
    g.fillStyle = halo; g.fillRect(0, 0, w, horizon);
    g.fillStyle = '#fbecc4'; g.beginPath(); g.arc(mx, my, mr, 0, 7); g.fill();
    range(g, w, h, horizon, h * .34, Math.max(3, Math.round(w / h * 3.2)), fade(g, h * .3, horizon, '#4a3f73', '#6d4a70'), '#d8cfe8');
    range(g, w, h, horizon + h * .03, h * .22, Math.max(4, Math.round(w / h * 4.4)), fade(g, h * .45, horizon, '#2c2a52', '#3b2f4e'), '#9d93bd');
    g.fillStyle = fade(g, horizon, h, '#274238', '#101f18'); g.fillRect(0, horizon, w, h - horizon);
    // the river winds out of the hills, widening toward the viewer
    const left = [], right = [];
    for (let i = 0; i <= 40; i++) { const t = i / 40, y = horizon + (h - horizon) * t, x = w * .74 + Math.sin(t * 5.2 + .6) * w * .09 * (.35 + t) - w * .06 * t, half = unit * .008 + w * .12 * t * t; left.push([x - half, y]); right.unshift([x + half, y]); }
    shape(g, fade(g, horizon, h, '#e79a6c', '#4d6fa3', '#1d3a63'), [...left, ...right]);
    g.strokeStyle = '#cfe6ff66'; g.lineWidth = Math.max(1, unit * .003);
    for (let i = 4; i < 40; i += 2) { const [lx, y] = left[i], rx = right[40 - i][0], at = lx + (rx - lx) * (.15 + rnd() * .5); g.beginPath(); g.moveTo(at, y); g.lineTo(at + (rx - lx) * .25, y); g.stroke(); }
    // woods: small and hazy at the back, tall and dark up front, never standing in the water
    for (const [row, count, size, fill] of [[.02, 70, .04, '#233b45'], [.2, 34, .07, '#19332b'], [.52, 16, .12, '#10261c'], [.98, 11, .2, '#091710']])
      for (let i = 0; i < count; i++) {
        const t = Math.max(0, Math.min(1, row + (rnd() - .5) * .1)), y = horizon + (h - horizon) * t, x = (i + rnd()) / count * w;
        const tall = unit * size * (.7 + rnd() * .6), reach = tall * .36;
        // a tree may neither stand in the water nor tower over the stretch just behind it
        const wet = left.some(([lx, ly], k) => ly <= y + 2 && ly >= y - tall && x + reach > lx && x - reach < right[40 - k][0]);
        if (!wet) pine(g, x, y, tall, fill);
      }
  }

  // A side-on dragon flying right, drawn in a 200 x 120 box; flap runs -1 (wings down) to 1 (wings up).
  function beast(g, flap) {
    const lift = 44 * flap;
    const wing = (x, dim) => shape(g, dim, [[x, 62], [x - 8, 62 - lift * .7], [x - 22, 62 - lift * 1.25], [x - 36, 62 - lift * .55], [x - 40, 62 - lift * .85], [x - 52, 62 - lift * .3], [x - 56, 62 - lift * .55], [x - 62, 66], [x - 24, 68]]);
    wing(128, '#2a0f14');
    shape(g, '#16080b', [[4, 52], [14, 58], [10, 66], [26, 64], [52, 72], [76, 64], [112, 58], [134, 62], [150, 52], [160, 38], [172, 34], [194, 42], [180, 45], [192, 50], [170, 50], [160, 62], [146, 74], [124, 80], [96, 78], [70, 74], [48, 80], [26, 74], [12, 72], [16, 66]]);
    shape(g, '#16080b', [[162, 36], [150, 22], [168, 33]]); shape(g, '#16080b', [[100, 76], [94, 94], [104, 90], [108, 78]]); shape(g, '#16080b', [[130, 76], [132, 92], [140, 86], [138, 74]]);
    g.fillStyle = '#ffb14a'; g.fillRect(171, 38, 5, 3);
    wing(112, '#4a1a20');
  }

  let pixel = false, frame = 0;
  function paint() {
    pixel = root.dataset.skin === 'pixel';
    const scale = pixel ? 1 / 4 : Math.min(2, devicePixelRatio || 1);
    back.width = Math.max(1, Math.round(innerWidth * scale)); back.height = Math.max(1, Math.round(innerHeight * scale));
    const g = back.getContext('2d', { willReadFrequently: pixel }); scene(g, back.width, back.height);
    g.fillStyle = '#08060a40'; g.fillRect(0, 0, back.width, back.height);   // keeps loose text readable
    if (pixel) { const img = g.getImageData(0, 0, back.width, back.height), d = img.data; for (let i = 0; i < d.length; i++) if (i % 4 !== 3) d[i] = Math.round(d[i] / 20) * 20; g.putImageData(img, 0, 0); }
    const wide = Math.max(120, Math.min(260, innerWidth * .22));
    dragon.width = pixel ? 50 : 400; dragon.height = pixel ? 30 : 240;
    dragon.style.width = wide + 'px'; dragon.style.height = wide * .6 + 'px';
    back.style.imageRendering = dragon.style.imageRendering = pixel ? 'pixelated' : 'auto';
    flap();
  }
  function flap() {
    const g = dragon.getContext('2d'), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    g.setTransform(dragon.width / 200, 0, 0, dragon.height / 120, 0, 0); g.clearRect(0, 0, 200, 120);
    beast(g, still ? .8 : [1, .45, -.2, -.6, -.2, .45][frame % 6]);
  }

  addEventListener('DOMContentLoaded', () => {
    document.body.prepend(back, dragon); root.classList.add('scenic'); paint();
    new MutationObserver(paint).observe(root, { attributes: true, attributeFilter: ['data-skin'] });
    let width = innerWidth; addEventListener('resize', () => { if (Math.abs(innerWidth - width) > 1 || Math.abs(innerHeight - back.clientHeight) > 1) { width = innerWidth; paint(); } });
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { dragon.style.left = '62vw'; return; }
    dragon.animate([{ transform: 'translate(-30vw, 3vh)' }, { transform: 'translate(40vw, -3vh)' }, { transform: 'translate(110vw, 2vh)' }], { duration: 38000, iterations: Infinity, delay: -9000 });
    setInterval(() => { if (!document.hidden) { frame++; flap(); } }, 150);
  });
})();
