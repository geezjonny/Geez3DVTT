// What glb.html draws, worked out from the table's data. Pure: no DOM, Firebase or three.js.
import { doorKind, doorHalf, doorSeg } from "./door-segment.js";
import { visibilityPolygon, blockingSegments } from "./vision.js";
import { visibleCells } from "./explored.js";
import { visibleToPlayer } from "./visibility.js";

const U = 40, SIGHT = 6, TORCH = 3; // PC_VISION_CELLS and TORCH_CELLS in draw.js
const lvOf = (r) => r.lv ?? 0;
export const isPc = (t) => !!t.pc || (!t.npc && t.hp == null); // isPcToken in draw.js

// shortcut: copy of wallPieces in draw.js, which cannot be imported without the whole editor; move it to door-segment.js if glb.html stays.
export function wallPieces(w, doors) {
  const vert = w.x1 === w.x2, horiz = w.y1 === w.y2, whole = [[w.x1, w.y1, w.x2, w.y2]];
  if (!vert && !horiz) return whole;
  const ax = vert ? "y" : "x", fixed = vert ? w.x1 : w.y1, a0 = Math.min(w[ax + "1"], w[ax + "2"]), a1 = Math.max(w[ax + "1"], w[ax + "2"]);
  const cuts = doors.filter((o) => !o.seg && (o.dir === "v") === vert && (vert ? o.x : o.y) === fixed).map((o) => { const n = doorHalf(o); return [o[ax] - n, o[ax] + n]; }).filter(([s, e]) => e > a0 && s < a1).sort((p, q) => p[0] - q[0]);
  if (!cuts.length) return whole;
  const out = [], mk = (s, e) => out.push(vert ? [fixed, s, fixed, e] : [s, fixed, e, fixed]); let at = a0;
  for (const [s, e] of cuts) { if (s > at) mk(at, s); at = Math.max(at, e); }
  if (at < a1) mk(at, a1);
  return out;
}

// Walls and doors of one floor, in map px. A secret door that is shut is plain wall for players.
export function structure(map, objects, lv, gm) {
  const all = Object.entries(objects || {}).filter(([, o]) => o.kind === "door" && lvOf(o) === lv && Number.isFinite(o.x));
  const cutters = all.map(([, o]) => o), walls = [], doors = [];
  for (const w of Object.values(map.walls || {})) if (lvOf(w) === lv && (gm || !w.hidden)) walls.push(...wallPieces(w, cutters).map((seg) => ({ seg, mat: w.mat })));
  for (const [id, o] of all) {
    const kind = doorKind(o), open = o.state === "open" || kind === "arch";
    if (o.win || kind === "window" || (!gm && !open && (kind === "secret" || o.hidden))) walls.push({ seg: doorSeg(o), mat: o.mat });
    else doors.push({ id, kind, open, seg: doorSeg(o) });
  }
  return { walls, doors, blocking: blockingSegments(map.walls, cutters, wallPieces, lv) };
}

// Every square any player has explored on this floor. `explored` is the whole /explored branch.
export const exploredCells = (explored, lv, decode) => new Set(Object.values(explored || {}).flatMap((floors) => [...decode(floors?.["f" + lv])]));

// Fog of war for one floor, one value a square: 255 in sight, 165 remembered, 0 unseen. The same rule as updateFog() in view3d.js.
export function sight({ map, tokens, blocking, explored, lv, gm }) {
  const { cols = 20, rows = 14, x = 0, y = 0 } = map.size || {};
  const holes = [];
  for (const t of Object.values(tokens || {})) {
    if (lvOf(t) !== lv || t.hidden) continue;
    const reach = Math.max(isPc(t) ? Number(t.vision ?? SIGHT) : 0, t.torch ? TORCH : 0) * U;
    if (reach > 0) holes.push([t.x, t.y, reach, visibilityPolygon({ x: t.x, y: t.y }, reach, blocking)]);
  }
  const now = visibleCells(holes, cols, rows, U, x, y), memory = map.exploredEnabled !== false;
  const shut = Object.values(map.fog || {}).filter((f) => lvOf(f) === lv && !f.open);
  const value = (cx, cy) => {
    if (gm || now.has(`${cx},${cy}`)) return 255;
    const px = (cx + 0.5) * U, py = (cy + 0.5) * U;
    if (!memory) return shut.some((f) => px >= f.x && px <= f.x + f.w && py >= f.y && py <= f.y + f.h) ? 0 : 255;
    return explored.has(`${cx},${cy}`) ? 165 : 0;
  };
  return { cols, rows, x, y, value, now };
}

// May a player be shown this token at all?
export function showToken(t, { map, lv, gm, now }) {
  if (lvOf(t) !== lv || !Number.isFinite(t.x)) return false;
  if (gm) return true;
  if (!visibleToPlayer(t, Object.values(map.fog || {}).filter((f) => lvOf(f) === lv), false, now, map.exploredEnabled !== false)) return false;
  return map.exploredEnabled === false || now.has(`${Math.floor(t.x / U)},${Math.floor(t.y / U)}`);
}
