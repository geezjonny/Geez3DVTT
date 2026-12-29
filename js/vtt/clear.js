// What Build Controls > Clear removes, as database changes. Pure: no DOM, no Firebase.
import { doorSeg } from "../core/door-segment.js";
import { SOURCES } from "../puzzle/objects.js";

export const CLEAR_KINDS = { "": "Everything", walls: "Walls", floors: "Floors", props: "Props", tokens: "Tokens" };

// Everything clearable, topmost first: a single click takes the first group it hits.
function items({ map, objects, tokens }) {
  const out = [];
  const add = (rank, type, shape, root, list, extra) => {
    for (const [id, o] of Object.entries(list || {})) if (o) out.push({ rank, type, shape, id, path: `${root}/${id}`, o, lv: o.lv ?? 0, ...extra?.(id, o) });
  };
  add(0, "tokens", "point", "tokens", tokens);
  add(1, "props", "point", "map/props", map.props);
  for (const [id, o] of Object.entries(objects || {})) {
    const [rank, type, shape] = o.kind === "door" ? [4, "walls", "door"] : [2, SOURCES.includes(o.kind) ? "props" : "", "point"];
    add(rank, type, shape, "objects", { [id]: o });
  }
  add(5, "walls", "wall", "map/walls", map.walls);
  add(6, "", "point", "map/labels", map.labels);
  add(7, "", "area", "map/fog", map.fog);
  add(8, "", "area", "map/roofs", map.roofs);
  add(8, "", "area", "map/shells", map.shells);
  add(9, "", "area", "map/holes", map.holes);
  add(10, "floors", "area", "map/floors", map.floors);
  add(6, "", "point", "map/debris", map.debris);
  add(11, "floors", "area", "map/anims", map.anims, (id) => { const [lv, x, y] = id.split("_").map(Number); return { lv, o: { x: x * 40, y: y * 40, w: 40, h: 40 } }; });
  return out;
}

const within = (r, x, y) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
const overlaps = (a, r) => a.x < r.x + r.w && a.x + a.w > r.x && a.y < r.y + r.h && a.y + a.h > r.y;
function distance(p, [x1, y1, x2, y2]) {
  const dx = x2 - x1, dy = y2 - y1, t = Math.max(0, Math.min(1, ((p.x - x1) * dx + (p.y - y1) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p.x - x1 - t * dx, p.y - y1 - t * dy);
}

// The parts of a floor, roof, fog or cut left outside rectangle r.
function around(a, r) {
  const top = Math.max(a.y, r.y), bottom = Math.min(a.y + a.h, r.y + r.h);
  return [
    { x: a.x, y: a.y, w: a.w, h: top - a.y }, { x: a.x, y: bottom, w: a.w, h: a.y + a.h - bottom },
    { x: a.x, y: top, w: r.x - a.x, h: bottom - top }, { x: r.x + r.w, y: top, w: a.x + a.w - r.x - r.w, h: bottom - top },
  ].filter((p) => p.w > 0 && p.h > 0);
}

// The parts of wall w left outside r, or null when none of its length is inside (touching the edge from outside).
// shortcut: an imported wall a few px outside the dragged edge is kept; add a tolerance if that bothers anyone.
export function wallOutside(w, r) {
  const dx = w.x2 - w.x1, dy = w.y2 - w.y1, len = Math.hypot(dx, dy); let a = 0, b = 1;
  for (const [p, q] of [[-dx, w.x1 - r.x], [dx, r.x + r.w - w.x1], [-dy, w.y1 - r.y], [dy, r.y + r.h - w.y1]]) {
    if (!p) { if (q < 0) return null; } else if (p < 0) a = Math.max(a, q / p); else b = Math.min(b, q / p);
  }
  if ((b - a) * len < 1) return null;
  return [[0, a], [b, 1]].filter(([s, e]) => (e - s) * len >= 1).map(([s, e]) => ({ ...w, x1: w.x1 + dx * s, y1: w.y1 + dy * s, x2: w.x1 + dx * e, y2: w.y1 + dy * e }));
}

function hits(i, p) {
  if (i.shape === "area") return within(i.o, p.x, p.y);
  if (i.shape === "wall") return distance(p, [i.o.x1, i.o.y1, i.o.x2, i.o.y2]) < 9;
  if (i.shape === "door") return distance(p, doorSeg(i.o)) < 12;
  const half = 20 * Math.max(1, Number(i.type === "tokens" ? i.o.size : i.o.s) || 1);
  return Math.abs(p.x - i.o.x) < half && Math.abs(p.y - i.o.y) < half;
}

// kind: a CLEAR_KINDS key. level: a floor number, or null for every floor. Then one of:
// nothing more (all of it), rect (that area, cutting what crosses its edge), or point / pick (one thing; pick is the
// 3D view's { type, id } under the pointer, point the spot on the floor).
export function planClear(state, { kind = "", level = null, rect = null, point = null, pick = null }) {
  const list = items(state).filter((i) => (!kind || i.type === kind) && (level == null || i.lv === level));
  const changes = {};
  if (point || pick) {
    const root = { token: "tokens", prop: "map/props", object: "objects", wall: "map/walls" }[pick?.type];
    let found = root && list.find((i) => i.path === `${root}/${pick.id}`);
    if (!found && point) for (const i of list) if ((!found || i.rank <= found.rank) && hits(i, point)) found = i;   // the last drawn is on top
    if (!found) return changes;
    changes[found.path] = null;
    if (found.path.startsWith("map/floors/")) for (const i of list) if (i.path.startsWith("map/anims/") && i.lv === found.lv && overlaps(i.o, found.o)) changes[i.path] = null;
    return changes;
  }
  if (rect) {
    const stamp = Date.now().toString(36);
    const cut = (i, pieces) => { changes[i.path] = null; pieces.forEach((p, n) => { changes[n ? `${i.path}~${stamp}${n}` : i.path] = p; }); };
    for (const i of list) {
      if (i.shape === "area") { if (overlaps(i.o, rect)) cut(i, around(i.o, rect).map((p) => ({ ...i.o, ...p }))); }
      else if (i.shape === "wall") { const left = wallOutside(i.o, rect); if (left) cut(i, left); }
      else if (i.shape === "door") { const [x1, y1, x2, y2] = doorSeg(i.o); if (within(rect, (x1 + x2) / 2, (y1 + y2) / 2)) changes[i.path] = null; }
      else if (within(rect, i.o.x, i.o.y)) changes[i.path] = null;
    }
    return changes;
  }
  for (const i of list) changes[i.path] = null;
  if (kind) return changes;
  // Everything also takes ships; a drawn one spans floors, so only clearing every floor removes its record.
  for (const [id, v] of Object.entries(state.map.vehicles || {})) if (level == null || (!v.drawn && (v.lv ?? 0) === level)) changes[`map/vehicles/${id}`] = null;
  if (level == null) {
    for (const id of Object.keys(state.map.images || {})) changes[`map/images/${id}`] = null;
    for (const id of Object.keys(state.groups || {})) changes[`groups/${id}`] = null;
  }
  return changes;
}
