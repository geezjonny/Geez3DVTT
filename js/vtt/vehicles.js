// Vehicles (a ship or cart imported from a .dd2vtt): the picture stays on its own layer at map/vehicles/<id>, and its
// walls, doors and lights are ordinary ones tagged vehicle:<id>, so sight and doors work as usual. A ship with several
// floors has one such record per floor; the upper ones name the first in `ship`.
// A ship drawn with Build > Make ship is one record { drawn: true } for all its floors: its shape is the floors, walls,
// doors, lights and props tagged with its id. Pure: no DOM, no Firebase.
import { grown, MAX_CELLS } from "./bounds.js";

export const snap = (v) => Math.round(v / 40) * 40;
const inside = (a, p) => p.x >= a.x && p.x < a.x + a.w && p.y >= a.y && p.y < a.y + a.h;

const level = (o) => o.lv ?? 0;
// Whether a drawn ship `id` has floor under p, on floor lv.
const covers = (map, id, p, lv) => Object.values(map.floors || {}).some((f) => f.vehicle === id && level(f) === lv && inside(f, p));

// The topmost vehicle on this floor at p. `solid(vehicle, p)`: an imported one's picture has something there.
export function vehicleAt(map, p, lv, solid = () => true) {
  return Object.keys(map.vehicles || {}).reverse().find((id) => { const a = map.vehicles[id]; return a.drawn ? covers(map, id, p, lv) : level(a) === lv && inside(a, p) && solid(a, p); }) || null;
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

// A copy of anything on the map, moved by (dx, dy) map px.
function shift(o, dx, dy) {
  const out = { ...o };
  for (const k of ["x", "x1", "x2", "sx"]) if (typeof o[k] === "number") out[k] = o[k] + dx;
  for (const k of ["y", "y1", "y2", "sy"]) if (typeof o[k] === "number") out[k] = o[k] + dy;
  if (o.seg) out.seg = o.seg.map((v, i) => v + (i % 2 ? dy : dx));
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
function partsOf({ map, objects }, ids) {
  const out = MAP_PARTS.flatMap((part) => Object.entries(map[part] || {}).map(([k, o]) => [`map/${part}/${k}`, o]));
  return out.concat(Object.entries(objects || {}).map(([k, o]) => [`objects/${k}`, o])).filter(([, o]) => ids.includes(o.vehicle));
}
export const hasParts = (state, id) => partsOf(state, [id]).length > 0;

// Outlines of a ship on floor lv, moved by (dx, dy): segments [x1, y1, x2, y2] to preview a drag with.
export function outline(map, id, lv, dx, dy) {
  const ids = decks(map.vehicles, id), rect = ({ x, y, w, h }) => [[x, y, x + w, y], [x + w, y, x + w, y + h], [x + w, y + h, x, y + h], [x, y + h, x, y]];
  const boxes = ids.map((k) => map.vehicles[k]).filter((a) => !a.drawn && level(a) === lv).concat(Object.values(map.floors || {}).filter((f) => ids.includes(f.vehicle) && level(f) === lv));
  const walls = Object.values(map.walls || {}).filter((w) => ids.includes(w.vehicle) && level(w) === lv).map((w) => [w.x1, w.y1, w.x2, w.y2]);
  return boxes.flatMap(rect).concat(walls).map(([x1, y1, x2, y2]) => [x1 + dx, y1 + dy, x2 + dx, y2 + dy]);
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
  const aboard = (o) => !o.vehicle && ids.some((k) => { const a = map.vehicles[k]; return a.drawn ? covers(map, k, o, level(o)) : level(o) === level(a) && inside(a, o) && solid(a, o); });
  for (const k of ids) move(`map/vehicles/${k}`, map.vehicles[k]);
  for (const [path, o] of own) move(path, o);
  for (const [oid, o] of Object.entries(objects || {})) if (aboard(o)) move(`objects/${oid}`, o);
  for (const part of ["props", "labels"]) for (const [pid, p] of Object.entries(map[part] || {})) if (aboard(p)) move(`map/${part}/${pid}`, p);
  for (const [tid, t] of Object.entries(tokens || {})) if (aboard(t)) move(`tokens/${tid}`, t);
  return changes;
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
