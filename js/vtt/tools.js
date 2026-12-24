// GM map-building tools: the Build toolbar, its swatch windows, and drag/click handling for each tool.
import { shellLevels } from "./shell.js";
import { ROOF_STYLES } from "./roofs.js";
import { readAt } from "../store.js";
import { put, patch } from "./undo.js";
import { SOURCES, KINDS, newObject } from "../puzzle/index.js";
import { $, S, cellOf, mapSize } from "./state.js";
import { el, PROPS, PROP_CATALOG, drawObjects } from "./draw.js";
import { renderPanel } from "./panel.js";
import { floatWindow, addBarButton, toolbar, svg } from "./ui.js";
import { generateDungeon } from "./gen.js";
import { cutWall, segmentDoors, doorKind, doorHalf } from "./door-segment.js";
import { doorSeg } from "./reach.js";
import { roomProps } from "./room.js";
import { recentTokenRefs, tokenInitials, TOKEN_BASE, tokenFileName, artFor, cellsAround } from "./token-palette.js";
import { randomHero } from "./blockfolk-data.js";
import { loadArt } from "./tokenpics.js";
import { grown, MAX_CELLS } from "./bounds.js";
import { applyElevation } from "./elevation.js";
import { paintAnim } from "./anim.js";
import { hasParts } from "./vehicles.js";
import { planClear, CLEAR_KINDS } from "./clear.js";
import { put as rawPut } from "../store.js";

const HINT = {
  token: "Click a cell to drop a token.", wall: "Drag to draw a wall (snaps to the grid).", floor: "Drag to paint a floor area.",
  fog: "Drag to fog a room (snaps to cells). Right-click fog to reveal it to players.", roof: "Drag to cover an area with a roof. Right-click a roof to lift it.", prop: "Click a cell to place it. Drag props to move them.",
  shell: "Drag over a building to put a roof on it. Right-click it to pick the roof.",
  label: "Click a cell to place a map label.", "obj:door": "Click or drag from one point to another to place doors.", room: "Drag to build a room.",
};
export const WALL_MATS = ["stone", "ashlar", "marble", "brick", "fieldstone", "plaster", "timber", "wood", "palisade", "cave", "hedge", "earth", "cobble", "iron"];
export const FLOOR_MATS = ["stone", "slab", "cobble", "marble", "tile", "wood", "carpet", "dirt", "cave", "sand", "grass", "snow", "water", "mud", "shallow", "ice", "lava", "swamp", "bone", "void", "gravel", "moss", "iron"];
const matSel = (list) => `<select data-o="mat"><option value="">default</option>${list.map((m) => `<option value="${m}">${m}</option>`).join("")}</select>`;
let wallsAround = true;   // the Floors window's "Draw walls around it" box
let curMat = "", curMode = "", curElev = 5;   // the active window's choices
const matOf = () => opt("mat")?.value || curMat;
export const ROOF_MATS = ["thatch", "slate", "tile", "flat", "wood", "stone"];
const FLOOR_COL = { thatch: "#c9a85c", slate: "#59636e", tile: "#b5532f", flat: "#77736c", wood: "#b88a52", stone: "#b5b2a8", slab: "#aaa69d", cobble: "#8f8a80", marble: "#d7d8d2", carpet: "#9a5364", dirt: "#856a4c", cave: "#635d61", iron: "#6f7882", gravel: "#a39a88", sand: "#e0cb8f", grass: "#8fae6a", snow: "#eef5f5", water: "#6aa3c2", mud: "#7a5f43", shallow: "#83b8c4", ice: "#cfe8f0", lava: "#d64b2f", swamp: "#64734b", bone: "#d8ceb0", void: "#252433", moss: "#718454", ashlar: "#9b9890", brick: "#9c5547", fieldstone: "#817c75", plaster: "#c8bca4", timber: "#80552e", palisade: "#69462c", hedge: "#50713f", earth: "#795b3f" };
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const uid = (p) => p + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
// Floors, walls and doors may be drawn past the edge (the map grows to hold them), up to MAX_CELLS a side.
const span = () => { const { x, y, cols, rows } = mapSize(), sx = Math.max(0, MAX_CELLS - cols), sy = Math.max(0, MAX_CELLS - rows); return { x0: x - sx, y0: y - sy, x1: x + cols + sx, y1: y + rows + sy }; };
const within = (v, a, b) => Math.max(a, Math.min(b, v));
const vertex = (p) => { const s = span(); return { x: within(Math.round(p.x / 40), s.x0, s.x1) * 40, y: within(Math.round(p.y / 40), s.y0, s.y1) * 40 }; };
const openCell = (p) => { const s = span(); return { x: within(Math.floor(p.x / 40), s.x0, s.x1 - 1) * 40 + 20, y: within(Math.floor(p.y / 40), s.y0, s.y1 - 1) * 40 + 20 }; };
function patchGrowing(changes, a, b) {
  const next = grown(mapSize(), a.x, a.y, b.x, b.y);
  if (next) changes["map/size"] = next;
  patch(changes);
  if (next) S.map.size = next;   // after patch, so undo keeps the old size; before the echo, so the next wall sees it
}
const opt = (k) => $(`#toolbar [data-o="${k}"]`) || tokWin?.body.querySelector(`[data-o="${k}"]`);
// Build > Token: a floating window (like the floor/prop palettes) with a PC / NPC dropdown; then click the map to drop it.
let tokWin = null;
let genWin = null;
function openGenerator() {
  if (!genWin) {
    genWin = floatWindow({ id: "dungeon-generator", title: "Generate dungeon", x: 260, y: 120, hidden: true });
    genWin.body.innerHTML = `<form class="dungeon-gen"><label>Width <input name="width" type="number" min="8" max="200" value="20"></label><label>Height <input name="height" type="number" min="8" max="200" value="14"></label><label>Rooms <input name="roomCount" type="number" min="1" max="40" value="6"></label><label>Seed <input name="seed" value="1"></label><label>Corridors <select name="corridorStyle"><option value="random">Random L turns</option><option value="horizontal">Horizontal first</option><option value="vertical">Vertical first</option></select></label><label><input name="addDoors" type="checkbox" checked> Add doors</label><div class="dungeon-gen-actions"><button type="button" data-gen="add">Add to current map</button><button type="button" data-gen="replace">Replace map</button></div></form>`;
    genWin.body.addEventListener("click", (e) => { const b = e.target.closest("[data-gen]"); if (!b) return; e.preventDefault(); applyDungeon(genWin.body, b.dataset.gen === "replace"); });
  }
  genWin.show();
}
function applyDungeon(body, replace) {
  const form = new FormData(body.querySelector("form")), d = generateDungeon({ width: form.get("width"), height: form.get("height"), roomCount: form.get("roomCount"), seed: form.get("seed"), corridorStyle: form.get("corridorStyle") });
  const occupied = Object.values(S.map.floors || {}).length || Object.values(S.map.walls || {}).length || Object.values(S.objects || {}).some((o) => o.kind === "door");
  if (replace && occupied && !confirm("Replace the existing floors, walls, and doors?")) return;
  const stamp = `gen${Date.now().toString(36)}`, changes = { "map/size": { ...mapSize(), cols: Math.max(mapSize().cols, d.width), rows: Math.max(mapSize().rows, d.height) } };
  if (replace) { Object.keys(S.map.floors || {}).forEach((id) => { changes[`map/floors/${id}`] = null; }); Object.keys(S.map.walls || {}).forEach((id) => { changes[`map/walls/${id}`] = null; }); Object.entries(S.objects || {}).filter(([, o]) => o.kind === "door").forEach(([id]) => { changes[`objects/${id}`] = null; }); }
  Object.entries(d.floors).forEach(([id, v]) => { changes[`map/floors/${stamp}-${id}`] = { ...v, lv: S.level ?? 0 }; });
  Object.entries(d.walls).forEach(([id, v]) => { changes[`map/walls/${stamp}-${id}`] = { ...v, lv: S.level ?? 0 }; });
  if (form.get("addDoors") === "on") Object.entries(d.doors).forEach(([id, v]) => { changes[`objects/${stamp}-${id}`] = { ...v, lv: S.level ?? 0 }; });
  patch(changes); genWin.hide();
}
function renderTokenWin() {
  if (!tokWin) {
    tokWin = floatWindow({ id: "token-place", title: "Token", x: 20, y: 120, hidden: true });
    tokWin.body.className += " palkind token-palette";
    tokWin.body.innerHTML = `<div class="tok-recent" data-token-recent></div><select data-o="npc" data-token-more aria-label="More tokens"></select>
      <label>/Token <select data-o="art"><option value="">Select image</option></select></label>
      <div class="tok-fields"><label>Name <input data-o="name" type="text" placeholder="auto"></label><label>HP <input data-o="hp" type="number" min="0" placeholder="blank = PC" title="Leave blank for a player token"></label>
      <label>Colour <input data-o="color" type="color" value="#c8871c"></label><label>Picture <input data-o="img" type="url" placeholder="image URL"></label></div>
      <label>Thralls <input data-o="thralls" type="number" min="0" max="30" placeholder="0" title="Drop this many random mind-flayer thralls, visible to players. HP above applies to each (blank = 9)."></label>
      <div class="tok-hint">Click a cell on the map to drop it.</div></div>`;
    tokWin.body.addEventListener("change", (e) => {   // picking a PC / NPC fills in its name and HP
      if (e.target.dataset.o === "npc") selectToken(e.target.value);
      if (e.target.dataset.o === "art") selectArt(e.target.value);
    });
    tokWin.body.addEventListener("click", (e) => { const b = e.target.closest("[data-token-ref]"); if (b) selectToken(b.dataset.tokenRef); });
    tokWin.el.addEventListener("fwin-close", () => { if (S.tool === "token") setTool(null); });
    loadArt().then((files) => { artFiles = files; opt("art").append(...files.map((f) => new Option(tokenFileName(f), f))); });
  }
  const sel = tokWin.body.querySelector('[data-o="npc"]'), keep = sel.value;
  const all = [...(pcList || []).map((n) => ({ ...n, kind: "pc" })), ...(npcs || []).map((n) => ({ ...n, kind: n.enemy ? "enemy" : "npc" }))];
  sel.innerHTML = `<option value="">Custom / blank NPC</option>${["pc", "npc", "enemy"].map((kind) => { const list = all.filter((n) => n.kind === kind); return list.length ? `<optgroup label="${kind === "pc" ? "PCs" : kind === "npc" ? "NPCs" : "Enemies"}">${list.map((n) => `<option value="${esc(`${kind}:${n.id}`)}">${esc(n.name)}${n.campaign ? ` (${esc(n.campaign)})` : ""}</option>`).join("")}</optgroup>` : ""; }).join("")}`;
  sel.value = keep; if (sel.value !== keep) sel.value = "";
  renderTokenRecents(all);
  tokWin.show(); loadNpcs(); loadPcs();
}
let artFiles = [];
function selectArt(file) {   // a picture on its own is a blank token named after the file
  opt("npc").value = ""; opt("hp").value = ""; opt("name").value = file ? tokenFileName(file) : "";
  opt("img").value = file ? TOKEN_BASE + encodeURIComponent(file) : "";
}
function selectToken(value) {
  const [kind, id] = value.split(":"), n = (kind === "pc" ? pcList || [] : npcs || []).find((x) => x.id === id);
  opt("npc").value = value; opt("name").value = n ? n.name : ""; opt("hp").value = n && n.hp > 0 ? n.hp : "";
  opt("color").value = "#c8871c"; opt("img").value = ""; opt("art").value = "";
  if (n) { rememberToken(value); renderTokenRecents([...((pcList || []).map((x) => ({ ...x, kind: "pc" }))), ...((npcs || []).map((x) => ({ ...x, kind: x.enemy ? "enemy" : "npc" })))]); }
}
function renderTokenRecents(all) {
  const box = tokWin?.body.querySelector("[data-token-recent]"); if (!box) return;
  let refs = []; try { refs = recentTokenRefs(JSON.parse(localStorage.getItem("vtt-recent-tokens") || "[]"), all); } catch { /* first run */ }
  box.innerHTML = refs.map((ref) => { const n = all.find((x) => `${x.kind}:${x.id}` === ref); return n ? `<button type="button" class="swatch token-swatch" data-token-ref="${esc(ref)}" title="${esc(n.name)}">${n.img ? `<img src="${esc(n.img)}" alt="">` : esc(tokenInitials(n.name))}</button>` : ""; }).join("");
}
function rememberToken(ref) { try { const old = JSON.parse(localStorage.getItem("vtt-recent-tokens") || "[]"); localStorage.setItem("vtt-recent-tokens", JSON.stringify([ref, ...old.filter((x) => x !== ref)].slice(0, 5))); } catch { /* private mode */ } }
let npcs = null;   // NPCs from the main app (read only): [{ id, name, hp, campaign }]
async function loadNpcs() {
  if (npcs) return; npcs = [];
  try {
    const all = (await readAt("characters/npcs")) || {};
    npcs = Object.entries(all).map(([id, n]) => ({ id, name: n.name || id, hp: n.combat?.hp_max || 0, campaign: n.campaign || "", img: n.img || n.picture || n.portrait || "", enemy: n.enemy || n.kind === "enemy" || n.type === "enemy" }))
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch (err) { console.warn("Could not read NPCs", err); }
  if (S.tool === "token") renderToolbar();
}
let pcList = null;   // player characters from the main app (read only): [{ id, name, campaign }]
async function loadPcs() {
  if (pcList) return; pcList = [];
  try {
    const all = (await readAt("characters/pcs")) || {};
    pcList = Object.entries(all).filter(([, c]) => c && c.campaign !== "__oracle__" && c.type !== "npc" && c.record_type !== "npc")
      .map(([id, c]) => ({ id, name: c.name || c.identity?.name || c.basic?.name || "", campaign: c.campaign || "", hp: c.combat?.hp_max || 0, cur: c.combat?.hp_current, img: c.img || c.picture || c.portrait || c.basic?.picture || "" })).filter((c) => c.name)
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch (err) { console.warn("Could not read PCs", err); }
  if (S.tool === "token") renderToolbar();
}
let drag = null;   // wall / floor / roof being drawn, or a prop being moved

// Doors sit on cell edges; everything else on cell centres.
export function snapFor(kind, p, o = {}) {
  const c = cellOf(p);
  if (kind !== "door") return { ...c };
  const dx = p.x - c.x, dy = p.y - c.y;
  const s = Math.abs(dx) > Math.abs(dy) ? { x: c.x + Math.sign(dx) * 20, y: c.y, dir: "v" } : { x: c.x, y: c.y + Math.sign(dy) * 20, dir: "h" };
  if (doorHalf(o) % 40 === 0) s[s.dir === "v" ? "y" : "x"] -= 20;   // an even width centres on a grid corner
  return s;
}

// ---- build windows ------------------------------------------------------
// One small window per kind (Floors, Walls, Doors, Roofs, Props): its 5 most recently used swatches as icons, and
// under them a dropdown with the rest. The window you last touched is what you draw with; close them all (or Esc) to stop.
const KP = {
  floor: { key: "floor", label: "Floors", mats: FLOOR_MATS }, wall: { key: "wall", label: "Walls", mats: WALL_MATS, fixed: "line" },
  door: { key: "obj:door", label: "Doors", mats: WALL_MATS, fixed: "place", door: true }, roof: { key: "roof", label: "Roofs", mats: ROOF_MATS },
  shell: { key: "shell", label: "Shell" },
  elevation: { key: "elevation", label: "Elevation" },
  room: { key: "room", label: "Room", fixed: "place" }, object: { key: "obj:", label: "Objects", fixed: "place", object: true }, prop: { key: "prop", label: "Props", props: true, fixed: "place" },
  fog: { key: "fog", label: "Fog" }, anim: { key: "anim", label: "Animation" }, label: { key: "label", label: "Labels", fixed: "place" },
  clear: { key: "clear", label: "Clear", fixed: "place" },
};
let palObj = "plate", palProp = "crate", palRot = 0, palScale = 1, palColor = "", palRandomRot = false, palRandomScale = false, palFlip = false;
let fogMode = "cover", floorMode = "paint", labelEdit = null;
const shell = { style: "tavern", open: false };
const anim = { mode: "apply", dir: "s", speed: "2" };
const ANIM_ARROWS = { n: ["↑", "up"], w: ["←", "left"], still: ["•", "nowhere"], e: ["→", "right"], s: ["↓", "down"] };
const animHTML = () => `<div class="fog-modes"><button type="button" class="swatch" data-anim-mode="apply">Apply</button><button type="button" class="swatch" data-anim-mode="erase">Erase</button></div>
  <span>Flows toward</span><div class="fog-modes" role="group" aria-label="Flows toward">${Object.entries(ANIM_ARROWS).map(([v, [a, l]]) => `<button type="button" class="swatch" data-anim-dir="${v}" title="Flows ${l}" aria-label="Flows ${l}">${a}</button>`).join("")}</div>
  <label>Speed <select data-anim-speed><option value="1">Slow</option><option value="2" selected>Medium</option><option value="3">Fast</option></select></label>`;
let clearKind = "", clearMode = null;   // Clear: what it takes, and "area" / "single" once picked
const clearHTML = () => `<label>What <select data-clear-kind>${Object.entries(CLEAR_KINDS).map(([v, l]) => `<option value="${v}"${v === clearKind ? " selected" : ""}>${l}</option>`).join("")}</select></label>
  <div class="fog-actions"><button type="button" data-clear-all="all" title="Every floor">All</button><button type="button" data-clear-all="floor" title="The floor you are on">Entire floor</button></div>
  <div class="fog-modes"><button type="button" class="swatch" data-clear-mode="area" title="Click and drag over the map">Select area</button><button type="button" class="swatch" data-clear-mode="single" title="Click one thing to delete it">Select single</button></div>`;
function clearAll(scope) {
  const changes = planClear(S, { kind: clearKind, level: scope === "all" ? null : S.level ?? S.map.level ?? 0 });
  if (Object.keys(changes).length && confirm(`Clear ${CLEAR_KINDS[clearKind].toLowerCase()} on ${scope === "all" ? "every floor" : "this floor"}? Ctrl+Z brings it back.`)) patch(changes);
}
function clearSome(where) { const changes = planClear(S, { kind: clearKind, level: S.level ?? S.map.level ?? 0, ...where }); if (Object.keys(changes).length) patch(changes); }
const room = { floor: "", wall: "", props: new Set() };   // Room: "" is the default material, "none" leaves it out
const roomHTML = () => {
  const pick = (key, label, mats) => `<label>${label} <select data-room="${key}">${[["", "default"], ["none", "none"], ...mats.map((m) => [m, m])].map(([v, l]) => `<option value="${v}"${v === room[key] ? " selected" : ""}>${l}</option>`).join("")}</select></label>`;
  const groups = {}; for (const [id, l] of Object.entries(PROPS)) (groups[PROP_CATALOG[id].category] ||= []).push([id, l]);
  return `<div class="room-form">${pick("floor", "Floor", FLOOR_MATS)}${pick("wall", "Wall", WALL_MATS)}<details class="room-props"><summary>Props (<span data-room-count>${room.props.size}</span>)</summary><div>${Object.entries(groups).map(([cat, list]) => `<b>${cat}</b>${list.map(([id, l]) => `<label><input type="checkbox" data-room-prop="${id}"${room.props.has(id) ? " checked" : ""}> ${l}</label>`).join("")}`).join("")}</div></details><div class="tok-hint">Drag on the map to build the room.</div></div>`;
};
const labelSettings = { text: "", size: 1, color: "#3d2632" };
let labelRecent = [];
try { labelRecent = JSON.parse(localStorage.getItem("vtt-recent-labels") || "[]"); } catch { /* first run */ }
const bt = { kind: "floor", mats: {}, window: false };
const SEED = { floor: ["default", "stone", "wood", "grass", "water"], wall: ["default", "stone", "brick", "wood", "plaster"], door: ["default", "wood", "iron", "stone", "brick"], roof: ["default", "thatch", "slate", "tile", "wood"], elevation: [-10, 5, 10, 15, 20], prop: ["torch_sconce", "crate", "table", "barrel", "chest"], object: ["plate", "switch", "spawn", "tripwire", "dial"], fog: [] };
const OBJ_KINDS = Object.entries(KINDS).filter(([k]) => k !== "door");
const OBJ_GLYPH = { button: "⏺", plate: "▣", tripwire: "┅", sight: "◉", gauge: "♥", switch: "⏻", dial: "◔", floor: "▦", spawn: "☠", stone: "●", catapult: "➶", fire_cannon: "◉", ballista: "➳", initiative: "⚔" };
const keyOf = (k) => (KP[k].object ? "obj:" + palObj : KP[k].key);
let recent = SEED;
try { const r = JSON.parse(localStorage.getItem("vtt-recent-swatches") || "null"); if (r) recent = { ...SEED, ...r }; } catch { /* first run */ }
const kw = {};
const remember = (kind, v) => { recent[kind] = [v, ...(recent[kind] || []).filter((x) => x !== v)].slice(0, 5); try { localStorage.setItem("vtt-recent-swatches", JSON.stringify(recent)); } catch { /* private mode */ } };
const current = (k) => k === "elevation" ? curElev : KP[k].object ? palObj : KP[k].props ? palProp : bt.mats[k] || "default";
const propGlyph = (k) => { const s = PROP_CATALOG[k]?.shape || "mark"; return s === "rect" ? "<rect x='4' y='8' width='24' height='16' rx='3'/><path d='M7 11l18 10'/>" : s === "round" ? "<circle cx='16' cy='16' r='11'/><circle cx='16' cy='16' r='5' fill='none'/>" : s === "leaf" ? "<circle cx='10' cy='17' r='8'/><circle cx='22' cy='13' r='8'/><circle cx='16' cy='16' r='2'/>" : s === "rock" ? "<path d='M3 23l5-15 14-3 7 14-10 5z'/>" : "<circle cx='16' cy='16' r='9'/><path d='M4 16h24M16 4v24'/>"; };
const CAT_ORDER = ["Lights", "Traps", "Nature", "Dungeon", "Furniture", "Storage", "Magic", "Workshop & Shop", "Structures", "Decor", "Decals"];
const isTrap = (v) => !!KINDS[v] && v !== "door";
const chipHTML = (k, v) => KP[k].object || (KP[k].props && isTrap(v)) ? `<button type="button" class="swatch ico" data-v="${v}" title="${KINDS[v]?.label || v}">${OBJ_GLYPH[v] || "?"}</button>`
  : KP[k].props ? `<button type="button" class="swatch ico" data-v="${v}" title="${PROPS[v] || v}"><svg viewBox="0 0 32 32" aria-label="${PROPS[v] || v}">${propGlyph(v)}</svg></button>`
  : k === "elevation" ? `<button type="button" class="swatch elev-swatch" data-elev="${v}" title="${v} feet">${v}</button>`
  : `<button type="button" class="swatch ico" data-v="${v}" title="${v}"><i style="background:${FLOOR_COL[v] || "#d8d0c0"}"></i></button>`;
function optionsHTML(k) {
  const c = KP[k]; let h = `<option value="" selected disabled>more…</option>`;
  if (c.object) h += OBJ_KINDS.map(([id, o]) => `<option value="${id}">${o.label}</option>`).join("");
  else if (c.props) { const g = {}; for (const [id, { label: l }] of Object.entries(PROP_CATALOG)) (g[PROP_CATALOG[id]?.category || "other"] ||= []).push([id, l]); for (const [cat, list] of Object.entries(g).sort(([a], [b]) => (CAT_ORDER.indexOf(a) + 99) % 99 - (CAT_ORDER.indexOf(b) + 99) % 99)) h += `<optgroup label="${cat}">${list.map(([id, l]) => `<option value="${id}">${l}</option>`).join("")}</optgroup>`; }
  else h += ["default", ...(c.mats || [])].map((m) => `<option value="${m}">${m}</option>`).join("");
  return h;
}
const winHTML = (k) => { const c = KP[k]; return k === "shell" ? `<label>Style <select data-shell-style>${ROOF_STYLES.map(([v, name]) => `<option value="${v}"${v === shell.style ? " selected" : ""}>${name}</option>`).join("")}</select></label><label><input type="checkbox" data-shell-open${shell.open ? " checked" : ""}> Open top</label>` : k === "room" ? roomHTML() : k === "clear" ? clearHTML() : k === "anim" ? animHTML() : k === "elevation" ? `<label class="elev-value">Height <input data-elev type="number" step="5" value="${curElev}"></label><div class="bt-recent elev-presets">${SEED.elevation.map((v) => chipHTML(k, v)).join("")}</div>` : `<div class="bt-recent"></div>${c.props ? `<div class="bt-recent bt-fixed">${SOURCES.map((v) => chipHTML(k, v)).join("")}</div>` : ""}<select data-more aria-label="More ${c.label}">${optionsHTML(k)}</select>`
  + (c.door ? `<button type="button" class="swatch bt-win" data-win title="Windows never open; sight passes">Window</button>` : "")
  + (c.key === "floor" ? `<div class="fog-modes"><button type="button" data-floor-mode="paint">Paint</button><button type="button" data-floor-mode="cut" title="Drag to cut away the map picture, showing the floor below">Cut picture</button><button type="button" data-floor-mode="restore" title="Drag over a cut to put the picture back">Restore</button></div><label class="bt-walls"><input type="checkbox" data-walls ${wallsAround ? "checked" : ""}> Draw walls around it</label>` : "")
  + (k === "fog" ? `<div class="fog-modes"><button type="button" data-fog-mode="reveal">Reveal</button><button type="button" data-fog-mode="cover">Cover</button><button type="button" data-fog-mode="clear">Clear</button></div><div class="fog-actions"><button type="button" data-fog-all="reveal">Clear all</button><button type="button" data-fog-all="cover">Cover all</button></div>` : "")
  + (c.props ? `<div class="prop-options"><label>Rotation <input data-pal="rot" type="number" min="0" max="359" value="${palRot}" style="width:4rem"></label><label><input data-pal="rrot" type="checkbox"> random</label><label>Scale <input data-pal="scale" type="number" min="0.1" max="30" step="0.1" value="${palScale}" style="width:4rem"></label><label>Color <input data-pal="color" type="color" value="${palColor || "#ffffff"}"></label><button type="button" data-pal-natural>natural</button><label><input data-pal="rscale" type="checkbox"> random</label><label><input data-pal="flip" type="checkbox"> Mirror</label></div>` : ""); };
function renderRecent(k) { const box = kw[k]?.body.querySelector(".bt-recent"); if (box) box.innerHTML = (recent[k] || []).map((v) => chipHTML(k, v)).join(""); }
function applyPal() {
  const c = KP[bt.kind];
  setTool(keyOf(bt.kind), { mode: c.door && bt.window ? "window" : c.fixed || "shape", mat: bt.mats[bt.kind] || "", elevation: curElev });
}
function syncPalette() {
  tokWin?.el.classList.toggle("pal-active", S.tool === "token");
  const drawing = S.tool !== "token" && !!(S.tool || S.placing);
  document.querySelectorAll("#win-bar-build [data-kind]").forEach((b) => b.classList.toggle("on", b.dataset.kind === "ship" ? !!S.drawing : b.dataset.kind === "traps" ? !!S.puzzleMode : drawing && !S.puzzleMode && b.dataset.kind === bt.kind));
  for (const [k, w] of Object.entries(kw)) {
    w.el.classList.toggle("pal-active", drawing && k === bt.kind);
    w.body.querySelectorAll("[data-v]").forEach((b) => b.classList.toggle("on", b.dataset.v === current(k)));
    w.body.querySelector("[data-win]")?.classList.toggle("on", bt.window);
    w.body.querySelectorAll("[data-fog-mode]").forEach((b) => b.classList.toggle("on", b.dataset.fogMode === fogMode));
    w.body.querySelectorAll("[data-floor-mode]").forEach((b) => b.classList.toggle("on", b.dataset.floorMode === floorMode));
    w.body.querySelectorAll("[data-anim-mode]").forEach((b) => b.classList.toggle("on", b.dataset.animMode === anim.mode));
    w.body.querySelectorAll("[data-anim-dir]").forEach((b) => b.classList.toggle("on", b.dataset.animDir === anim.dir));
    w.body.querySelectorAll("[data-clear-mode]").forEach((b) => b.classList.toggle("on", b.dataset.clearMode === clearMode));
  }
}
function pick(kind, v) {
  const c = KP[kind];
  if (c.object) palObj = v; else if (c.props) palProp = v; else bt.mats[kind] = v === "default" ? "" : v;
  if (!(c.props && isTrap(v))) { remember(kind, v); renderRecent(kind); }   // the four working props have their own row
  activate(kind);
}
function activate(kind) { bt.kind = kind; applyPal(); }
function kindWin(kind) {
  if (kw[kind]) return kw[kind];
  const c = KP[kind], at = { floor: [190, 90], anim: [190, 260], wall: [370, 90], door: [550, 90], roof: [730, 90], shell: [730, 90], room: [370, 90], clear: [550, 260], elevation: [910, 260], prop: [190, 260], object: [370, 260] }[kind] || [190, 90];   // side by side
  const w = kw[kind] = floatWindow({ id: "pal-" + kind, title: c.label, x: at[0], y: at[1], hidden: true }); w.body.className += " palkind";
  w.body.innerHTML = winHTML(kind); renderRecent(kind);
  if (kind === "shell") w.body.insertAdjacentHTML("beforeend", `<div class="tok-hint">${HINT.shell}</div>`);
  w.body.addEventListener("click", (e) => {
    if (e.target.closest("[data-pal-natural]")) { palColor = ""; w.body.querySelector('[data-pal="color"]').value = "#ffffff"; return; }
    const ab = e.target.closest("[data-anim-mode], [data-anim-dir]"); if (ab) { if (ab.dataset.animDir) Object.assign(anim, { dir: ab.dataset.animDir, mode: "apply" }); else anim.mode = ab.dataset.animMode; syncPalette(); return; }
    const cm = e.target.closest("[data-clear-mode]"); if (cm) { clearMode = cm.dataset.clearMode; syncPalette(); return; }
    const ca = e.target.closest("[data-clear-all]"); if (ca) return clearAll(ca.dataset.clearAll);
    const fm = e.target.closest("[data-fog-mode]"); if (fm) { fogMode = fm.dataset.fogMode; syncPalette(); return; }
    const cut = e.target.closest("[data-floor-mode]"); if (cut) { floorMode = cut.dataset.floorMode; activate(kind); return; }
    const fa = e.target.closest("[data-fog-all]"); if (fa) { const changes = {}; for (const [id, a] of Object.entries(S.map.fog || {})) if ((a.lv ?? 0) === (S.level ?? 0)) changes[`map/fog/${id}`] = fa.dataset.fogAll === "cover" ? { ...a, open: false } : null; return patch(changes); }
    if (e.target.closest("[data-win]")) { bt.window = !bt.window; return pick(kind, current(kind)); }
    const chip = e.target.closest("[data-v]"); if (chip) { if (kind === "floor") floorMode = "paint"; pick(kind, chip.dataset.v); }
    const elev = e.target.closest("button[data-elev]"); if (elev) { curElev = Number(elev.dataset.elev); w.body.querySelector("input[data-elev]").value = curElev; bt.kind = kind; applyPal(); }
  });
  w.body.addEventListener("change", (e) => { if (e.target.matches("[data-shell-style]")) { shell.style = e.target.value; return; } if (e.target.matches("[data-shell-open]")) { shell.open = e.target.checked; return; } if (kind === "elevation" && e.target.matches("[data-elev]")) { curElev = Number(e.target.value) || 0; return; } if (e.target.matches("[data-room]")) { room[e.target.dataset.room] = e.target.value; return; } if (e.target.matches("[data-room-prop]")) { room.props[e.target.checked ? "add" : "delete"](e.target.dataset.roomProp); w.body.querySelector("[data-room-count]").textContent = room.props.size; return; } if (e.target.matches("[data-clear-kind]")) { clearKind = e.target.value; return; } if (e.target.matches("[data-anim-speed]")) { anim.speed = e.target.value; return; } if (e.target.matches("[data-walls]")) { wallsAround = e.target.checked; return; } if (e.target.matches("[data-more]") && e.target.value) { pick(kind, e.target.value); e.target.value = ""; } });
  w.body.addEventListener("input", (e) => { const p = e.target.dataset.pal; if (!p) return; if (p === "rot") palRot = +e.target.value || 0; if (p === "scale") { palScale = Math.max(.1, Math.min(30, +e.target.value || 1)); e.target.value = palScale; } if (p === "color") palColor = e.target.value; if (p === "rrot") palRandomRot = e.target.checked; if (p === "rscale") palRandomScale = e.target.checked; if (p === "flip") palFlip = e.target.checked; });
  if (kind === "elevation") w.body.addEventListener("input", (e) => { if (e.target.matches("input[data-elev]")) curElev = Number(e.target.value) || 0; });
  w.el.addEventListener("pointerdown", () => activate(kind));   // touching a window makes it the one you draw with
  w.el.addEventListener("fwin-close", () => {
    const next = Object.keys(kw).find((k) => k !== kind && kw[k].visible());
    if (next) activate(next); else setTool(null);
  });
  return w;
}
function openKind(kind) { if (kind === "clear") clearMode = null;   // never opens already armed
  (kind === "label" ? labelWin() : kindWin(kind)).show(); activate(kind); }
function rememberLabel(text) {
  labelRecent = [text, ...labelRecent.filter((x) => x !== text)].slice(0, 5);
  try { localStorage.setItem("vtt-recent-labels", JSON.stringify(labelRecent)); } catch { /* private mode */ }
}
function renderLabelWindow() {
  if (!kw.label) return;
  const b = kw.label.body;
  b.querySelector('[data-label-text]').value = labelSettings.text;
  b.querySelector('[data-label-size]').value = labelSettings.size;
  b.querySelector('[data-label-color]').value = labelSettings.color;
  const list = b.querySelector("[data-label-list]");
  list.innerHTML = Object.entries(S.map.labels || {}).filter(([, a]) => (a.lv ?? 0) === (S.level ?? 0)).map(([id, a]) => `<div class="label-entry"><button type="button" data-label-edit="${id}">${(a.text || "Label").replace(/</g, "&lt;")}</button><button type="button" data-label-delete="${id}" aria-label="Delete">×</button></div>`).join("");
  b.querySelector("[data-label-recent]").innerHTML = labelRecent.map((x) => `<button type="button" data-label-recent-value="${x.replace(/"/g, "&quot;")}">${x.replace(/</g, "&lt;")}</button>`).join("");
}
function labelWin() {
  if (kw.label) return kw.label;
  const w = kw.label = floatWindow({ id: "pal-label", title: "Labels", x: 190, y: 260, hidden: true }); w.body.className += " palkind label-palette";
  w.body.innerHTML = `<label>Text <input data-label-text type="text" placeholder="Label"></label><label>Size <input data-label-size type="number" min=".25" max="10" step=".25" value="1"></label><label>Colour <input data-label-color type="color" value="#3d2632"></label><button type="button" data-label-place>Place new label</button><div class="label-recent" data-label-recent></div><div class="label-list" data-label-list></div>`;
  w.body.addEventListener("input", (e) => { if (e.target.matches("[data-label-text]")) labelSettings.text = e.target.value; if (e.target.matches("[data-label-size]")) labelSettings.size = Math.max(.25, Math.min(10, +e.target.value || 1)); if (e.target.matches("[data-label-color]")) labelSettings.color = e.target.value; });
  w.body.addEventListener("click", (e) => {
    const recentButton = e.target.closest("[data-label-recent-value]"); if (recentButton) { labelSettings.text = recentButton.dataset.labelRecentValue; renderLabelWindow(); return; }
    const edit = e.target.closest("[data-label-edit]"); if (edit) { labelEdit = edit.dataset.labelEdit; const a = S.map.labels[labelEdit]; Object.assign(labelSettings, { text: a.text || "", size: a.size || 1, color: a.color || "#3d2632" }); setTool("label"); renderLabelWindow(); return; }
    const del = e.target.closest("[data-label-delete]"); if (del) { put(`map/labels/${del.dataset.labelDelete}`, null); return; }
    if (e.target.closest("[data-label-place]")) { labelEdit = null; setTool("label"); }
  });
  w.el.addEventListener("pointerdown", () => activate("label")); w.el.addEventListener("fwin-close", () => { if (S.tool === "label") setTool(null); });
  document.addEventListener("vttvisibilitychange", renderLabelWindow); renderLabelWindow(); return w;
}
// Select, ruler and ping end building: the build windows close and the left button stops drawing.
function stopBuilding() { for (const w of Object.values(kw)) w.hide(); setTool(null); }
export function setTool(type, floor) {
  if (S.puzzleMode) $("#mode").click();   // leaving traps and triggers; panel.js clears its own selection
  S.tool = null; S.placing = null; drag = null; curMat = ""; curMode = ""; preview();
  if (type?.startsWith("obj:")) S.placing = type.slice(4); else S.tool = type;
  if (floor) { curMat = floor.mat || ""; curMode = floor.mode || ""; if (floor.elevation != null) curElev = Number(floor.elevation) || 0; }
  if (type !== "token") tokWin?.hide(); renderToolbar(); renderPanel();
  syncPalette();
  if (type) { S.select3d = false; document.getElementById("bar-select")?.classList.remove("on"); }
}
export function renderToolbar() {   // the top strip is gone: the highlighted window says what is active
  const t = S.placing ? "obj:" + S.placing : S.tool;
  $("#toolbar").hidden = true;
  if (t === "token") renderTokenWin();   // Token lives in its own floating window
}
// Build > Blank grid: an empty plain map of the size you ask for, to build on or to import ships onto.
let blankWin = null;
function toggleBlank() {
  if (blankWin?.visible()) return blankWin.hide();
  if (!blankWin) {
    blankWin = floatWindow({ id: "blank-grid", title: "Blank grid", x: 370, y: 260, hidden: true }); blankWin.body.className += " palkind";
    blankWin.body.innerHTML = `<form class="prop-options"><label>Width <input name="cols" type="number" min="10" max="${MAX_CELLS}" required></label><label>Height <input name="rows" type="number" min="7" max="${MAX_CELLS}" required></label><button type="submit">Make blank grid</button></form>`;
    blankWin.body.querySelector("form").addEventListener("submit", (e) => {
      e.preventDefault(); const f = e.target.elements, { x, y } = mapSize();
      patch({ "map/size": { cols: Number(f.cols.value), rows: Number(f.rows.value), x, y }, "map/blank": true });
      S.v3d?.setGrid(true);
    });
  }
  const f = blankWin.body.querySelector("form").elements, size = S.map.size;
  f.cols.value = size?.cols || 40; f.rows.value = size?.rows || 30;
  blankWin.show();
}
// Build > Make ship: while it is on, whatever is drawn, on any floor, is tagged as one ship that moves as a whole.
const onShip = () => (S.map.vehicles?.[S.drawing] ? { vehicle: S.drawing } : {});
let shipWin = null;
export function makeShip(id = null) {   // an id: keep building that ship
  if (S.drawing) finishShip();
  S.drawing = S.map.vehicles?.[id]?.ship || id || uid("v");   // an upper floor stands for its ship
  if (!id) rawPut(`map/vehicles/${S.drawing}`, { drawn: true, name: "Ship" });   // not an undo step: undoing a first floor keeps the ship
  if (!shipWin) {
    shipWin = floatWindow({ id: "make-ship", title: "Make ship", x: 190, y: 330, hidden: true }); shipWin.body.className += " palkind";
    shipWin.body.innerHTML = `<form class="prop-options"><span>Choose a floor, import its .dd2vtt or draw it, then edit. It all becomes one piece.</span><label>Name <input name="name" type="text" maxlength="40"></label><button type="button" data-import>Import floor (.dd2vtt)</button><button type="submit">Accept ship</button></form>`;
    shipWin.body.querySelector("form").addEventListener("submit", (e) => { e.preventDefault(); finishShip(); });
    shipWin.body.querySelector("[data-import]").addEventListener("click", async () => (await import("./dd2vtt.js")).importShipFloor(S.drawing));
    shipWin.body.addEventListener("change", (e) => { if (S.map.vehicles?.[S.drawing]) put(`map/vehicles/${S.drawing}/name`, e.target.value.trim() || "Ship"); });
    shipWin.el.addEventListener("fwin-close", () => finishShip());
  }
  shipWin.body.querySelector("input").value = S.map.vehicles?.[S.drawing]?.name || "Ship";
  shipWin.show(); syncPalette();
}
function finishShip() {
  const id = S.drawing; if (!id) return;
  S.drawing = null; shipWin?.hide();
  if (S.map.vehicles?.[id]?.drawn && !hasParts(S, id)) rawPut(`map/vehicles/${id}`, null);   // nothing was drawn or imported
  stopBuilding(); syncPalette();   // drawing over, so the next drag moves the ship
}

// shortcut: roofs, elevation, labels and the dungeon generator have no button; add one here if wanted.
const BUILD = [
  ["blank", "Blank grid", '<path d="M3 3h18v18H3ZM9 3v18m6-18v18M3 9h18M3 15h18"/>'],
  ["room", "Room", '<path d="M3 3h18v18h-6M9 21H3V3M7 7h4v4H7Z"/>'],
  ["wall", "Walls", '<path d="M2 4h20v16H2ZM2 12h20M8 4v8m8 0v8"/>'],
  ["floor", "Floors", '<path d="m12 3 10 9-10 9L2 12Zm-5 4 10 10M7 17 17 7"/>'],
  ["anim", "Animation", '<path d="M2 7q2.5-3 5 0t5 0 5 0 5 0M2 13q2.5-3 5 0t5 0 5 0 5 0M2 19q2.5-3 5 0t5 0 5 0 5 0"/>'],
  ["door", "Doors and windows", '<path d="M4 21V3h16v18M7 21V5h10v16M13 13h1"/>'],
  ["prop", "Props", '<path d="m3 6 9-4 9 4v12l-9 4-9-4Zm0 0 9 4 9-4M12 10v12"/>'],
  ["shell", "Shell", '<path d="M3 21V9l9-6 9 6v12H3ZM8 21v-7h8v7M3 9h18"/>'],
  ["fog", "Fog", '<path d="M3 8h13m-9 4h14M3 16h12m-7 4h11"/>'],
  ["ship", "Make ship", '<path d="M3 15h18l-3 5H6ZM12 3v12M12 4l7 8h-7"/>'],
  ["traps", "Traps and triggers", '<path d="M13 2 4 14h6l-1 8 9-12h-6Z"/>'],
  ["clear", "Clear", '<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6m4-6v6"/>'],
];
function toggleKind(kind) {   // a second click on the tool you are drawing with puts it away
  if (kind === "blank") return toggleBlank();
  if (kind === "ship") return S.drawing ? finishShip() : makeShip();
  if (kind === "traps") { const on = S.puzzleMode; stopBuilding(); if (!on) $("#mode").click(); return syncPalette(); }
  const w = kw[kind];
  if (w?.visible() && bt.kind === kind && (S.tool || S.placing)) { w.hide(); w.el.dispatchEvent(new Event("fwin-close")); } else openKind(kind);
}
function toggleTokens() {
  if (S.tool === "token") return setTool(null);
  // opens blank each time: no dropdown pick, empty name and HP
  if (tokWin) for (const [k, v] of [["npc", ""], ["art", ""], ["name", ""], ["hp", ""], ["color", "#c8871c"], ["img", ""]]) tokWin.body.querySelector(`[data-o="${k}"]`).value = v;
  setTool("token");
}
export function initTools() {
  if (!S.isGM) return;
  const bar = toolbar("build", "Build Controls", 180).body;
  bar.innerHTML = BUILD.map(([k, l, d]) => `<button type="button" class="barbtn" data-kind="${k}" title="${l}" aria-label="${l}">${svg(d)}</button>`).join("");
  bar.addEventListener("click", (e) => { const b = e.target.closest("[data-kind]"); if (b) toggleKind(b.dataset.kind); });
  addBarButton({ id: "dungeon", label: "Generate dungeon", gmOnly: true, onClick: openGenerator });
  addBarButton({ id: "token", label: "Tokens", gmOnly: true, onClick: toggleTokens });
  document.addEventListener("keydown", (e) => { if (e.key.toLowerCase() === "r" && (S.placing || S.tool === "prop")) { palRot = (palRot + 90) % 360; const r=kw.prop?.body.querySelector('[data-pal="rot"]'); if(r)r.value=palRot; return; } if (e.key === "Escape" && (S.tool || S.placing)) setTool(null); });
  document.addEventListener("toolchange", renderToolbar);
  // capture phase: bar buttons stop the click from bubbling
  document.addEventListener("click", (e) => { if (e.target.closest?.("#bar-select, #bar-ruler, #bar-ping, #bar-area")) stopBuilding(); }, true);
}

// ---- placing ----------------------------------------------------------------
// a crowd of random thralls, shown to the players at once; one Ctrl+Z takes them all back
function placeThralls(c, n) {
  const lv = S.level ?? 0, hp = parseInt(opt("hp")?.value, 10) || 9, changes = {};
  const used = new Set(Object.values(S.tokens).map((t) => t.label));
  let k = 0;
  for (const at of cellsAround(c, n, Object.values(S.tokens).filter((t) => (t.lv ?? 0) === lv))) {
    do k++; while (used.has(`Thrall ${k}`));
    changes[`tokens/${uid("t")}${k}`] = { ...at, lv, label: `Thrall ${k}`, color: "#7a3a8a", hp, max: hp, mini: randomHero("thrall") };
  }
  patch(changes);
}
function placeToken(c) {
  const thralls = Math.min(30, parseInt(opt("thralls")?.value, 10) || 0);
  if (thralls > 0) return placeThralls(c, thralls);
  const [kind, ref] = (opt("npc")?.value || "").split(":"), cur = (pcList || []).find((x) => x.id === ref)?.cur, npc = kind === "npc" || kind === "enemy" ? ref : "", pc = kind === "pc" ? ref : "", name = opt("name")?.value.trim(), hp = parseInt(opt("hp")?.value, 10), color = opt("color")?.value, img = opt("img")?.value.trim() || artFor(name, artFiles);
  const used = new Set(Object.entries(S.tokens).map(([id, t]) => t.label || id));
  const label = name || [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"].find((l) => !used.has(l)) || "?";
  if (kind && ref) rememberToken(`${kind}:${ref}`);
  // new non-player tokens start hidden; the GM reveals them from the right-click menu
  put(`tokens/${uid("t")}`, { x: c.x, y: c.y, lv: S.level ?? 0, label, ...(pc ? {} : { hidden: true }), ...(npc ? { npc } : {}), ...(pc ? { pc } : {}), ...(color ? { color } : {}), ...(img ? { img } : {}), ...(hp > 0 ? { hp: pc && cur != null ? Math.min(cur, hp) : hp, max: hp } : {}) });
}
function placeObject(kind, p, set = {}) {
  const snap = snapFor(kind, p), n = Object.values(S.objects).filter((o) => o.kind === kind).length + 1;
  const extra = kind === "dial" ? { values: ["N", "E", "S", "W"] } : kind === "gauge" ? { token: Object.keys(S.tokens).find((k) => S.tokens[k].hp != null) }
    : kind === "tripwire" ? { len: 3, dir: "h" } : kind === "spawn" ? { hp: 5 } : kind === "door" ? { dir: snap.dir, doorKind: curMode === "window" ? "window" : "wood", ...(curMode === "window" ? { win: true } : {}), ...(matOf() ? { mat: matOf() } : {}) }
    : {};
  put(`objects/${kind}${Date.now().toString(36)}`, { ...newObject(kind, snap.x, snap.y, n, { ...extra, ...set }), lv: S.level ?? 0, ...onShip() });
}
function segmentEnd(type, a, p) {
  const v = vertex(p); if (type === "wall") return v;   // any corner, so walls can run diagonally
  const s = segmentDoors(a, v);
  return { x: s.x2, y: s.y2 };
}
function beginSegment(type, e, p) {
  if (drag?.type === type && drag.pending) {
    drag.pending = false; drag.b = segmentEnd(type, drag.a, p); drag.moved = drag.a.x !== drag.b.x || drag.a.y !== drag.b.y;
  } else {
    const a = vertex(p); drag = { type, a, b: a, pending: true, moved: false };
  }
  capture(e); preview();
}
// One wall per place: whatever part of an existing wall lies under a new wall (or a door) is cut away; the rest of it stays.
function wallClear(a, b, changes) {
  const lv = S.level ?? S.map.level ?? 0;
  for (const [id, w] of Object.entries(S.map.walls || {})) {
    if ((w.lv ?? 0) !== lv || changes[`map/walls/${id}`] === null) continue;
    const pieces = cutWall(w, a, b); if (!pieces) continue;
    changes[`map/walls/${id}`] = null; pieces.forEach((p, k) => { changes[`map/walls/${uid("w")}${k}`] = { ...p, lv }; });
  }
}
// One-off tidy for maps built before walls were exclusive: newer walls replace older ones they overlap, and doors cut the wall under them.
export function cleanOverlaps() {
  const cur = new Map(Object.entries(S.map.walls || {})), changes = {}, before = cur.size; let n = 0;
  const cutAll = (a, b, lv, except) => { for (const [oid, o] of [...cur]) { if (oid === except || (o.lv ?? 0) !== lv) continue; const pieces = cutWall(o, a, b); if (!pieces) continue; cur.delete(oid); changes[`map/walls/${oid}`] = null; pieces.forEach((p, k) => { const nid = `${uid("w")}c${n++}${k}`; cur.set(nid, p); changes[`map/walls/${nid}`] = p; }); } };
  for (const [id, w] of [...cur].reverse()) if (cur.has(id)) cutAll({ x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 }, w.lv ?? 0, id);
  for (const o of Object.values(S.objects)) { if (o.kind !== "door") continue; const [x1, y1, x2, y2] = doorSeg(o); cutAll({ x: x1, y: y1 }, { x: x2, y: y2 }, o.lv ?? 0, null); }
  if (Object.keys(changes).length) patch(JSON.parse(JSON.stringify(changes)));
  return { before, after: cur.size };
}
// Doors and windows under a-b, on this floor (imported ones keep their own exact line, so compare lines, not cells).
function doorsUnder(a, b) {
  const lv = S.level ?? S.map.level ?? 0;
  return Object.entries(S.objects).filter(([, o]) => { if (o.kind !== "door" || (o.lv ?? 0) !== lv) return false; const [x1, y1, x2, y2] = doorSeg(o); return cutWall({ x1, y1, x2, y2 }, a, b); });
}
// Doors and windows sitting on a new wall's line are replaced by it.
function doorsClear(a, b, changes) { for (const [id] of doorsUnder(a, b)) changes[`objects/${id}`] = null; }
function wallChanges(a, b, mat, changes, extra = {}, tag = "") {
  wallClear(a, b, changes); doorsClear(a, b, changes);
  changes[`map/walls/${uid("w")}${tag}`] = { x1: a.x, y1: a.y, x2: b.x, y2: b.y, lv: S.level ?? 0, ...(mat ? { mat } : {}), ...extra, ...onShip() };
}
function placeWall(a, b, mat) { const changes = {}; wallChanges(a, b, mat, changes); patchGrowing(changes, a, b); }
const sidesOf = ({ x, y, w, h }) => [[x, y, x + w, y], [x + w, y, x + w, y + h], [x + w, y + h, x, y + h], [x, y + h, x, y]];
// Build > Room: floor, walls and the ticked props in one drag (and one undo).
function placeRoom(r) {
  const changes = {}, lv = S.level ?? 0;
  if (room.floor !== "none") changes[`map/floors/${uid("f")}`] = { ...r, lv, ...(room.floor ? { mat: room.floor } : {}), ...onShip() };
  if (room.wall !== "none") sidesOf(r).forEach(([x1, y1, x2, y2], i) => wallChanges({ x: x1, y: y1 }, { x: x2, y: y2 }, room.wall, changes, {}, `r${i}`));
  roomProps(r, [...room.props]).forEach((p, i) => { changes[`map/props/${uid("p")}${i}`] = { ...p, lv, ...onShip() }; });
  patchGrowing(changes, r, { x: r.x + r.w, y: r.y + r.h });
}
function placeDoors(d) {
  const door = segmentDoors(d.a, d.b).door; if (!door) return;
  const n = Object.values(S.objects).filter((o) => o.kind === "door").length, mat = matOf() || "";
  const extra = { ...door, doorKind: curMode === "window" ? "window" : mat === "iron" ? "iron" : "wood", win: curMode === "window", mat };
  const [x1, y1, x2, y2] = doorSeg(door), a = { x: x1, y: y1 }, b = { x: x2, y: y2 }, changes = {};
  wallClear(a, b, changes);
  const under = doorsUnder(a, b), id = under[0]?.[0] || `do${Date.now().toString(36)}`;   // reusing the id keeps its connections
  for (const [other] of under.slice(1)) changes[`objects/${other}`] = null;
  const { seg, ...kept } = under[0]?.[1] || newObject("door", door.x, door.y, n + 1);   // an imported line would override the new place
  changes[`objects/${id}`] = { ...kept, ...extra, sx: door.x, sy: door.y, lv: S.level ?? 0, ...onShip() };
  patchGrowing(changes, d.a, d.b);
}
const distToSeg = (p, a) => {
  const dx = a.x2 - a.x1, dy = a.y2 - a.y1, l = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((p.x - a.x1) * dx + (p.y - a.y1) * dy) / l));
  return Math.hypot(p.x - (a.x1 + t * dx), p.y - (a.y1 + t * dy));
};
const inRect = (p, a) => p.x >= a.x && p.x <= a.x + a.w && p.y >= a.y && p.y <= a.y + a.h;
const onLevel = (a) => (a.lv ?? 0) === (S.level ?? S.map.level ?? 0);
function paintElevation(rects, elev = curElev) { const changes = applyElevation(S.map.floors, rects, elev, S.level ?? S.map.level ?? 0); if (Object.keys(changes).length) patch(changes); }
export function fogAt(p) { return Object.entries(S.map.fog || {}).find(([, a]) => onLevel(a) && inRect(p, a))?.[0]; }
export function shellAt(p) { return Object.entries(S.map.shells || {}).find(([, a]) => { const { lv0, top } = shellLevels(S.map, a), lv = S.level ?? S.map.level ?? 0; return lv >= lv0 && lv <= top && inRect(p, a); })?.[0]; }
export function roofAt(p) { return Object.entries(S.map.roofs).find(([, a]) => onLevel(a) && inRect(p, a))?.[0]; }
function placeProp(p) {
  if (isTrap(palProp)) return placeObject(palProp, p, palProp === "tripwire" ? { dir: palRot % 180 === 90 ? "v" : "h" } : { rot: palRot });   // these work, so they are puzzle objects (the picker lists them under Traps)
  const c = cellOf(p), rot = palRandomRot ? Math.floor(Math.random() * 4) * 90 : palRot, s = palRandomScale ? .5 + Math.random() * 1.5 : palScale; put(`map/props/${uid("p")}`, { kind: opt("prop")?.value || palProp, x: c.x, y: c.y, lv: S.level ?? 0, rot, s, ...(palColor ? { color: palColor } : {}), ...(palFlip ? { flip: true } : {}), ...onShip() });
}
// Right-click > Duplicate: a copy one square along (a door slides along its own line).
export function duplicate(type, id) {
  const all = type === "token" ? S.tokens : type === "prop" ? S.map.props : S.objects, from = all?.[id]; if (!from) return;
  const door = type === "object" && from.kind === "door", axis = door && from.dir === "v" ? "y" : "x", step = door ? doorHalf(from) * 2 : 40;
  const m = mapSize(), low = m[axis] * 40, high = (m[axis] + (axis === "x" ? m.cols : m.rows)) * 40;
  const half = step / 2, line = (at) => (axis === "x" ? [{ x: at.x - half, y: at.y }, { x: at.x + half, y: at.y }] : [{ x: at.x, y: at.y - half }, { x: at.x, y: at.y + half }]);
  const taken = (at) => (door ? doorsUnder(...line(at)).length > 0 : Object.values(all).some((o) => (o.lv ?? 0) === (from.lv ?? 0) && o.x === at.x && o.y === at.y));
  const spots = [1, -1].flatMap((sign) => Array.from({ length: 20 }, (_, i) => ({ x: from.x, y: from.y, [axis]: from[axis] + sign * step * (i + 1) })));
  const at = spots.find((s) => s[axis] > low && s[axis] < high && !taken(s)); if (!at) return;
  const used = new Set(Object.values(all).map((o) => o.label)), base = String(from.label ?? "").replace(/ \d+$/, ""); let n = 2;
  while (used.has(`${base} ${n}`)) n++;
  const { seg, ...copy } = JSON.parse(JSON.stringify(from)), named = from.label ? { label: `${base} ${n}` } : {};
  const changes = {};
  if (door) { wallClear(...line(at), changes); }
  const path = type === "token" ? "tokens" : type === "prop" ? "map/props" : "objects";
  changes[`${path}/${uid(type === "object" ? from.kind : type[0])}`] = { ...copy, ...at, ...named, lv: from.lv ?? 0, ...(type === "object" ? { sx: at.x, sy: at.y } : {}) };
  patch(changes);
}

// ---- pointer handling (called from vtt.js; return true when the event was used) ----
export function toolDown(e, p) {
  if (!S.isGM) return false;
  if (S.placing) { if (S.placing === "door") beginSegment("door", e, p); else placeObject(S.placing, p); return true; }
  const t = S.tool;
  if (t === "prop" && SOURCES.includes(S.objects[e.target.closest?.(".obj")?.dataset.id]?.kind)) return false;   // vtt.js drags levers and traps
  if (!t || (t === "prop" && e.target.closest(".prop"))) {   // GM drags props around, also while placing them
    const el_ = e.target.closest(".prop"); if (!el_ || S.puzzleMode && e.target.closest(".obj")) return false;
    drag = { type: "propmove", id: el_.dataset.id, el: el_, x0: p.x, y0: p.y, moved: false };
    $("#map").setPointerCapture(e.pointerId); return true;
  }
  if (t === "clear") {
    if (clearMode === "area") { const c = cellOf(p); drag = { type: "clear", a: c, b: c }; capture(e); preview(); }
    else if (clearMode === "single") clearSome({ point: p, pick: e.target.closest?.("#view3d") ? S.v3d?.peekAt(e.clientX, e.clientY) : null });
  }
  else if (t === "token") placeToken(cellOf(p));
  else if (t === "label") {
    const c = cellOf(p), text = labelSettings.text.trim(); if (!text) return true;
    const old = labelEdit && S.map.labels[labelEdit];
    if (old) { put(`map/labels/${labelEdit}`, { ...old, text, size: labelSettings.size, color: labelSettings.color }); labelEdit = null; }
    else put(`map/labels/${uid("l")}`, { x: c.x, y: c.y, text, size: labelSettings.size, color: labelSettings.color, rot: 0, lv: S.level ?? 0, ...onShip() });
    rememberLabel(text); renderLabelWindow();
  }
  else if (t === "prop") placeProp(p);
  else if (t === "wall") beginSegment("wall", e, p);
  else if (t === "floor" && floorMode !== "paint") { const c = openCell(p); drag = { type: "cut", mode: floorMode, a: c, b: c }; capture(e); preview(); }
  else if (t === "floor" || t === "room" || t === "roof" || t === "shell" || t === "fog" || t === "elevation" || t === "anim") { const c = t === "floor" || t === "room" ? openCell(p) : cellOf(p); drag = { type: t, a: c, b: c }; capture(e); preview(); }
  return true;
}
function rectOf(d) {
  const x0 = Math.min(d.a.x, d.b.x) - 20, y0 = Math.min(d.a.y, d.b.y) - 20, x1 = Math.max(d.a.x, d.b.x) + 20, y1 = Math.max(d.a.y, d.b.y) + 20;
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
function ghostSegments() {
  if (drag.type === "wall") return [[drag.a.x, drag.a.y, drag.b.x, drag.b.y]];
  if (drag.type === "door") { const { door } = segmentDoors(drag.a, drag.b); return door ? [doorSeg(door)] : []; }
  const { x, y, w, h } = rectOf(drag);
  return [[x, y, x + w, y], [x + w, y, x + w, y + h], [x + w, y + h, x, y + h], [x, y + h, x, y]];
}
// The element under the pointer keeps the drag: the flat layer in top-down, the 3D canvas in the angled view.
const capture = (e) => (e.target.ownerSVGElement ? $("#map") : e.target).setPointerCapture(e.pointerId);
function preview() {
  const l = $("#preview"); l.textContent = ""; S.v3d?.preview(drag && drag.type !== "propmove" ? ghostSegments() : []); if (!drag || drag.type === "propmove") return;
  if (drag.type === "wall") el("line", { x1: drag.a.x, y1: drag.a.y, x2: drag.b.x, y2: drag.b.y, class: "wall ghost" }, l);
  else if (drag.type === "door") for (const [x1, y1, x2, y2] of ghostSegments()) el("line", { x1, y1, x2, y2, class: "doorbar ghost" }, l);
  else { const r = rectOf(drag); el("rect", { x: r.x, y: r.y, width: r.w, height: r.h, class: `ghost ${drag.type === "room" ? "floor" : drag.type === "shell" ? "roof" : drag.type}ghost` }, l); }
}
export function toolMove(e, p) {
  if (!drag) return false;
  if (drag.type === "propmove") {
    if (Math.hypot(p.x - drag.x0, p.y - drag.y0) > 6) drag.moved = true;
    if (drag.moved) { const c = cellOf(p), a = S.map.props[drag.id]; drag.to = c; drag.el.setAttribute("transform", `translate(${c.x - a.x} ${c.y - a.y})`); }
    return true;
  }
  if (drag.type === "wall" || drag.type === "door") { const b = segmentEnd(drag.type, drag.a, p); drag.b = b; drag.moved = drag.a.x !== b.x || drag.a.y !== b.y; preview(); return true; }
  drag.b = ["floor", "room", "cut"].includes(drag.type) ? openCell(p) : cellOf(p); preview(); return true;
}
export function toolUp() {
  if (!drag) return false;
  const d = drag;
  if ((d.type === "wall" || d.type === "door") && d.pending && !d.moved) { preview(); return true; }
  drag = null; preview();
  if (d.type === "propmove") {
    if (d.moved && d.to) patch({ [`map/props/${d.id}/x`]: d.to.x, [`map/props/${d.id}/y`]: d.to.y });
    else if (!d.moved && S.tool === "prop") placeProp({ x: d.x0, y: d.y0 });   // a plain click on a prop while placing still places
    return true;
  }
  if (d.type === "wall") { if (d.a.x !== d.b.x || d.a.y !== d.b.y) placeWall(d.a, d.b, matOf()); return true; }
  if (d.type === "door") { placeDoors(d); return true; }
  const r = rectOf(d);
  if (d.type === "cut") {
    if (d.mode === "cut") put(`map/holes/${uid("h")}`, { ...r, lv: S.level ?? 0 });   // whole squares: a click cuts one
    else { const gone = Object.entries(S.map.holes || {}).filter(([, a]) => onLevel(a) && a.x < r.x + r.w && a.x + a.w > r.x && a.y < r.y + r.h && a.y + a.h > r.y); if (gone.length) patch(Object.fromEntries(gone.map(([id]) => [`map/holes/${id}`, null]))); }
  }
  else if (d.type === "clear") clearSome({ rect: r });
  else if (d.type === "room") placeRoom(r);
  else if (d.type === "elevation") paintElevation([r]);
  else if (d.type === "anim") { const changes = paintAnim(S.map.anims, r, S.level ?? S.map.level ?? 0, anim.mode === "apply" ? `${anim.dir}:${anim.speed}` : null); if (Object.keys(changes).length) patch(changes); }
  else if (d.type === "shell") put(`map/shells/${uid("s")}`, { ...r, lv: S.level ?? 0, ...shell });
  else if (d.type === "roof") put(`map/roofs/${uid("r")}`, { ...r, open: false, lv: S.level ?? 0, ...(matOf() ? { mat: matOf() } : {}), ...onShip() });
  else if (d.type === "fog") {
    if (fogMode === "clear") Object.entries(S.map.fog || {}).filter(([, a]) => (a.lv ?? 0) === (S.level ?? 0) && inRect({ x: a.x + a.w / 2, y: a.y + a.h / 2 }, r)).forEach(([id]) => put(`map/fog/${id}`, null));
    else put(`map/fog/${uid("g")}`, { ...r, open: fogMode === "reveal", lv: S.level ?? 0 });
  }
  else {
    patchGrowing({ [`map/floors/${uid("f")}`]: { ...r, lv: S.level ?? 0, ...(matOf() ? { mat: matOf() } : {}), ...onShip() } }, r, { x: r.x + r.w, y: r.y + r.h });
    if (curMode === "shape" && wallsAround) [[r.x, r.y, r.x + r.w, r.y], [r.x + r.w, r.y, r.x + r.w, r.y + r.h], [r.x + r.w, r.y + r.h, r.x, r.y + r.h], [r.x, r.y + r.h, r.x, r.y]]
      .forEach(([x1, y1, x2, y2]) => placeWall({ x: x1, y: y1 }, { x: x2, y: y2 }, ""));
  }
  return true;
}

// ---- right-click settings -----------------------------------------------------
// Returns { title, fields } for whatever sits at a right-click; each field writes straight to the database.
const matOpts = (list) => [["", "default"], ...list.map((m) => [m, m])];
export function wallAt(p) { return Object.entries(S.map.walls || {}).find(([, a]) => onLevel(a) && distToSeg(p, a) < 9)?.[0]; }
export function floorAt(p) { return Object.entries(S.map.floors || {}).find(([, a]) => onLevel(a) && inRect(p, a))?.[0]; }
export function settingsFor(type, id) {
  const F = (label, path, value, o = {}) => ({ label, path, value, ...o });
  if (type === "shell") { const a = S.map.shells[id]; return { title: "Shell", fields: [F("Style", `map/shells/${id}/style`, a.style, { opts: ROOF_STYLES }), F("Open top", `map/shells/${id}/open`, !!a.open, { type: "check" })] }; }
  if (type === "wall") return { title: "Wall", fields: [F("Material", `map/walls/${id}/mat`, S.map.walls[id].mat || "", { opts: matOpts(WALL_MATS) })] };
  if (type === "floor") return { title: "Floor", fields: [F("Material", `map/floors/${id}/mat`, S.map.floors[id].mat || "", { opts: matOpts(FLOOR_MATS) }), F("Height", `map/floors/${id}/elev`, S.map.floors[id].elev || 0, { type: "number" })] };
  if (type === "label") { const a = S.map.labels[id]; return { title: "Label", fields: [F("Text", `map/labels/${id}/text`, a.text || "", { type: "text" }), F("Size", `map/labels/${id}/size`, a.size || 1, { type: "number", min: .25, max: 10 }), F("Colour", `map/labels/${id}/color`, a.color || "#3d2632", { type: "color" }), F("Rotation", `map/labels/${id}/rot`, a.rot || 0, { type: "number" })] }; }
  if (type === "prop") { const p = S.map.props[id]; return { title: "Prop", fields: [...(p.kind === "block_item" ? [] : [F("Kind", `map/props/${id}/kind`, p.kind, { opts: Object.entries(PROPS) })]), F("Rotation", `map/props/${id}/rot`, p.rot || 0, { type: "number" }), F("Scale", `map/props/${id}/s`, p.s || 1, { type: "number", min: .1, max: 30 }), F("Color", `map/props/${id}/color`, p.color || "", { type: "color" }),
    ...(["stairs", "ladder"].includes(p.kind) ? [F("Goes to floor", `map/props/${id}/to`, p.to ?? "", { type: "number" })] : []),
    ...(p.kind === "portal" ? [F("Portal pair name", `map/props/${id}/link`, p.link || "", { type: "text" })] : [])] }; }
  if (type === "token") { const t = S.tokens[id]; return { title: t.label || id, fields: [F("Name", `tokens/${id}/label`, t.label || "", { type: "text" }),
    F("Colour", `tokens/${id}/color`, t.color || "", { opts: [["", "auto"], ["#a94c3d", "red"], ["#466c83", "blue"], ["#66774b", "green"], ["#7a5a8a", "purple"], ["#c8871c", "gold"]] }),
    F("Picture URL", `tokens/${id}/img`, t.img || "", { type: "text" }),
    F("Floor", `tokens/${id}/lv`, t.lv ?? 0, { type: "number" })] }; }
  const o = S.objects[id], base = `objects/${id}/`, L = F("Name", base + "label", o.label || "", { type: "text" });
  const f = [L];
  if (o.kind === "door") f.push(F("Kind", base + "doorKind", doorKind(o), { opts: [["wood", "wood"], ["iron", "iron"], ["double", "double"], ["portcullis", "portcullis"], ["bars", "bars"], ["secret", "secret"], ["arch", "arch"], ["curtain", "curtain"], ["window", "window"]] }), F("Material", base + "mat", o.mat || "", { opts: matOpts(WALL_MATS) }), F("Direction", base + "dir", o.dir || "h", { opts: [["h", "horizontal"], ["v", "vertical"]] }));
  if (o.kind === "tripwire") f.push(F("Length", base + "len", o.len || 3, { type: "number", min: 1, max: 10 }), F("Direction", base + "dir", o.dir || "h", { opts: [["h", "across"], ["v", "down"]] }));
  if (o.kind === "plate" || o.kind === "tripwire") f.push(F("Stays down", base + "latch", !!o.latch, { type: "check" }));
  if (o.kind === "sight") f.push(F("Sees", base + "sees", o.sees || "player", { opts: [["player", "players"], ["npc", "NPCs / enemies"]] }), F("Range (cells)", base + "range", o.range || 6, { type: "number", min: 1, max: 30 }), F("Stays triggered", base + "latch", !!o.latch, { type: "check" }));
  if (o.kind === "spawn") f.push(F("Enemy HP", base + "hp", o.hp || 5, { type: "number", min: 1 }));
  return { title: o.label || o.kind, fields: f };
}
