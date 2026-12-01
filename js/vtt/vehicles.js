// Vehicles (a ship or cart imported from a .dd2vtt): the picture stays on its own layer at map/vehicles/<id>, and its
// walls, doors and lights are ordinary ones tagged vehicle:<id>, so sight and doors work as usual. A ship with several
// floors has one such record per floor; the upper ones name the first in `ship`. Pure: no DOM, no Firebase.
import { grown, MAX_CELLS } from "./bounds.js";

export const snap = (v) => Math.round(v / 40) * 40;
const inside = (a, p) => p.x >= a.x && p.x < a.x + a.w && p.y >= a.y && p.y < a.y + a.h;

// The topmost vehicle on this floor at p. `solid(vehicle, p)`: its picture has something there.
export function vehicleAt(vehicles, p, lv, solid = () => true) {
  return Object.keys(vehicles || {}).reverse().find((id) => { const a = vehicles[id]; return (a.lv ?? 0) === lv && inside(a, p) && solid(a, p); }) || null;
}

// Every floor of the ship that vehicle `id` belongs to.
export function decks(vehicles, id) {
  const ship = vehicles?.[id]?.ship || id;
  return Object.keys(vehicles || {}).filter((k) => (vehicles[k].ship || k) === ship);
}

// The ships that have nothing on floor lv yet -> [{ ship, name, x, y }], so a file can be added as that floor.
export function shipsWithout(vehicles, lv) {
  return Object.entries(vehicles || {}).filter(([id, a]) => !a.ship && decks(vehicles, id).every((k) => (vehicles[k].lv ?? 0) !== lv)).map(([id, a]) => ({ ship: id, name: a.name, x: a.x, y: a.y }));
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

// Database changes for dragging a ship: every floor's picture, walls, doors and lights, and whatever stands on them.
// `size` is the map box, which grows to hold it; {} when it would grow too big.
export function moveVehicle({ map, objects, tokens }, size, id, dx, dy, solid = () => true) {
  if (!map.vehicles?.[id] || (!dx && !dy)) return {};
  const ids = decks(map.vehicles, id), all = ids.map((k) => map.vehicles[k]);
  let box = size;
  for (const a of all) box = grown(box, a.x + dx, a.y + dy, a.x + a.w + dx, a.y + a.h + dy) || box;
  if (box !== size && (box.cols > MAX_CELLS || box.rows > MAX_CELLS)) return {};
  const changes = box !== size ? { "map/size": box } : {};
  const move = (path, o) => { for (const [k, v] of Object.entries(shift(o, dx, dy))) if (v !== o[k]) changes[`${path}/${k}`] = v; };
  const aboard = (o) => !o.vehicle && all.some((a) => (o.lv ?? 0) === (a.lv ?? 0) && inside(a, o) && solid(a, o));
  const own = (o) => ids.includes(o.vehicle);
  for (const k of ids) move(`map/vehicles/${k}`, map.vehicles[k]);
  for (const [wid, w] of Object.entries(map.walls || {})) if (own(w)) move(`map/walls/${wid}`, w);
  for (const [oid, o] of Object.entries(objects || {})) if (own(o) || aboard(o)) move(`objects/${oid}`, o);
  for (const part of ["props", "labels"]) for (const [pid, p] of Object.entries(map[part] || {})) if (aboard(p)) move(`map/${part}/${pid}`, p);
  for (const [tid, t] of Object.entries(tokens || {})) if (aboard(t)) move(`tokens/${tid}`, t);
  return changes;
}

// Deleting a ship takes all its floors with their walls, doors and lights; tokens and props stay where they are.
export function removeVehicle({ map, objects }, id) {
  const ids = decks(map.vehicles, id), changes = Object.fromEntries(ids.map((k) => [`map/vehicles/${k}`, null]));
  for (const [wid, w] of Object.entries(map.walls || {})) if (ids.includes(w.vehicle)) changes[`map/walls/${wid}`] = null;
  for (const [oid, o] of Object.entries(objects || {})) if (ids.includes(o.vehicle)) changes[`objects/${oid}`] = null;
  return changes;
}
