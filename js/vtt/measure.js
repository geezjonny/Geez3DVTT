import { watch, put, patch, now } from "../store.js";
import { playerKey } from "./explored-vtt.js";
import { $, S, cellOf } from "./state.js";
import { addBarButton } from "./ui.js";
import { shapeOf } from "./attack.js";

const NS = "http://www.w3.org/2000/svg";
let map, measure, rulerBtn, pingBtn, mode = null, start = null, line = null, dots = null, text = null;
let seenPings = null;   // ids already shown
let areaBtn, picker, shape = "sphere", drag = null, undraw = null;   // drag = the area marker being aimed
let stays = false, kept = {}, keptOff = [], keptList;   // areas left on the map (map/areas), such as Fog Cloud
const SHAPES = { sphere: "Circle", cone: "Cone", line: "Line", cube: "Square" };

function style() {
  if (document.getElementById("measure-style")) return;
  const s = document.createElement("style"); s.id = "measure-style";
  s.textContent = `
    #map.measuring { cursor: crosshair; }
    #measure .measure-line { stroke: var(--accent); stroke-width: 2; stroke-dasharray: 7 5; }
    #measure .measure-dot { fill: var(--accent); stroke: var(--ink); stroke-width: 1; }
    #measure .measure-label { fill: var(--paper); stroke: var(--panel); stroke-width: 5px; paint-order: stroke; font: 16px system-ui, sans-serif; text-anchor: middle; dominant-baseline: middle; }
    #measure .ping-ring { fill: none; stroke: var(--accent); stroke-width: 3; opacity: 0; transform-box: fill-box; transform-origin: center; animation: measure-ping 1.5s ease-out forwards; }
    #measure .ping-dot { fill: #fff; stroke: var(--line); stroke-width: 2; animation: measure-ping-dot 1.5s ease-out forwards; }
    #measure .area-shape { fill: var(--accent); fill-opacity: .25; stroke: var(--accent); stroke-width: 2; }
    #area-shapes { position: fixed; z-index: 60; left: 50%; top: 12px; transform: translateX(-50%); display: flex; gap: 6px; padding: 6px; }
    #area-shapes[hidden] { display: none; }
    #area-shapes button[aria-pressed="true"] { outline: 2px solid var(--accent); }
    #area-shapes span { display: flex; flex-wrap: wrap; gap: 6px; }
    #area-shapes span:empty { display: none; }
    @keyframes measure-ping { 0% { opacity: .95; transform: scale(.15); } 65% { opacity: .75; } 100% { opacity: 0; transform: scale(1); } }
    @keyframes measure-ping-dot { 0%, 65% { opacity: 1; } 100% { opacity: 0; } }
  `;
  document.head.append(s);
}

function svgEl(tag, attrs = {}) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
}

function point(e) {
  const p = map.createSVGPoint(); p.x = e.clientX; p.y = e.clientY;
  const ctm = map.getScreenCTM(); return ctm ? p.matrixTransform(ctm.inverse()) : { x: 0, y: 0 };
}

function handled(e) { e.preventDefault(); e.stopPropagation(); }

function setMode(next) {
  mode = mode === next ? null : next;
  start = null; endDrag();
  if (mode !== "ruler") clearRuler();
  areaBtn.classList.toggle("on", mode === "area"); picker.hidden = mode !== "area";
  rulerBtn.classList.toggle("on", mode === "ruler");
  pingBtn.classList.toggle("on", mode === "ping");
  map.classList.toggle("measuring", !!mode);
}

function clearRuler() {
  line?.remove(); dots?.remove(); text?.remove();
  line = dots = text = null;
}

function drawRuler(end) {
  const a = start, b = end;
  if (!line) {
    line = svgEl("line", { class: "measure-line" });
    dots = svgEl("g"); text = svgEl("text", { class: "measure-label" });
    dots.append(svgEl("circle", { class: "measure-dot", r: 4 }), svgEl("circle", { class: "measure-dot", r: 4 }));
    measure.append(line, dots, text);
  }
  line.setAttribute("x1", a.x); line.setAttribute("y1", a.y); line.setAttribute("x2", b.x); line.setAttribute("y2", b.y);
  const cs = dots.children; cs[0].setAttribute("cx", a.x); cs[0].setAttribute("cy", a.y); cs[1].setAttribute("cx", b.x); cs[1].setAttribute("cy", b.y);
  const ft = Math.round(Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y)) / 40 * 5);
  text.setAttribute("x", (a.x + b.x) / 2); text.setAttribute("y", (a.y + b.y) / 2 - 10); text.textContent = `${ft} ft`;
}

// An area marker is dragged out from a cell: the distance gives its size, the direction aims a cone or line.
function areaShape(m) {
  const cells = Math.max(1, Math.round(Math.max(Math.abs(m.x2 - m.x), Math.abs(m.y2 - m.y)) / 40));
  const a = { x: m.x, y: m.y }, size = m.shape === "cube" ? cells * 2 : cells;   // a square grows from its middle
  const s = shapeOf({ area: { type: m.shape, size } }, a, m.shape === "cone" || m.shape === "line" ? { x: m.x2, y: m.y2 } : a);
  const pts = s.kind === "circle" ? Array.from({ length: 48 }, (_, i) => [a.x + s.r * Math.cos(i * Math.PI / 24), a.y + s.r * Math.sin(i * Math.PI / 24)])
    : s.kind === "rect" ? [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [a.x + i * s.half, a.y + j * s.half]) : s.pts;
  return { pts, label: `${size * 5} ft ${SHAPES[m.shape].toLowerCase()}` };
}

function drawArea(m) {   // on both views; returns its own remover
  const { pts, label } = areaShape(m), g = svgEl("g"), t = svgEl("text", { class: "measure-label", x: m.x, y: m.y });
  t.textContent = label; g.append(svgEl("polygon", { class: "area-shape", points: pts.join(" ") }), t); measure.append(g);
  const off3 = S.v3d?.area(pts);
  return () => { g.remove(); off3?.(); };
}

function aimArea(p) { drag.x2 = p.x; drag.y2 = p.y; undraw?.(); undraw = drawArea(drag); }
function startArea(p) { const c = cellOf(p); drag = { x: c.x, y: c.y, shape }; aimArea(p); }
function endDrag() { undraw?.(); undraw = drag = null; }
function sendArea() {
  if (stays) put(`map/areas/${unique()}`, { ...drag, lv: S.level ?? 0 });
  else sendPing(drag);
  endDrag();
}

// The areas that stay, on the floor being looked at, each with a button in the Area bar to take it away.
function drawKept() {
  for (const off of keptOff) off();
  keptOff = []; keptList.replaceChildren();
  for (const [id, a] of Object.entries(kept)) {
    if (!SHAPES[a?.shape] || (a.lv ?? 0) !== (S.level ?? 0)) continue;
    keptOff.push(drawArea(a));
    const b = Object.assign(document.createElement("button"), { type: "button", textContent: `✕ ${areaShape(a).label}`, title: "Remove this area" });
    b.addEventListener("click", () => put(`map/areas/${id}`, null));
    keptList.append(b);
  }
}

function mapDown(e) {
  if (!mode) return;
  handled(e);
  const p = point(e);
  if (mode === "ping") return sendPing({ x: p.x, y: p.y });
  if (mode === "area") { startArea(p); return map.setPointerCapture?.(e.pointerId); }
  start = e.shiftKey ? p : cellOf(p); drawRuler(start); map.setPointerCapture?.(e.pointerId);
}

function mapMove(e) {
  if (!mode) return;
  handled(e);
  if (drag) aimArea(point(e));
  if (mode === "ruler" && start) drawRuler(e.shiftKey ? point(e) : cellOf(point(e)));
}

function mapUp(e) {
  if (!mode) return;
  handled(e);
  if (drag) return sendArea();
  if (mode !== "ruler" || !start) return;
  start = null; const old = [line, dots, text];
  setTimeout(() => old.forEach((el) => el?.remove()), 2000);
  line = dots = text = null;
}

// Everyone pings into a place of their own, so pings in the same instant all arrive; "last" is for pages not yet reloaded.
export function sendPing(p) {
  const ping = { ...p, id: unique(), by: "player", ts: now() };
  return patch({ "pings/last": ping, [`pings/${S.isGM ? "gm" : playerKey()}`]: ping });
}
function unique() { return globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`; }

function showPing(p) {
  const g = svgEl("g");
  g.append(svgEl("circle", { class: "ping-ring", cx: p.x, cy: p.y, r: 32 }), svgEl("circle", { class: "ping-dot", cx: p.x, cy: p.y, r: 5 }));
  measure.append(g); setTimeout(() => g.remove(), 1600);
}

export function initMeasure() {
  map = $("#map"); if (!map) return;
  style(); measure = $("#measure") || svgEl("g", { id: "measure" });
  if (!measure.parentNode) map.append(measure); measure.setAttribute("pointer-events", "none");
  rulerBtn = addBarButton({ quick: true, id: "ruler", icon: "📏", label: "Ruler", toggle: true, onClick: () => setMode("ruler") });
  pingBtn = addBarButton({ quick: true, id: "ping", icon: "📍", label: "Ping", toggle: true, onClick: () => setMode("ping") });
  areaBtn = addBarButton({ quick: true, id: "area", icon: "📐", label: "Area", title: "Area: drag out a circle, cone, line or square for everyone; Stays leaves it on the map", toggle: true, onClick: () => setMode("area") });
  picker = Object.assign(document.createElement("div"), { id: "area-shapes", hidden: true });
  for (const [key, name] of Object.entries(SHAPES)) {
    const b = Object.assign(document.createElement("button"), { type: "button", textContent: name });
    b.setAttribute("aria-pressed", key === shape);
    b.addEventListener("click", () => { shape = key; for (const o of picker.querySelectorAll("[data-shape]")) o.setAttribute("aria-pressed", o === b); });
    b.dataset.shape = key; picker.append(b);
  }
  const stay = Object.assign(document.createElement("button"), { type: "button", textContent: "Stays", title: "Leave the area on the map until it is removed" });
  stay.setAttribute("aria-pressed", false);
  stay.addEventListener("click", () => { stays = !stays; stay.setAttribute("aria-pressed", stays); });
  keptList = document.createElement("span"); picker.append(stay, keptList);
  document.body.append(picker);
  map.addEventListener("pointerdown", mapDown, { capture: true }); map.addEventListener("pointermove", mapMove, { capture: true }); map.addEventListener("pointerup", mapUp, { capture: true });
  addEventListener("keydown", (e) => { if (e.key === "Escape" && mode) { e.preventDefault(); setMode(null); } });
  // Same tools on the 3D view: pick floor points by raycast. Orbit controls are paused while a tool is on.
  let s3 = null;
  const in3d = (e) => S.v3d && e.target.closest?.("#view3d");
  const p3 = (e, snap) => { const p = S.v3d.groundAt(e.clientX, e.clientY); return p && !snap ? p : p && cellOf(p); };
  document.addEventListener("pointerdown", (e) => {
    if (!mode || !in3d(e) || e.button) return; handled(e);
    const p = p3(e, e.shiftKey); if (!p) return;
    if (mode === "ping") { sendPing({ x: p.x, y: p.y }); return; }
    if (mode === "area") { startArea(S.v3d.groundAt(e.clientX, e.clientY)); return sizeTip(); }
    s3 = p; S.v3d.ruler(p, p); label3(p, p);
  }, true);
  document.addEventListener("pointermove", (e) => { if (!drag || !in3d(e)) return; handled(e); const p = S.v3d.groundAt(e.clientX, e.clientY); if (p) { aimArea(p); sizeTip(); } }, true);
  document.addEventListener("pointerup", (e) => { if (!drag || !in3d(e)) return; handled(e); sendArea(); tip3.hidden = true; }, true);
  document.addEventListener("pointermove", (e) => { if (!s3 || !in3d(e)) return; handled(e); const p = p3(e, e.shiftKey); if (p) { S.v3d.ruler(s3, p); label3(s3, p); } }, true);
  document.addEventListener("pointerup", (e) => { if (!s3) return; handled(e); s3 = null; setTimeout(() => { if (!s3) { S.v3d?.ruler(null); tip3.hidden = true; } }, 2000); }, true);
  const tip3 = Object.assign(document.createElement("div"), { hidden: true }); tip3.id = "measure-tip"; tip3.style.cssText = "position:fixed;z-index:8;pointer-events:none;padding:.1rem .5rem;transform:translate(-50%,-140%)"; document.body.append(tip3);
  const label3 = (a, b) => { tip3.hidden = false; tip3.textContent = `${Math.round(Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y)) / 40 * 5)} ft`; const c = S.v3d.screenAt((a.x + b.x) / 2, (a.y + b.y) / 2); tip3.style.left = c.x + "px"; tip3.style.top = c.y + "px"; };
  const sizeTip = () => { tip3.hidden = false; tip3.textContent = areaShape(drag).label; const c = S.v3d.screenAt(drag.x, drag.y); tip3.style.left = c.x + "px"; tip3.style.top = c.y + "px"; };
  const sync = () => S.v3d?.setControls(!mode); document.addEventListener("view3dchange", sync);
  const setMode0 = setMode; setMode = (n) => { setMode0(n); tip3.hidden = true; sync(); };
  watch("map/areas", (v) => { kept = v || {}; drawKept(); });
  document.addEventListener("levelchange", drawKept); document.addEventListener("view3dchange", drawKept);
  watch("pings", (all) => {
    const first = !seenPings; seenPings ||= new Set();
    for (const p of Object.values(all || {})) {
      if (!p?.id || seenPings.has(p.id)) continue;
      seenPings.add(p.id);
      if (first || now() - (p.ts || 0) > 10000) continue;
      if (SHAPES[p.shape]) { setTimeout(drawArea(p), 8000); continue; }
      showPing(p); S.v3d?.ping(p);
    }
  });
}
