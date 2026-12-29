// Map events and wiring: Firebase sync, rule evaluation (GM only), pointer interaction.
import { watch, watchAt, read, readAt, txnAt, put as rawPut, patch as rawPatch, damagePc } from "../store.js";
import { put, patch } from "./undo.js";
import { play } from "./fx/fx.js";
import { KINDS, SOURCES, SHOTS, hitBy, behaviorsFor, statesOf, evaluate, onFired, newObject, demo, demoMap } from "../puzzle/index.js";
import { $, S, cellOf, mapSize, tokenName } from "./state.js";
import { initWalk } from "./walk.js";
// Players walk their own token smoothly with WASD / arrow keys: see walk.js.
// Space opens or closes the nearest door within reach (1.5 cells) of your token; in 1st person it prefers the one you are facing.
document.addEventListener("keydown", (e) => {
  if (e.code !== "Space" || e.repeat || S.isGM || S.paused || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(e.target.tagName) || e.target.isContentEditable) return;
  const tid = Object.keys(S.tokens).find((k) => canMove(k) && isPcToken(S.tokens[k])); if (!tid) return;
  const t = S.tokens[tid], f = S.firstPerson ? S.v3d?.facing() : null, lv = t.lv ?? 0;
  let best = null, bestScore = Infinity;
  for (const [id, o] of Object.entries(S.objects)) {
    if (o.kind !== "door" || (o.lv ?? 0) !== lv || o.win || o.doorKind === "window" || o.doorKind === "secret" || o.hidden) continue;
    const dx = o.x - t.x, dy = o.y - t.y, dist = Math.hypot(dx, dy); if (dist > 60) continue;
    const ahead = f && dist > 0 ? (dx * f.x + dy * f.y) / dist : 1; if (ahead < 0.2) continue;
    const score = dist - ahead * 10; if (score < bestScore) { bestScore = score; best = [id, o]; }
  }
  if (!best) return;
  e.preventDefault(); const [id, o] = best;
  if (o.locked) { const el = document.querySelector("#toast"); if (el) { el.textContent = "The door is locked."; el.style.display = "block"; setTimeout(() => (el.style.display = "none"), 2000); } return; }
  play("click"); put(`objects/${id}/state`, o.state === "open" ? "closed" : "open");
});
import { initView, applyView } from "./view.js";
import { tidy } from "./menu.js";
import { initSelect } from "./select.js";
import { attachment, follow } from "./attach.js";
import { CONDITIONS } from "./conditions.js";
import { initCmd } from "./cmd.js";
import { initInitiative, addToInitiative, removeFromInitiative, inInitiative, startInitiative } from "./initiative.js";
import { initScenes } from "./scenes.js";
import { initImages, imageAt, imageFields, removeImage } from "./images.js";
import { initMeasure } from "./measure.js";
import { initMoveCount } from "./movecount.js";
import { initDestroy } from "./destroy.js";
import { initDice } from "./dice.js";
import { initHandouts } from "./handouts.js";
import { initRollCall } from "./rollcall.js";
import { initAtmosphere } from "./atmosphere.js";
import { openTokenPicker } from "./tokenpics.js";
import { cleanHero } from "../core/blockfolk-data.js";
import { fitToToken } from "../core/blockcreature-data.js";
import { companionAct, EMOTES, SAYS, restOf } from "../core/acts.js";
import { openInventory } from "./inventory.js";
import { openEquipment } from "./equipment.js";
import { initMapImage, movableAt, vehicleSolid } from "./mapimg.js";
import { snapshotShip } from "./shipshot.js";
import { exportShip } from "./shipfile.js";
import { snap, vehicleAt, moveVehicle, turnVehicle, canTurn, turnOf, removeVehicle, unlinkVehicle, outline, decks } from "./vehicles.js";
import { initRefImage } from "./refimage.js";
import { initReplace, openReplace } from "./replace.js";
import { addBarButton, dropMenu, toolbar, floatWindow } from "./ui.js";
import { doorSeg } from "../core/door-segment.js";
import { drawObjects, drawTokens, drawTray, drawMap, drawWalls, isPcToken, doorsList, wallPieces, PROPS } from "./draw.js";
import { torchProps } from "./light-types.js";
import { propParts } from "../core/propmodels.js";
import { canReach } from "./reach.js";
import { initTools, setTool, makeShip, duplicate, snapFor, toolDown, toolMove, toolUp, roofAt, shellAt, fogAt, wallAt, floorAt, settingsFor } from "./tools.js";
import { renderPanel, openLogic } from "./panel.js";
import { initAttack, attackOptions, beginAttack, sheetOf, parseDice } from "./attack.js";
import { openChest } from "./chest.js";
import { savedItems } from "./blockitem-use.js";
import library from "../core/library.js";
import { initJoin } from "./join.js";
import { initLoot } from "./loot.js";
import { initTable } from "./table.js";
import { EFFECT_PRESETS, effectsOf, effectRemaining, makeEffect, damageAdjustment, editHp } from "./effects.js";
import { initExplored } from "./explored-vtt.js";
import { initBark, initBloodthirst, initDeathFlame, initCrystal, initWind, tokenGlow, tokenLook } from "./bark.js";
import { autoActivate } from "./autoability.js";
import { FUTURE_ABILITIES, setUnlocked } from "../../sheets/js/geez/future-abilities.js";
import { changeEffects, effectDefinitions, resistedTypes } from "../../sheets/js/geez/effects-model.js";
import { visibleToPlayer } from "./visibility.js";

S.refreshLighting = () => drawObjects();

const map = $("#map");
let prevStates = null, objDrag = null;
const loadedAt = Date.now();

// ---- sync -----------------------------------------------------------------
(async () => {
  if (!S.isGM) return;
  if ((await read("seeded")) == null) {   // first run only: demo content. "seeded" stops a cleared scene from being refilled
    if ((await read("objects")) == null) { const d = demo(); await rawPut("objects", d.objects); await rawPut("tokens", d.tokens); }
    if ((await read("map")) == null) await rawPut("map", demoMap());
    await rawPut("seeded", true);
  }
})();
for (const part of ["floors", "walls", "roofs", "shells", "props", "labels", "fog", "holes", "anims", "vehicles", "debris"]) watch(`map/${part}`, (v) => { S.map[part] = v || {}; if (part === "walls") S.wallsIn = true; drawMap(); drawObjects(); drawTokens(); carry(); document.dispatchEvent(new Event("vttvisibilitychange")); });
function showLevel(lv) { S.level = S.map.level = lv; drawMap(); drawObjects(); drawTokens(); drawWalls(); document.dispatchEvent(new Event("levelchange")); }
function followOwnFloor() {   // a player always looks at the floor their token is on
  const id = !S.isGM && myTokenId(); if (!id) return false;
  S.v3d?.setWalker(id);
  const lv = S.tokens[id].lv ?? 0; if (lv !== (S.level ?? 0)) showLevel(lv);
  return true;
}
watch("map/level", (v) => { if (!followOwnFloor()) showLevel(Number(v) || 0); });
addEventListener("vtt-me-changed", () => followOwnFloor());
watch("map/levelNames", (v) => { S.map.levelNames = v || {}; });
watch("map/blank", (v) => { S.map.blank = !!v; S.refresh3d?.(); });
const townButton = addBarButton({ id: "buildings", label: "Show buildings", title: "Show every floor's walls and roofs, for everyone", gmOnly: true, onClick: () => rawPut("map/showBuildings", !S.map.showBuildings || null) });
watch("map/showBuildings", (v) => { S.map.showBuildings = !!v; townButton.classList.toggle("on", !!v); townButton.setAttribute("aria-pressed", !!v); S.refresh3d?.(); });
document.addEventListener("vttpicture", () => drawMap());   // a ship picture arrived: redraw

initTools(); initDestroy(); initView(); initInitiative(); initScenes(); initImages(); initRefImage(); initMapImage(); initReplace(); initMeasure(); initMoveCount(); initDice(); initHandouts(); initRollCall(); initAtmosphere(); initAttack(); initCmd(); initTable(); initExplored();
S.exploredRedraw = () => { drawMap(); drawTokens(); };
{   // floor switcher on the VTT toolbar: players see the floor name, the GM gets up/down and can rename it
  const box = document.createElement("div"); box.id = "floorsw";
  box.innerHTML = (S.isGM ? '<button type="button" data-d="1" title="Floor up">▲</button>' : "") + (S.isGM ? '<input type="text" class="fl" maxlength="40" aria-label="Floor name" title="Type to rename this floor">' : '<span class="fl"></span>') + (S.isGM ? '<button type="button" data-d="-1" title="Floor down">▼</button>' : "");
  toolbar("vtt", "VTT Controls", 16).body.append(box);
  const label = () => { const lv = S.level ?? S.map.level ?? 0, name = box.querySelector(".fl"); name[S.isGM ? "value" : "textContent"] = S.map.levelNames?.[lv] || (lv === 0 ? "Ground" : `Floor ${lv}`); };
  box.addEventListener("change", (e) => { put(`map/levelNames/${S.level ?? S.map.level ?? 0}`, e.target.value.trim() || null); });   // emptied: back to the usual name
  box.addEventListener("keydown", (e) => { if (e.key === "Enter") e.target.matches("input") && e.target.blur(); });
  box.addEventListener("click", (e) => { const d = Number(e.target.closest("button")?.dataset.d); if (!d) return; const lv = (S.level ?? 0) + d; S.level = lv; rawPut("map/level", lv); label(); document.dispatchEvent(new Event("levelchange")); });
  box.addEventListener("pointerdown", (e) => e.stopPropagation());
  watch("map/level", label); watch("map/levelNames", label); document.addEventListener("levelchange", label); label();
  document.addEventListener("keydown", (e) => { if (!S.isGM || e.target.closest?.("input,textarea,select,[contenteditable]")) return; if (e.key === "PageUp" || e.key === "PageDown") { box.querySelector(`button[data-d="${e.key === "PageUp" ? 1 : -1}"]`)?.click(); e.preventDefault(); } });
}
watch("map/size", (v) => { S.map.size = v || null; applyView(); drawMap(); });
// Lights are no longer objects of their own: any left in a table, scene or old file becomes a torch prop under the same
// id, so lever links still reach it.
async function retireLights(old) {
  const [walls, props] = await Promise.all([read("map/walls"), read("map/props")]);
  const torches = torchProps(old.map(([id, o]) => ({ ...o, id })), Object.values(walls || {}), Object.values(props || {}));
  await rawPatch(Object.fromEntries([...old.map(([id]) => [`objects/${id}`, null]), ...torches.map(([id, t]) => [`map/props/${id}`, t])]));
}
watch("objects", (v) => {
  const all = Object.entries(v || {}), old = all.filter(([, o]) => o.kind === "light");
  const before = prevStates; S.doorsIn = true; S.objects = Object.fromEntries(all.filter(([, o]) => o.kind !== "light"));
  if (S.isGM && old.length) retireLights(old);
  if (before) for (const [id, o] of Object.entries(S.objects)) if (o.kind === "door" && before[id] && before[id] !== o.state && (S.isGM || visibleToPlayer(o, Object.values(S.map.fog || {}), false, S.currentVisible, S.map.exploredEnabled !== false))) play(o.state === "open" ? "door-open" : "door-close");
  prevStates = Object.fromEntries(Object.entries(S.objects).map(([id, o]) => [id, o.state]));
  if (S.isGM && before) for (const [id, o] of Object.entries(S.objects))   // an event output just fired
    if (KINDS[o.kind]?.role === "event" && o.state === "fired" && before[id] === "armed") { rawPatch(onFired(id, o).changes); if (o.kind === "initiative") startInitiative(); if (SHOTS[o.kind]) trapHits(id, o); }
  drawWalls(); drawObjects(); renderPanel(); afterChange(); document.dispatchEvent(new Event("vttobjectschanged"));
});
watch("tokens", (v) => { S.tokens = v || {}; followOwnFloor(); drawTokens(); drawTray(); afterChange(); document.dispatchEvent(new Event("tokenschanged")); trackPcs(); carry(); });
// Attached tokens follow their carrier. The GM page moves them (not an undo step: undoing the carrier's move brings them back).
let carrying = 0;
function carry() {
  if (!S.isGM) return;
  carrying ||= setTimeout(() => { carrying = 0; const changes = follow(S); if (Object.keys(changes).length) rawPatch(changes); });   // after every part of one write has arrived
}
// Live HP and auras: every PC token follows its sheet (characters/pcs/<id>) and redraws when it changes.
S.pcLive = {}; S.tokPc = {}; S.glow = {}; S.look = {};
const PC_LOOKS = { rurik: { face: "monocle" } };   // what a character always wears, whatever the token's saved figure says
const pcWatched = new Set();
let pcTrackBusy = false, pcTrackAgain = false;
async function trackPcs() {
  if (pcTrackBusy) { pcTrackAgain = true; return; } pcTrackBusy = true;   // a token added meanwhile gets its own pass
  try {
    for (const [tid, t] of Object.entries(S.tokens)) {
      if (!isPcToken(t) || S.tokPc[tid]) continue;
      const pcId = await pcIdFor(t); if (!pcId) continue;
      S.tokPc[tid] = pcId;
      if (!pcWatched.has(pcId)) { pcWatched.add(pcId); watchAt(`characters/pcs/${pcId}`, (pc) => { S.pcLive[pcId] = pc?.combat || null; S.glow[pcId] = tokenGlow(pc); S.look[pcId] = { ...PC_LOOKS[pcId], ...tokenLook(pc) }; drawTokens(); liveMenu(pcId); if (S.isGM && autoActivate(pc)) autoAbility(pcId); }); }
    }
  } finally { pcTrackBusy = false; if (pcTrackAgain) { pcTrackAgain = false; trackPcs(); } }
}
// Only the GM client does this (players may not write effects), for characters with a token on the table.
async function autoAbility(pcId) {
  try {
    await txnAt(`characters/pcs/${pcId}`, autoActivate);
  } catch (err) { console.warn("Automatic ability not saved", err); }
}
function liveMenu(pcId) {
  const live = S.pcLive[pcId];
  const c = S.pcLive[pcId], tid = tokMenu?.dataset.tid;
  if (c?.hp_max && tid && S.tokPc[tid] === pcId) tokMenu.children[1].textContent = `HP: ${c.hp_current ?? c.hp_max} / ${c.hp_max}${c.temp_hp ? ` (+${c.temp_hp} temp)` : ""}`;
}
watch("groups", (v) => { S.groups = v || {}; renderPanel(); afterChange(); });
let lastEvent = null;   // what is there on opening is old news
watch("events/last", (e) => {
  const fresh = lastEvent != null && e && e.t !== lastEvent; lastEvent = e?.t ?? 0;
  if (fresh && e.shot) S.v3d?.playShot(e.shot);
  if (S.isGM && e && e.t > loadedAt) { const t = $("#toast"); t.textContent = e.text; t.style.display = "block"; setTimeout(() => (t.style.display = "none"), 3500); }
});
// A trap that went off: roll its damage and let the GM apply it to whoever was caught, in full or halved for a save.
function trapHits(id, o) {
  const hit = hitBy(o, S.tokens), shot = SHOTS[o.kind]; if (!hit.length) return;
  const { dice, mod } = parseDice(o.damage || shot.damage), total = dice.reduce((n, sides) => n + 1 + Math.floor(Math.random() * sides), mod);
  const w = floatWindow({ id: "traphit-" + id, title: `${o.label} hits`, x: 260, y: 140 });
  const head = document.createElement("div"); head.textContent = `${total} ${shot.type} (${o.damage || shot.damage})`;
  w.body.replaceChildren(head, ...hit.map((tid) => {
    const row = document.createElement("div"), name = document.createElement("b"); name.textContent = tokenName(tid) + " "; row.append(name);
    for (const [text, amount] of [["Full", total], ["Half", Math.floor(total / 2)], ["Miss", 0]]) {
      const b = document.createElement("button"); b.type = "button"; b.textContent = text;
      b.addEventListener("click", () => { applyTokenDamage(tid, amount, shot.type); row.replaceChildren(name, amount ? `took ${amount}` : "missed"); });
      row.append(b, " ");
    }
    return row;
  }));
  w.show();
}
// What blocks sight on every floor, not only the one the GM is looking at: [x1, y1, x2, y2, floor].
function sightBlockers() {
  const doors = doorsList().reduce((g, d) => ((g[d.lv ?? 0] ||= []).push(d), g), {});
  const shut = (d) => !d.win && !["window", "bars", "portcullis", "arch"].includes(d.doorKind || d.kindName) && d.state !== "open";
  return [...Object.values(S.map.walls || {}).filter((w) => !w.hidden).flatMap((w) => wallPieces(w, doors[w.lv ?? 0] || []).map((s) => [...s.slice(0, 4), w.lv ?? 0])),
    ...Object.values(doors).flat().filter(shut).map((d) => [...doorSeg(d).slice(0, 4), d.lv ?? 0])];
}
// Only the GM client runs the rules, so two clients never race.
function afterChange() {
  if (!S.isGM) return;
  const blockers = Object.values(S.objects).some((o) => o.kind === "sight") ? sightBlockers() : [];
  const changes = evaluate({ objects: S.objects, groups: S.groups, tokens: S.tokens, blockers, props: S.map.props, walls: S.map.walls });
  if (Object.keys(changes).length) rawPatch(changes);
}

// ---- who am I (players): picks which token you may move ------------------------------
let me = null; try { me = JSON.parse(localStorage.getItem("vtt-me")); } catch { /* none */ }
function canMove(id) {
  const t = S.tokens[id]; if (!t) return false;
  if (S.isGM) return true;
  if (S.choosing) return false;      // the "Who are you?" card is still up
  if (!isPcToken(t)) return false;   // enemies and NPCs belong to the GM
  if (!me) return true;              // nobody chosen yet: any player token
  return t.pc ? t.pc === me.id : String(t.label || "").toLowerCase() === me.name.toLowerCase();
}
if (!S.isGM) addBarButton({ quick: true, id: "me", icon: "🧝", label: "Me", title: "Choose which character you move", onClick: async (e, b) => {
  const list = await loadPcs();
  dropMenu(b, [["I am…", null], ...list.filter((c) => c.name).map((c) => [c.name, () => setMe({ id: c.id, name: c.name })]), ["Anyone (no limit)", () => setMe(null)]]);
} });

// ---- map interaction -------------------------------------------------------
function mapPoint(e) {
  const p = map.createSVGPoint(); p.x = e.clientX; p.y = e.clientY;
  return p.matrixTransform(map.getScreenCTM().inverse());
}
document.addEventListener("click", (e) => { if (e.target.closest("button, select, summary")) play("click"); });
function pickSpot(p) {   // the cell a trigger rule is waiting for
  const spot = cellOf(p), { zone, id } = S.pick; S.pick = null; map.classList.remove("picking");
  if (zone === "when") S.draft.when.find((c) => c.id === id).at = spot;
  else if (zone === "then") S.draft.then.find((c) => c.id === id).to = spot;
  else if (zone === "prop") put(`objects/${id}/to`, spot);
  renderPanel();
}
function toggleSelected(id) { S.selected.has(id) ? S.selected.delete(id) : S.selected.add(id); S.lastSel = id; drawObjects(); renderPanel(true); }
// A vehicle drags like a token, a whole square at a time.
let ride = null;
const grabVehicle = (id, from) => { ride = { id, from, dx: 0, dy: 0 }; };
function slideVehicle(p) {
  if (!S.map.vehicles?.[ride.id]) return;
  const dx = (ride.dx = snap(p.x - ride.from.x)), dy = (ride.dy = snap(p.y - ride.from.y));
  for (const k of decks(S.map.vehicles, ride.id)) S.v3d?.dragPiece("vehicle", k, { x: ride.from.x + dx, y: ride.from.y + dy }, ride.from);
  S.v3d?.preview(dx || dy ? outline(S.map, ride.id, S.level ?? S.map.level ?? 0, dx, dy) : []);
}
function dropVehicle() {
  const { id, from, dx, dy } = ride; ride = null; S.v3d?.preview([]);
  const changes = moveVehicle(S, mapSize(), id, dx, dy, vehicleSolid);
  if (Object.keys(changes).length) patch(changes); else for (const k of decks(S.map.vehicles, id)) S.v3d?.dragPiece("vehicle", k, from, from);
}
let propDrag = null;   // on the top-down layer; the tilted view drags props in its own handler below
map.addEventListener("pointerdown", (e) => {
  if (S.pick?.zone === "link") { if (e.button === 0) connectTo(e, e.target.closest(".obj, .prop, .wall")?.dataset.id || wallAt(mapPoint(e))); return; }
  if (S.pick?.zone === "attach") { const hit = e.target.closest(".token, .prop"); if (e.button === 0) attachTo(hit && `${hit.classList.contains("token") ? "tokens" : "map/props"}/${hit.dataset.id}`, mapPoint(e)); return; }
  if (e.button !== 0 || (!S.isGM && S.paused)) return;   // only the left button draws, drags or uses; right-click is the menu
  const { objects, tokens } = S;
  const p = mapPoint(e), objEl = e.target.closest(".obj"), tokEl = e.target.closest(".token");
  if (!S.pick && toolDown(e, p)) return;   // GM map-building tools
  if (!S.puzzleMode) {   // normal play: the GM clicks switches and dials; players use right-click > Interact
    const o = S.isGM && objEl && objects[objEl.dataset.id];
    if (SOURCES.includes(o?.kind)) { objDrag = { id: objEl.dataset.id, el: objEl, x0: p.x, y0: p.y, moved: false, use: true }; map.setPointerCapture(e.pointerId); return; }   // drag moves it, a click uses it
    if (o && usable(o)) return useObject(objEl.dataset.id);
  } else {
    if (S.pick) return pickSpot(p);
    if (objEl) { objDrag = { id: objEl.dataset.id, el: objEl, x0: p.x, y0: p.y, moved: false }; map.setPointerCapture(e.pointerId); return; }
  }
  const propEl = S.isGM && !S.puzzleMode && !S.tool && !S.placing && !objEl && !tokEl && e.target.closest(".prop");
  if (propEl && S.map.props?.[propEl.dataset.id]) { if (!S.map.props[propEl.dataset.id].locked) { propDrag = { id: propEl.dataset.id, x0: p.x, y0: p.y }; map.setPointerCapture(e.pointerId); } return; }
  if (tokEl && !S.isGM) return;   // only the GM drags tokens; players use the keyboard
  if (tokEl) { S.dragging = tokEl;tokEl.setPointerCapture(e.pointerId); e.preventDefault(); return; }
  const vid = !S.puzzleMode && !objEl && movableAt(p);
  if (vid) { grabVehicle(vid, p); map.setPointerCapture(e.pointerId); e.preventDefault(); }
});
map.addEventListener("pointermove", (e) => {
  if (toolMove(e, mapPoint(e))) return;
  if (ride) return e.buttons & 1 ? slideVehicle(mapPoint(e)) : dropVehicle();   // a release that went missing still drops it
  if (objDrag) {
    const p = mapPoint(e);
    if (Math.hypot(p.x - objDrag.x0, p.y - objDrag.y0) > 6) objDrag.moved = true;
    if (objDrag.moved) { const s = snapFor(S.objects[objDrag.id].kind, p, S.objects[objDrag.id]), o = S.objects[objDrag.id];
      objDrag.snap = s; objDrag.el.setAttribute("transform", `translate(${s.x - o.x} ${s.y - o.y})`); }
    return;
  }
  if (propDrag) {
    const p = mapPoint(e), a = S.map.props[propDrag.id]; if (!a || Math.hypot(p.x - propDrag.x0, p.y - propDrag.y0) < 6) return;
    propDrag.cell = cellOf(p);
    S.v3d?.dragPiece("prop", propDrag.id, propDrag.cell, a);
    return;
  }
  const d = S.dragging;
  if (!d || !d.hasPointerCapture(e.pointerId)) return;
  const c = cellOf(mapPoint(e));
  d.dataset.x = c.x; d.dataset.y = c.y;
  d.setAttribute("transform", `translate(${d.dataset.x} ${d.dataset.y})`);
  S.v3d?.dragToken(d.dataset.id, c);
});
const release = (e) => {
  if (e.button > 0 || toolUp()) return;
  if (ride) return dropVehicle();
  if (propDrag) { const { id, cell } = propDrag; propDrag = null; return cell ? patch({ [`map/props/${id}/x`]: cell.x, [`map/props/${id}/y`]: cell.y }) : undefined; }
  if (objDrag) {
    const { id, moved, snap, use } = objDrag; objDrag = null;
    if (moved && snap) put(`objects/${id}`, { ...S.objects[id], x: snap.x, y: snap.y, sx: snap.x, sy: snap.y, ...(snap.dir ? { dir: snap.dir } : {}) });
    else if (use) useObject(id); else toggleSelected(id);
    return;
  }
  if (!S.dragging) return;
  const { id, x, y } = S.dragging.dataset; S.dragging = null;
  if (x != null) patch({ [`tokens/${id}/x`]: +x, [`tokens/${id}/y`]: +y }); else drawTokens();
};
// GM right-click: reveal or hide an object (a passed perception roll reveals a trap).
// Right-click a token (anyone): a menu with its name, HP and actions. A PC's sheet opens only from "View sheet".
let tokMenu = null;
const closeTokMenu = () => { tokMenu?.remove(); tokMenu = null; };
document.addEventListener("pointerdown", (e) => { if (tokMenu && !tokMenu.contains(e.target)) closeTokMenu(); }, true);   // capture: map panning stops the event before it bubbles
document.addEventListener("keydown", (e) => { if (e.key !== "Escape") return; closeTokMenu(); if (["link", "attach"].includes(S.pick?.zone)) { S.pick = null; map.classList.remove("picking"); } });
const SHEET_URL = "sheets/companion.html";   // sheet.html?char=<pc id> also works
let pcs = null;   // player characters from the main app (read only): [{ id, name }]
function loadPcs() {   // the pending read is shared; a failed or empty read is not kept, so the next call reads again
  return pcs ||= readAt("characters/pcs")
    .then((all) => { const list = Object.entries(all || {}).map(([id, c]) => ({ id, name: c?.name || c?.identity?.name || c?.basic?.name || "" })); if (!list.length) pcs = null; return list; })
    .catch((err) => { console.warn("Could not read PCs", err); pcs = null; return []; });
}
// ---- GeezSheets write-back: a PC token's HP and conditions live on their sheet (same fields the sheet writes) ----
async function pcIdFor(t) {
  if (!t || t.npc) return null;
  if (t.pc) return t.pc;
  const nm = String(t.label || "").toLowerCase();
  return nm ? (await loadPcs()).find((c) => c.name.toLowerCase() === nm)?.id || null : null;
}
async function mirrorConditions(tokenId, key, on) {
  if (!S.isGM) return;
  try {
    const pcId = await pcIdFor(S.tokens[tokenId]); if (!pcId) return;
    const label = CONDITIONS[key][0];
    await txnAt(`characters/pcs/${pcId}/combat/conditions`, (cur) => {
      const list = (Array.isArray(cur) ? cur : Object.values(cur || {})).filter((x) => String(x).toLowerCase() !== key);
      if (on) list.push(label);
      return list.length ? list : null;
    });
  } catch (err) { console.warn("Could not write conditions to the sheet", err); }
}
// Damage goes through the same action the companion uses: temp HP, death saves and the concentration check in one place.
async function changeSheetHp(pcId, amount, heal) {
  if (!heal) return damagePc(pcId, amount);
  await txnAt(`characters/pcs/${pcId}/combat`, (c) => {
    if (!c) return c;
    const hp = Math.min(Number(c.hp_max) || 1, (Number(c.hp_current) || 0) + amount);
    return { ...c, hp_current: hp, ...(hp > 0 ? { death_saves: { success: 0, fail: 0 } } : {}) };
  });
}
function hpNotSaved(err) {
  console.warn("HP not saved", err); const t = $("#toast");
  t.textContent = `HP not saved: ${err.message}`; t.style.display = "block"; setTimeout(() => (t.style.display = "none"), 5000);
}
const sheetWins = {};   // floating GeezSheets sheet per PC; the sheet page is live from Firebase itself
function openSheetWindow(pc) {
  let w = sheetWins[pc.id];
  if (!w) {
    w = sheetWins[pc.id] = floatWindow({ id: "sheet-" + pc.id, title: pc.name || "Sheet", x: 120, y: 90 });
    w.el.dataset.noscale = "1";   // the sheet is its own page: give it the room, don't magnify it
    if (!w.el.style.width) Object.assign(w.el.style, { width: "min(560px, 90vw)", height: "min(680px, 80vh)" });
    w.body.style.cssText = "padding:0;overflow:hidden";
    w.body.innerHTML = `<iframe src="${SHEET_URL}?char=${encodeURIComponent(pc.id)}" style="width:100%;height:100%;border:0" title="Character sheet"></iframe>`;
  }
  w.show();
}
document.addEventListener("turnchanged", drawTokens);
async function showTokenMenu(e, id) {
  closeTokMenu();
  const t = S.tokens[id]; if (!t || !visibleToPlayer(t, Object.values(S.map.fog || {}), S.isGM, S.currentVisible, S.map.exploredEnabled !== false)) return;
  const x = e.clientX, y = e.clientY;
  const menu = tokMenu = document.createElement("div"); menu.id = "tokmenu"; menu.dataset.tid = id;
  document.body.appendChild(menu);
  const place = () => { const r = menu.getBoundingClientRect(); menu.style.left = Math.max(4, Math.min(innerWidth - r.width - 4, x)) + "px"; menu.style.top = Math.max(4, Math.min(innerHeight - r.height - 4, y)) + "px"; };
  const built = buildTokenMenu(menu, id, closeTokMenu, () => tokMenu === menu);
  tidy(menu); place(); await built; if (tokMenu === menu) { tidy(menu); place(); }
}
// Fills a container with a token's info and controls. done() is called after a button action; alive() says whether the container is still showing.
async function buildTokenMenu(menu, id, done, alive) {
  const t = S.tokens[id]; if (!t) return;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const name = tokenName(id);
  menu.innerHTML = `<div><b>${esc(name)}</b></div><div>HP: ${t.hp != null ? `${t.hp} / ${t.max ?? t.hp}` : "—"}</div>`;
  if (S.isGM && !S.pcLive?.[S.tokPc?.[id]]?.hp_max) {   // GM: type or step a token's HP (a PC with a sheet keeps it there)
    const row = menu.children[1], box = (key, value, label) => `<input type="number" min="0" data-hp="${key}" value="${esc(value ?? "")}" placeholder="${key === "hp" ? "set" : "max"}" aria-label="${label}" style="width:3.5rem">`;
    row.innerHTML = `HP: ${box("hp", t.hp, "Current HP")} / ${box("max", t.max ?? t.hp, "Max HP")} <button data-d="-1">−</button> <button data-d="1">+</button>`;
    const save = (key, value) => {
      const k = S.tokens[id]; if (!k) return;
      const next = editHp(k, key, value); patch({ [`tokens/${id}/hp`]: next.hp, [`tokens/${id}/max`]: next.max });
      for (const input of row.querySelectorAll("[data-hp]")) input.value = next[input.dataset.hp] ?? "";
    };
    row.addEventListener("change", (ev) => { const key = ev.target.dataset.hp; if (key) save(key, ev.target.value); });
    row.addEventListener("click", (ev) => { const b = ev.target.closest("[data-d]"), k = S.tokens[id]; if (b && k?.hp != null) save("hp", Math.min(k.max ?? k.hp, k.hp + +b.dataset.d)); });
  }
  if (S.isGM) {
    const hb = document.createElement("button"); hb.textContent = t.hidden ? "Reveal to players" : "Hide from players";
    hb.addEventListener("click", () => { done(); put(`tokens/${id}/hidden`, t.hidden ? null : true); }); menu.append(hb);
  }
  if (S.isGM) {   // pins the token for its player (grappled, restrained...); the GM can still drag it
    const mb = document.createElement("button"); mb.textContent = t.frozen ? "Enable movement" : "Disable movement";
    mb.addEventListener("click", () => { done(); put(`tokens/${id}/frozen`, t.frozen ? null : true); }); menu.append(mb);
  }
  if (S.isGM) {   // hold a torch: lights the area around the token and clears fog as it moves
    const lb = document.createElement("button"); lb.textContent = t.torch ? "Light: put out torch" : "Light: hold torch";
    lb.addEventListener("click", () => { done(); put(`tokens/${id}/torch`, t.torch ? null : true); }); menu.append(lb);
  }
  if (S.isGM) {   // how big the token is on the table
    const row = document.createElement("label"); row.append("Size "); const pick = document.createElement("select");
    for (const [value, text] of [[0.5, "Tiny"], [0.75, "Small"], [1, "Medium"], [2, "Large"], [3, "Huge"], [4, "Gargantuan"]]) pick.add(new Option(text, value, false, value === (Number(t.size) || 1)));
    pick.addEventListener("change", () => put(`tokens/${id}/size`, pick.value === "1" ? null : Number(pick.value))); row.append(pick); menu.append(row);
  }
  if (S.isGM || (canMove(id) && !S.paused)) {   // an aura around the token, such as Spirit Guardians (15 ft)
    const row = document.createElement("label"); row.append("Aura "); const pick = document.createElement("select");
    for (const ft of [0, 5, 10, 15, 20, 30]) pick.add(new Option(ft ? `${ft} ft` : "None", ft, false, ft === (Number(t.ring) || 0)));
    pick.addEventListener("change", () => put(`tokens/${id}/ring`, Number(pick.value) || null)); row.append(pick); menu.append(row);
  }
  if (S.isGM) { const pb = document.createElement("button"); pb.textContent = "Picture…"; pb.addEventListener("click", () => { done(); openTokenPicker(id); }); menu.append(pb); }
  if (S.isGM) { const mb = document.createElement("button"); mb.textContent = "3D mini…"; mb.addEventListener("click", (ev) => { done(); miniMenu(ev, id); }); menu.append(mb); }
  if (S.isGM) {
    const ib = document.createElement("button"), inn = inInitiative(id); ib.textContent = inn ? "Remove from initiative" : "Add to initiative";
    ib.addEventListener("click", () => { done(); inn ? removeFromInitiative(id) : addToInitiative(id); }); menu.append(ib);
  }
  if (S.isGM) { const ab = document.createElement("button"); ab.textContent = "Attach to…"; ab.addEventListener("click", () => { done(); startAttach(id); }); menu.append(ab); }
  if (S.isGM && t.on) { const ab = document.createElement("button"); ab.textContent = "Detach"; ab.addEventListener("click", () => { done(); put(`tokens/${id}/on`, null); }); menu.append(ab); }
  if (S.isGM) { const cb = document.createElement("button"); cb.textContent = "Duplicate"; cb.addEventListener("click", () => { done(); duplicate("token", id); }); menu.append(cb); }
  if (S.isGM) { const db = document.createElement("button"); db.textContent = "Delete token"; db.addEventListener("click", () => { done(); if (inInitiative(id)) removeFromInitiative(id); put(`tokens/${id}`, null); }); menu.append(db); }
  if (S.isGM) {   // condition > pick: toggles a coloured ring around the token
    const d = document.createElement("details"); d.innerHTML = `<summary>Condition</summary>` + Object.entries(CONDITIONS).map(([k, [n, c]]) => `<label class="cond"><input type="checkbox" data-c="${k}" ${t.conditions?.[k] ? "checked" : ""}><i style="background:${c}"></i>${n}</label>`).join("");
    d.addEventListener("change", (ev) => { const k = ev.target.dataset.c; if (!k) return; put(`tokens/${id}/conditions/${k}`, ev.target.checked ? true : null); mirrorConditions(id, k, ev.target.checked); });
    menu.append(d);
  }
  if (S.isGM) {
    const d = document.createElement("details"); d.className = "effects-box";
    const choices = Object.entries(EFFECT_PRESETS).map(([k, e]) => `<option value="${k}">${e.name}</option>`).join("");
    d.innerHTML = `<summary>Effects${effectsOf(t).length ? ` (${effectsOf(t).length})` : ""}</summary><div class="effect-add"><select data-effect-preset>${choices}</select><input data-effect-rounds type="number" min="1" placeholder="rounds" title="Blank means until removed"><button data-effect-add type="button">Add</button></div><div class="effect-custom" hidden><input data-effect-name placeholder="Name"><input data-effect-ac type="number" placeholder="AC" title="AC bonus"><input data-effect-attack type="number" placeholder="Attack" title="Attack bonus"><input data-effect-save type="number" placeholder="Save" title="Save bonus"><input data-effect-resist placeholder="Resist types"><input data-effect-vuln placeholder="Vulnerable types"><input data-effect-immune placeholder="Immune types"><input data-effect-note placeholder="Note"></div><div class="effect-list"></div>`;
    const preset = d.querySelector("[data-effect-preset]"), custom = d.querySelector(".effect-custom");
    preset.addEventListener("change", () => { custom.hidden = preset.value !== "custom"; });
    const list = d.querySelector(".effect-list");
    for (const effect of effectsOf(t)) { const row = document.createElement("div"); row.className = "effect-row"; row.textContent = `${effect.name}${effect.rounds == null ? " · ∞" : ` · ${effectRemaining(effect, S.round || 1)} rounds`}`; const remove = document.createElement("button"); remove.type = "button"; remove.textContent = "×"; remove.title = "Remove effect"; remove.addEventListener("click", () => { put(`tokens/${id}/effects`, effectsOf(t).filter((x) => x.id !== effect.id)); done(); }); row.append(remove); list.append(row); }
    d.querySelector("[data-effect-add]").addEventListener("click", () => { const select = d.querySelector("[data-effect-preset]"), rounds = d.querySelector("[data-effect-rounds]").value, csv = (key) => d.querySelector(`[data-effect-${key}]`).value.split(",").map((x) => x.trim().toLowerCase()).filter(Boolean), customValue = select.value === "custom" ? { name: d.querySelector("[data-effect-name]").value || "Custom", ac: +d.querySelector("[data-effect-ac]").value || 0, attack: +d.querySelector("[data-effect-attack]").value || 0, save: +d.querySelector("[data-effect-save]").value || 0, damageResist: csv("resist"), damageVuln: csv("vuln"), damageImmune: csv("immune"), note: d.querySelector("[data-effect-note]").value } : {}; const effects = [...effectsOf(t), makeEffect(select.value, rounds === "" ? null : +rounds, S.round || 1, customValue)]; put(`tokens/${id}/effects`, effects); done(); });
    menu.append(d);
  }
  if (S.isGM) addFields(menu, settingsFor("token", id).fields);
  if (S.isGM || (canMove(id) && !S.paused)) {   // your own token: speech bubbles, and poses if it has a mini
    const d = document.createElement("details"); d.innerHTML = "<summary>Emote</summary>";
    const row = (list) => { const box = document.createElement("div"); box.className = "emotes"; for (const [text, what] of list) { const b = document.createElement("button"); b.textContent = text; b.addEventListener("click", () => { done(); const now = S.tokens[id]; if (!now) return; const sitting = restOf(S.acts?.[id], now) ? S.acts[id] : {}; sendAct(id, what.act ? { ...what, x: now.x, y: now.y } : { ...sitting, ...what }); }); box.append(b); } d.append(box); };
    row(SAYS.map((say) => [say, { say }]));
    if (t.mini) row([...(restOf(S.acts?.[id], t) ? [["Stand up", { act: "stand" }]] : []), ...EMOTES.map(([text, act]) => [text, { act }])]);
    menu.append(d);
  }
  if (S.isGM && t.model === "illithid_dragon") {
    const mb = document.createElement("button"); mb.textContent = "🧠 Mind blast";
    mb.addEventListener("click", () => { done(); sendAct(id, { act: "mind_blast" }); }); menu.append(mb);
  }
  if (S.isGM) {   // Attack > weapon / cantrip / spell, then aim on the map (attack.js)
    const ab = document.createElement("button"); ab.textContent = "⚔ Attack…";
    ab.addEventListener("click", async (ev) => { const opts = await attackOptions(t, await pcIdFor(t)); showAttackMenu(ev, id, opts); }); menu.append(ab);
  }
  if (S.isGM && t.npc) { const nb =document.createElement("button"); nb.textContent = "View stat block"; nb.addEventListener("click", () => openNpcWindow(id)); menu.append(nb); }
  const invBtn = (pcId) => { const b = document.createElement("button"); b.textContent = "Inventory"; b.addEventListener("click", (ev) => { openInventory({ tokenId: id, name, pcId, isGM: S.isGM, x: ev.clientX + 12, y: ev.clientY + 12 }); done(); }); menu.append(b); };
  if (t.npc) { if (S.isGM) invBtn(null); return; }
  const pc = t.pc ? { id: t.pc } : (await loadPcs()).find((c) => c.name.toLowerCase() === String(name).toLowerCase());
  if (pc) try {   // a PC's HP comes live from their sheet, not the token's copy
    const c = (await readAt(`characters/pcs/${pc.id}/combat`)) || {};
    if (c.hp_max && alive()) menu.children[1].textContent = `HP: ${c.hp_current ?? c.hp_max} / ${c.hp_max}${c.temp_hp ? ` (+${c.temp_hp} temp)` : ""}`;
  } catch (err) { console.warn("Could not read PC HP", err); }
  const viewSheet = () => { const a = document.createElement("button"); a.textContent = "View sheet"; a.addEventListener("click", () => { openSheetWindow(pc); done(); }); menu.append(a); };
  if (!S.isGM) { if (pc && alive()) viewSheet(); return; }   // players: the companion window; its inventory and equipment are inside it
  if (pc && S.isGM && alive()) {   // GM: damage / heal the real sheet, live
    const w = document.createElement("div"); w.innerHTML = `<input type="number" min="1" value="1" style="width:3.5rem"> <button data-h="dmg">Damage</button> <button data-h="heal">Heal</button>`;
    w.addEventListener("click", async (ev) => {
      const b = ev.target.closest("[data-h]"); if (!b) return; const amt = Math.floor(+w.querySelector("input").value);
      if (!(amt > 0)) return;
      try {
        await changeSheetHp(pc.id, amt, b.dataset.h === "heal");
        const c = await readAt(`characters/pcs/${pc.id}/combat`); if (c && alive()) menu.children[1].textContent = `HP: ${c.hp_current ?? c.hp_max} / ${c.hp_max}${c.temp_hp ? ` (+${c.temp_hp} temp)` : ""}`;
      } catch (err) { console.warn("HP not saved", err); if (alive()) menu.children[1].textContent = "HP not saved: " + err.message; }
    });
    menu.append(w);
  }
  if (pc && alive()) { const box = document.createElement("div"); menu.append(box); abilityButtons(box, pc.id, FUTURE_ABILITIES[pc.id]); }
  if (pc && alive()) invBtn(pc.id);
  if (pc && alive()) { const eb = document.createElement("button"); eb.textContent = "Equipment"; eb.addEventListener("click", (ev) => { openEquipment({ tokenId: id, name, pcId: pc.id, isGM: S.isGM, x: ev.clientX + 12, y: ev.clientY + 12 }); done(); }); menu.append(eb); }
  else if (!pc && S.isGM && alive()) invBtn(null);   // a token that is not a known PC keeps its own list
  if (pc && alive()) viewSheet();
}
// GM: switch a character's abilities on and off for the story (no use spent, no HP requirement), and unlock story abilities.
async function abilityButtons(box, pcId, story) {
  const path = `characters/pcs/${pcId}`;
  const show = (pc) => {
    const button = (text, change) => { const b = document.createElement("button"); b.textContent = text; b.addEventListener("click", async () => {
      b.disabled = true;
      try { const r = await txnAt(path, (now) => { if (!now) return; const next = structuredClone(now); change(next); return next; }); show(r.snapshot.val()); }
      catch (err) { console.warn("Ability not saved", err); b.textContent = err.message; }
    }); return b; };
    const buttons = effectDefinitions(pc || {}).filter((e) => e.mode === "activated" && !e.consume && !e.spentConsumable).map((e) => {
      const on = !!pc.activeEffects?.[e.id];
      return button(`${on ? "End" : "Activate"} ${e.label}`, (p) => changeEffects(p, { type: on ? "end" : "force", id: e.id }));
    });
    if (story) { const has = !!pc?.feats?.[story.key]; buttons.push(button(has ? `Lock ${story.value.label} again` : `Unlock ${story.value.label}`, (p) => setUnlocked(p, story, !has))); }
    box.replaceChildren(...buttons);
  };
  try { show(await readAt(path)); } catch (err) { console.warn("Could not read abilities", err); }
}
map.addEventListener("contextmenu", (e) => {
  const tokEl = e.target.closest(".token");
  if (tokEl) { e.preventDefault(); return showTokenMenu(e, tokEl.dataset.id); }
  closeTokMenu();
  const objEl = e.target.closest(".obj"), propEl = e.target.closest(".prop"), p = mapPoint(e);
  if (!S.isGM) return objEl ? interactMenu(e, objEl.dataset.id) : propEl && chestMenu(e, propEl.dataset.id);
  if (objEl) {
    const id = objEl.dataset.id, o = S.objects[id]; if (!o) return; e.preventDefault();
    return showActionMenu(e, o.label || o.kind, [...(o.kind === "door" ? [[o.state === "open" ? "Close" : "Open", () => put(`objects/${id}/state`, o.state === "open" ? "closed" : "open")], [o.locked ? "Unlock" : "Lock", () => put(`objects/${id}/locked`, o.locked ? null : true)]] : []), ...(o.kind !== "door" ? [["Logic", () => openLogic(id)]] : []), ...(o.kind === "door" ? [["Replace all like this...", () => openReplace({ category: "door", from: o.doorKind || (o.win ? "window" : "wood") })]] : o.kind === "light" ? [["Replace all like this...", () => openReplace({ category: "light", from: o.color })]] : []), [o.hidden ? "Reveal to players" : "Hide from players", () => put(`objects/${id}/hidden`, !o.hidden)], ["Duplicate", () => duplicate("object", id)], ["Delete", () => put(`objects/${id}`, null)]], settingsFor("object", id).fields, (m) => linkMenu(m, id));
  }
  if (propEl) {
    const id = propEl.dataset.id, a = S.map.props[id]; if (!a) return; e.preventDefault();
    return showActionMenu(e, a.item?.name || a.kind, [...chestItem(id, a), ["Replace all like this...", () => openReplace({ category: "prop", from: a.kind })], ...lightItem(id, a), ...fxItems(id, a), [a.hidden ? "Reveal to players" : "Hide from players", () => put(`map/props/${id}/hidden`, a.hidden ? null : true)], [a.locked ? "Unlock" : "Lock in place", () => put(`map/props/${id}/locked`, a.locked ? null : true)], ["Duplicate", () => duplicate("prop", id)], ["Delete", () => put(`map/props/${id}`, null)]], settingsFor("prop", id).fields);
  }
  const labelEl = e.target.closest(".map-label");
  if (labelEl) { const id = labelEl.dataset.id, a = S.map.labels?.[id]; if (!a) return; e.preventDefault(); return showActionMenu(e, a.text || "Label", [["Delete", () => put(`map/labels/${id}`, null)]], settingsFor("label", id).fields); }
  groundMenu(e, p);
});
function groundMenu(e, p) {
  const wl = wallAt(p);
  if (wl) { e.preventDefault(); return showActionMenu(e, "Wall", [["Replace all like this...", () => openReplace({ category: "wall", from: S.map.walls[wl]?.mat || "" })], wallItem(wl), ["Delete", () => put(`map/walls/${wl}`, null)]], settingsFor("wall", wl).fields); }
  const fg = fogAt(p);
  if (fg) { e.preventDefault(); const f = S.map.fog[fg]; return showActionMenu(e, "Fog", [[f.open ? "Re-fog room" : "Reveal room", () => put(`map/fog/${fg}/open`, !f.open)], ["Delete", () => put(`map/fog/${fg}`, null)]]); }
  const sh = shellAt(p);
  if (sh) { e.preventDefault(); return showActionMenu(e, "Shell", [["Delete", () => put(`map/shells/${sh}`, null)]], settingsFor("shell", sh).fields); }
  const r = roofAt(p);
  if (r) { e.preventDefault(); const rf = S.map.roofs[r]; return showActionMenu(e, "Roof", [["Replace all like this...", () => openReplace({ category: "roof", from: rf.mat || "" })], [rf.open ? "Drop roof" : "Lift roof", () => put(`map/roofs/${r}/open`, !rf.open)], ["Delete", () => put(`map/roofs/${r}`, null)]]); }
  const vid = !S.drawing && vehicleAt(S.map, p, S.level ?? S.map.level ?? 0, vehicleSolid);   // while making one, the menus are for its pieces
  if (vid) {
    e.preventDefault(); const v = S.map.vehicles[vid], lock = () => patch(Object.fromEntries(decks(S.map.vehicles, vid).map((k) => [`map/vehicles/${k}/locked`, v.locked ? null : true])));
    const turn = (d) => () => patch(turnVehicle(S, vid, turnOf(S.map.vehicles, vid) + d, vehicleSolid)), leadId = v.ship || vid, hull = S.map.vehicles[leadId]?.hull;
    return showActionMenu(e, v.name || "Vehicle", [["Keep building", () => makeShip(vid)], ...(v.drawn ? (S.v3d ? [["Snapshot to picture ship (replaces it)", () => snapshotShip(vid)]] : []) : [...(canTurn(S, vid) ? [["Turn right 15°", turn(15)], ["Turn left 15°", turn(-15)], ["Turn right 90°", turn(90)]] : []), [hull ? "Remove hull and mast" : "Add hull and mast", () => put(`map/vehicles/${leadId}/hull`, hull ? null : true)]]), ["Export ship (.geezship)", () => exportShip(vid)], [v.locked ? "Unlock (drag to move)" : "Lock in place", lock], ...(v.drawn ? [["Unlink (keeps the pieces)", () => patch(unlinkVehicle(S, vid))]] : []), ["Delete", () => patch(removeVehicle(S, vid))]]);
  }
  const im = imageAt(p);
  if (im) { e.preventDefault(); return showActionMenu(e, "Image", [["Delete", () => removeImage(im)]], imageFields(im).map((f) => ({ ...f, path: `map/images/${im}/${f.key}`, to: (v) => (f.key === "op" ? Math.max(0, Math.min(1, v)) : Math.max(f.key === "w" || f.key === "h" ? 1 : -99, v) * 40) }))); }
  const fl = floorAt(p);
  if (fl) { e.preventDefault(); showActionMenu(e, "Floor", [["Replace all like this...", () => openReplace({ category: "floor", from: S.map.floors[fl]?.mat || "" })], ["Place an item…", () => itemMenu(e, p)], ["Delete", () => put(`map/floors/${fl}`, null)]], settingsFor("floor", fl).fields); }
}
// Your saved Blockitems (blockitem.html), to lay on the table at p.
function itemMenu(e, p) {
  const at = cellOf(p), lay = (item) => put(`map/props/i${Date.now().toString(36)}`, { kind: "block_item", item, ...at, lv: S.level ?? S.map.level ?? 0 });
  showActionMenu(e, "Place an item", [...savedItems().map((i) => [i.name, () => lay(i)]), ["Open the item creator", () => window.open("blockitem.html", "_blank")]]);
}
// Token animations and attack effects everyone sees: acts/<token id> = the latest one.
const sendAct = (id, what) => rawPut(`acts/${id}`, { ...what, n: Date.now() + Math.random() }).catch((err) => console.warn("animation not shared", err));   // not part of undo
{
  let seen = null;   // what is there on opening is old news
  watch("acts", (v) => {
    const first = !seen; seen ||= new Map(); S.acts = v || {};   // resting poses are read from here
    for (const [id, a] of Object.entries(v || {})) { if (seen.get(id) === a?.n) continue; seen.set(id, a?.n); if (!first) S.v3d?.playAct(id, a); }
  });
  const tried = new Map();   // character -> attacks rolled to hit
  document.addEventListener("companionroll", async ({ detail: { character, name, label } }) => {
    if (!S.isGM) return;   // one screen translates the roll for everyone
    const id = Object.keys(S.tokens).find((k) => S.tokPc?.[k] === character || S.tokens[k].pc === character) || Object.keys(S.tokens).find((k) => isPcToken(S.tokens[k]) && String(S.tokens[k].label).toLowerCase() === String(name).toLowerCase());
    if (!id) return;
    if (!tried.has(character)) tried.set(character, new Set());
    const what = companionAct(label, await sheetOf(S.tokens[id], character), tried.get(character));
    if (what) setTimeout(() => sendAct(id, what), 2000);   // after the dice land
  });
}
// Attack picker: one row per weapon / cantrip / spell; picking one starts aiming on the map.
function showAttackMenu(e, id, opts) {
  const hooks = { act: sendAct, applyDamage: applyTokenDamage, applyHeal: applyTokenHeal, sheetFor: async (tid) => sheetOf(S.tokens[tid], await pcIdFor(S.tokens[tid])) };
  showActionMenu(e, `${S.tokens[id]?.label || id} attacks`, opts.map((o) => [`${o.group === "Weapons" ? "⚔" : "✦"} ${o.label}${o.group.startsWith("Level") ? ` (L${o.level})` : o.group === "Cantrips" ? " (cantrip)" : ""}${o.dmg ? ` · ${o.dmg}` : ""}`, () => beginAttack(id, o, hooks)]));
}
// Damage from an attack: an enemy token's own HP, or a PC's sheet (temp HP soaks it first).
async function applyTokenDamage(tid, amt, type = "") {
  const t = S.tokens[tid]; if (!t || !(amt > 0)) return;
  const sheetId = isPcToken(t) ? await pcIdFor(t) : null;
  const resist = resistedTypes(sheetId ? await readAt(`characters/pcs/${sheetId}`).catch(() => null) : null);
  const adjusted = damageAdjustment(resist.length ? [...effectsOf(t), { damageResist: resist }] : t, type, amt);
  amt = adjusted.amount;
  if (adjusted.reason !== "normal") { const toast = document.getElementById("toast"); if (toast) { toast.textContent = `${t.label || tid}: ${adjusted.reason} to ${type || "damage"}`; toast.style.display = "block"; setTimeout(() => (toast.style.display = "none"), 2500); } }
  if (!(amt > 0)) return;
  if (t.hp != null && !S.pcLive?.[S.tokPc?.[tid]]?.hp_max) return put(`tokens/${tid}/hp`, Math.max(0, t.hp - amt));
  const pcId = await pcIdFor(t); if (!pcId) return;
  try { await changeSheetHp(pcId, amt, false); } catch (err) { hpNotSaved(err); }
}
async function applyTokenHeal(tid, amt) {
  const t = S.tokens[tid]; if (!t || !(amt > 0)) return;
  if (t.hp != null && !S.pcLive?.[S.tokPc?.[tid]]?.hp_max) return put(`tokens/${tid}/hp`, Math.min(t.max ?? t.hp + amt, t.hp + amt));
  const pcId = await pcIdFor(t); if (!pcId) return;
  try { await changeSheetHp(pcId, amt, true); } catch (err) { hpNotSaved(err); }
}
// NPCs have no GeezSheets page, so their record (characters/npcs/<id>) is shown as a movable stat-block window.
const npcWins = {};
async function openNpcWindow(tid) {
  const t = S.tokens[tid]; if (!t) return;
  const w = npcWins[tid] ||= floatWindow({ id: "npc-" + tid, title: t.label || "NPC", x: 140, y: 100 });
  w.body.style.cssText = "width:min(380px,90vw);max-height:70vh;overflow:auto"; w.body.textContent = "Loading…"; w.show();
  const c = await sheetOf(t, null), esc = (v) => String(v ?? "").replace(/[&<>"]/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m]));
  if (!c) { w.body.textContent = "No stat block found for this token."; return; }
  const cb = c.combat || {}, st = c.stats || {}, sp = c.spellcasting;
  w.body.innerHTML = `<div style="line-height:1.45"><b style="font-size:1rem">${esc(c.name || t.label)}</b><div>${esc([c.size, c.species || c.race, c.class, c.level ? "Lv " + c.level : ""].filter(Boolean).join(" · "))}</div>
    <div>AC <b>${esc(cb.ac ?? "—")}</b> · HP <b>${esc(t.hp ?? cb.hp_max ?? "—")}${t.max ? " / " + esc(t.max) : ""}</b> · Speed ${esc(cb.speed ?? "—")}</div>
    <div>${Object.entries(st).map(([k, v]) => `${esc(k.toUpperCase())} <b>${esc(v)}</b>`).join(" · ")}</div>
    ${(c.attacks || []).length ? `<hr><b>Attacks</b>` + c.attacks.map((a) => `<div>${esc(a.name)} ${esc(a.to_hit ?? a.attack_bonus ?? "")} · ${esc(a.damage || a.damage_dice || "")} ${esc(a.damage_type || "")}</div>`).join("") : ""}
    ${sp?.spells?.length ? `<hr><b>Spells</b><div>${sp.spells.map((x) => esc(x.name)).join(", ")}</div>` : ""}</div>`;
}
// ---- connections: right-click a lever, button, plate or tripwire > Connect > click a target > pick what it does ----
const DOES = { light: "Toggle light", vis: "Toggle visibility", lock: "Toggle lock", open: "Toggle open", activate: "Toggle activate" };
const glows = (prop) => !!propParts(prop.kind)?.some((p) => p.glow);
const lightItem = (id, p) => (glows(p) ? [[p.off ? "Turn light on" : "Turn light off", () => put(`map/props/${id}/off`, !p.off)]] : []);
const FX = { glow: "glow", ablaze: "fire", fairy: "fairy particles" };
const fxItems = (id, p) => Object.entries(FX).map(([k, name]) => [`${p.fx?.[k] ? "Remove" : "Add"} ${name}`, () => put(`map/props/${id}/fx/${k}`, p.fx?.[k] ? null : true)]);
const wallItem = (id) => [S.map.walls[id]?.hidden ? "Show wall" : "Hide wall", () => put(`map/walls/${id}/hidden`, !S.map.walls[id]?.hidden)];
function linkTarget(id) {
  const o = S.objects[id]; if (o) return { o, type: "object", name: o.label || KINDS[o.kind]?.label || id };
  const p = S.map.props?.[id]; if (p) return { o: p, type: "prop", name: PROPS[p.kind] || p.kind, glows: glows(p) };
  const w = S.map.walls?.[id]; return w ? { o: w, type: "wall", name: `Wall at ${Math.round(w.x1 / 40)},${Math.round(w.y1 / 40)}` } : null;
}
function startConnect(id) {
  setTool(null); S.pick = { zone: "link", id }; map.classList.add("picking");   // building stops, so the click picks instead of placing
  toast("Click the object to connect (Esc cancels).");
}
function connectTo(e, tid) {
  const src = S.pick.id, t = tid !== src && linkTarget(tid);
  if (!t || !S.objects[src]) return;   // keep waiting for a click on an object, prop or wall
  S.pick = null; map.classList.remove("picking");
  showActionMenu(e, `${S.objects[src].label} → ${t.name}`, behaviorsFor(t.type, t.o, t.glows).map((does) => [DOES[does], () => patch({ [`objects/${src}/links/${tid}/${does}`]: true, [`objects/${src}/was`]: S.objects[src].state })]));
}
function linkMenu(menu, id) {
  const o = S.objects[id]; if (!SOURCES.includes(o?.kind)) return;
  const button = (label, fn, into = menu) => { const b = document.createElement("button"); b.textContent = label; b.addEventListener("click", () => { closeTokMenu(); fn(); }); into.append(b); };
  const section = (label, into) => { const d = document.createElement("details"), s = document.createElement("summary"); s.textContent = label; d.append(s); into.append(d); return d; };
  button("Connect", () => startConnect(id));
  const links = Object.entries(o.links || {}).map(([tid, does]) => [tid, does, linkTarget(tid)]).filter(([, , t]) => t);
  if (!links.length) return;
  button(links.length > 1 ? "Disconnect all" : "Disconnect", () => put(`objects/${id}/links`, null));
  const all = section("Connections", menu);
  for (const [tid, does, t] of links) {
    const one = section(t.name, all);
    for (const key of behaviorsFor(t.type, t.o, t.glows)) {
      const row = document.createElement("label"), box = Object.assign(document.createElement("input"), { type: "checkbox", checked: !!does[key] });
      box.addEventListener("change", () => put(`objects/${id}/links/${tid}/${key}`, box.checked));   // false is stored, so an unticked link stays listed
      row.append(box, ` ${DOES[key]}`); one.append(row);
    }
    button("Disconnect", () => put(`objects/${id}/links/${tid}`, null), one);
  }
}
function startAttach(id) {
  setTool(null); S.pick = { zone: "attach", id }; map.classList.add("picking");
  toast("Click the token, prop or mount to attach to (Esc cancels).");
}
// path: the token or prop clicked, if any; otherwise whatever mount is under p.
function attachTo(path, p) {
  const vid = !path && p && vehicleAt(S.map, p, S.level ?? S.map.level ?? 0, vehicleSolid);
  const on = (path || vid) && attachment(S, S.pick.id, path || `map/vehicles/${vid}`);
  if (!on || !S.tokens[S.pick.id]) return;   // keep waiting
  const id = S.pick.id; S.pick = null; map.classList.remove("picking");
  put(`tokens/${id}/on`, on); toast(`${tokenName(id)} attached.`);
}
// Generic right-click menu: items are [label, action]; stays open until you pick something or click away.
function showActionMenu(e, title, items, fields = [], extra) {
  closeTokMenu();
  const menu = tokMenu = document.createElement("div"); menu.id = "tokmenu";
  const b = document.createElement("b"); b.textContent = title; menu.append(b);
  extra?.(menu);
  for (const [label, fn] of items) { const btn = document.createElement("button"); btn.textContent = label; btn.addEventListener("click", () => { closeTokMenu(); fn(); }); menu.append(btn); }
  addFields(menu, fields);
  tidy(menu);
  menu.style.left = e.clientX + "px"; menu.style.top = e.clientY + "px"; document.body.appendChild(menu);
  const r = menu.getBoundingClientRect(); menu.style.left = Math.max(4, Math.min(innerWidth - r.width - 4, e.clientX)) + "px"; menu.style.top = Math.max(4, Math.min(innerHeight - r.height - 4, e.clientY)) + "px";
}
// A token's hero is edited in blockfolk.html, which posts it back here. Classic and Bricks draw the same `mini`.
const brickLook = () => document.documentElement.dataset.look === "brick";
function editHero(id) {
  const t = S.tokens[id], hero = t.mini && !t.mini.creature ? t.mini : { race: "Human", cls: "Fighter", name: String(t.label || "").slice(0, 40) };
  const code = btoa(unescape(encodeURIComponent(JSON.stringify(hero))));
  window.open(`blockfolk.html?${brickLook() ? "brick&" : ""}token=${encodeURIComponent(id)}#${code}`, "_blank");
}
// Monsters go the same way through blockcreature.html, kept in `mini`, so every page shows them.
function editMonster(id) {
  const t = S.tokens[id];
  const monster = t.mini?.creature ? { ...t.mini, size: (t.mini.size || 1) * (Number(t.size) || 1) } : { creature: "monster", name: String(t.label || "").slice(0, 40) };
  const code = btoa(unescape(encodeURIComponent(JSON.stringify(monster))));
  window.open(`blockcreature.html?brick&token=${encodeURIComponent(id)}#${code}`, "_blank");
}
addEventListener("message", (e) => {
  const { type, token, design } = e.data || {};
  if (e.origin !== location.origin || !["blockfolk", "blockcreature"].includes(type) || !S.isGM || !Object.hasOwn(S.tokens, token)) return;
  let hero; try { hero = cleanHero(design); } catch { return; }
  if ((type === "blockcreature") !== (hero.creature === "monster")) return;
  const { size, mini } = hero.creature ? fitToToken(hero) : { mini: hero };
  patch({ ...(size !== undefined && { [`tokens/${token}/size`]: size }), [`tokens/${token}/mini`]: mini, [`tokens/${token}/model`]: null });
  e.source?.postMessage({ type: `${type}-ok` }, location.origin);
});
// Optional 3D figure for a token (blockfolk.html), from this browser's saved party or a pasted code. The picture stays.
function miniMenu(e, id) {
  const saved = (key) => { try { const list = JSON.parse(localStorage.getItem(key)); return Array.isArray(list) ? list : []; } catch { return []; } };
  const use = (code) => {
    try {
      const hero = cleanHero(code);
      put(`tokens/${id}/model`, null);
      if (!hero.creature) return put(`tokens/${id}/mini`, hero);
      const { size, mini } = fitToToken(hero);
      put(`tokens/${id}/size`, size); put(`tokens/${id}/mini`, mini);
    } catch (err) { toast(err.message); }
  };
  showActionMenu(e, "3D mini", [
    ["Edit in Blockfolk", () => editHero(id)],
    ...[...saved("blockfolk-party"), ...library.characters].map((h) => [`${h?.name || "Unnamed"} (${h?.race} ${h?.cls})`, () => use(h)]),
    ...[...saved("blockcreature-saved"), ...library.monsters].map((m) => [`${m?.name || "Unnamed"} (monster)`, () => use(m)]),
    ["Paste mini code…", () => { const text = prompt("Paste a hero or monster code (Copy code in a creator)"); if (!text) return; let code; try { code = JSON.parse(text); } catch { return toast("That is not a mini code."); } use(code); }],
    brickLook() ? ["Edit in monster creator", () => editMonster(id)] : ["Open the monster creator", () => window.open("blockcreature.html", "_blank")],
    ...(S.tokens[id]?.mini ? savedItems().map((i) => [`Hold ${i.name}`, () => put(`tokens/${id}/held`, i)]) : []),
    ...(S.tokens[id]?.held ? [[`Put away ${S.tokens[id].held.name || "item"}`, () => put(`tokens/${id}/held`, null)]] : []),
    ["Squishy (glowing octopus)", () => use({ creature: "octopus" })],
    ["Illithid dragon", () => patch({ [`tokens/${id}/model`]: "illithid_dragon", [`tokens/${id}/size`]: 3, [`tokens/${id}/mini`]: null })],
    ...(S.tokens[id]?.model ? [["Remove dragon (use picture)", () => put(`tokens/${id}/model`, null)]] : []),
    ...(S.tokens[id]?.mini ? [["Remove mini (use picture)", () => put(`tokens/${id}/mini`, null)]] : []),
  ]);
}
// Settings rows: each change is written straight to the database.
function addFields(menu, fields) {
  for (const f of fields) {
    const row = document.createElement("label"), esc = (v) => String(v).replace(/"/g, "&quot;");
    row.append(f.label + " ");
    row.insertAdjacentHTML("beforeend", f.opts ? `<select>${f.opts.map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(f.value) ? "selected" : ""}>${l}</option>`).join("")}</select>`
      : f.type === "check" ? `<input type="checkbox" ${f.value ? "checked" : ""}>`
      : `<input type="${f.type || "text"}" value="${esc(f.value)}" ${f.min != null ? `min="${f.min}"` : ""} ${f.max != null ? `max="${f.max}"` : ""} ${f.step != null ? `step="${f.step}"` : ""} ${f.type === "number" ? 'style="width:4rem"' : ""}>${f.type === "range" ? `<output data-range-output>${esc(f.value)}</output>` : ""}`);
    row.lastElementChild.addEventListener("change", (ev) => {
      const t = ev.target, v = t.type === "checkbox" ? t.checked : t.type === "number" ? +t.value : t.value;
      put(f.path, f.to ? f.to(v) : v === "" || v === false ? null : v);
    });
    if (f.type === "range") row.lastElementChild.previousElementSibling.addEventListener("input", (ev) => { row.querySelector("[data-range-output]").value = ev.target.value; });
    menu.append(row);
  }
}
map.addEventListener("pointerup", release); map.addEventListener("pointercancel", release);

// The 3D table: three.js loads once.
const myTokenId = () => Object.keys(S.tokens).find((id) => isPcToken(S.tokens[id]) && canMove(id)) || null;   // players: their own token; GM: the first PC token
let opening = null;
// ?look=pixel draws the table with GeezCreateAPI instead, where that folder is served too (not on the public site); see pixelview.js
const loadView = () => new URLSearchParams(location.search).get("look") === "pixel" ? import("./pixelview.js").catch((err) => { console.warn("Pixel look", err.message); return import("./view3d.js"); }) : import("./view3d.js");
const open3d = () => (opening ||= loadView().then((v3d) => {
  v3d.open(); S.v3d = v3d; v3d.setControls(true);   // the bar tools (fit, ruler, ping) reach the scene through S.v3d
  document.dispatchEvent(new Event("view3dchange"));
}).catch((err) => { opening = null; console.error(err); toast("The 3D table did not load. Check your connection and reload."); }));
if (!S.isGM) {   // players can look through their character's eyes: drag to look around, walk with WASD
  const eye = addBarButton({ quick: true, id: "fp", icon: "👁", label: "First person", title: "First person: drag to look around, WASD to walk", toggle: true, onClick: async (e, b) => {
    await open3d();
    S.v3d?.setFirstPerson(b.classList.contains("on") ? myTokenId() : null); S.firstPerson = !!S.v3d?.isFirstPerson();
    document.dispatchEvent(new Event("view3dchange"));
    if (b.classList.contains("on") && !S.firstPerson) { b.classList.remove("on"); toast("There is no character of yours on the map to see from."); }
  } });
  document.addEventListener("topdownchange", () => { if (S.v3d?.isTopDown()) { S.firstPerson = false; eye.classList.remove("on"); } });
}
{
  const top = addBarButton({ quick: true, id: "top", icon: "⬒", label: "Top-down", title: "Look straight down", toggle: true, onClick: (e, b) => S.v3d?.setTopDown(b.classList.contains("on")) });
  document.addEventListener("topdownchange", () => top.classList.toggle("on", !!S.v3d?.isTopDown()));
}

// Drag a token or a prop in 3D: press on it, drag along the floor, release to snap to the cell (same rules as 2D).
{
  let drag = null;
  const pieceAt = (hit) => (hit?.type === "prop" ? (S.map.props?.[hit.id]?.locked ? null : S.map.props?.[hit.id]) : hit?.type === "object" && SOURCES.includes(S.objects[hit.id]?.kind) ? S.objects[hit.id] : null);
  document.addEventListener("pointerdown", (e) => {
    drag = null; S.moving = false;
    if (!S.v3d || S.firstPerson || (S.tool && S.tool !== "prop") || S.placing || S.puzzleMode || S.pick || e.button !== 0 || !S.isGM || !e.target.closest?.("#view3d") || S.v3d.controlsBlocked()) return;
    const token = !S.tool && S.v3d.pickToken(e.clientX, e.clientY), hit = token ? null : S.v3d.peekAt(e.clientX, e.clientY), from = pieceAt(hit);
    if (!token && !from) {   // nothing to pick up there, so perhaps the vehicle under it
      const g = !S.tool && S.v3d.groundAt(e.clientX, e.clientY), vid = g && movableAt(g); if (!vid) return;
      grabVehicle(vid, g); drag = { vehicle: true, x0: e.clientX, y0: e.clientY, moved: false }; S.v3d.setControls(false);
      return;
    }
    drag = { id: token || hit.id, piece: token ? null : hit.type, from, x0: e.clientX, y0: e.clientY, moved: false, cell: null };
    S.moving = !token;   // the Props tool must not place a second one under the drag
    S.v3d.setControls(false);   // keep the camera still while it moves
  }, true);
  document.addEventListener("pointermove", (e) => {
    if (!drag) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 6) return;
    const g = S.v3d?.groundAt(e.clientX, e.clientY); if (!g) return;
    drag.moved = true;
    if (drag.vehicle) return slideVehicle(g);
    drag.cell = cellOf(g);
    if (drag.piece) S.v3d.dragPiece(drag.piece, drag.id, drag.cell, drag.from);
    else { S.v3d.dragToken(drag.id, drag.cell); document.dispatchEvent(new CustomEvent("vtt-tokendrag", { detail: { id: drag.id, cell: drag.cell } })); }
  });
  const end = (e) => {
    if (!drag) return; const d = drag; drag = null;
    S.v3d?.setControls(true);
    if (d.vehicle) return dropVehicle();
    if (d.moved && d.cell) {
      const path = d.piece === "prop" ? `map/props/${d.id}` : d.piece ? `objects/${d.id}` : `tokens/${d.id}`;
      patch({ [`${path}/x`]: d.cell.x, [`${path}/y`]: d.cell.y, ...(d.piece === "object" ? { [`${path}/sx`]: d.cell.x, [`${path}/sy`]: d.cell.y } : {}) });
    } else if (d.piece && S.tool === "prop" && e.type === "pointerup") { const g = S.v3d?.groundAt(e.clientX, e.clientY); if (g) toolDown(e, g); }   // a plain click still places
    S.select3d && d.moved && (S.v3d.clearSelection?.());
  };
  document.addEventListener("pointerup", end, true);
  document.addEventListener("pointercancel", end, true);
}
// 3D: the GM's plain click works doors, switches and dials; right-click (without dragging) or the Select tool opens menus.
function open3dMenu(e, hit) {
  const { type, id } = hit;
  if (type === "token") return showTokenMenu(e, id);
  if (!S.isGM) return type === "object" ? interactMenu(e, id) : type === "prop" && chestMenu(e, id);
  if (type === "object") { const o = S.objects[id]; if (o) showActionMenu(e, o.label || o.kind, [...(o.kind === "door" ? [[o.state === "open" ? "Close" : "Open", () => put(`objects/${id}/state`, o.state === "open" ? "closed" : "open")], [o.locked ? "Unlock" : "Lock", () => put(`objects/${id}/locked`, o.locked ? null : true)]] : []), ...(o.kind !== "door" ? [["Logic", () => openLogic(id)]] : []), [o.hidden ? "Reveal to players" : "Hide from players", () => put(`objects/${id}/hidden`, !o.hidden)], ["Duplicate", () => duplicate("object", id)], ["Delete", () => put(`objects/${id}`, null)]], settingsFor("object", id).fields, (m) => linkMenu(m, id)); }
  else if (type === "prop") { const a = S.map.props[id]; if (a) showActionMenu(e, a.item?.name || a.kind, [...chestItem(id, a), ...lightItem(id, a), ...fxItems(id, a), [a.hidden ? "Reveal to players" : "Hide from players", () => put(`map/props/${id}/hidden`, a.hidden ? null : true)], [a.locked ? "Unlock" : "Lock in place", () => put(`map/props/${id}/locked`, a.locked ? null : true)], ["Duplicate", () => duplicate("prop", id)], ["Delete", () => put(`map/props/${id}`, null)]], settingsFor("prop", id).fields); }
  else if (type === "wall") showActionMenu(e, "Wall", [wallItem(id), ["Delete", () => put(`map/walls/${id}`, null)]], settingsFor("wall", id).fields);
}
const toast = (text) => { const t = $("#toast"); t.textContent = text; t.style.display = "block"; setTimeout(() => (t.style.display = "none"), 3000); };
const usable = (o) => ["switch", "button", "dial"].includes(o?.kind) || (o?.kind === "door" && !o.win && o.doorKind !== "window" && o.doorKind !== "secret");
function interactMenu(e, id) {   // players: right-click a lever, dial or door
  const o = S.objects[id]; if (!usable(o) || o.hidden) return;
  e.preventDefault(); showActionMenu(e, KINDS[o.kind].label, [["Interact", () => useObject(id)]]);
}
// Chests open like doors: anyone whose character can reach one. The GM fills it; players take from an open one.
const chestItem = (id, a) => (a.kind === "chest" ? [[a.open ? "Close" : "Open", () => useChest(id)], ...(S.isGM || a.open ? [[S.isGM ? "Contents…" : "Look inside", () => lookInside(id)]] : [])] : []);
const reaches = (a) => { const mine = S.tokens[myTokenId()]; return !!mine && canReach(mine, a); };
function lookInside(id) {
  const a = S.map.props?.[id]; if (!a) return;
  if (!S.isGM && !reaches(a)) return toast("You can't reach that from here.");
  openChest({ id, isGM: S.isGM, pcId: () => pcIdFor(S.tokens[myTokenId()]), blocked: () => {
    const now = S.map.props?.[id];
    return S.paused ? "The game is paused." : !now?.open || now.hidden ? "The chest is closed." : reaches(now) ? "" : "You can't reach that from here.";
  } });
}
function chestMenu(e, id) {
  const a = S.map.props?.[id]; if (a?.kind !== "chest" || a.hidden) return;
  e.preventDefault(); showActionMenu(e, "Chest", chestItem(id, a));
}
function useChest(id) {
  const a = S.map.props?.[id]; if (a?.kind !== "chest" || (!S.isGM && (S.paused || a.hidden))) return;
  if (!S.isGM && !reaches(a)) return toast("You can't reach that from here.");
  play("click"); return put(`map/props/${id}/open`, a.open ? null : true);
}
function useObject(id) {
  const o = S.objects[id]; if (!o || (!S.isGM && (S.paused || o.hidden))) return;
  if (!usable(o)) return;
  if (!S.isGM) { const mine = S.tokens[myTokenId()]; if (!mine || !canReach(mine, o)) return toast("You can't reach that from here."); }
  if (o.kind === "door") {
    if (o.locked && !S.isGM) return toast("The door is locked.");
    play("click"); return put(`objects/${id}/state`, o.state === "open" ? "closed" : "open");
  }
  if (o.kind === "switch") { play("click"); return put(`objects/${id}/state`, o.state === "on" ? "off" : "on"); }
  if (o.kind === "dial" || o.kind === "button") { play("click"); const st = statesOf(o); return put(`objects/${id}/state`, st[(st.indexOf(o.state) + 1) % st.length]); }
}
{
  let down = null;
  document.addEventListener("pointerdown", (e) => { down = S.v3d && e.target.closest?.("#view3d canvas") ? { x: e.clientX, y: e.clientY, button: e.button } : null; }, true);
  document.addEventListener("pointerup", (e) => {
    const d = down; down = null;
    if (!d || !S.v3d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 5 || S.v3d.controlsBlocked()) return;
    if (d.button === 0 && S.pick?.zone === "attach") { const hit = S.v3d.pickAt(e.clientX, e.clientY); return attachTo(hit?.type === "token" ? `tokens/${hit.id}` : hit?.type === "prop" ? `map/props/${hit.id}` : null, S.v3d.groundAt(e.clientX, e.clientY)); }
    if (d.button === 0 && S.pick?.zone === "link") return connectTo(e, S.v3d.peekAt(e.clientX, e.clientY)?.id);   // objects, props and walls
    if (d.button === 0 && (S.tool || S.placing)) return;   // building: that click drew something
    if (d.button === 0 && S.puzzleMode) {   // traps and triggers in the angled view: the same clicks the flat layer takes
      if (S.pick) { const p = S.v3d.groundAt(e.clientX, e.clientY); if (p) pickSpot(p); return; }
      const hit = S.v3d.pickAt(e.clientX, e.clientY); if (hit?.type === "object") toggleSelected(hit.id); return;
    }
    if (d.button === 0 && S.isGM && !S.select3d) { const hit = S.v3d.peekAt(e.clientX, e.clientY); if (hit?.type === "object") useObject(hit.id); return; }
    if (d.button !== 0 && d.button !== 2) return;
    closeTokMenu();
    const hit = S.v3d.pickAt(e.clientX, e.clientY);
    if (hit) return open3dMenu(e, hit);
    const p = S.v3d.groundAt(e.clientX, e.clientY);
    if (p && S.isGM && d.button === 2) groundMenu(e, p);
  }, true);
  document.addEventListener("contextmenu", (e) => e.preventDefault());   // no browser right-click menu anywhere on the table
}

// Build tools in the angled view: the left button draws on the floor under the pointer (top-down uses the flat layer).
{
  const floorUnder = (e) => S.isGM && !S.moving && (S.tool || S.placing) && S.v3d && !S.v3d.isTopDown() && e.target.closest?.("#view3d canvas") ? S.v3d.groundAt(e.clientX, e.clientY) : null;
  document.addEventListener("pointerdown", (e) => { const p = e.button === 0 && floorUnder(e); if (p) toolDown(e, p); });
  document.addEventListener("pointermove", (e) => { const p = floorUnder(e); if (p) toolMove(e, p); });
  document.addEventListener("pointerup", (e) => { if (e.button === 0 && floorUnder(e)) toolUp(); });
}

if (S.isGM) initLoot({ loadPcs });
initSelect();

// Who this player is: kept in the browser, so walking, floors and roll call follow that character.
const setMe = (v) => { me = v; try { localStorage.setItem("vtt-me", JSON.stringify(v)); } catch { /* fine */ } const l = document.querySelector("#bar-me .lbl"); if (l) l.textContent = v ? v.name.slice(0, 8) : "Me"; dispatchEvent(new Event("vtt-me-changed")); };

// Start in 3D, walking enabled. Players choose who they are; a link may name the character instead: ?char=<id>.
const want = new URLSearchParams(location.search).get("char");
const ask = () => initJoin({ loadPcs, setMe, getMe: () => me });
if (!S.isGM) { initBark(() => me); initBloodthirst(() => me); initDeathFlame(() => me); initCrystal(() => me); initWind(() => me); if (want) S.choosing = true; else ask(); }
initWalk({ myToken: () => (S.isGM ? null : myTokenId()) });
open3d().then(() => {
  if (S.isGM) return;
  followOwnFloor();
  if (want) loadPcs().then((list) => { const c = list.find((x) => x.id === want); if (!c) return ask(); S.choosing = false; setMe({ id: c.id, name: c.name }); });
});
