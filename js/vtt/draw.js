// Drawing: map objects, tokens. Reads shared state from state.js.
import { doorKind, doorHalf, doorSeg } from "./door-segment.js";
import { $, S, mapSize } from "./state.js";
import { CONDITIONS, conditionsOf } from "./conditions.js";
import { put } from "./undo.js";
import { picUrl } from "./pictures.js";
import { drawIcon } from "./icons.js";
import { activeEffects, effectRemaining } from "./effects.js";
import { recordVisible, isCurrentlyVisible } from "./explored-vtt.js";
import { visibleToPlayer } from "./visibility.js";
import { mapLights, PROP_LIGHTS } from "./light-types.js";
import { KINDS, startOf } from "../puzzle/objects.js";
import { visibilityPolygon, blockingSegments, polygonPath } from "./vision.js";
import { darknessFor } from "./atmosphere.js";

import { materials, animKey, moves } from "./anim.js";
import { turnOf, pivotOf } from "./vehicles.js";
import { vehicleImage } from "./mapimg.js";
import { artSheet, doorLeaves, flowPattern, propArt, setArt } from "./paint.js";
import { propParts } from "./propmodels.js";
import { modelName, topShapes, bounds, raster } from "./topview.js";

const NS = "http://www.w3.org/2000/svg";
const COLORS = ["#a94c3d", "#466c83", "#66774b", "#7a5a8a"];
export const PC_VISION_CELLS = 6;   // how far a PC token sees by default
export const TORCH_CELLS = 3;   // light radius of a held torch, in cells

export function el(name, attrs = {}, parent) {
  const e = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  parent?.appendChild(e); return e;
}
// On the flat map: a 3D model seen from above, centred on (x, y). False when there is no model for it.
let pixelArt = false;
function drawModel(name, x, y, g, rot = 0, dim = 1) {
  const parts = propParts(name); if (!parts) return false;
  const shapes = topShapes(parts, dim), box = bounds(shapes), at = el("g", { transform: `translate(${x} ${y}) rotate(${rot}) scale(40)` }, g);
  if (pixelArt) { const p = raster(`${name} ${dim}`, shapes, box, 32); el("image", { href: p.url, x: p.box.x, y: p.box.y, width: p.box.w, height: p.box.h, preserveAspectRatio: "none", style: "image-rendering: pixelated" }, at); }
  else for (const s of shapes) el("polygon", { points: s.pts.join(" "), style: `fill: ${s.fill || "none"}; stroke: ${s.stroke || "#140f0c"}; stroke-width: ${s.width || 0.02}px` }, at);
  return true;
}
// A trap or trigger on the flat map: its model, darker once used, named for the GM as in 3D.
function drawFlatObject(o, g) {
  const used = o.state !== startOf(o) && !["dial", "gauge"].includes(o.kind), turned = o.kind === "tripwire" ? (o.dir === "v" ? 90 : 0) : o.rot || 0;
  if (!drawModel(modelName(o), o.x, o.y, g, turned, used ? 0.7 : 1)) return false;
  if (S.isGM) el("text", { x: o.x, y: o.y + 27, "text-anchor": "middle", style: "font-size: 9px; fill: #fff; stroke: #000; stroke-width: 3px; paint-order: stroke; pointer-events: none" }, g).textContent = `${o.label || o.kind}: ${o.state}`;
  return true;
}
function drawObject(id, o, layer) {
  const g = el("g", { class: `obj ${o.kind} state-${o.state} ${S.selected.has(id) ? "sel" : ""} ${o.hidden ? "hidden-obj" : ""} ${o.locked ? "locked" : ""}`, "data-id": id }, layer);
  if (o.kind === "door") {
    const v = o.dir === "v";
    const dk = doorKind(o), n = doorHalf(o), [x1, y1, x2, y2] = doorSeg(o), mat = dk === "iron" ? "iron" : o.mat, cls = dk === "window" || o.win ? "windowbar" : `doorbar ${mat ? "m-" + mat : ""}`;
    el("line", { x1, x2, y1, y2, class: "doorgap" }, g);
    if (dk === "portcullis" || dk === "bars") { for (let i = -n + 7; i < n; i += 8) el("line", v ? { x1: o.x - 7, x2: o.x + 7, y1: o.y + i, y2: o.y + i, class: cls } : { x1: o.x + i, x2: o.x + i, y1: o.y - 7, y2: o.y + 7, class: cls }, g); }
    else if (dk === "arch") { el("path", { d: v ? `M${o.x - 12} ${o.y - n} Q${o.x} ${o.y - n - 12} ${o.x + 12} ${o.y - n}` : `M${o.x - n} ${o.y - 12} Q${o.x} ${o.y} ${o.x + n} ${o.y - 12}`, class: "doorbar" }, g); }
    else if (dk === "curtain") { el("line", { x1, x2, y1, y2, class: "curtaindoor" }, g); }
    else if (dk === "secret") { el("line", { x1, x2, y1, y2, class: "secretdoor" }, g); }
    else { el("line", { x1, x2, y1, y2, class: cls }, g); if (!S.v3d && !o.win && dk !== "window") { g.lastChild.style.opacity = 0; for (const leaf of doorLeaves(dk, mat, o.state === "open", [x1, y1, x2, y2])) el("image", leaf, g); } }
    if (o.win || dk === "window") el("line", { x1, x2, y1, y2, class: "windowglass" }, g);
  } else if (S.v3d || !drawFlatObject(o, g)) drawIcon(o, g);
  el("title", {}, g).textContent = `${o.label}: ${o.state}`;
}
function glowFor(color, intensity = 1) {   // one radial gradient per light colour and intensity, created on demand
  const power = intensity, key = (!color || color === "#ffb347") ? "warm" : color.slice(1), id = `glow${key}${String(power).replace(".", "_")}`;
  if (key === "warm" && power === 1) return "url(#glow)";
  if (!document.getElementById(id)) {
    const g = el("radialGradient", { id }, $("#map defs"));
    [[0, .6], [55, .25], [100, 0]].forEach(([o, a]) => el("stop", { offset: o + "%", "stop-color": color || "#ffb347", "stop-opacity": Math.min(1, a * power) }, g));
  }
  return `url(#${id})`;
}
export function drawObjects() {
  const layer = $("#objects"); layer.textContent = ""; $("#lights").textContent = "";
  const fog = Object.values(S.map.fog || {});
  for (const [id, o] of Object.entries(S.objects)) {
    if ((o.lv ?? 0) !== (S.level ?? S.map.level ?? 0)) continue;
    if (!visibleToPlayer(o, fog, S.isGM, S.currentVisible, S.map.exploredEnabled !== false)) continue;
    drawObject(id, o, layer);
  }   // players never see hidden objects
  for (const l of levelLights()) if (visibleToPlayer(l, fog, S.isGM, S.currentVisible, S.map.exploredEnabled !== false)) el("circle", { cx: l.x, cy: l.y, r: l.radius, fill: glowFor(l.color, l.intensity), "pointer-events": "none" }, $("#lights"));
  updateFogMask(); updateLightingMask(); S.refresh3d?.();
}
const levelLights = () => mapLights(S.map).filter((l) => l.lv === (S.level ?? S.map.level ?? 0));
const mapBox = () => { const { cols, rows, x, y } = mapSize(); return { x: x * 40, y: y * 40, width: cols * 40, height: rows * 40 }; };
function updateLightingMask() {
  const defs = $("#map defs"), old = document.getElementById("night-mask"); old?.remove(); document.getElementById("night-shade")?.remove(); defs.querySelectorAll('[id^="night-hole-"]').forEach((e) => e.remove());
  const darkness = darknessFor(S.atmosphere?.time ?? 12); if (!(darkness > 0)) return;
  const box = mapBox(), mask = el("mask", { id: "night-mask", maskUnits: "userSpaceOnUse", ...box }, defs);
  el("rect", { ...box, fill: "white" }, mask);
  for (const o of levelLights()) {
    const gid = `night-hole-${o.x}-${o.y}`, g = el("radialGradient", { id: gid }, defs), p = o.intensity * darkness;
    [[0, 1 - p], [65, 1 - p * .7], [100, 1]].forEach(([offset, opacity]) => el("stop", { offset: `${offset}%`, "stop-color": `rgb(${Math.round(opacity * 255)},${Math.round(opacity * 255)},${Math.round(opacity * 255)})` }, g));
    el("circle", { cx: o.x, cy: o.y, r: o.radius, fill: `url(#${gid})` }, mask);
  }
  el("rect", { id: "night-shade", ...box, fill: "#10152a", opacity: darkness, mask: "url(#night-mask)", "pointer-events": "none" }, $("#map"));
}
// Fog is carved out by held torches and, for players, by what their characters see. Lit props do not clear it.
function updateFogMask() {
  $("#sightmask")?.remove();
  const holes = [];
  // Both are stopped by walls and closed doors. A PC token sees as far as its vision range (cells; token.vision overrides).
  const lv = S.level ?? S.map.level ?? 0, segs = blockingSegments(S.map.walls, doorsList(), wallPieces, lv);
  const sees = (t, cells) => { const r = cells * 40; if (!(r > 0)) return; const poly = visibilityPolygon({ x: t.x, y: t.y }, r, segs); if (poly.length) holes.push([t.x, t.y, r, poly]); };
  for (const t of Object.values(S.tokens)) {
    if ((t.lv ?? 0) !== lv || t.hidden) continue;
    if (t.torch) sees(t, TORCH_CELLS);
    if (!S.isGM && isPcToken(t)) sees(t, t.vision != null ? Number(t.vision) : PC_VISION_CELLS);
  }
  recordVisible(holes);
  if (holes.length) {
    const box = mapBox(), m = el("mask", { id: "sightmask", maskUnits: "userSpaceOnUse", ...box }, $("#map defs"));
    el("rect", { ...box, fill: "#fff" }, m);
    for (const [cx, cy, r, poly] of holes) { if (poly) el("path", { d: polygonPath(poly), fill: "#000" }, m); else el("circle", { cx, cy, r, fill: "#000" }, m); }
  }
  if (holes.length && !S.isGM) $("#fog").setAttribute("mask", "url(#sightmask)"); else $("#fog").removeAttribute("mask");
}
export const isPcToken = (t) => !!t.pc || (!t.npc && t.hp == null);
export function drawTokens() {
  if (S.dragging) return;
  S.refresh3d?.();
  const layer = $("#tokens"); layer.textContent = "";
  updateFogMask();
  Object.entries(S.tokens).forEach(([id, t], i) => {
    if ((t.lv ?? 0) !== (S.level ?? S.map.level ?? 0) || !visibleToPlayer(t, Object.values(S.map.fog || {}), S.isGM, S.currentVisible, S.map.exploredEnabled !== false)) return;
    if (!S.isGM && S.map.exploredEnabled !== false && !isCurrentlyVisible(t.x, t.y)) return;
    const g = el("g", { class: `token ${t.hidden ? "hidden-obj" : ""}`, transform: `translate(${t.x} ${t.y})`, "data-id": id }, layer);
    const size = Number(t.size) || 1, b = el("g", { class: "tokbody", transform: `scale(${size})` }, g);
    if (S.turn === id) el("circle", { r: 24, class: "turn-ring" }, b);   // whose turn it is (initiative)
    if (t.torch) el("circle", { r: TORCH_CELLS * 40 / size, fill: glowFor("#ffb347"), "pointer-events": "none" }, b);   // held torch glow
    conditionsOf(t).forEach((c, k) => el("circle", { r: 21 + k * 4, fill: "none", stroke: CONDITIONS[c][1], "stroke-width": 3, class: "cond-ring", "pointer-events": "none" }, b).appendChild(document.createElementNS("http://www.w3.org/2000/svg", "title")).textContent = CONDITIONS[c][0]);
    const aura = S.glow?.[S.tokPc?.[id]];   // an active ability lights the token up in its colour
    if (aura) { el("circle", { r: 44, fill: glowFor(aura), "pointer-events": "none" }, b); for (const [r, stroke, width, dash] of [[22, "#07090c", 7, "none"], [22, aura, 3, "9 5"], [26, aura, 1.5, "3 7"]]) el("circle", { r, fill: "none", stroke, "stroke-width": width, "stroke-dasharray": dash, "pointer-events": "none" }, b); }
    el("circle", { r: 17, fill: t.color || (t.hp != null ? "#5a2a24" : COLORS[i % COLORS.length]), class: "stamp" }, b);
    if (t.img) el("image", { href: picUrl(t.img), transform: `rotate(${t.rot || 0})`, x: -17, y: -17, width: 34, height: 34, preserveAspectRatio: "xMidYMid slice", "clip-path": "url(#tokclip)", "pointer-events": "none" }, b);
    else { el("circle", { r: 12.5, class: "stamp-ring" }, b); el("text", { y: 1 }, b).textContent = (t.label || id).slice(0, 2); }
    const sheetHp = S.pcLive?.[S.tokPc?.[id]];   // a PC's sheet is the truth, even if the token also carries an old hp number
    if (sheetHp?.hp_max) el("text", { y: 28, class: "hp" }, b).textContent = `${sheetHp.hp_current ?? sheetHp.hp_max}/${sheetHp.hp_max}`;
    else if (t.hp != null) el("text", { y: 28, class: "hp" }, b).textContent = `${t.hp}/${t.max}`;
    const effects = activeEffects(t, S.round || 1), timed = effects.filter((x) => x.rounds != null);
    if (effects.length) { const badge = el("text", { y: -25, class: "effect-badge" }, b); badge.textContent = timed.length ? timed.map((x) => effectRemaining(x, S.round || 1)).join("/") : "✦"; const title = document.createElementNS(NS, "title"); title.textContent = effects.map((x) => `${x.name}${x.rounds == null ? "" : ` (${effectRemaining(x, S.round || 1)})`}`).join(", "); badge.append(title); }
  });
}
export function drawTray() {}   // HP is adjusted from the token right-click menu now

// ---- static map: floors, walls, props, roofs -------------------------------
const TRAPS = Object.keys(KINDS).filter((k) => k !== "door");   // working traps and switches live in objects; the picker lists them as props
const PROP_NAMES = `table chair stool bench bed barrel crate chest bookshelf torch_sconce campfire candelabra light rug statue cauldron coffin altar bone_pile gravestone skull_pillar iron_cage spike_trap chains guild_crest stairs ladder portal bush tree pine_tree dead_tree stump fallen_log rocks boulder mushrooms hearth_oven kitchen_counter pot_rack pantry_shelf butcher_block bar_counter keg_rack round_table fireplace mug_clutter desk lectern globe scroll_rack armchair alchemy_table crystal_pedestal book_pile summoning_circle_stones forge anvil grindstone workbench market_stall display_shelf pew holy_font brazier banner wardrobe dresser nightstand bunk_bed torture_rack stocks manacles_wall crystal_cluster stalagmite ore_pile mine_cart rope_coil anchor dock_post cannon blackship reeds flowers tall_grass_clump cliff_rock lamp_post standing_torch tall_brazier fountain water_trough hitching_post notice_board hay_bale shop_counter potion_shelf hat_stand hat_display mirror display_case jeweler_bench strongbox bridge fence well cart signpost tent woodpile sacks weapon_rack column pillar crate barrel table chest pillar statue bed rug tree pine bush rock stump well lamp fence decal_moss decal_cracks decal_blood_splatter decal_blood_pool decal_scorch decal_puddle decal_rubble decal_leaves decal_stains decal_rune_circle decal_footprints decal_ash obelisk`.split(" ").concat(TRAPS);
const CATS = {
  Traps: "spike_trap", Nature: "bush tree pine pine_tree dead_tree stump fallen_log rock rocks boulder mushrooms reeds flowers tall_grass_clump cliff_rock",
  Dungeon: "iron_cage chains coffin altar bone_pile gravestone skull_pillar torture_rack stocks manacles_wall crystal_cluster stalagmite ore_pile mine_cart",
  Furniture: "table chair stool bench bed bunk_bed bookshelf wardrobe dresser nightstand round_table armchair desk lectern pew bar_counter keg_rack mug_clutter kitchen_counter pot_rack pantry_shelf butcher_block",
  Storage: "barrel crate chest strongbox sacks hay_bale woodpile",
  Magic: "alchemy_table crystal_pedestal book_pile summoning_circle_stones globe scroll_rack holy_font obelisk",
  "Workshop & Shop": "forge anvil grindstone workbench market_stall display_shelf shop_counter potion_shelf hat_stand hat_display mirror display_case jeweler_bench weapon_rack notice_board",
  Structures: "stairs ladder portal bridge fence well cart signpost tent column pillar fountain water_trough hitching_post rope_coil anchor dock_post cannon blackship",
  Decor: "guild_crest banner rug statue cauldron" };
const CAT_BY_PROP = Object.fromEntries([...Object.entries(CATS).flatMap(([c, list]) => list.split(" ").map(k => [k, c])), ...TRAPS.map((k) => [k, "Traps"]), ...Object.keys(PROP_LIGHTS).map((k) => [k, "Lights"])]);
const category = (k) => k.startsWith("decal_") ? "Decals" : CAT_BY_PROP[k] || "Decor";
const sizeOf = (k) => k === "bed" || k === "bunk_bed" ? [1, 2] : k === "tent" ? [3, 3] : k === "blackship" ? [3, 6] : k === "bridge" ? [3, 1] : k === "table" || k === "round_table" ? [2, 1] : k === "bookshelf" || k === "wardrobe" ? [1, 2] : [1, 1];
export const PROP_CATALOG = Object.fromEntries([...new Set(PROP_NAMES)].map((kind) => [kind, { label: KINDS[kind]?.label || kind.replaceAll("_", " ").replace(/\b\w/g, c => c.toUpperCase()), category: category(kind), size: sizeOf(kind), shape: kind.startsWith("decal_") ? "decal" : kind === "obelisk" ? "obelisk" : /tree|bush|flower|mushroom|reed|grass/.test(kind) ? "leaf" : /rock|boulder|ore|stalagmite|crystal/.test(kind) ? "rock" : /table|bed|bench|counter|shelf|desk|altar|bridge|fence|wall|bookshelf/.test(kind) ? "rect" : /barrel|well|pillar|column|stump|cauldron|keg|fountain/.test(kind) ? "round" : "mark" }]));
// Old names remain valid; mapmaker names remain distinct for round-tripping.
export const PROPS = Object.fromEntries(Object.entries(PROP_CATALOG).filter(([k]) => !TRAPS.includes(k)).map(([k, v]) => [k, v.label]));
function drawProp(kind, x, y, g) {
  const art = !S.v3d && propArt(kind);
  if (art) { const [w, h] = (PROP_CATALOG[kind]?.size || [1, 1]).map((n) => n * 40); el("image", { href: art, x: x - w / 2, y: y - h / 2, width: w, height: h }, g); return; }
  if (!S.v3d && drawModel(kind, x, y, g)) return;   // no painting yet: the 3D model from above
  const spec = PROP_CATALOG[kind] || PROP_CATALOG.rock, p = (name, a) => el(name, { ...a, class: `pr ${a.class || ""}` }, g), c = spec.shape === "obelisk" ? "crystal" : spec.category === "nature" ? "leaf" : spec.category === "decal" ? "decal" : "solid";
  if (spec.shape === "rect") { p("rect", { x: x - 16, y: y - 11, width: 32, height: 22, rx: 3, class: c }); p("line", { x1: x - 13, y1: y - 8, x2: x + 13, y2: y + 8 }); }
  else if (spec.shape === "round") { p("circle", { cx: x, cy: y, r: 14, class: c }); p("circle", { cx: x, cy: y, r: 7, fill: "none" }); }
  else if (spec.shape === "leaf") { p("circle", { cx: x - 7, cy: y + 2, r: 11, class: c }); p("circle", { cx: x + 7, cy: y - 2, r: 11, class: c }); p("circle", { cx: x, cy: y, r: 3, class: "solid" }); }
  else if (spec.shape === "obelisk") { const hex = (r) => Array.from({ length: 6 }, (_, i) => `${x + r * Math.cos(i * Math.PI / 3 + Math.PI / 6)},${y + r * Math.sin(i * Math.PI / 3 + Math.PI / 6)}`).join(" "); p("polygon", { points: hex(18), class: "solid" }); p("polygon", { points: hex(11), class: c }); for (let i = 0; i < 3; i++) p("line", { x1: x, y1: y, x2: x + 11 * Math.cos(i * Math.PI / 3 + Math.PI / 6), y2: y + 11 * Math.sin(i * Math.PI / 3 + Math.PI / 6) }); }
  else if (spec.shape === "rock") p("polygon", { points: `${x - 15},${y + 8} ${x - 8},${y - 11} ${x + 8},${y - 13} ${x + 15},${y + 6} ${x + 4},${y + 13}`, class: c });
  else if (spec.shape === "decal") { p("ellipse", { cx: x, cy: y, rx: 16, ry: 9, class: "decal" }); p("line", { x1: x - 10, y1: y + 5, x2: x + 11, y2: y - 5 }); }
  else { p("circle", { cx: x, cy: y, r: 12, class: c }); p("line", { x1: x - 13, y1: y, x2: x + 13, y2: y }); p("line", { x1: x, y1: y - 13, x2: x, y2: y + 13 }); }
}
// A wall as the pieces left after doors are cut out of it (a door replaces the wall under it; deleting the door brings the wall back).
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
export const doorsList = () => Object.values(S.objects).filter((o) => o.kind === "door");
export function drawWalls() {
  const w = $("#walls"); w.textContent = ""; const doors = doorsList();
  for (const [id, a] of Object.entries(S.map.walls || {})) if ((a.lv ?? 0) === (S.level ?? S.map.level ?? 0) && (S.isGM || !a.hidden)) for (const [x1, y1, x2, y2] of wallPieces(a, doors.filter(d => (d.lv ?? 0) === (S.level ?? S.map.level ?? 0)))) el("line", { x1, y1, x2, y2, class: `wall ${a.mat ? "m-" + a.mat : ""} ${a.hidden ? "hidden-obj" : ""}`, "data-id": id }, w);
}
let sheet = null;
function paintSheet() {   // the theme's patterns, added to the page once per theme
  if (sheet) return;
  const { defs, css } = artSheet();
  sheet = [el("g", {}, $("#map defs")), Object.assign(document.createElement("style"), { textContent: css })];
  sheet[0].innerHTML = defs;
  document.head.append(sheet[1]);
}
export function retheme(art) {
  setArt(art); pixelArt = art === "pixel"; sheet?.forEach((n) => n.remove()); sheet = null;
  drawMap(); drawObjects(); drawTokens();
}
// Painted animation cells scroll their floor; picture ships lie on the floors as pictures.
function drawMoving(layer, lv) {
  const under = materials(S.map.floors, lv);
  for (const [cell, mat] of under) {
    const [x, y] = cell.split(",").map(Number), value = S.map.anims?.[animKey(lv, x, y)], flow = moves(value, mat) && flowPattern(mat, value);
    if (!flow) continue;
    if (!document.getElementById(flow.id)) sheet[0].insertAdjacentHTML("beforeend", flow.markup);
    el("rect", { x: x * 40, y: y * 40, width: 40, height: 40, fill: `url(#${flow.id})`, "pointer-events": "none" }, layer);
  }
  for (const [id, a] of Object.entries(S.map.vehicles || {})) {
    const img = !a.drawn && (a.lv ?? 0) === lv && vehicleImage(a); if (!img) continue;
    const turn = turnOf(S.map.vehicles, id), c = turn && pivotOf(S.map.vehicles, id);
    el("image", { href: img.src, x: a.x, y: a.y, width: a.w, height: a.h, preserveAspectRatio: "none", "pointer-events": "none", ...(turn ? { transform: `rotate(${turn} ${c.x} ${c.y})` } : {}) }, layer);
  }
}
// Players: black where nobody of theirs has looked, dim where they remember but cannot see now (as 3D does).
function drawShade() {
  const layer = $("#explored-memory"); layer.textContent = "";
  if (S.isGM || S.map.exploredEnabled === false) return;
  const { cols, rows, x: x0, y: y0 } = mapSize(), paths = { unseen: "", "explored-memory": "" };
  for (let y = y0; y < y0 + rows; y++) for (let x = x0; x < x0 + cols; x++) {
    const cell = `${x},${y}`;
    if (!S.currentVisible?.has(cell)) paths[S.exploredCells?.has(cell) ? "explored-memory" : "unseen"] += `M${x * 40} ${y * 40}h40v40h-40z`;
  }
  for (const [name, d] of Object.entries(paths)) if (d) el("path", { d, class: name, "pointer-events": "none" }, layer);
}
export function drawMap() {
  paintSheet();
  const { floors, roofs, props, fog = {} } = S.map;
  const clear = (id) => { const l = $("#" + id); l.textContent = ""; return l; };
  const f = clear("floors"), r = clear("roofs"), pr = clear("props"), fg = clear("fog");
  for (const [id, a] of Object.entries(floors)) if ((a.lv ?? 0) === (S.level ?? S.map.level ?? 0)) {
    const shade = Math.max(-.28, Math.min(.28, (a.elev || 0) * .08));
    el("rect", { x: a.x, y: a.y, width: a.w, height: a.h, class: `floorrect ${a.mat ? "f-" + a.mat : ""}`, "data-id": id, filter: shade ? `brightness(${1 + shade})` : null }, f);
    if (a.mat) el("rect", { x: a.x, y: a.y, width: a.w, height: a.h, fill: "url(#gridlines)", "pointer-events": "none" }, f);
    if (a.elev) for (let x = a.x; x <= a.x + a.w; x += 40) for (let y = a.y; y <= a.y + a.h; y += 40) el("rect", { x: x - 1, y: y - 1, width: 2, height: 2, class: "elev-edge", "pointer-events": "none" }, f);
  }
  for (const [id, a] of Object.entries(S.map.labels || {})) if ((a.lv ?? 0) === (S.level ?? S.map.level ?? 0)) { const t = el("text", { x: a.x, y: a.y, class: "map-label", fill: a.color || "#3d2632", "font-size": (a.size || 1) * 40, transform: `rotate(${a.rot || 0} ${a.x} ${a.y})`, "data-id": id }, f); t.textContent = a.text || ""; }
  if (!S.v3d) drawMoving(f, S.level ?? S.map.level ?? 0);
  drawWalls();
  for (const [id, a] of Object.entries(props).filter(([, a]) => (a.lv ?? 0) === (S.level ?? S.map.level ?? 0) && !a.kind?.startsWith("decal_"))) {
    if (!visibleToPlayer(a, Object.values(fog), S.isGM, S.currentVisible, S.map.exploredEnabled !== false)) continue;
    const g = el("g", { class: `prop ${a.hidden ? "hidden-obj" : ""}`, "data-id": id, transform: `translate(${a.x} ${a.y}) rotate(${a.rot || 0}) scale(${(a.flip ? -1 : 1) * (a.s || 1)} ${a.s || 1}) translate(${-a.x} ${-a.y})` }, pr);
    el("rect", { x: a.x - 20, y: a.y - 20, width: 40, height: 40, fill: "transparent" }, g);
    drawProp(a.kind, a.x, a.y, g); if (a.color) g.querySelectorAll(".pr.leaf, .pr.crystal, .pr.decal").forEach((e) => e.style.fill = a.color); el("title", {}, g).textContent = PROPS[a.kind] || a.kind;
  }
  for (const [id, a] of Object.entries(props).filter(([, a]) => (a.lv ?? 0) === (S.level ?? S.map.level ?? 0) && a.kind?.startsWith("decal_"))) {
    if (!visibleToPlayer(a, Object.values(fog), S.isGM, S.currentVisible, S.map.exploredEnabled !== false)) continue;
    const g = el("g", { class: "prop decal-prop", "data-id": id, transform: `translate(${a.x} ${a.y}) rotate(${a.rot || 0}) scale(${(a.flip ? -1 : 1) * (a.s || 1)} ${a.s || 1}) translate(${-a.x} ${-a.y})` }, f);
    drawProp(a.kind, a.x, a.y, g); if (a.color) g.querySelectorAll(".pr.leaf, .pr.crystal, .pr.decal").forEach((e) => e.style.fill = a.color);
  }
  for (const [id, a] of Object.entries(fog).filter(([, a]) => (a.lv ?? 0) === (S.level ?? S.map.level ?? 0))) {
    if (a.open && !S.isGM) continue;   // a revealed room shows what is in it
    el("rect", { x: a.x, y: a.y, width: a.w, height: a.h, class: `fog ${S.isGM ? "gm" : ""} ${a.open ? "open" : ""}`, "data-id": id }, fg);
  }
  for (const [id, a] of Object.entries(roofs).filter(([, a]) => (a.lv ?? 0) === (S.level ?? S.map.level ?? 0))) {
    if (a.open && !S.isGM) continue;   // a lifted roof shows the room underneath
    el("rect", { x: a.x, y: a.y, width: a.w, height: a.h, class: `roof ${a.mat ? "r-" + a.mat : ""} ${S.isGM ? "gm" : ""} ${a.open ? "open" : ""}`, "data-id": id }, r);
  }
  drawShade();
  S.refresh3d?.();
}
