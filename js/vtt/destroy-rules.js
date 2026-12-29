// What a blast does, as database changes. Pure: no DOM, no Firebase.
// It takes the walls and floors where it lands and above, never below, and fells trees. Once COLLAPSE of a building's
// ground-floor walls are gone, the rest of the building comes down with it.
import { planClear, wallOutside } from "./clear.js";
import { doorSeg } from "../core/door-segment.js";

export const COLLAPSE = 0.3;
export const TREES = ["tree", "pine_tree", "dead_tree"];
const TOUCH = 12, MOST_BITS = 400;   // px between walls that still count as joined; pieces of rubble per blast
export const STONE = 0, WOOD = 1, PLATE = 2;   // kinds of rubble

const lvOf = (o) => o.lv ?? 0;
const seg = (w) => [w.x1, w.y1, w.x2, w.y2];
const length = ([x1, y1, x2, y2]) => Math.hypot(x2 - x1, y2 - y1);
function away(x, y, [x1, y1, x2, y2]) {
  const dx = x2 - x1, dy = y2 - y1, t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - x1 - t * dx, y - y1 - t * dy);
}
const joined = (a, b) => Math.min(away(a[0], a[1], b), away(a[2], a[3], b), away(b[0], b[1], a), away(b[2], b[3], a)) <= TOUCH;

// The stretch of wall w that is inside r, or null.
function inside(w, r) {
  const left = wallOutside(w, r); if (!left) return null;
  let from = [w.x1, w.y1], to = [w.x2, w.y2];
  for (const p of left) {
    if (p.x1 === w.x1 && p.y1 === w.y1) from = [p.x2, p.y2];
    else to = [p.x1, p.y1];
  }
  return [...from, ...to];
}
// rubble along a stretch of wall: one piece every third of a square, three high
function wallBits(bits, s, up) {
  const n = Math.max(1, Math.round(length(s) / 40 * 3));
  for (let i = 0; i < n; i++) for (let row = 0; row < 3; row++) {
    const t = (i + 0.5) / n;
    bits.push([+((s[0] + (s[2] - s[0]) * t) / 40).toFixed(2), +((s[1] + (s[3] - s[1]) * t) / 40).toFixed(2), +(up + (row + 0.5) / 3).toFixed(2), STONE]);
  }
}
// rubble from the squares of floor area a that are inside r: the plate itself and two loose pieces
function floorBits(bits, a, r, up) {
  const x0 = Math.max(a.x, r.x), x1 = Math.min(a.x + a.w, r.x + r.w), y0 = Math.max(a.y, r.y), y1 = Math.min(a.y + a.h, r.y + r.h);
  for (let x = Math.floor(x0 / 40); x * 40 < x1; x++) for (let y = Math.floor(y0 / 40); y * 40 < y1; y++)
    bits.push([x + 0.5, y + 0.5, up + 0.05, PLATE], [x + 0.25, y + 0.3, up + 0.1, WOOD], [x + 0.7, y + 0.75, up + 0.1, WOOD]);
}

// Buildings as they stood: today's ground walls plus the stretches earlier blasts took (`gone`), grouped by what
// touches what. Doors join walls but are not wall.
function buildings(walls, gone, doors) {
  const parts = [...walls.map((s) => ({ s, kind: "wall" })), ...gone.map((s) => ({ s, kind: "gone" })), ...doors.map((s) => ({ s, kind: "door" }))];
  const up = parts.map((_, i) => i), find = (i) => (up[i] === i ? i : (up[i] = find(up[i])));
  for (let i = 0; i < parts.length; i++) for (let k = i + 1; k < parts.length; k++) if (find(i) !== find(k) && joined(parts[i].s, parts[k].s)) up[find(i)] = find(k);
  const groups = new Map();
  parts.forEach((p, i) => { const g = find(i); if (!groups.has(g)) groups.set(g, []); groups.get(g).push(p); });
  return [...groups.values()];
}

// at: { x, y } in map px; size: squares across; level: the floor that was hit; onFloor: the floor itself was clicked,
// not a wall, so it breaks too. Returns { changes, fallen } (fallen: buildings that came down), or null for a miss.
export function planBlast(state, { at, size = 2, level = 0, onFloor = false, id = Date.now().toString(36), now = Date.now() }) {
  const { map, objects = {} } = state, half = size * 20, r = { x: at.x - half, y: at.y - half, w: half * 2, h: half * 2 };
  const base = onFloor && level > 0 ? level - 1 : level;   // what the rubble lands on
  const walls = { ...map.walls }, floors = { ...map.floors }, changes = {}, bits = [], gone = [], logs = [];
  // applies a planClear result to the working copies too, so a collapse sees what is left
  const take = (found) => {
    Object.assign(changes, found);
    for (const [path, v] of Object.entries(found)) {
      const [, list, key] = path.split("/"), into = list === "walls" ? walls : list === "floors" ? floors : null;
      if (into) { if (v) into[key] = v; else delete into[key]; }
    }
  };
  const cut = (kind, lv, rect) => take(planClear({ map: { ...map, walls, floors }, objects, tokens: {} }, { kind, level: lv, rect }));

  const levels = new Set([...Object.values(walls), ...Object.values(floors), ...Object.values(objects)].map(lvOf));
  for (const lv of [...levels].filter((l) => l >= level)) {
    for (const w of Object.values(walls).filter((w) => lvOf(w) === lv)) {
      const s = inside(w, r); if (!s) continue;
      wallBits(bits, s, lv - base);
      if (lv === 0) gone.push(s.map((v) => Math.round(v)));
    }
    cut("walls", lv, r);
    if (lv > level || (onFloor && level > 0 && lv === level)) {
      for (const a of Object.values(floors).filter((a) => lvOf(a) === lv)) floorBits(bits, a, r, lv - base);
      cut("floors", lv, r);
    }
  }
  if (level === 0) for (const [key, p] of Object.entries(map.props || {})) {
    if (!TREES.includes(p.kind) || lvOf(p) !== 0 || Math.abs(p.x - at.x) > half || Math.abs(p.y - at.y) > half) continue;
    changes[`map/props/${key}`] = null;
    logs.push({ kind: p.kind, x: p.x, y: p.y, s: p.s || 1, to: +Math.atan2(p.y - at.y || 1, p.x - at.x).toFixed(2) });
  }

  let fallen = 0;
  if (gone.length) {
    const before = Object.values(map.debris || {}).flatMap((d) => d.gone || []);
    const ground = Object.values(walls).filter((w) => lvOf(w) === 0).map(seg);
    const doors = Object.values(objects).filter((o) => o.kind === "door" && lvOf(o) === 0).map((o) => doorSeg(o));
    for (const group of buildings(ground, [...before, ...gone], doors)) {
      if (!group.some((p) => gone.some((g) => g.every((v, i) => Math.round(p.s[i]) === v)))) continue;   // not hit this time
      const total = (kind) => group.filter((p) => p.kind === kind).reduce((n, p) => n + length(p.s), 0);
      const lost = total("gone"), standing = total("wall");
      const xs = group.flatMap((p) => [p.s[0], p.s[2]]), ys = group.flatMap((p) => [p.s[1], p.s[3]]);
      const box = { x: Math.min(...xs) - 2, y: Math.min(...ys) - 2 };
      box.w = Math.max(...xs) + 2 - box.x; box.h = Math.max(...ys) + 2 - box.y;
      if (!standing || lost / (lost + standing) < COLLAPSE || box.w < 80 || box.h < 80) continue;   // a lone wall is no building
      fallen++;
      const within = (x, y) => x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h;
      for (const [key, w] of Object.entries(walls)) {
        if (!within((w.x1 + w.x2) / 2, (w.y1 + w.y2) / 2)) continue;
        wallBits(bits, seg(w), lvOf(w) - base);
        changes[`map/walls/${key}`] = null; delete walls[key];
      }
      for (const [key, o] of Object.entries(objects)) if (o.kind === "door" && within(o.x, o.y)) changes[`objects/${key}`] = null;
      for (const lv of new Set(Object.values(floors).map(lvOf))) if (lv > 0) {
        for (const a of Object.values(floors).filter((a) => lvOf(a) === lv)) floorBits(bits, a, box, lv - base);
        cut("floors", lv, box);
      }
      for (const list of ["roofs", "shells"]) for (const [key, a] of Object.entries(map[list] || {}))
        if (a.x < box.x + box.w && a.x + a.w > box.x && a.y < box.y + box.h && a.y + a.h > box.y) changes[`map/${list}/${key}`] = null;
      for (const [key, p] of Object.entries(map.props || {})) if (lvOf(p) > 0 && within(p.x, p.y)) changes[`map/props/${key}`] = null;
    }
  }
  if (!bits.length && !logs.length) return null;
  const step = Math.max(1, bits.length / MOST_BITS), some = Array.from({ length: Math.min(bits.length, MOST_BITS) }, (_, i) => bits[Math.floor(i * step)]);
  changes[`map/debris/${id}`] = { x: Math.round(at.x), y: Math.round(at.y), lv: fallen ? 0 : base, t: now, ...(some.length && { bits: some }), ...(gone.length && { gone }), ...(logs.length && { logs }), ...(fallen && { fell: true }) };
  return { changes, fallen };
}
