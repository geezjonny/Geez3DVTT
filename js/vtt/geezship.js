// .geezship: one ship on its own, to reuse in other maps. Pure: no DOM, no Firebase.
// It holds the ship's records and every piece tagged with it, positions relative to the ship's top-left corner and its
// lowest floor, plus the pictures (image id -> stored chunks). Ids are renamed on import so a ship can come in twice.
import { decks, partsOf, shift, shipFrame } from "./vehicles.js";

const lvOf = (o) => o.lv ?? 0;
const last = (path) => path.slice(path.lastIndexOf("/") + 1);
const isStair = (o) => (o.kind === "stairs" || o.kind === "ladder") && o.to !== "" && Number.isFinite(Number(o.to));

export function buildShip(state, id, images = {}) {
  const { vehicles } = state.map, ids = decks(vehicles, id), records = ids.map((k) => vehicles[k]), parts = partsOf(state, ids);
  const frame = shipFrame(state.map, id), xs = records.map((r) => r.x).filter(Number.isFinite), ys = records.map((r) => r.y).filter(Number.isFinite);
  const ox = frame ? frame.x : Math.min(...xs, 0), oy = frame ? frame.y : Math.min(...ys, 0);
  const lv0 = Math.min(...records.filter((r) => r.lv != null).map(lvOf), ...parts.map(([, o]) => lvOf(o)));
  const rel = (o) => ({ ...shift(o, -ox, -oy), lv: lvOf(o) - lv0, ...(isStair(o) ? { to: Number(o.to) - lv0 } : {}) });
  const out = { vehicles: Object.fromEntries(ids.map((k) => [k, rel(vehicles[k])])), parts: Object.fromEntries(parts.map(([path, o]) => [path, rel(o)])) };
  const items = [...Object.values(out.vehicles), ...Object.values(out.parts)].filter((o) => Number.isFinite(o.w) && Number.isFinite(o.h));
  const size = { w: Math.max(0, ...items.map((o) => o.x + o.w)), h: Math.max(0, ...items.map((o) => o.y + o.h)) };
  const keep = new Set(records.map((r) => r.id).filter(Boolean));
  return { format: "geezship", version: 1, name: vehicles[vehicles[id]?.ship || id]?.name || "Ship", ship: { ...out, size, images: Object.fromEntries(Object.entries(images).filter(([k]) => keep.has(k))) } };
}

// -> { changes, size, images } to add the ship with its top-left at map px (x, y) and its lowest floor on level lv.
// tag makes every id new. Links to pieces outside the ship are dropped.
export function placeShip(file, { x, y, lv }, tag) {
  const s = file?.ship;
  if (file?.format !== "geezship" || !s?.vehicles || !s.parts) throw new Error("That is not a .geezship file.");
  const mine = new Set([...Object.keys(s.vehicles), ...Object.keys(s.parts).map(last)]);
  const move = (o) => {
    const n = { ...shift(o, x, y), lv: lvOf(o) + lv };
    if (o.vehicle) n.vehicle = o.vehicle + tag;
    if (o.ship) n.ship = o.ship + tag;
    if (isStair(o)) n.to = Number(o.to) + lv;
    if (o.links) { const links = Object.fromEntries(Object.entries(o.links).filter(([t]) => mine.has(t)).map(([t, v]) => [t + tag, v])); if (Object.keys(links).length) n.links = links; else delete n.links; }
    return n;
  };
  const changes = {};
  for (const [k, r] of Object.entries(s.vehicles)) changes[`map/vehicles/${k}${tag}`] = move(r);
  for (const [path, o] of Object.entries(s.parts)) { if (!/^(map\/(floors|walls|props|labels|roofs)|objects)\/[^/]+$/.test(path)) continue; changes[path + tag] = move(o); }
  const images = Object.fromEntries(Object.entries(s.images || {}).filter(([k]) => /^[a-z0-9]+$/i.test(k)));
  return { changes, size: s.size || { w: 0, h: 0 }, images };
}
