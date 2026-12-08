// Walls, floors, the wooden door and its frame, painted in code (no image files). Each painter draws a colour picture and
// a height picture together; the height becomes the normal map, so flat boxes still catch the light like carved ones.
// Floors repeat on every edge (512 x 512, one square), walls repeat left to right (512 x 768, one square by 1.5 high).

let seed = 0;
const rnd = (a = 0, b = 1) => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return a + seed / 4294967296 * (b - a); };
const pick = (list) => list[Math.floor(rnd(0, list.length))];
const rgb = (hex, k = 1) => { const n = parseInt(hex.slice(1), 16); return `rgb(${[n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.min(255, Math.round(v * k)))})`; };
const grey = (v) => `rgb(${v},${v},${v})`;

// One pair of canvases and the shapes drawn on both. Every shape wraps round the edges, which is what makes tiles repeat.
function easel(w, h) {
  const [color, height] = [0, 1].map(() => Object.assign(document.createElement("canvas"), { width: w, height: h }));
  const g = color.getContext("2d"), d = height.getContext("2d", { willReadFrequently: true });
  const wrap = (x, y, reach, draw) => { for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) if (x + dx > -reach && x + dx < w + reach && y + dy > -reach && y + dy < h + reach) draw(x + dx, y + dy); };
  const fill = (c, z) => { g.fillStyle = c; g.fillRect(0, 0, w, h); d.fillStyle = grey(z); d.fillRect(0, 0, w, h); };
  const poly = (ctx, pts, style) => { ctx.beginPath(); pts.forEach(([x, y], i) => ctx[i ? "lineTo" : "moveTo"](x, y)); ctx.closePath(); ctx.fillStyle = style; ctx.fill(); };
  const dot = (x, y, r, c, z) => wrap(x, y, r, (px, py) => { for (const [ctx, s] of [[g, c], [d, z == null ? null : grey(z)]]) if (s) { ctx.beginPath(); ctx.arc(px, py, r, 0, 7); ctx.fillStyle = s; ctx.fill(); } });
  const rect = (x, y, rw, rh, c, z) => wrap(x, y, Math.max(rw, rh), (px, py) => { if (c) { g.fillStyle = c; g.fillRect(px, py, rw, rh); } if (z != null) { d.fillStyle = grey(z); d.fillRect(px, py, rw, rh); } });
  const line = (pts, c, width, z) => wrap(pts[0][0], pts[0][1], Math.max(w, h) / 2, (px, py) => {
    for (const [ctx, s] of [[g, c], [d, z == null ? null : grey(z)]]) if (s) { ctx.beginPath(); pts.forEach(([x, y], i) => ctx[i ? "lineTo" : "moveTo"](x - pts[0][0] + px, y - pts[0][1] + py)); ctx.strokeStyle = s; ctx.lineWidth = width; ctx.stroke(); }
  });
  // a rounded or angular stone: dark rim, lit face a little up and left, domed in the height
  const stone = (cx, cy, rx, ry, c, { square = 0.6, rough = 0.07, sides = 14, tone = 1 } = {}) => {
    const edge = Array.from({ length: sides }, (_, i) => { const a = i / sides * Math.PI * 2, x = Math.cos(a), y = Math.sin(a), k = 1 + rnd(-rough * 1.5, rough * 0.5); return [Math.sign(x) * Math.abs(x) ** square * rx * k, Math.sign(y) * Math.abs(y) ** square * ry * k]; });
    wrap(cx, cy, Math.max(rx, ry) + 12, (px, py) => {
      const at = (k, ox, oy) => edge.map(([x, y]) => [px + ox + x * k, py + oy + y * k]);
      poly(g, at(1, 0, 0), rgb(c, tone * 0.7)); poly(g, at(0.86, -2, -3), rgb(c, tone)); poly(g, at(0.5, -rx * 0.1, -ry * 0.12), "rgba(255,248,230,.09)");
      for (let step = 0; step < 6; step++) poly(d, at(1 - step * 0.1, 0, 0), grey(80 + step * 28));
    });
  };
  const blotch = (count, r, light, dark) => { for (let i = 0; i < count; i++) dot(rnd(0, w), rnd(0, h), rnd(r / 2, r), rnd() > 0.5 ? light : dark); };
  const pebbles = (count, size, colors) => { for (let i = 0; i < count; i++) { const r = rnd(size / 2, size); stone(rnd(0, w), rnd(0, h), r, r * rnd(0.6, 1), pick(colors), { square: 1, rough: 0.2, sides: 9, tone: rnd(0.85, 1.15) }); } };
  const blades = (count, len, wide, colors) => { for (let i = 0; i < count; i++) {
    const a = rnd(0, 7), l = rnd(len / 3, len), t = rnd(wide / 2, wide), tone = rnd(0.7, 1.3), c = rgb(pick(colors), tone);
    wrap(rnd(0, w), rnd(0, h), len, (x, y) => { const pts = [[x - Math.sin(a) * t, y + Math.cos(a) * t], [x + Math.sin(a) * t, y - Math.cos(a) * t], [x + Math.cos(a) * l, y + Math.sin(a) * l]]; poly(g, pts, c); poly(d, pts, grey(Math.round(90 + tone * 80))); });
  } };
  const crack = (count, c, width, z, step = 40) => { for (let i = 0; i < count; i++) { let x = rnd(0, w), y = rnd(0, h), a = rnd(0, 7); const pts = [[x, y]]; for (let k = 0; k < 5; k++) { a += rnd(-0.9, 0.9); pts.push([x += Math.cos(a) * step, y += Math.sin(a) * step]); } line(pts, c, width, z); } };
  // courses of blocks in mortar; each course starts somewhere new
  const courses = (rows, min, max, c, mortar, opts = {}, gap = 4) => {
    fill(mortar, 0);
    const rh = h / rows;
    for (let j = 0; j < rows; j++) {
      let x = rnd(0, w), left = w;
      while (left > 0) {
        let s = rnd(min, max); if (left - s < min * 0.6) s = left;
        stone(x + s / 2, (j + 0.5) * rh, s / 2 - gap, rh / 2 - gap, pick(c), { square: 0.2, rough: 0.025, sides: 20, tone: rnd(0.85, 1.1), ...opts });
        x += s; left -= s;
      }
    }
  };
  const grain = (x, y, bw, bh, count, upright) => { for (let i = 0; i < count; i++) {
    const long = upright ? bh : bw, across = upright ? bw : bh, at = rnd(4, across - 4), from = rnd(0, long * 0.6), to = from + rnd(long * 0.2, long * 0.4), bend = rnd(-4, 4);
    const p = (s, o) => (upright ? [x + o, y + s] : [x + s, y + o]);
    line([p(from, at), p((from + to) / 2, at + bend), p(to, at)], `rgba(35,16,4,${rnd(0.25, 0.6)})`, 2, 120);
  } };
  const veins = () => { blotch(60, 70, "rgba(255,255,255,.07)", "rgba(40,40,55,.07)"); crack(9, "rgba(70,70,85,.45)", 2, null, 55); crack(7, "rgba(255,255,255,.35)", 1.5, null, 40); };
  const ripples = (count, c, z) => { for (let i = 0; i < count; i++) { const x = rnd(0, w), y = rnd(0, h), l = rnd(20, 70); line([[x, y], [x + l / 2, y - rnd(4, 10)], [x + l, y]], c, rnd(2, 4), z); } };
  const rivets = (x, y) => { dot(x, y, 9, "#17181a", 255); dot(x - 2, y - 3, 3, "#9a9a96"); };
  return { w, h, g, d, color, height, wrap, fill, poly, dot, rect, line, stone, blotch, pebbles, blades, crack, courses, grain, veins, ripples, rivets };
}

export const WALLS = {
  cobble(e) {
    e.fill("#2e2922", 0);
    const rh = e.h / 7;
    for (let j = 0; j < 7; j++) {
      let x = (j % 2) * 55, left = e.w;
      while (left > 0) {
        let s = rnd(90, 155); if (left - s < 70) s = left;
        e.stone(x + s / 2, (j + 0.5) * rh + rnd(-5, 5), s / 2 - 4, rh / 2 - 5, pick(["#80827a", "#707068", "#8c8474", "#686c6a"]), { tone: rnd(0.82, 1.08), rough: 0.07 });
        x += s; left -= s;
      }
    }
  },
  stone(e) { e.courses(6, 130, 210, ["#8a8692", "#7e7a86", "#929098"], "#2c2a30"); e.crack(5, "rgba(0,0,0,.3)", 2, 40, 18); },
  ashlar(e) { e.courses(4, 250, 270, ["#98938a", "#908b83"], "#46423c", { square: 0.1, rough: 0.008 }, 2); e.blotch(300, 8, "rgba(255,250,235,.1)", "rgba(40,35,28,.12)"); },
  marble(e) { e.courses(3, 250, 262, ["#bcbcb4", "#b0b0aa"], "#5a5a58", { square: 0.1, rough: 0.005 }, 2); e.veins(); },
  brick(e) { e.courses(12, 120, 134, ["#8e4838", "#7e3e30", "#9a5440", "#74382c"], "#8a7e6c", { rough: 0.02 }); },
  fieldstone(e) {
    e.fill("#34302a", 0);
    for (let j = 0; j < 8; j++) for (let i = 0; i < 5; i++) e.stone((i + (j % 2) / 2) * e.w / 5 + rnd(-15, 15), (j + 0.5) * e.h / 8 + rnd(-14, 14), rnd(42, 62), rnd(34, 52), pick(["#767068", "#69645c", "#837a6c", "#5e5c58"]), { square: 0.8, rough: 0.2, sides: 7, tone: rnd(0.85, 1.15) });
  },
  plaster(e) { e.fill("#ac9e86", 140); e.blotch(500, 26, "rgba(255,245,220,.09)", "rgba(90,70,45,.08)"); e.crack(6, "rgba(70,55,35,.45)", 2, 70, 22); e.rect(0, e.h - 90, e.w, 90, "rgba(70,50,30,.18)"); },
  timber(e) {
    WALLS.plaster(e);
    const beam = (x, y, bw, bh) => { e.rect(x, y, bw, bh, "#56381c", 220); e.grain(x, y, bw, bh, 12, bh > bw); };
    e.line([[40, 370], [250, 60]], "#56381c", 34, 200); e.line([[262, 710], [472, 420]], "#56381c", 34, 200);
    for (const x of [-24, 232]) beam(x, 0, 48, e.h);
    for (const y of [0, 370, e.h - 48]) beam(0, y, e.w, 48);
  },
  wood(e) {
    const bh = e.h / 8;
    e.fill("#241408", 0);
    for (let j = 0; j < 8; j++) {
      const joint = rnd(0, e.w);
      e.rect(0, j * bh + 3, e.w, bh - 6, rgb("#7e5228", rnd(0.8, 1.15)), 160);
      e.grain(0, j * bh, e.w, bh, 16, false);
      e.rect(joint, j * bh, 4, bh, "#1c0e05", 0);
      for (const dx of [-16, 18]) e.rivets(joint + dx, j * bh + bh / 2);
    }
  },
  palisade(e) {
    e.fill("#150d06", 0);
    const lw = e.w / 5;
    for (let i = 0; i < 5; i++) {
      const tone = rnd(0.8, 1.2);
      for (let k = 0; k < 7; k++) e.rect(i * lw + 4 + k * 6, 0, lw - 8 - k * 12, e.h, rgb("#5c3e24", tone * (0.65 + k * 0.08)), 70 + k * 28);
      e.grain(i * lw + 8, 0, lw - 16, e.h, 18, true);
      for (let k = 0; k < 2; k++) e.dot(i * lw + rnd(30, lw - 30), rnd(0, e.h), rnd(7, 13), "#2a1a0c", 90);
    }
    for (const y of [150, 600]) { e.rect(0, y, e.w, 26, "#8a7448", 250); for (let x = 0; x < e.w; x += 16) e.line([[x, y], [x + 12, y + 26]], "#4e3e22", 3, 200); }
  },
  cave(e) {
    e.fill("#2a2628", 20);
    for (let i = 0; i < 90; i++) e.stone(rnd(0, e.w), rnd(0, e.h), rnd(30, 95), rnd(25, 80), pick(["#5c5458", "#4e484c", "#686064"]), { square: 0.9, rough: 0.3, sides: 8, tone: rnd(0.8, 1.15) });
    e.crack(10, "rgba(0,0,0,.5)", 3, 0, 35);
  },
  hedge(e) {
    e.fill("#18240f", 20);
    e.blades(2600, 34, 11, ["#3e5c2a", "#4c6c30", "#2e4a22", "#5a7a36"]);
    for (let i = 0; i < 25; i++) e.dot(rnd(0, e.w), rnd(0, e.h), 4, "#a8b868", 220);
  },
  earth(e) {
    e.fill("#6a4c32", 110);
    e.blotch(350, 36, "rgba(150,110,70,.2)", "rgba(30,18,8,.22)");
    e.pebbles(90, 18, ["#7c7266", "#63584a", "#8a7a62"]);
    e.crack(9, "#3a2814", 4, 190, 26);
  },
  iron(e) {
    e.fill("#1a2228", 0);
    for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) {
      const x = i * 256, y = j * 256;
      e.rect(x + 3, y + 3, 250, 250, rgb("#4e626e", rnd(0.85, 1.1)), 150);
      for (let k = 0; k < 40; k++) e.rect(x + 4, y + rnd(4, 250), 248, 2, `rgba(${rnd() > 0.5 ? "255,255,255" : "5,15,25"},${rnd(0.05, 0.18)})`);
      for (const at of [22, 128, 234]) for (const [px, py] of [[at, 22], [at, 234], [22, at], [234, at]]) e.rivets(x + px, y + py);
    }
    e.blotch(40, 24, "rgba(140,80,40,.18)", "rgba(110,60,30,.14)");
  },
};

export const FLOORS = {
  grass(e) {
    e.fill("#3c4a22", 40);
    e.blotch(90, 40, "rgba(120,140,50,.14)", "rgba(20,30,8,.2)");
    e.blades(2600, 30, 4.5, ["#58782c", "#58782c", "#58782c", "#68842e", "#968c48"]);
  },
  stone(e) { e.courses(3, 160, 185, ["#8a868e", "#7e7a84", "#96929a"], "#2e2c32"); e.crack(6, "rgba(0,0,0,.35)", 2, 40, 20); e.blotch(220, 6, "rgba(255,255,255,.08)", "rgba(0,0,0,.14)"); },
  slab(e) { e.courses(1, 512, 512, ["#85817a"], "#2c2a26", { square: 0.12, rough: 0.012 }, 5); e.blotch(500, 9, "rgba(255,250,230,.09)", "rgba(20,15,5,.12)"); e.crack(2, "rgba(0,0,0,.4)", 2, 40, 45); },
  cobble(e) {
    e.fill("#2a2630", 0);
    for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) e.stone((i + (j % 2) / 2) * 512 / 6 + rnd(-6, 6), (j + 0.5) * 512 / 6 + rnd(-6, 6), rnd(34, 43), rnd(33, 41), pick(["#827a8c", "#726a7e", "#8e8890", "#686470"]), { square: 0.85, tone: rnd(0.85, 1.1) });
  },
  marble(e) {
    e.fill("#6a6a68", 0);
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) e.rect(i * 256 + 2, j * 256 + 2, 252, 252, (i + j) % 2 ? "#a6a8a4" : "#d4d4cc", 170);
    e.veins();
  },
  tile(e) {
    e.fill("#3a2a22", 0);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) e.stone(i * 128 + 64, j * 128 + 64, 61, 61, pick(["#a8623e", "#9a5436", "#b26e48"]), { square: 0.08, rough: 0.008, sides: 24, tone: rnd(0.9, 1.08) });
  },
  wood(e) {
    const bw = 512 / 6;
    e.fill("#1e1006", 0);
    for (let i = 0; i < 6; i++) {
      const joint = rnd(0, 512);
      e.rect(i * bw + 2, 0, bw - 4, 512, rgb("#80552e", rnd(0.78, 1.14)), 160);
      e.grain(i * bw, 0, bw, 512, 20, true);
      e.rect(i * bw, joint, bw, 4, "#1e1006", 0);
      for (const dy of [-14, 18]) for (const dx of [20, bw - 20]) e.dot(i * bw + dx, joint + dy, 4, "#221a14", 90);
    }
  },
  carpet(e) {
    e.fill("#74344a", 140);
    for (let at = 0; at < 512; at += 8) { e.rect(at, 0, 3, 512, "rgba(0,0,0,.16)", 110); e.rect(0, at, 512, 3, "rgba(255,210,200,.07)"); }
    const diamond = (x, y, r, c, z) => e.line([[x - r, y], [x, y - r], [x + r, y], [x, y + r], [x - r, y]], c, 7, z);
    for (const [x, y] of [[256, 256], [0, 0]]) { diamond(x, y, 150, "#c8a060", 190); diamond(x, y, 110, "#3a1426", 150); e.dot(x, y, 26, "#c8a060", 190); e.dot(x, y, 12, "#3a1426", 150); }
  },
  dirt(e) { e.fill("#6a5038", 110); e.blotch(320, 34, "rgba(160,125,85,.2)", "rgba(30,20,8,.22)"); e.pebbles(70, 11, ["#80705c", "#68563e", "#8e7e66"]); },
  cave(e) {
    e.fill("#2a2428", 30);
    for (let i = 0; i < 55; i++) e.stone(rnd(0, 512), rnd(0, 512), rnd(30, 80), rnd(30, 70), pick(["#585056", "#4c464c", "#625a5e"]), { square: 0.9, rough: 0.3, sides: 8 });
    e.crack(8, "rgba(0,0,0,.55)", 3, 0, 35);
  },
  sand(e) { e.fill("#b09a64", 120); e.blotch(200, 30, "rgba(255,235,180,.16)", "rgba(120,90,40,.12)"); e.ripples(60, "rgba(255,240,195,.4)", 170); e.blotch(2500, 2.5, "rgba(255,245,210,.4)", "rgba(100,75,35,.35)"); },
  snow(e) { e.fill("#cdd8e0", 120); e.blotch(160, 55, "rgba(255,255,255,.35)", "rgba(120,150,185,.12)"); for (let i = 0; i < 90; i++) e.dot(rnd(0, 512), rnd(0, 512), rnd(8, 22), "rgba(255,255,255,.25)", 165); e.blotch(500, 2.5, "#ffffff", "rgba(90,120,160,.35)"); },
  water(e) { e.fill("#255c7c", 110); e.blotch(130, 60, "rgba(70,150,180,.18)", "rgba(5,25,50,.2)"); e.ripples(80, "rgba(150,210,230,.35)", 175); },
  shallow(e) { e.fill("#4a7c84", 110); e.pebbles(80, 20, ["#7a8478", "#68706a", "#8a8c74"]); e.blotch(120, 55, "rgba(120,190,200,.2)", "rgba(20,70,90,.2)"); e.ripples(55, "rgba(200,240,240,.4)", 165); },
  mud(e) { e.fill("#5a3e26", 100); e.blotch(200, 42, "rgba(130,95,55,.25)", "rgba(25,14,4,.3)"); for (let i = 0; i < 26; i++) e.dot(rnd(0, 512), rnd(0, 512), rnd(14, 36), "rgba(30,18,8,.45)", 40); e.ripples(30, "rgba(190,160,120,.35)", 150); },
  ice(e) { e.fill("#8cbccc", 120); e.blotch(150, 55, "rgba(220,245,255,.22)", "rgba(40,100,130,.16)"); e.crack(14, "rgba(240,252,255,.75)", 2, 60, 40); e.crack(8, "rgba(60,120,150,.4)", 1.5, 80, 30); },
  lava(e) {
    e.fill("#f08418", 30);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) e.stone((i + (j % 2) / 2) * 128 + rnd(-14, 14), j * 128 + 64 + rnd(-14, 14), rnd(55, 68), rnd(52, 66), pick(["#4a1c12", "#5c2214", "#3a1810"]), { square: 0.8, rough: 0.22, sides: 9 });
    e.crack(9, "#ffb43c", 4, 20, 28);
  },
  swamp(e) { e.fill("#34442c", 90); e.blotch(150, 45, "rgba(110,130,50,.28)", "rgba(10,20,8,.3)"); e.ripples(25, "rgba(150,170,110,.3)", 120); e.blades(350, 38, 4, ["#6e7e34", "#8a8a42"]); for (let i = 0; i < 12; i++) e.dot(rnd(0, 512), rnd(0, 512), rnd(10, 18), "#5a7a30", 170); },
  bone(e) {
    e.fill("#4c4438", 50);
    e.blotch(200, 20, "rgba(160,145,115,.2)", "rgba(0,0,0,.25)");
    for (let i = 0; i < 85; i++) {
      const x = rnd(0, 512), y = rnd(0, 512), a = rnd(0, 7), l = rnd(30, 70), to = [x + Math.cos(a) * l, y + Math.sin(a) * l], c = rgb("#c8bc9c", rnd(0.75, 1.1)), z = Math.round(rnd(140, 230));
      e.line([[x, y], to], c, 10, z); for (const [px, py] of [[x, y], to]) e.dot(px, py, 8, c, z);
    }
    for (let i = 0; i < 6; i++) { const x = rnd(0, 512), y = rnd(0, 512); e.dot(x, y, 22, "#d4c8a8", 240); for (const dx of [-8, 8]) e.dot(x + dx, y + 3, 5, "#2a241c", 150); }
  },
  void(e) { e.fill("#0c0c18", 128); e.blotch(60, 80, "rgba(95,55,170,.14)", "rgba(20,30,90,.18)"); for (let i = 0; i < 160; i++) e.dot(rnd(0, 512), rnd(0, 512), rnd(0.8, 2.6), `rgba(225,220,255,${rnd(0.3, 0.95)})`); },
  gravel(e) { e.fill("#4a4234", 20); e.pebbles(900, 17, ["#8a8070", "#746a58", "#a09684", "#5e564a"]); },
  moss(e) { e.fill("#3a4a24", 80); for (let i = 0; i < 420; i++) e.stone(rnd(0, 512), rnd(0, 512), rnd(10, 34), rnd(10, 30), pick(["#567030", "#48622a", "#6a8438"]), { square: 1, rough: 0.3, sides: 10, tone: rnd(0.75, 1.2) }); e.blotch(1500, 3, "rgba(190,215,100,.35)", "rgba(20,35,5,.35)"); },
  iron(e) {
    e.fill("#53646f", 120);
    for (let y = 0; y < 512; y += 3) e.rect(0, y, 512, 2, `rgba(${rnd() > 0.5 ? "255,255,255" : "5,20,30"},${rnd(0.04, 0.14)})`);
    for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) e.line((i + j) % 2 ? [[i * 64 + 18, j * 64 + 32], [i * 64 + 46, j * 64 + 32]] : [[i * 64 + 32, j * 64 + 18], [i * 64 + 32, j * 64 + 46]], "#8296a2", 9, 220);
    for (const at of [0, 256]) { e.rect(at, 0, 5, 512, "#1c262e", 0); e.rect(0, at, 512, 5, "#1c262e", 0); for (const o of [18, 238]) for (const p of [18, 238]) e.rivets(at + o, p); }
  },
};

function door(e) {
  const plank = e.w / 6;
  e.fill("#7a502a", 150);
  for (let i = 0; i < 6; i++) {
    e.rect(i * plank, 0, plank, e.h, rgb("#7a502a", rnd(0.8, 1.1)));
    e.grain(i * plank, 0, plank, e.h, 24, true);
    e.rect(i * plank, 0, 4, e.h, "#1c0e05", 0);
  }
  for (const y of [e.h * 0.14, e.h * 0.76]) {
    e.rect(14, y - 20, e.w - 28, 40, "#34383c", 230); e.rect(14, y - 20, e.w - 28, 5, "rgba(255,255,255,.16)");
    for (const x of [35, 140, 340, 460]) e.rivets(x, y);
  }
  e.rect(e.w - 118, e.h * 0.5 - 52, 56, 108, "#2b2e31", 210);
  for (const [ctx, colour, width] of [[e.g, "#17181a", 17], [e.g, "#6a6e70", 8], [e.d, grey(255), 15]]) { ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.beginPath(); ctx.arc(e.w - 90, e.h * 0.52, 30, 0, 7); ctx.stroke(); }
}
// one dressed block, for the stones round a doorway
function frame(e) {
  e.fill("#8a8272", 0);
  for (let step = 0; step < 6; step++) { e.d.fillStyle = grey(100 + step * 28); e.d.fillRect(step * 3, step * 3, e.w - step * 6, e.h - step * 6); }
  e.blotch(160, 12, "rgba(255,245,220,.12)", "rgba(30,25,15,.18)");
}

// roofs: rows run left to right, along the ridge
const shingles = (e, rows, wide, c, square, gap) => {
  e.fill("#1c1612", 0);
  const rh = 512 / rows;
  for (let j = 0; j < rows; j++) for (let x = (j % 2) * wide / 2; x < 512 + (j % 2) * wide / 2; x += wide) e.stone(x + wide / 2, (j + 0.5) * rh, wide / 2 - gap, rh / 2 - 1, pick(c), { square, rough: 0.02, sides: 16, tone: rnd(0.82, 1.14) });
};
export const ROOFS = {
  tile(e) { shingles(e, 6, 64, ["#a8603c", "#965236", "#b46c46"], 0.6, 2); },
  slate(e) { shingles(e, 6, 85, ["#6a7482", "#586270", "#747e8a"], 0.15, 2); },
  wood(e) { shingles(e, 5, 64, ["#8a5e34", "#7a5030", "#966c3e"], 0.12, 2); e.grain(0, 0, 512, 512, 90, true); },
  stone(e) { shingles(e, 4, 128, ["#8a8690", "#7e7a84"], 0.12, 3); },
  flat(e) { e.fill("#77736c", 120); e.pebbles(700, 8, ["#8a867e", "#68645e"]); },
  thatch(e) {
    e.fill("#8a7238", 80);
    for (let i = 0; i < 2600; i++) { const x = rnd(0, 512), y = rnd(0, 512), len = rnd(25, 70); e.line([[x, y], [x + rnd(-8, 8), y + len]], rgb("#bca052", rnd(0.55, 1.25)), rnd(2, 4), Math.round(rnd(90, 230))); }
    for (let y = 0; y < 512; y += 128) e.rect(0, y, 512, 10, "rgba(40,28,8,.55)", 30);
  },
};

const SIZES = { floor: [512, 512], wall: [512, 768], door: [512, 832], frame: [256, 256], roof: [512, 512] };
const BUMP = { floor: 3, wall: 4, door: 3, frame: 4, roof: 4 };

// kind: "wall", "floor", "roof", "door" or "frame" -> { color, normal } canvases. The same name always paints the same picture.
export function paintSurface(kind, name) {
  seed = [...`${kind}:${name}`].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);
  const e = easel(...SIZES[kind]), { w, h } = e, set = kind === "wall" ? WALLS : kind === "roof" ? ROOFS : FLOORS;
  const draw = kind === "door" ? door : kind === "frame" ? frame : Object.hasOwn(set, name) ? set[name] : set.stone;
  draw(e);
  for (let i = 0; i < w * h / 18; i++) { e.g.fillStyle = rnd() > 0.5 ? "rgba(255,255,255,.06)" : "rgba(0,0,0,.1)"; e.g.fillRect(rnd(0, w), rnd(0, h), 2, 2); } // fine grit
  const src = e.d.getImageData(0, 0, w, h).data, out = e.d.createImageData(w, h), bump = BUMP[kind];
  const at = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const nx = (at(x - 1, y) - at(x + 1, y)) * bump, ny = (at(x, y + 1) - at(x, y - 1)) * bump, l = Math.hypot(nx, ny, 1), i = (y * w + x) * 4;
    out.data[i] = 128 + 127 * nx / l; out.data[i + 1] = 128 + 127 * ny / l; out.data[i + 2] = 128 + 127 / l; out.data[i + 3] = 255;
  }
  e.d.putImageData(out, 0, 0);
  return { color: e.color, normal: e.height };
}
