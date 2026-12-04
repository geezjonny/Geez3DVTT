// Vehicles (a ship or cart imported from a .dd2vtt): the picture stays on its own layer at map/vehicles/<id>, and its
// walls, doors and lights are ordinary ones tagged vehicle:<id>, so sight and doors work as usual. A ship with several
// floors has one such record per floor; the upper ones name the first in `ship`.
// A ship drawn with Build > Make ship is one record { drawn: true } for all its floors: its shape is the floors, walls,
// doors, lights and props tagged with its id. Pure: no DOM, no Firebase.
import { grown, MAX_CELLS } from "./bounds.js";
import { leaveToFollow } from "./attach.js";

export const snap = (v) => Math.round(v / 40) * 40;
const inside = (a, p) => p.x >= a.x && p.x < a.x + a.w && p.y >= a.y && p.y < a.y + a.h;

const level = (o) => o.lv ?? 0;
// Whether a drawn ship `id` has floor under p, on floor lv.
const covers = (map, id, p, lv) => Object.values(map.floors || {}).some((f) => f.vehicle === id && level(f) === lv && inside(f, p));

// A picture ship can be turned: `rot` degrees clockwise on its lead floor, about that floor's centre. All its floors turn together.
const lead = (vehicles, id) => vehicles?.[vehicles[id]?.ship || id];
export const turnOf = (vehicles, id) => Number(lead(vehicles, id)?.rot) || 0;
export const pivotOf = (vehicles, id) => { const a = lead(vehicles, id); return { x: a.x + a.w / 2, y: a.y + a.h / 2 }; };
const spin = (p, c, deg) => { const r = deg * Math.PI / 180, s = Math.sin(r), k = Math.cos(r), dx = p.x - c.x, dy = p.y - c.y; return { x: c.x + dx * k - dy * s, y: c.y + dx * s + dy * k }; };
const round = (v) => Math.round(v * 100) / 100;
// p, in the ship's own unturned frame (where its floors' rectangles and picture are).
const unturn = (vehicles, id, p) => { const r = turnOf(vehicles, id); return r ? spin(p, pivotOf(vehicles, id), -r) : p; };

// The topmost vehicle on this floor at p. `solid(vehicle, p)`: an imported one's picture has something there.
export function vehicleAt(map, p, lv, solid = () => true) {
  return Object.keys(map.vehicles || {}).reverse().find((id) => {
    const a = map.vehicles[id]; if (a.drawn) return covers(map, id, p, lv);
    const q = unturn(map.vehicles, id, p); return level(a) === lv && inside(a, q) && solid(a, q);
  }) || null;
}

// Every floor of the ship that vehicle `id` belongs to.
export function decks(vehicles, id) {
  const ship = vehicles?.[id]?.ship || id;
  return Object.keys(vehicles || {}).filter((k) => (vehicles[k].ship || k) === ship);
}

// The ships that have nothing on floor lv yet -> [{ ship, name, x, y }], so a file can be added as that floor.
export function shipsWithout(vehicles, lv) {
  return Object.entries(vehicles || {}).filter(([id, a]) => !a.ship && !a.drawn && decks(vehicles, id).every((k) => (vehicles[k].lv ?? 0) !== lv)).map(([id, a]) => ({ ship: id, name: a.name, x: a.x, y: a.y }));
}

// Where a file goes in the ship being built: the first picture takes over the empty record; later ones are more floors.
export function floorSlot(vehicles, id, lv) {
  const a = vehicles[id];
  if (a.drawn) return { vid: id };
  if (a.rot) return { error: "Turn the ship back before adding a floor." };
  if (decks(vehicles, id).some((k) => level(vehicles[k]) === lv)) return { error: "The ship already has a picture on this floor. Change floor first." };
  return { ship: { ship: id, x: a.x, y: a.y } };
}

// A copy of anything on the map, moved by (dx, dy) map px.
export function shift(o, dx, dy) {
  const out = { ...o };
  for (const k of ["x", "x1", "x2", "sx"]) if (typeof o[k] === "number") out[k] = o[k] + dx;
  for (const k of ["y", "y1", "y2", "sy"]) if (typeof o[k] === "number") out[k] = o[k] + dy;
  if (o.seg) out.seg = o.seg.map((v, i) => v + (i % 2 ? dy : dx));
  if (o.to && typeof o.to === "object" && typeof o.to.x === "number") out.to = { x: o.to.x + dx, y: o.to.y + dy };   // where a rolling stone goes
  if (o.patrol) out.patrol = o.patrol.map(([x, y]) => [x + dx, y + dy]);
  return out;
}

// A parsed dd2vtt as a vehicle with its top-left on map cell (cx, cy) of floor lv, ready for applyDD2VTT.
export function asVehicle(data, id, record, cx, cy, lv) {
  const tag = (o) => ({ ...shift(o, cx * 40, cy * 40), lv, vehicle: id });
  return { ...data, x: cx, y: cy, walls: data.walls.map(tag), doors: data.doors.map(tag), lights: data.lights.map(tag),
    vehicles: { [id]: { ...record, x: cx * 40, y: cy * 40, w: data.cols * 40, h: data.rows * 40, lv } } };
}

// Everything tagged as part of these vehicles -> [[path, item]].
const MAP_PARTS = ["floors", "walls", "props", "labels", "roofs"];
export function partsOf({ map, objects }, ids) {
  const out = MAP_PARTS.flatMap((part) => Object.entries(map[part] || {}).map(([k, o]) => [`map/${part}/${k}`, o]));
  return out.concat(Object.entries(objects || {}).map(([k, o]) => [`objects/${k}`, o])).filter(([, o]) => ids.includes(o.vehicle));
}
export const hasParts = (state, id) => partsOf(state, [id]).length > 0;

// Outlines of a ship on floor lv, moved by (dx, dy): segments [x1, y1, x2, y2] to preview a drag with.
export function outline(map, id, lv, dx, dy) {
  const ids = decks(map.vehicles, id), rect = ({ x, y, w, h }) => [[x, y, x + w, y], [x + w, y, x + w, y + h], [x + w, y + h, x, y + h], [x, y + h, x, y]];
  const boxes = ids.map((k) => map.vehicles[k]).filter((a) => !a.drawn && level(a) === lv).concat(Object.values(map.floors || {}).filter((f) => ids.includes(f.vehicle) && level(f) === lv));
  const walls = Object.values(map.walls || {}).filter((w) => ids.includes(w.vehicle) && level(w) === lv).map((w) => [w.x1, w.y1, w.x2, w.y2]);
  const r = turnOf(map.vehicles, id), c = r && pivotOf(map.vehicles, id), turned = (s) => { if (!r) return s; const a = spin({ x: s[0], y: s[1] }, c, r), b = spin({ x: s[2], y: s[3] }, c, r); return [a.x, a.y, b.x, b.y]; };
  return boxes.flatMap(rect).map(turned).concat(walls).map(([x1, y1, x2, y2]) => [x1 + dx, y1 + dy, x2 + dx, y2 + dy]);
}

// Whether a loose thing (a token, prop, object) is standing on one of the ship's floors.
const aboardOf = (map, ids, solid) => (o) => !o.vehicle && ids.some((k) => {
  const a = map.vehicles[k]; if (a.drawn) return covers(map, k, o, level(o));
  const q = unturn(map.vehicles, k, o); return level(o) === level(a) && inside(a, q) && solid(a, q);
});

// Only picture ships without drawn floors: floors are rectangles, which cannot turn.
export const canTurn = (state, id) => !!state.map.vehicles?.[id] && !state.map.vehicles[id].drawn && !partsOf(state, decks(state.map.vehicles, id)).some(([path]) => path.startsWith("map/floors/"));

// A plain picture (one floor, no pieces of its own, not locked) can be sized by its corner.
export const canResize = (state, id) => { const a = state.map.vehicles?.[id]; return !!a && !a.drawn && !a.locked && decks(state.map.vehicles, id).length === 1 && !hasParts(state, id); };
// Dragging that corner from p0 to p: the same shape, with the opposite corner staying put, turned or not.
export function resized(a, p0, p) {
  const c = { x: a.x + a.w / 2, y: a.y + a.h / 2 }, rot = Number(a.rot) || 0;
  const fixed = spin({ x: a.x, y: a.y }, c, rot), far = (q) => Math.hypot(q.x - fixed.x, q.y - fixed.y);
  const k = Math.max(40 / Math.min(a.w, a.h), Math.min(MAX_CELLS * 40 / Math.max(a.w, a.h), far(p) / (far(p0) || 1)));
  const w = a.w * k, h = a.h * k, mid = spin({ x: c.x + (w - a.w) / 2, y: c.y + (h - a.h) / 2 }, c, rot);
  return { x: round(mid.x - w / 2), y: round(mid.y - h / 2), w: round(w), h: round(h) };
}

// Database changes for turning a picture ship to `deg`: its rot, its tagged walls/doors/lights, and whatever stands on it
// swing about the pivot. {} when it cannot turn.
export function turnVehicle(state, id, deg, solid = () => true) {
  const { map, objects, tokens } = state, ids = decks(map.vehicles, id), by = deg - turnOf(map.vehicles, id);
  if (!canTurn(state, id) || !by) return {};
  const c = pivotOf(map.vehicles, id), changes = {}, aboard = aboardOf(map, ids, solid);
  const at = (path, o) => {
    const set = (k, v) => { if (typeof v === "number" && round(v) !== o[k]) changes[`${path}/${k}`] = round(v); };
    for (const [kx, ky] of [["x", "y"], ["x1", "y1"], ["x2", "y2"], ["sx", "sy"]]) if (typeof o[kx] === "number" && typeof o[ky] === "number") { const p = spin({ x: o[kx], y: o[ky] }, c, by); set(kx, p.x); set(ky, p.y); }
    if (o.patrol) changes[`${path}/patrol`] = o.patrol.map(([x, y]) => { const p = spin({ x, y }, c, by); return [round(p.x), round(p.y)]; });
    if (o.seg) changes[`${path}/seg`] = o.seg.map((v, i, s) => round(spin({ x: s[i - (i % 2)], y: s[i - (i % 2) + 1] }, c, by)[i % 2 ? "y" : "x"]));
  };
  for (const k of ids) changes[`map/vehicles/${k}/rot`] = ((deg % 360) + 360) % 360 || null;
  for (const [path, o] of partsOf(state, ids)) at(path, o);
  for (const [oid, o] of Object.entries(objects || {})) if (aboard(o)) at(`objects/${oid}`, o);
  for (const part of ["props", "labels"]) for (const [pid, p] of Object.entries(map[part] || {})) if (aboard(p)) at(`map/${part}/${pid}`, p);
  for (const [tid, t] of Object.entries(tokens || {})) if (aboard(t)) at(`tokens/${tid}`, t);
  return leaveToFollow(tokens, changes);
}

// Database changes for dragging a ship: everything tagged to it, every floor of it, and whatever stands on those.
// `size` is the map box, which grows to hold it; {} when it would grow too big.
export function moveVehicle(state, size, id, dx, dy, solid = () => true) {
  const { map, objects, tokens } = state;
  if (!map.vehicles?.[id] || (!dx && !dy)) return {};
  const ids = decks(map.vehicles, id), own = partsOf(state, ids);
  const corners = ids.map((k) => map.vehicles[k]).filter((a) => !a.drawn).concat(own.map(([, o]) => o)).flatMap((o) => (o.x1 != null ? [[o.x1, o.y1, o.x2, o.y2]] : [[o.x, o.y, o.x + (o.w || 0), o.y + (o.h || 0)]]));
  let box = size;
  for (const [x1, y1, x2, y2] of corners) if (Number.isFinite(x1)) box = grown(box, x1 + dx, y1 + dy, x2 + dx, y2 + dy) || box;
  if (box !== size && (box.cols > MAX_CELLS || box.rows > MAX_CELLS)) return {};
  const changes = box !== size ? { "map/size": box } : {};
  const move = (path, o) => { for (const [k, v] of Object.entries(shift(o, dx, dy))) if (v !== o[k]) changes[`${path}/${k}`] = v; };
  const aboard = aboardOf(map, ids, solid);
  for (const k of ids) move(`map/vehicles/${k}`, map.vehicles[k]);
  for (const [path, o] of own) move(path, o);
  for (const [oid, o] of Object.entries(objects || {})) if (aboard(o)) move(`objects/${oid}`, o);
  for (const part of ["props", "labels"]) for (const [pid, p] of Object.entries(map[part] || {})) if (aboard(p)) move(`map/${part}/${pid}`, p);
  for (const [tid, t] of Object.entries(tokens || {})) if (aboard(t)) move(`tokens/${tid}`, t);
  return leaveToFollow(tokens, changes);
}

// Deleting a ship takes all its floors and everything tagged to it; tokens, and things merely standing on it, stay.
export function removeVehicle(state, id) {
  const ids = decks(state.map.vehicles, id);
  return Object.fromEntries(ids.map((k) => `map/vehicles/${k}`).concat(partsOf(state, ids).map(([path]) => path)).map((path) => [path, null]));
}

// Taking a ship apart: everything stays on the map as ordinary pieces.
export function unlinkVehicle(state, id) {
  const ids = decks(state.map.vehicles, id);
  return Object.fromEntries(ids.map((k) => [`map/vehicles/${k}`, null]).concat(partsOf(state, ids).map(([path]) => [`${path}/vehicle`, null])));
}

// The box (map px) that holds all of a drawn ship's floors, and the floors' levels low to high; null when it has none.
export function shipFrame(map, id) {
  const floors = Object.values(map.floors || {}).filter((f) => f.vehicle === id);
  if (!floors.length) return null;
  const x = Math.min(...floors.map((f) => f.x)), y = Math.min(...floors.map((f) => f.y));
  return { x, y, w: Math.max(...floors.map((f) => f.x + f.w)) - x, h: Math.max(...floors.map((f) => f.y + f.h)) - y, levels: [...new Set(floors.map(level))].sort((a, b) => a - b) };
}

// Database changes that swap a drawn ship for a picture ship: one picture per level, all in the same frame.
// records[lv]: that level's stored picture. The lowest keeps the ship's id and carries the hull.
export function pictureShip(state, id, frame, records) {
  const changes = removeVehicle(state, id), name = state.map.vehicles[id]?.name || "Ship";
  frame.levels.forEach((lv, i) => { changes[`map/vehicles/${i ? `${id}-${lv}` : id}`] = { ...records[lv], name, x: frame.x, y: frame.y, w: frame.w, h: frame.h, lv, ...(i ? { ship: id } : { hull: true }) }; });
  return changes;
}
