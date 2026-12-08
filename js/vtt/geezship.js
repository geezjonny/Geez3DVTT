// .geezship: one ship on its own, to reuse in other maps. Pure: no DOM, no Firebase.
// It holds the ship's records and every piece tagged with it, positions relative to the ship's top-left corner and its
// lowest floor, plus the pictures (image id -> stored chunks). Ids are renamed on import so a ship can come in twice.
import { decks, partsOf, shift, shipFrame } from "./vehicles.js";
import { silhouette, HULL_STYLES } from "./hullmodel.js";
import { torchProps } from "./light-types.js";
import { newObject } from "../puzzle/objects.js";

// Parsed dd2vtt floors plus { name?, mask }; mask is the picture alpha at two samples per cell.
export function shipFromFloors(floors, { name = "Ship", style = "galleon" } = {}) {
  if (!floors.length || floors.length > 200 || !Object.hasOwn(HULL_STYLES, style)) throw new Error("Add floors and choose a hull style.");
  for (const f of floors) if (!Number.isInteger(f.cols) || !Number.isInteger(f.rows) || f.cols < 1 || f.rows < 1 || f.cols > 200 || f.rows > 200 || !/^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=\s]+$/i.test(f.imageDataUrl) || !Array.isArray(f.mask)) throw new Error("Each floor needs a picture and a transparency mask, at most 200 cells across.");
  const cols = Math.max(...floors.map((f) => f.cols)), rows = Math.max(...floors.map((f) => f.rows)), ring = silhouette(floors.map((f) => f.mask), cols, rows).map((p) => ({ x: Math.round(p.x * 100) / 100, y: Math.round(p.y * 100) / 100 }));
  if (!ring.length) throw new Error("The floor pictures are completely transparent.");
  const state = { map: { vehicles: {}, walls: {}, props: {} }, objects: {} }, images = {}; let n = 0;
  floors.forEach((f, lv) => {
    const vid = `v${lv}`, b64 = f.imageDataUrl.split(",")[1], chunks = {};
    let h1 = 2166136261, h2 = 5381;
    for (let i = 0; i < b64.length; i++) { h1 = Math.imul(h1 ^ b64.charCodeAt(i), 16777619); h2 = Math.imul(h2, 33) ^ b64.charCodeAt(i); }
    const id = `mount${(h1 >>> 0).toString(36)}x${(h2 >>> 0).toString(36)}x${b64.length.toString(36)}`;
    for (let i = 0; i * 409600 < b64.length; i++) chunks[`c${i}`] = b64.slice(i * 409600, (i + 1) * 409600);
    images[id] = chunks;
    state.map.vehicles[vid] = { id, cols: f.cols, rows: f.rows, ppg: f.ppg || 70, mime: f.imageDataUrl.slice(5, f.imageDataUrl.indexOf(";")), chunks: Object.keys(chunks).length, name: name || "Ship", floorName: f.name || "", x: 0, y: 0, w: f.cols * 40, h: f.rows * 40, lv, ...(lv ? { ship: "v0" } : { hull: { style, ring } }) };
    const own = (o) => ({ ...o, lv, vehicle: vid });
    const walls = f.walls.map(own);
    for (const w of walls) state.map.walls[`w${n++}`] = w;
    for (const d of f.doors) state.objects[`d${n++}`] = own(newObject("door", d.x, d.y, n, { dir: d.dir, state: d.state, doorKind: d.win ? "window" : "wood", ...(d.win ? { win: true } : {}), ...(d.seg ? { seg: d.seg } : {}) }));
    for (const [, p] of torchProps(f.lights.map(own), walls)) state.map.props[`p${n++}`] = p;
  });
  return buildShip(state, "v0", images);
}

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
