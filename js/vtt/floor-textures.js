// Floor materials drawn in code (adapted from GeezVTT's material-textures.js, no image files): one square tile per
// material, over the table's own muted colour. Each is drawn once and repeated.
export const TILE = 128;

// Draws material `name` on a TILE x TILE 2D context, over the colour `base`.
export function paintTile(g, name, base) {
  let seed = [...name].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const box = (color, x, y, w, h) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
  const line = (points, color, width = 2) => { g.beginPath(); g.moveTo(...points[0]); for (const p of points.slice(1)) g.lineTo(...p); g.strokeStyle = color; g.lineWidth = width; g.stroke(); };
  const blob = (color, x, y, rx, ry = rx, turn = 0) => { g.fillStyle = color; g.beginPath(); g.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2); g.fill(); };
  const scatter = (count, draw) => { for (let i = 0; i < count; i++) draw(random() * TILE, random() * TILE, i); };
  const shade = () => (random() > 0.5 ? `rgba(255,245,225,${random() * 0.12})` : `rgba(0,0,0,${random() * 0.2})`);
  // Courses of blocks in dark mortar, every other course shifted half a block.
  const blocks = (rows, w, gap, round) => {
    const h = TILE / rows;
    box(base, 0, 0, TILE, TILE); box("rgba(0,0,0,0.4)", 0, 0, TILE, TILE);
    for (let row = 0; row < rows; row++) {
      const tones = Array.from({ length: TILE / w }, shade);   // a block cut by the edge matches its other half
      for (let col = -1; col <= TILE / w; col++) {
        const x = col * w + (row % 2) * w / 2, y = row * h;
        g.beginPath(); g.roundRect(x + gap, y + gap, w - gap * 2, h - gap * 2, round); g.fillStyle = base; g.fill(); g.fillStyle = tones[(col + tones.length) % tones.length]; g.fill();
        line([[x + gap + 3, y + h - gap - 3], [x + gap + 3, y + gap + 3], [x + w - gap - 3, y + gap + 3]], "rgba(255,255,255,0.14)");
      }
    }
  };
  const cracks = (count, color, width) => scatter(count, (x, y) => line([[x, y], [x + 12, y + 8], [x + 8, y + 23], [x + 24, y + 34], [x + 20, y + 54]], color, width));
  const grains = (count, rx) => scatter(count, (x, y) => blob(random() > 0.5 ? "rgba(255,245,220,0.18)" : "rgba(0,0,0,0.28)", x, y, rx + random() * rx, 1 + random() * rx, random() * Math.PI));
  const ripples = (count) => scatter(count, (x, y) => { g.beginPath(); g.ellipse(x, y, 8 + random() * 18, 2 + random() * 3, 0, 0, Math.PI); g.strokeStyle = "rgba(255,255,255,0.22)"; g.lineWidth = 2; g.stroke(); });
  const tufts = (count, light, width) => scatter(count, (x, y) => line([[x - 3, y + 4], [x, y - 3 - random() * 7], [x + 3, y + 3]], random() > 0.5 ? light : "rgba(10,30,10,0.4)", width));

  box(base, 0, 0, TILE, TILE);
  if (name === "wood") {
    for (let y = 0; y < TILE; y += 32) {   // boards lie the same way as the built ones
      box(shade(), 0, y, TILE, 32); box("rgba(20,10,0,0.55)", 0, y, TILE, 3);
      box("rgba(20,10,0,0.45)", 20 + random() * 88, y, 3, 32);   // where one board ends
      for (let i = 0; i < 10; i++) { const at = y + 6 + random() * 22, bend = random() * 5; line([[0, at], [32, at + bend], [84, at - bend], [TILE, at]], `rgba(25,10,0,${0.15 + random() * 0.25})`, 1.5); }
    }
  } else if (name === "stone") { blocks(2, 64, 2.5, 4); cracks(3, "rgba(0,0,0,0.3)", 2); }
  else if (name === "slab") { blocks(1, 128, 3, 6); cracks(2, "rgba(0,0,0,0.22)", 1.5); grains(60, 1.5); }
  else if (name === "cobble") blocks(4, 32, 3, 11);
  else if (name === "tile") blocks(2, 64, 2, 2);
  else if (name === "marble") { blocks(1, 128, 1.5, 2); cracks(7, "rgba(60,60,75,0.4)", 2.5); cracks(7, "rgba(255,255,255,0.3)", 1.5); }
  else if (name === "cave") { blocks(2, 64, 3, 18); cracks(7, "rgba(0,0,0,0.4)", 2); }
  else if (name === "lava") { scatter(14, (x, y) => blob("rgba(40,5,0,0.4)", x, y, 8 + random() * 14)); cracks(7, "#e8821e", 6); cracks(7, "rgba(255,214,110,0.8)", 2); }
  else if (name === "ice") { cracks(8, "rgba(235,250,255,0.55)", 1.5); ripples(6); }
  else if (name === "water" || name === "shallow") { ripples(18); if (name === "shallow") grains(50, 2); }
  else if (name === "swamp") { ripples(10); tufts(40, "rgba(150,165,80,0.6)", 2.5); }
  else if (name === "grass") tufts(190, "rgba(180,205,110,0.45)", 1.5);
  else if (name === "moss") { scatter(60, (x, y) => blob(random() > 0.5 ? "rgba(150,180,80,0.25)" : "rgba(10,30,5,0.3)", x, y, 3 + random() * 9)); tufts(60, "rgba(180,205,110,0.35)", 2); }
  else if (name === "dirt" || name === "sand") { grains(150, name === "sand" ? 1 : 2); if (name === "sand") ripples(8); }
  else if (name === "mud") { scatter(14, (x, y) => blob("rgba(0,0,0,0.22)", x, y, 8 + random() * 14, 5 + random() * 8)); ripples(7); grains(50, 1.5); }
  else if (name === "gravel") grains(210, 3.5);
  else if (name === "snow") { scatter(30, (x, y) => blob("rgba(255,255,255,0.3)", x, y, 4 + random() * 12)); scatter(60, (x, y) => blob("rgba(70,100,130,0.22)", x, y, 1.5)); }
  else if (name === "carpet") { for (let at = 0; at < TILE; at += 8) { box("rgba(0,0,0,0.18)", at, 0, 3, TILE); box("rgba(255,220,190,0.1)", 0, at, TILE, 2); } g.strokeStyle = "rgba(235,200,130,0.35)"; g.lineWidth = 4; g.strokeRect(10, 10, 108, 108); }
  else if (name === "iron") {
    for (let y = 0; y < TILE; y += 2) box(`rgba(${y % 4 ? "255,255,255" : "10,25,35"},${random() * 0.14})`, 0, y, TILE, 2);
    g.strokeStyle = "rgba(10,20,30,0.6)"; g.lineWidth = 5; g.strokeRect(2, 2, 124, 124);
    for (const x of [14, 114]) for (const y of [14, 114]) { blob("rgba(10,20,30,0.7)", x, y, 5); blob("rgba(220,235,245,0.55)", x - 1, y - 1, 2); }
  } else if (name === "bone") { grains(60, 1.5); scatter(22, (x, y) => { const a = random() * Math.PI, dx = Math.cos(a) * 12, dy = Math.sin(a) * 12; line([[x - dx, y - dy], [x + dx, y + dy]], "rgba(235,225,195,0.65)", 4); blob("rgba(235,225,195,0.65)", x - dx, y - dy, 4); blob("rgba(235,225,195,0.65)", x + dx, y + dy, 4); }); }
  else if (name === "herringbone") { box("rgba(0,0,0,0.4)", 0, 0, TILE, TILE); for (let j = 0; j < 8; j++) for (let i = -1; i < 8; i++) { const k = (i - j + 8) % 4, put = (x, y, w, h) => { box(base, x + 1, y + 1, w - 2, h - 2); box(shade(), x + 1, y + 1, w - 2, h - 2); }; if (k === 0) put(i * 16, j * 16, 32, 16); else if (k === 3) put(i * 16, j * 16, 16, 32); } }
  else if (name === "parquet") { for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) { const up = (i + j) % 2; box("rgba(0,0,0,0.35)", i * 32 + (up ? k * 8 : 0), j * 32 + (up ? 0 : k * 8), up ? 1 : 32, up ? 32 : 1); box(shade(), i * 32 + (up ? k * 8 : 0), j * 32 + (up ? 0 : k * 8), up ? 8 : 32, up ? 32 : 8); } }
  else if (name === "checker") { for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) box((i + j) % 2 ? "rgba(20,20,28,0.55)" : "rgba(255,255,250,0.35)", i * 32 + 1, j * 32 + 1, 30, 30); cracks(4, "rgba(60,60,75,0.3)", 1.5); }
  else if (name === "hexagon") { for (let j = 0; j < 4; j++) for (let i = -1; i < 4; i++) { const x = (i + 0.5 + (j % 2) / 2) * 32, y = (j + 0.5) * 32, at = (r) => [0, 1, 2, 3, 4, 5, 6].map((k) => [x + Math.sin(k * Math.PI / 3) * r, y + Math.cos(k * Math.PI / 3) * r * 1.15]); line(at(18), "rgba(0,0,0,0.5)", 3); blob(shade(), x, y, 14); } }
  else if (name === "mosaic") { for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) { const d = Math.hypot(i % 16 - 7.5, j % 16 - 7.5) / 8; box(d > 0.92 ? "#b9ac8c" : d > 0.74 ? "#3d6c80" : d > 0.5 ? "#c2b48f" : d > 0.3 ? "#a4583f" : "#c79a45", i * 8 + 1, j * 8 + 1, 6, 6); box(shade(), i * 8 + 1, j * 8 + 1, 6, 6); } }
  else if (name === "brick") blocks(8, 32, 1.5, 1);
  else if (name === "sandstone") { blocks(2, 64, 2, 3); grains(140, 1); ripples(8); }
  else if (name === "mossy_slab") { blocks(2, 64, 3, 4); scatter(46, (x, y) => blob("rgba(88,107,60,0.5)", x, y, 3 + random() * 8)); }
  else if (name === "pale_wood") for (let y = 0; y < TILE; y += 21.4) { box(shade(), 0, y, TILE, 21.4); box("rgba(60,40,10,0.45)", 0, y, TILE, 2); box("rgba(60,40,10,0.4)", random() * 120, y, 2, 21.4); for (let i = 0; i < 6; i++) { const at = y + 4 + random() * 14; line([[0, at], [64, at + random() * 3], [TILE, at]], "rgba(70,45,15,0.25)", 1); } }
  else if (name === "farmland") { for (let y = 0; y < TILE; y += 16) { box("rgba(0,0,0,0.35)", 0, y, TILE, 6); box("rgba(255,225,180,0.1)", 0, y + 9, TILE, 4); } grains(120, 2); }
  else if (name === "leaf_litter") scatter(170, (x, y) => blob(["rgba(150,105,45,0.6)", "rgba(110,70,35,0.6)", "rgba(110,110,50,0.5)"][Math.floor(random() * 3)], x, y, 4 + random() * 4, 2, random() * Math.PI));
  else if (name === "straw") scatter(260, (x, y) => { const a = random() * Math.PI, l = 8 + random() * 10; line([[x, y], [x + Math.cos(a) * l, y + Math.sin(a) * l]], random() > 0.4 ? "rgba(225,200,130,0.4)" : "rgba(60,45,10,0.35)", 1.5); });
  else if (name === "ash") { scatter(40, (x, y) => blob(random() > 0.5 ? "rgba(200,195,195,0.12)" : "rgba(15,12,15,0.18)", x, y, 6 + random() * 14)); grains(90, 2); }
  else if (name === "obsidian") { scatter(26, (x, y) => line([[x, y], [x + random() * 50 - 25, y + 30], [x + 40, y + random() * 40], [x, y]], "rgba(200,185,235,0.22)", 1.5)); scatter(20, (x, y) => blob("rgba(0,0,0,0.25)", x, y, 8 + random() * 12)); }
  else if (name === "crystal") { scatter(34, (x, y) => line([[x, y], [x + random() * 34 - 17, y + 20], [x + 26, y + random() * 26], [x, y]], "rgba(225,250,255,0.4)", 1.5)); ripples(6); }
  else if (name === "void") { scatter(9, (x, y) => blob("rgba(90,50,160,0.12)", x, y, 14 + random() * 18)); scatter(45, (x, y) => blob(`rgba(220,215,255,${0.25 + random() * 0.6})`, x, y, 0.6 + random())); }
  scatter(1400, (x, y) => box(`rgba(${random() > 0.5 ? "255,255,255" : "0,0,0"},${random() * 0.09})`, Math.floor(x), Math.floor(y), 1, 1));   // fine grit
}

const tiles = new Map();
export function floorTile(name, base) {
  if (!tiles.has(name)) {
    const c = Object.assign(document.createElement("canvas"), { width: TILE, height: TILE });
    paintTile(c.getContext("2d"), name, base); tiles.set(name, c);
  }
  return tiles.get(name);
}
