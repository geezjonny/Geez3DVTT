// Floors built like the walls: real low blocks (boards, flagstones, cobbles), each with its own shade. This only lays
// them out, in squares; view3d draws them. Pure: no DOM, no three.js.
// rows: courses to a square; len: shortest and longest block; gap: mortar; turn: how crooked; moss: chance of a green one.
export const BLOCKS = {
  wood: { rows: 4, len: [0.9, 2.4], gap: 0.022, turn: 0, moss: 0 },
  stone: { rows: 2, len: [0.55, 1.1], gap: 0.045, turn: 0.025, moss: 0.08 },
  slab: { rows: 1, len: [0.85, 1.4], gap: 0.04, turn: 0.012, moss: 0.04 },
  cobble: { rows: 3, len: [0.27, 0.46], gap: 0.05, turn: 0.2, moss: 0.12 },
  cave: { rows: 2, len: [0.35, 0.8], gap: 0.04, turn: 0.3, moss: 0.1 },
  tile: { rows: 2, len: [0.5, 0.5], gap: 0.025, turn: 0, moss: 0 },
  marble: { rows: 1, len: [1, 1], gap: 0.018, turn: 0, moss: 0 },
  iron: { rows: 1, len: [1, 1], gap: 0.035, turn: 0, moss: 0 },
};

// A repeatable number from 0 to 1 for a spot, so a floor looks the same after every rebuild.
const dice = (...k) => { const n = Math.sin(k.reduce((s, v, i) => s + v * [127.1, 311.7, 74.7, 19.3][i], 0)) * 43758.5453; return n - Math.floor(n); };

// Loose ground keeps its painted tile and gets small 3D bits, like the rubble at a wall's foot. n: bits to a square;
// size: across; tall: height against size; tuft: pointed blades instead of stones; tint: lighter or darker than the floor.
export const SCATTER = {
  grass: { n: 9, size: [0.13, 0.24], tall: 1.5, tuft: true, tint: 2.4 },
  moss: { n: 4, size: [0.13, 0.3], tall: 0.4, tint: 1.9 },
  swamp: { n: 5, size: [0.1, 0.18], tall: 2.2, tuft: true, tint: 2.3 },
  dirt: { n: 3, size: [0.08, 0.2], tall: 0.6, tint: 1.8 },
  mud: { n: 2, size: [0.12, 0.3], tall: 0.3, tint: 0.55 },
  gravel: { n: 12, size: [0.09, 0.22], tall: 0.6, tint: 1.5 },
  sand: { n: 1, size: [0.08, 0.18], tall: 0.5, tint: 0.65 },
  snow: { n: 2, size: [0.2, 0.46], tall: 0.16, tint: 0.98 },
  bone: { n: 3, size: [0.06, 0.1], tall: 0.8, long: 3.6, tint: 1.8 },
};

// Returns bits { x, z, size, tall, long, turn, shade, tuft, mat, elev }, each inside its own square.
export function scatterFloor(cells) {
  const out = [];
  for (const [key, { mat, elev }] of cells) {
    const style = SCATTER[mat]; if (!style) continue;
    const [x, y] = key.split(",").map(Number), [small, big] = style.size, long = style.long || 1;
    for (let i = 0; i < style.n; i++) {
      const r = (k) => dice(x, y, i, k), size = small + (big - small) * r(1) ** 2, edge = size * long / 2;
      out.push({ x: x + edge + (1 - 2 * edge) * r(2), z: y + edge + (1 - 2 * edge) * r(3), size, tall: size * style.tall, long, turn: r(4) * 6.28, shade: r(5), tuft: !!style.tuft, mat, elev });
    }
  }
  return out;
}

// cells: Map "x,y" -> { mat, elev } (the top floor in each square). Returns blocks { x, z, w, d, turn, shade, lift, mat, elev, moss },
// x and z at the centre. Boards run on across neighbouring squares of the same floor.
export function layFloor(cells) {
  const out = [], at = (x, y) => cells.get(`${x},${y}`), same = (a, b) => !!a && !!b && a.mat === b.mat && a.elev === b.elev;
  for (const [key, cell] of cells) {
    const style = BLOCKS[cell.mat]; if (!style) continue;
    const [x0, y] = key.split(",").map(Number);
    if (same(at(x0 - 1, y), cell)) continue;   // a run is laid from its first square
    let end = x0 + 1; while (same(at(end, y), cell)) end++;
    for (let row = 0; row < style.rows; row++) {
      const d = 1 / style.rows, z = y + d * (row + 0.5), [short, long] = style.len, line = y * style.rows + row;
      // fixed-size tiles line up; everything else starts part-way along, so joints do not stack
      let from = x0, i = 0;
      while (from < end - 1e-6) {
        let to = from + short + (long - short) * dice(x0, line, i);
        if (!i && short !== long) to = from + (to - from) * (0.35 + 0.65 * dice(line, x0, 3));
        if (end - to < short * 0.45) to = end;   // no slivers at the end of a run
        to = Math.min(to, end);
        const r = (k) => dice(from, line, k);
        out.push({ x: (from + to) / 2, z, w: to - from - style.gap, d: d - style.gap, turn: (r(1) - 0.5) * style.turn, shade: r(2), lift: r(3), moss: r(4) < style.moss, mat: cell.mat, elev: cell.elev });
        from = to; i++;
      }
    }
  }
  return out;
}
