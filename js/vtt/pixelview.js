// The Pixel look: the table drawn by GeezCreateAPI, with the same functions as view3d.js. Ask for it with
// ?look=pixel on a server that also serves the GeezCreateAPI folder beside this one; it is not on the public site.
// shortcut: no vehicles, labels, damage or auras yet; add them before it replaces the other looks.
import * as THREE from "three";
import { S, mapSize } from "./state.js";
import { visibleToPlayer } from "./visibility.js";
import { isCurrentlyVisible } from "./explored-vtt.js";
import { conditionsOf, CONDITIONS } from "./conditions.js";
import { RESTS, restOf, conditionPose } from "../core/acts.js";

const CORE = new URL("../../../GeezCreateAPI/api/", import.meta.url);
const [{ createWorld, createFolk, createShroud, createWeather, drawOpenings, shape, skyAt, boxPart }, { SMOKE, sceneFromTable, fromScene, useAssets, ASSETS, swing, lampsOf, EDGE, TALL }] = await Promise.all(["draw.js", "world.js"].map((f) => import(new URL(f, CORE))));
useAssets(await (await fetch(new URL("editor.json", ASSETS))).json());

const U = 40, FAR = [4, 160], clamp = THREE.MathUtils.clamp;
const host = document.createElement("div"); host.id = "view3d"; host.hidden = true;
const canvas = document.createElement("canvas"), names = document.createElement("div"); names.style.cssText = "position:absolute;inset:0;overflow:hidden;pointer-events:none";
host.append(canvas, names); document.body.append(host);
document.documentElement.dataset.look = "pixel";
document.head.append(Object.assign(document.createElement("style"), { textContent: "#atmosphere-tint, #atmosphere-canvas { display: none; }" })); // time and weather are in the scene here
const flat = document.getElementById("map"), W = await createWorld({ canvas, scale: 2, shining: 14 }), folk = createFolk(W), { view, camera } = W; view.hole = false;
const shroud = createShroud(W), weather = createWeather(W.scene);
let sun, around; W.scene.traverse((o) => { if (o.isHemisphereLight) around = o; if (o.isDirectionalLight && !sun) sun = o; });
const FOV = camera.fov, cam = { x: 0, z: 0, yaw: 0, pitch: 0.75, far: 40 };

/* ---------------- table pixels <-> the world ---------------- */
const X = (x) => x / U - mapSize().x + EDGE, Z = (y) => y / U - mapSize().y + EDGE;
const px = (x) => (x - EDGE + mapSize().x) * U, py = (z) => (z - EDGE + mapSize().y) * U;
const nowLv = () => S.level ?? S.map.level ?? 0, floorY = () => Math.max(0, nowLv()) * TALL;

/* ---------------- the map ---------------- */
let sources = [], sky = {}, place = null, kept = [], doors = [], signature = "", pending = true, framed = "";
const canExist = (o) => S.isGM || !o.hidden, isSecret = (o) => o.kind === "door" && o.doorKind === "secret";
const LAYERS = ["size", "floors", "holes", "walls", "roofs", "props", "heights", "slopes"];
function refresh() {
  pending = false;
  const map = Object.fromEntries(LAYERS.map((k) => [k, S.map[k]])), still = Object.entries(S.objects).map(([id, { state, ...o }]) => [id, o, isSecret(o) && state]);
  const sig = JSON.stringify([nowLv(), S.atmosphere, map, still]);
  if (sig !== signature) { signature = sig; build(map); }
  for (const { list } of doors) for (const d of list) d.open = isOpenDoor(d.key.replace(/^openings:/, "").replace(/-?1$/, "")) ? 1 : 0;
  updateFog(); syncTokens();
  const size = `${mapSize().cols}x${mapSize().rows}`; if (framed !== size) { framed = size; fit(); }
}
const isOpenDoor = (id) => S.objects[id]?.state === "open";
function build(map) {
  for (const k of kept) k.remove(); kept = [];
  const things = Object.entries(S.objects).filter(([, o]) => canExist(o)), props = Object.fromEntries(Object.entries(map.props || {}).filter(([, p]) => canExist(p)));
  const walls = { ...map.walls }; for (const [id, o] of things) if (isSecret(o) && o.state !== "open") { const n = (Number(o.len) || 1) * U / 2, v = o.dir === "v"; walls["secret:" + id] = { x1: o.x - (v ? 0 : n), y1: o.y - (v ? n : 0), x2: o.x + (v ? 0 : n), y2: o.y + (v ? n : 0), mat: o.mat || "stone", lv: o.lv }; } // looks like wall
  const { scene } = sceneFromTable({ map: { ...map, walls, props }, objects: Object.fromEntries(things.filter(([, o]) => o.kind === "door" && !isSecret(o))) }), was = new Map(doors.flatMap((t) => t.list).map((d) => [d.key, d.now]));
  place = fromScene(scene, { level: nowLv() });
  if (place.under) for (const k of ["props", "windows", "bars", "doors", "slabs"]) place[k].push(...place.under[k]);
  const hour = Number(S.atmosphere?.time ?? 12), air = S.atmosphere || {}, wet = air.weather === "rain" ? 1 : 0, snow = air.weather === "snow" ? 1 : 0;
  const look = { hour, rain: wet, snow, overcast: wet * 0.8 + snow * 0.6, wind: air.wind ?? 0.4, smoke: 0.5, embers: 1 }; sky = Object.assign(skyAt(look), { look: place.inside ? { smoke: 0.5, embers: 1 } : look }); view.wind = place.inside ? 0 : look.wind;
  W.setLight(place.inside ? "dark" : sky.dark ? "night" : "day");
  if (place.inside) around.intensity = 1.9; else { sun.color.copy(sky.sun); sun.intensity = sky.sunPower; around.color.copy(sky.all); around.intensity = sky.allPower; }
  W.scene.background = place.inside ? new THREE.Color("#0d0c12") : sky.low;
  W.setMap(place.map);
  const by = new Map(); for (const p of place.props) by.set(p[0], [...(by.get(p[0]) || []), p]);
  for (const [kind, list] of by) {
    const { parts, min, max } = shape(kind);
    kept.push(W.things(parts, list.map(([, x, z, turn = 0, scale = 1, y = 0]) => ({ x, z, y, turn, scale }))));
    for (const [, x, z, turn = 0, scale = 1, y = 0, id, lv] of list) if (id) {
      const cx = (min.x + max.x) / 2 * scale, cz = (min.z + max.z) / 2 * scale, c = Math.cos(turn), s = Math.sin(turn);
      place.hits.push({ group: "objects", id, lv, x: x + cx * c + cz * s, z: z - cx * s + cz * c, turn, w: (max.x - min.x) * scale, d: (max.z - min.z) * scale, y0: y + min.y * scale, y1: y + max.y * scale });
    }
  }
  if (place.slabs) kept.push(W.slabs(place.slabs));
  // levers, buttons and props the core has no model for: a plain block, so nothing of the table goes missing for the GM
  const drawn = new Set(place.hits.map((h) => h.id)), blocks = [];
  const block = (type, id, o) => { if ((o.lv ?? 0) !== nowLv() || !Number.isFinite(o.x) || !Number.isFinite(o.y)) return; const x = X(o.x), z = Z(o.y), y = floorY(); blocks.push({ x, z, y, turn: 0, scale: 1 }); place.hits.push({ group: type, id: ":" + id, lv: nowLv(), x, z, turn: 0, w: 0.4, d: 0.4, y0: y, y1: y + 0.5 }); };
  for (const [id, o] of things) if (o.kind !== "door") block("object", id, o);
  for (const [id, o] of Object.entries(props)) if (!drawn.has("objects:" + id)) block("prop", id, o);
  if (blocks.length) kept.push(W.things([boxPart("#8a6a3a", 0.36, 0.42, 0.36), boxPart("#e0a84e", 0.4, 0.08, 0.4, 0, 0.42)], blocks));
  W.lamps = lampsOf(place, W, 1);
  sources = place.props.filter((p) => SMOKE[p[0]]).slice(0, 24).map(([k, x, z, turn = 0, scale = 1, y = 0]) => { const [up, front, smoke, sparks] = SMOKE[k]; return [x + Math.sin(turn) * front * scale, y + up * scale, z + Math.cos(turn) * front * scale, smoke, sparks]; });
  for (const d of place.doors) if (was.has(d.key)) swing(d, was.get(d.key));
  const openings = drawOpenings(W, place, sky.dark); doors = openings.doors; kept.push(...openings.drawn);
  drawGrid();
}

/* ---------------- fog of war ---------------- */
// Players: unseen is black, seen before is dim, in sight is clear. The GM sees what is covered a little darker. The same rules as view3d.js.
let fog = null;
const REMEMBERED = 165, inside = (f, x, y) => x >= f.x && x <= f.x + f.w && y >= f.y && y <= f.y + f.h;
function updateFog() {
  const { cols, rows, x: x0, y: y0 } = mapSize(), lv = nowLv(), memory = !S.isGM && S.map.exploredEnabled !== false, values = new Uint8Array(cols * rows), all = Object.values(S.map.floors || {});
  const shut = (n) => Object.values(S.map.fog || {}).filter((f) => (f.lv ?? 0) === n && !f.open), covers = shut(lv), covered = (list, x, y) => list.some((f) => inside(f, x * U + U / 2, y * U + U / 2));
  const below = lv > 0 && !S.isGM ? Array.from({ length: lv }, (_, i) => ({ lv: lv - 1 - i, shut: shut(lv - 1 - i), floors: all.filter((a) => (a.lv ?? 0) === lv - 1 - i) })) : [], mine = below.length ? all.filter((a) => (a.lv ?? 0) === lv) : [];
  const value = (x, y) => {
    const cell = `${x},${y}`, hidden = covered(covers, x, y); if (S.isGM) return hidden ? 140 : 255;
    const own = S.currentVisible?.has(cell) || !(memory || hidden) ? 255 : memory && S.exploredCells?.has(cell) ? REMEMBERED : 0;
    if (!own || !below.length || covered(mine, x, y)) return own;
    const under = below.find((b) => covered(b.floors, x, y)) || below.at(-1); return (memory ? S.exploredByLevel?.[under.lv]?.has(cell) : !covered(under.shut, x, y)) ? Math.min(own, REMEMBERED) : 0; // no floor here: you look down on one you may not know
  };
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) values[y * cols + x] = value(x0 + x, y0 + y);
  fog = S.isGM && !covers.length ? null : { x: EDGE, z: EDGE, w: cols, h: rows, values, beyond: S.isGM ? 1 : 0, sky: S.isGM || fp ? 1 : 0 }; if (fog) shroud.set(fog);
}
const known = (x, z) => S.isGM || !!fog?.values[(Math.floor(z) - EDGE) * fog.w + Math.floor(x) - EDGE];
const nearKnown = (h) => known(h.x, h.z) || [[0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6]].some(([a, b]) => known(h.x + a, h.z + b)); // a wall is known from either side

/* ---------------- tokens ---------------- */
const tokens = new Map(), SECS = { attack: 0.77, hurt: 0.5, jump: 0.9 }; // how long an act lasts; the others 2 s
const loader = new THREE.TextureLoader().setCrossOrigin("anonymous");
const free = (o) => { W.scene.remove(o); o.traverse((m) => { m.geometry?.dispose(); m.material?.map?.dispose(); m.material?.dispose(); }); };
function figure(t) {
  if (t.mini) try { const body = folk.person({ ...t.mini, ...(t.held && { held: t.held }) }); return { body, high: body.height, remove: () => body.remove(true) }; } catch (err) { console.warn("token mini", t.label, err.message); }
  const group = new THREE.Group(), base = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.4, 0.09, 16), new THREE.MeshLambertMaterial({ color: t.color || "#8a8f98", flatShading: true })); base.position.y = 0.045; base.castShadow = true;
  const face = new THREE.Sprite(new THREE.SpriteMaterial({ color: t.color || "#8a8f98" })); face.scale.setScalar(0.8); face.center.set(0.5, 0); face.position.y = 0.15; group.add(base, face); W.scene.add(group);
  if (t.img) loader.load(t.img, (map) => { map.colorSpace = THREE.SRGBColorSpace; face.material.map = map; face.material.color.set("#fff"); face.material.needsUpdate = true; }, undefined, () => {});
  return { group, high: 1, remove: () => free(group) };
}
const hpOf = (id, t) => { const s = S.pcLive?.[S.tokPc?.[id]]; return s?.hp_max ? { hp: s.hp_current ?? s.hp_max, max: s.hp_max } : t.hp != null && t.max ? { hp: t.hp, max: t.max } : null; };
function syncTokens() {
  const seen = new Set();
  for (const [id, t] of Object.entries(S.tokens)) {
    if (!Number.isFinite(t.x) || !Number.isFinite(t.y) || (t.lv ?? 0) !== nowLv()) continue;
    if (!S.isGM && id !== walkingId && (!visibleToPlayer(t, Object.values(S.map.fog || {}).filter((f) => (f.lv ?? 0) === nowLv()), false, S.currentVisible, S.map.exploredEnabled !== false) || (S.map.exploredEnabled !== false && !isCurrentlyVisible(t.x, t.y)))) continue;
    seen.add(id);
    const look = JSON.stringify([t.mini, t.held, t.img, t.color]); let e = tokens.get(id);
    if (!e || e.look !== look) { const old = e; old?.fig.remove(); e = { x: X(t.x), z: Z(t.y), face: 0, tag: old?.tag || names.appendChild(document.createElement("div")), ...old, look, fig: figure(t) }; tokens.set(id, e); }
    const hp = hpOf(id, t); if (e.hp > hp?.hp) playAct(id, { act: "hurt" }); e.hp = hp?.hp;
    const words = [t.label, ...conditionsOf(t).map((c) => CONDITIONS[c]?.[0])].filter(Boolean).join(" · ");
    e.tag.style.cssText = `position:absolute;left:0;top:0;padding:1px 5px;border-radius:4px;background:#0c0a0acc;color:#e6ebf1;font:11px system-ui;white-space:nowrap;opacity:${t.hidden ? 0.5 : 1};${S.turn === id ? "outline:1px solid #e0a84e;" : ""}`;
    e.tag.textContent = [words, hp && `${hp.hp}/${hp.max}`].filter(Boolean).join("  ");
  }
  for (const [id, e] of tokens) if (!seen.has(id)) { e.fig.remove(); e.tag.remove(); tokens.delete(id); }
}
let walkingId = null, followed = "";
function moveTokens(now, dt) {
  let moving = false;
  for (const [id, e] of tokens) {
    const t = S.tokens[id]; if (!t) continue;
    const to = e.drag || t, dx = X(to.x) - e.x, dz = Z(to.y) - e.z, gap = Math.hypot(dx, dz), size = Number(t.size) || 1;
    if (gap > 0.002) { const k = id === walkingId || e.drag || gap > 4 ? 1 : Math.min(1, dt * 12); e.x += dx * k; e.z += dz * k; if (gap > 0.02) { e.face = Math.atan2(dx, dz); e.walk = now + 200; } moving = true; }
    if (id === walkingId && !S.isGM && !fp && followed !== `${e.x},${e.z}`) { followed = `${e.x},${e.z}`; cam.x = e.x; cam.z = e.z; look(); }
    const c = conditionPose(conditionsOf(t)), walking = now < e.walk, over = e.act && now - e.since > (SECS[e.act] || 2) * 1000; if (over || walking) e.act = null;
    const clip = walking ? "walk" : c?.hold ? c.pose : e.act || c?.pose || restOf(S.acts?.[id], t) || "idle", y = floorY() + (e.fig.group ? W.heightAt(e.x, e.z) : 0);
    if (walking || e.act) moving = true;
    if (e.fig.body) { e.fig.body.show({ clip, t: e.act ? (now - e.since) / 1000 : c?.still ? 0.8 : now / 1000, face: !walking && t.face != null ? Math.PI / 2 - t.face * Math.PI / 180 : e.face, x: e.x, z: e.z, size, alpha: t.hidden ? 0.45 : 1 }); e.fig.body.group.position.y += y; }
    else { e.fig.group.position.set(e.x, y, e.z); e.fig.group.scale.setScalar(size); }
    e.top = (e.fig.group || e.fig.body.group).position.y + e.fig.high * size; (e.fig.group || e.fig.body.group).visible = fp?.id !== id;
  }
  return moving;
}
const tags = () => { for (const [id, e] of tokens) { const [x, y] = W.project(e.x, e.top + 0.12, e.z); e.tag.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`; e.tag.hidden = fp?.id === id || !e.tag.textContent || y > 9000; } };
export function dragToken(id, p) { const e = tokens.get(id); if (e) { e.drag = p; dirty = true; setTimeout(() => { if (e.drag === p) e.drag = null; }, 4000); } }
export function playAct(id, { act } = {}) { const e = tokens.get(id); if (!e || !act || act === "stand" || RESTS.includes(act)) return; Object.assign(e, { act, since: performance.now() }); }
export function playShot({ to, lv }) { if (lv === nowLv()) setTimeout(() => ping(to), 700); }

/* ---------------- camera ---------------- */
let topDown = false, tilt = 0.75, fp = null, blocked = false, dirty = true;
const frame = () => host.getBoundingClientRect();
function look() {
  dirty = true;
  if (fp) return;
  Object.assign(view, { yaw: topDown ? 0 : cam.yaw, pitch: topDown ? 1.5706 : cam.pitch, far: cam.far, reach: Math.max(15, cam.far * 0.8) });
  W.look(cam.x, cam.z, floorY() + (topDown || nowLv() > 0 ? 0 : W.heightAt(cam.x, cam.z)) - 0.5); // aim() looks half a square above it
}
const perPixel = () => 2 * cam.far * Math.tan(FOV * Math.PI / 360) / (host.clientHeight || 1);
export function fit() {
  const lead = !S.isGM && tokens.get(walkingId); if (lead) { cam.x = lead.x; cam.z = lead.z; cam.far = 30; return look(); }
  const { cols, rows } = mapSize(), half = Math.tan(FOV * Math.PI / 360) * 2; cam.x = EDGE + cols / 2; cam.z = EDGE + rows / 2; cam.far = clamp(Math.max(rows * (topDown ? 1.12 : 0.95), cols * 1.1 / Math.max(0.4, camera.aspect)) / half, ...FAR); look();
}
export function zoom(f, clientX, clientY) { const at = clientX != null && groundAt(clientX, clientY), k = clamp(cam.far * clamp(f, 0.3, 3), ...FAR) / cam.far; cam.far *= k; if (at) { cam.x += (X(at.x) - cam.x) * (1 - k); cam.z += (Z(at.y) - cam.z) * (1 - k); } look(); }
export function pan(dx, dy) { const k = perPixel(), [x, z] = W.turned(-dx * k, -dy * k / Math.max(0.4, Math.sin(view.pitch))); cam.x += x; cam.z += z; look(); }
export const isTopDown = () => topDown, isFirstPerson = () => !!fp, controlsBlocked = () => blocked;
export function setControls(on) { blocked = !on; }
export function setWalker(id) { if (walkingId !== id) { walkingId = id; framed = ""; pending = true; } } // whose token this screen walks: a player's view follows it
export function setTopDown(on) { if (on === topDown) return; if (on) setFirstPerson(null); topDown = on; clearSelection(); document.body.classList.toggle("topdown", on); look(); document.dispatchEvent(new Event("topdownchange")); }
export function heading() { return facing() || { x: -Math.sin(view.yaw), y: -Math.cos(view.yaw) }; }
export const facing = () => (fp ? { x: -Math.sin(fp.yaw), y: -Math.cos(fp.yaw) } : null);
export function turn(rad) { if (fp) { fp.yaw += rad; dirty = true; } }
export function setFirstPerson(id) {
  if (id && tokens.has(id)) { setTopDown(false); fp = { id, yaw: Math.PI, pitch: -0.05 }; Object.assign(camera, { fov: 75, near: 0.05 }); }
  else { if (!fp) return; fp = null; Object.assign(camera, { fov: FOV, near: 1 }); }
  camera.updateProjectionMatrix(); shroud.sky = S.isGM || fp ? 1 : 0; look();
}
function eyes() {
  const e = tokens.get(fp.id); if (!e) return setFirstPerson(null);
  Object.assign(view, { x: e.x, z: e.z, y: floorY(), reach: 15 }); camera.position.set(e.x, floorY() + W.heightAt(e.x, e.z) + Math.max(0.5, e.fig.high * 0.92), e.z); camera.rotation.set(fp.pitch, fp.yaw, 0, "YXZ"); camera.updateMatrixWorld();
}
canvas.addEventListener("contextmenu", (e) => e.preventDefault());
canvas.addEventListener("pointerdown", (e) => canvas.setPointerCapture(e.pointerId));
canvas.addEventListener("pointermove", (e) => {
  if (!e.buttons || (blocked && e.buttons & 1)) return;
  if (fp) { fp.yaw -= e.movementX * 0.005; fp.pitch = clamp(fp.pitch - e.movementY * 0.004, -1.5, 1.5); dirty = true; }
  else if (e.buttons & 2) { if (!topDown) { cam.yaw -= e.movementX * 0.006; cam.pitch = clamp(cam.pitch + e.movementY * 0.004, 0.15, 1.5); look(); } }
  else if (e.buttons & 4 || !(S.isGM && (S.tool || S.placing))) pan(e.movementX, e.movementY);
});
canvas.addEventListener("wheel", (e) => { e.preventDefault(); if (!fp) zoom(e.deltaY > 0 ? 1.12 : 1 / 1.12, e.clientX, e.clientY); }, { passive: false });
function resize() { const r = frame(); if (r.width) { W.fit(r.width, r.height); if (fp) { camera.fov = 75; camera.updateProjectionMatrix(); } look(); } }
new ResizeObserver(resize).observe(host);

/* ---------------- the pointer ---------------- */
const ray = new THREE.Raycaster(), floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3(), local = new THREE.Ray(), box = new THREE.Box3();
function aim(clientX, clientY) { const r = canvas.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((clientX - r.left) / r.width * 2 - 1, 1 - (clientY - r.top) / r.height * 2), camera); return ray.ray; }
export function groundAt(clientX, clientY) {
  const r = aim(clientX, clientY); if (place?.map.land && nowLv() <= 0 && !topDown) { const p = W.hillAt(r); return p && { x: px(p[0]), y: py(p[1]) }; }
  floor.constant = -floorY(); return r.intersectPlane(floor, hit) ? { x: px(hit.x), y: py(hit.z) } : null;
}
export function screenAt(mx, my) { const r = canvas.getBoundingClientRect(), x = X(mx), z = Z(my), [a, b] = W.project(x, floorY() + (topDown || nowLv() > 0 ? 0 : W.heightAt(x, z)), z); return { x: r.left + a, y: r.top + b }; }
function nearest(list) { // the first box the pointer meets
  let best = null, near = Infinity;
  for (const h of list) {
    const c = Math.cos(h.turn), s = Math.sin(h.turn), spin = (v, x, z) => { v.x = x * c - z * s; v.z = x * s + z * c; }, r = ray.ray; local.copy(r); spin(local.origin, r.origin.x - h.x, r.origin.z - h.z); spin(local.direction, r.direction.x, r.direction.z);
    box.min.set(-h.w / 2 - 0.04, h.y0, -h.d / 2 - 0.04); box.max.set(h.w / 2 + 0.04, h.y1 + 0.04, h.d / 2 + 0.04); if (!local.intersectBox(box, hit)) continue;
    const d = hit.distanceTo(local.origin) - (h.group === "openings" ? 0.3 : 0); if (d < near) { near = d; best = { h, d }; } // a door wins from the wall it is in
  }
  return best;
}
const TYPE = { objects: "prop", openings: "object", walls: "wall" };
function find(clientX, clientY, only) {
  aim(clientX, clientY);
  const who = nearest([...tokens].map(([id, e]) => { const s = Number(S.tokens[id]?.size) || 1; return { id, x: e.x, z: e.z, turn: 0, w: 0.7 * s, d: 0.7 * s, y0: floorY(), y1: e.top }; }));
  if (who || only) return who && { pick: { type: "token", id: who.h.id }, h: who.h };
  const at = nearest((place?.hits || []).filter((h) => h.lv === nowLv() && h.group !== "roofs" && (S.isGM || (h.group === "walls" ? true : h.group === "openings" ? nearKnown(h) : known(h.x, h.z))))); if (!at) return null;
  const { h } = at, id = h.id.slice(h.id.indexOf(":") + 1); if (id.startsWith("secret:")) return S.isGM ? { pick: { type: "object", id: id.slice(7) }, h, point: ray.ray.at(at.d, new THREE.Vector3()) } : null; // only the GM knows it is a door
  return { pick: { type: h.id.startsWith("doorwall:") ? "object" : TYPE[h.group] || h.group, id }, h, point: ray.ray.at(at.d, new THREE.Vector3()) };
}
export const pickToken = (x, y) => find(x, y, true)?.pick.id ?? null, peekAt = (x, y) => find(x, y)?.pick ?? null;
export function pickAt(x, y) { clearSelection(); const f = find(x, y); if (f) { const n = 24, r = 0.55; ringed = lines(Array.from({ length: n + 1 }, (_, i) => [f.h.x + Math.cos(i / n * 6.2832) * r, f.h.z + Math.sin(i / n * 6.2832) * r])); } return f?.pick ?? null; }
export function spotAt(x, y) { // where a blast would land
  const f = find(x, y), p = groundAt(x, y), tree = f?.pick.type === "prop" && S.map.props?.[f.pick.id];
  if (f?.pick.type === "wall" || S.objects[f?.pick.id]?.kind === "door") return { x: px(f.point.x), y: py(f.point.z), wall: true };
  return tree ? { x: tree.x, y: tree.y, wall: true } : p && { ...p, wall: false };
}

/* ---------------- marks on the floor ---------------- */
let ringed = null, ghost = null, rule = null, grid = null, gridOn = false;
function lines(points, { pairs = false, color = "#ffd56a", over = true, opacity = 1 } = {}) { // points: [x, z] in the world
  const g = new THREE.BufferGeometry().setFromPoints(points.map(([x, z]) => new THREE.Vector3(x, floorY() + (nowLv() > 0 ? 0 : W.heightAt(x, z)) + 0.06, z)));
  const o = new (pairs ? THREE.LineSegments : THREE.Line)(g, new THREE.LineBasicMaterial({ color, depthTest: !over, transparent: true, opacity })); o.renderOrder = 10; W.scene.add(o); dirty = true; return o;
}
const wipe = (o) => { if (o) { free(o); dirty = true; } return null; };
export function clearSelection() { ringed = wipe(ringed); }
export function preview(segs) { ghost = wipe(ghost); if (segs.length) ghost = lines(segs.flatMap(([a, b, c, d]) => [[X(a), Z(b)], [X(c), Z(d)]]), { pairs: true }); }
export function ruler(a, b) { rule = wipe(rule); if (a && b) rule = lines([[X(a.x), Z(a.y)], [X(b.x), Z(b.y)]]); }
export function area(pts) { let o = lines([...pts, pts[0]].map(([x, y]) => [X(x), Z(y)])); return () => { o = wipe(o); }; }
export function ping(p) { let n = 0; const tick = () => { o = wipe(o); if (n++ < 12) { const r = 0.2 + n * 0.08; o = lines(Array.from({ length: 25 }, (_, i) => [X(p.x) + Math.cos(i / 24 * 6.2832) * r, Z(p.y) + Math.sin(i / 24 * 6.2832) * r])); setTimeout(tick, 100); } }; let o = null; tick(); }
export function setGrid(on) { gridOn = on; drawGrid(); }
function drawGrid() {
  grid = wipe(grid); if (!gridOn) return; const { cols, rows } = mapSize(), all = [];
  for (let x = 0; x <= cols; x++) for (let y = 0; y < rows; y++) all.push([EDGE + x, EDGE + y], [EDGE + x, EDGE + y + 1]);
  for (let y = 0; y <= rows; y++) for (let x = 0; x < cols; x++) all.push([EDGE + x, EDGE + y], [EDGE + x + 1, EDGE + y]);
  grid = lines(all, { pairs: true, color: "#000", over: false, opacity: 0.35 });
}
let moved = null; // the outline of a prop while it is dragged; the prop itself follows once it is saved
export function dragPiece(type, id, to) { moved = wipe(moved); if (type === "vehicle") return; const x = X(to.x), z = Z(to.y), r = 0.45; moved = lines([[x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r], [x - r, z - r]]); clearTimeout(dragPiece.off); dragPiece.off = setTimeout(() => { moved = wipe(moved); }, 1500); }
export function shipPicture() { throw Error("Ships can only be photographed in the Classic or Bricks look."); }

/* ---------------- the loop ---------------- */
const calm = matchMedia("(prefers-reduced-motion: reduce)");
let last = 0, drawn = 0, raf = 0, busyWas = false;
function syncFlat() { // the flat input layer lies exactly over the floor
  const busy = !!flat?.matches(".aiming"); if (busy && !busyWas) setTopDown(true); busyWas = busy; if (!topDown || !flat) return;
  const r = canvas.getBoundingClientRect(), a = groundAt(r.left, r.top), b = groundAt(r.right, r.bottom); if (!a || !b) return;
  flat.setAttribute("viewBox", [a.x, a.y, b.x - a.x, b.y - a.y].map((n) => n.toFixed(2)).join(" ")); Object.assign(flat.style, { left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px" });
}
function loop(now) {
  raf = requestAnimationFrame(loop); const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (pending) { refresh(); dirty = true; }
  let moving = false;
  for (const t of doors) t.list.forEach((d, i) => { if (d.now === d.open) return; swing(d, d.now + clamp(d.open - d.now, -dt * 1.8, dt * 1.8)); t.place(i); moving = true; });
  const idle = calm.matches ? Infinity : 32; if (!dirty && !moving && now - drawn < idle && ![...tokens.values()].some((e) => e.drag || e.act || now < e.walk)) return;
  moveTokens(now, Math.min(0.05, (now - drawn) / 1000)); if (fp) eyes(); syncFlat(); const t = calm.matches ? 0 : now / 1000; weather(t, sky.look, view, sources); const easing = fog ? shroud.render(t, now) : (W.render(t), false); tags(); drawn = now; dirty = easing;
}
export const isOpen = () => !host.hidden;
export function open() {
  host.hidden = false; resize(); pending = true; S.refresh3d = () => { pending = true; };
  if (flat) { document.body.append(flat); flat.setAttribute("preserveAspectRatio", "none"); }
  if (!raf) raf = requestAnimationFrame(loop);
}
