import { doorSeg } from './door-segment.js';

const records = list => Object.values(list || {}).filter(Boolean);
const overlaps = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
function crosses(w, box) {
  let enter = 0, leave = 1;
  for (const [start, delta, low, high] of [[w.x1, w.x2 - w.x1, box.x, box.x + box.w], [w.y1, w.y2 - w.y1, box.y, box.y + box.h]]) {
    if (!delta) { if (start < low || start > high) return false; }
    else { const a = (low - start) / delta, b = (high - start) / delta; enter = Math.max(enter, Math.min(a, b)); leave = Math.min(leave, Math.max(a, b)); }
  }
  return enter <= leave;
}

export function shellLevels(map, box) {
  const levels = [];
  for (const f of records(map.floors)) if (overlaps(f, box)) levels.push(f.lv ?? 0);
  for (const w of records(map.walls)) if (crosses(w, box)) levels.push(w.lv ?? 0);
  for (const p of records(map.props)) {
    const half = 20 * (p.s || 1);
    if (overlaps({ x: p.x - half, y: p.y - half, w: half * 2, h: half * 2 }, box)) levels.push(p.lv ?? 0);
  }
  const lv0 = levels.length ? Math.min(...levels) : box.lv ?? 0, top = levels.length ? Math.max(...levels) : lv0;
  return { lv0, top, floors: top - lv0 + 1 };
}

// The cells of the box the building stands on: inside the walls, else under the floors, else the whole box.
export function shellMask(map, box) {
  const { lv0, top } = shellLevels(map, box), cols = Math.ceil(box.w / 40), rows = Math.ceil(box.h / 40);
  if (cols < 1 || rows < 1) return { mask: [], cols: 0, rows: 0 };
  const covered = o => (o.lv ?? 0) >= lv0 && (o.lv ?? 0) <= top;
  const point = (x, y) => ({ x: (x - box.x) / 40, y: (y - box.y) / 40 });
  const lines = records(map.walls).filter(covered).map(w => [point(w.x1, w.y1), point(w.x2, w.y2)]);
  const portals = records(map.objects).filter(o => covered(o) && o.kind === 'door').map(o => {
    const [x1, y1, x2, y2] = doorSeg(o); return { bounds: [point(x1, y1), point(x2, y2)] };
  });
  let mask = wallMask(lines, portals, cols, rows);
  if (!mask) {
    const floors = records(map.floors).filter(covered);
    mask = Array.from({ length: rows }, (_, y) => Array.from({ length: cols }, (_, x) => floors.some(f => overlaps(f, { x: box.x + x * 40, y: box.y + y * 40, w: 40, h: 40 }))));
    if (!mask.some(row => row.some(Boolean))) mask.forEach(row => row.fill(true));
  }
  return { mask, cols, rows };
}

export function shellLoops(map, box) {
  const { mask, cols, rows } = shellMask(map, box);
  if (!cols) return [];
  return growLoops(footprint([mask], { x: 0, y: 0, w: cols, h: rows }), .5).map(loop => loop.map(([x, y]) => [x + box.x / 40, y + box.y / 40]));
}

// Cut a mask into rectangles, biggest first (the main house, then its wings): { x, y, w, h } in cells.
// shortcut: strips under minArea cells are dropped, so a ragged outline loses its nubs; raise the area to merge more.
export function splitRects(mask, minArea = 6) {
  const rows = mask.length, cols = rows ? mask[0].length : 0, left = mask.map(r => r.slice()), out = [];
  for (let guard = 0; guard < 24; guard++) {
    let best = null; const heights = Array(cols).fill(0);
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) heights[x] = left[y][x] ? heights[x] + 1 : 0;
      for (let x = 0; x < cols; x++) {   // widest rectangles ending on this row, by walking left while the column stays tall enough
        let h = heights[x]; if (!h) continue;
        for (let x0 = x; x0 >= 0 && heights[x0]; x0--) {
          h = Math.min(h, heights[x0]);
          const area = h * (x - x0 + 1);
          if (!best || area > best.area) best = { area, x: x0, y: y - h + 1, w: x - x0 + 1, h };
        }
      }
    }
    if (!best || best.area < minArea || Math.min(best.w, best.h) < 2) break;
    out.push({ x: best.x, y: best.y, w: best.w, h: best.h });
    for (let y = best.y; y < best.y + best.h; y++) for (let x = best.x; x < best.x + best.w; x++) left[y][x] = false;
  }
  return out;
}

export function moveFloor(list, from, to) {
  const next = list.slice();
  if (![from, to].every(i => Number.isInteger(i) && i >= 0 && i < list.length)) return next;
  next.splice(to, 0, next.splice(from, 1)[0]);
  return next;
}

export function wallMask(polylines, portals, cols, rows) {
  const walls = Array.from({ length: rows }, () => Array(cols).fill(false));
  const segment = (a, b) => {
    for (let y = Math.max(0, Math.ceil(Math.min(a.y, b.y)) - 1); y <= Math.min(rows - 1, Math.floor(Math.max(a.y, b.y))); y++) {
      for (let x = Math.max(0, Math.ceil(Math.min(a.x, b.x)) - 1); x <= Math.min(cols - 1, Math.floor(Math.max(a.x, b.x))); x++) {
        let enter = 0, leave = 1;
        for (const [start, delta, low] of [[a.x, b.x - a.x, x], [a.y, b.y - a.y, y]]) {
          if (delta === 0) { if (start < low || start > low + 1) leave = -1; }
          else {
            const t0 = (low - start) / delta, t1 = (low + 1 - start) / delta;
            enter = Math.max(enter, Math.min(t0, t1)); leave = Math.min(leave, Math.max(t0, t1));
          }
        }
        if (enter <= leave) walls[y][x] = true;
      }
    }
  };
  for (const line of polylines) for (let i = 1; i < line.length; i++) segment(line[i - 1], line[i]);
  for (const portal of portals) segment(...portal.bounds);
  const outside = Array.from({ length: rows }, () => Array(cols).fill(false)), queue = [];
  const visit = (x, y) => {
    if (x < 0 || y < 0 || x >= cols || y >= rows || walls[y][x] || outside[y][x]) return;
    outside[y][x] = true; queue.push([x, y]);
  };
  for (let x = 0; x < cols; x++) { visit(x, 0); visit(x, rows - 1); }
  for (let y = 0; y < rows; y++) { visit(0, y); visit(cols - 1, y); }
  for (let i = 0; i < queue.length; i++) {
    const [x, y] = queue[i]; visit(x - 1, y); visit(x + 1, y); visit(x, y - 1); visit(x, y + 1);
  }
  if (!walls.some((row, y) => row.some((wall, x) => !wall && !outside[y][x]))) return null;
  // shortcut: enclosed courtyards count as inside, add courtyard exclusions when needed.
  return outside.map(row => row.map(reached => !reached));
}

export function footprint(masks, area) {
  if (!area) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const mask of masks) for (const y of Object.keys(mask)) for (const x of Object.keys(mask[y])) if (mask[y][x]) {
      x0 = Math.min(x0, Number(x)); y0 = Math.min(y0, Number(y));
      x1 = Math.max(x1, Number(x)); y1 = Math.max(y1, Number(y));
    }
    if (x0 === Infinity) return [];
    area = { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  }
  const { x, y, w, h } = area, edges = new Map(), key = p => p.join(',');
  const filled = (a, b) => a >= x && a < x + w && b >= y && b < y + h && masks.some(m => !!m[b]?.[a]);
  const edge = (a, b, dir) => { const k = key(a); if (!edges.has(k)) edges.set(k, []); edges.get(k).push({ a, b, dir }); };
  for (let b = y; b < y + h; b++) for (let a = x; a < x + w; a++) if (filled(a, b)) {
    if (!filled(a, b - 1)) edge([a, b], [a + 1, b], 0);
    if (!filled(a + 1, b)) edge([a + 1, b], [a + 1, b + 1], 1);
    if (!filled(a, b + 1)) edge([a + 1, b + 1], [a, b + 1], 2);
    if (!filled(a - 1, b)) edge([a, b + 1], [a, b], 3);
  }
  const loops = [];
  while (edges.size) {
    let e = edges.values().next().value[0];
    const start = key(e.a), points = [];
    do {
      points.push(e.a);
      const bucket = edges.get(key(e.a)); bucket.splice(bucket.indexOf(e), 1);
      if (!bucket.length) edges.delete(key(e.a));
      if (key(e.b) === start) break;
      // Prefer a right turn to keep diagonally touching islands separate.
      const next = edges.get(key(e.b));
      e = [1, 0, 3, 2].map(turn => next.find(n => n.dir === (e.dir + turn) % 4)).find(Boolean);
    } while (e);
    const corners = points.filter((p, i) => {
      const a = points[(i + points.length - 1) % points.length], b = points[(i + 1) % points.length];
      return (p[0] - a[0]) * (b[1] - p[1]) !== (p[1] - a[1]) * (b[0] - p[0]);
    });
    loops.push([...corners, corners[0]]);
  }
  return loops;
}

const loopArea = loop => loop.slice(0, -1).reduce((a, p, i) => a + p[0] * loop[i + 1][1] - loop[i + 1][0] * p[1], 0) / 2;

export function growLoops(loops, d) {
  return loops.flatMap(loop => {
    const points = loop.slice(0, -1).map((p, i, all) => {
      const a = all[(i + all.length - 1) % all.length], b = all[(i + 1) % all.length];
      return [p[0] + d * (Math.sign(p[1] - a[1]) + Math.sign(b[1] - p[1])), p[1] - d * (Math.sign(p[0] - a[0]) + Math.sign(b[0] - p[0]))];
    });
    // A courtyard disappears when its opposing edges meet.
    if (loopArea(loop) < 0 && points.some((p, i) => {
      const b = points[(i + 1) % points.length], a = loop[i], c = loop[i + 1];
      return (b[0] - p[0]) * (c[0] - a[0]) + (b[1] - p[1]) * (c[1] - a[1]) <= 0;
    })) return [];
    return [[...points, points[0]]];
  });
}

export function pictureShape(loops, { x, y }) {
  const local = loops.map(loop => loop.map(([a, b]) => [a - x, b - y]));
  const shapes = local.filter(l => loopArea(l) > 0).map(outer => ({ outer, holes: [] }));
  for (const hole of local.filter(l => loopArea(l) < 0)) {
    const [x, y] = hole[0];
    const containers = shapes.filter(({ outer }) => {
      let inside = false;
      for (let i = 0, j = outer.length - 2; i < outer.length - 1; j = i++) {
        const a = outer[i], b = outer[j];
        if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
      }
      return inside;
    });
    containers.sort((a, b) => loopArea(a.outer) - loopArea(b.outer))[0]?.holes.push(hole);
  }
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const loop of local) for (const [x, y] of loop) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const box = local.length ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null;
  return { shapes, box };
}

export const pictureUV = (x, y, { x: left = 0, y: top = 0, w, h }) => [(x - left) / w, 1 - (y - top) / h];

export function buildShell(THREE, { style, loops, floors, open }, { deep }) {
  const group = new THREE.Group();
  if (!loops.length || floors < 1) return group;
  const height = floors * deep, parts = { wall: [], trim: [], window: [], roof: [] };
  const box = (kind, x, y, z, w, h, d, tilt = 0) => parts[kind].push([x, y, z, w, h, d, tilt]);
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const loop of loops) for (const [x, z] of loop) {
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z);
  }
  for (const loop of loops) for (let i = 0; i < loop.length - 1; i++) {
    const [ax, az] = loop[i], [bx, bz] = loop[i + 1], horizontal = az === bz;
    const length = Math.abs(bx - ax) + Math.abs(bz - az), cx = (ax + bx) / 2, cz = (az + bz) / 2;
    box('wall', cx, height / 2, cz, horizontal ? length : .16, height, horizontal ? .16 : length);
    for (let f = 0; f < floors; f++) {
      for (let n = .5; n < length; n += 2) {
        const x = ax + (bx - ax) * n / length, z = az + (bz - az) * n / length;
        box('window', x, f * deep + deep * .6, z, horizontal ? .22 : .21, .32, horizontal ? .21 : .22);
      }
      if (style === 'tavern') {
        box('trim', cx, f * deep + .1, cz, horizontal ? length : .22, .17, horizontal ? .22 : length);
        for (let n = 0; n < length; n += 2) box('trim', ax + (bx - ax) * n / length, f * deep + deep / 2, az + (bz - az) * n / length, .22, deep, .22);
      }
    }
    if (style === 'keep') {
      for (let n = .35; n < length; n += 1) box('trim', ax + (bx - ax) * n / length, height + .3, az + (bz - az) * n / length, .6, .6, .6);
      for (let row = 0; row < height / .6; row++) for (let n = 0; n <= length; n++) {
        const start = Math.max(0, n - (row % 2) * .5), end = Math.min(length, n + 1 - (row % 2) * .5);
        if (end > start) box('trim', ax + (bx - ax) * (start + end) / (2 * length), row * .6 + .28, az + (bz - az) * (start + end) / (2 * length), horizontal ? end - start - .04 : .19, Math.min(.55, height - row * .6), horizontal ? .19 : end - start - .04);
      }
    }
  }
  const colors = { wall: style === 'keep' ? 0x696b72 : style === 'hut' ? 0x9e7852 : 0xe2d5af, trim: style === 'keep' ? 0x92959a : 0x493124, window: 0x172436, roof: style === 'keep' ? 0x777980 : style === 'hut' ? 0xbda459 : 0x643d32 };
  const skins = { wall: ['wall', style === 'keep' ? 'ashlar' : style === 'hut' ? 'wood' : 'plaster'], trim: ['wall', style === 'keep' ? 'stone' : 'wood'], roof: ['roof', style === 'keep' ? 'stone' : style === 'hut' ? 'thatch' : 'tile'] };
  const material = kind => {
    const made = new THREE.MeshStandardMaterial({ color: colors[kind], roughness: 1, side: THREE.DoubleSide });
    if (skins[kind]) made.userData = { ...made.userData, skin: skins[kind] };   // the painted look reads this
    return made;
  };
  if (!open && style === 'keep') {
    const shapes = THREE.ShapeUtils.isClockWise;
    const outer = loops.filter(l => !shapes(l.map(p => new THREE.Vector2(...p))));
    const holes = loops.filter(l => shapes(l.map(p => new THREE.Vector2(...p))));
    for (const loop of outer) {
      const shape = new THREE.Shape(loop.map(([x, z]) => new THREE.Vector2(x, -z)));
      for (const hole of holes) {
        let inside = false;
        const [x, z] = hole[0];
        for (let i = 0, j = loop.length - 2; i < loop.length - 1; j = i++) {
          const a = loop[i], b = loop[j];
          if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
        }
        if (inside) shape.holes.push(new THREE.Path(hole.map(([a, b]) => new THREE.Vector2(a, -b))));
      }
      const roof = new THREE.Mesh(new THREE.ShapeGeometry(shape), material('roof'));
      roof.rotation.x = -Math.PI / 2; roof.position.y = height; group.add(roof);
    }
  } else if (!open) {
    // shortcut: pitched roofs span the bounding box, use polygon roofs when courtyard roofs matter.
    const half = (z1 - z0) / 2 + .3, rise = style === 'hut' ? Math.min(1.2, half * .55) : Math.min(3, half * .7);
    for (const sign of [-1, 1]) {
      const tilt = sign * Math.atan2(rise, half);
      box('roof', (x0 + x1) / 2, height + rise / 2, (z0 + z1) / 2 + sign * half / 2, x1 - x0 + .6, .18, Math.hypot(half, rise), tilt);
      if (style === 'hut') for (let n = .2; n < half; n += .45) box('roof', (x0 + x1) / 2, height + rise * (1 - n / half) + .13, (z0 + z1) / 2 + sign * n, x1 - x0 + .65, .1, .12, tilt);
    }
  }
  for (const [kind, items] of Object.entries(parts)) if (items.length) {
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), material(kind), items.length), dummy = new THREE.Object3D();
    items.forEach(([x, y, z, w, h, d, tilt], i) => { dummy.position.set(x, y, z); dummy.scale.set(w, h, d); dummy.rotation.x = tilt; dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix); });
    mesh.instanceMatrix.needsUpdate = true; group.add(mesh);
  }
  return group;
}
