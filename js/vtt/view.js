// Map size, and the top-down input layer's zoom, pan and resize handles. The grid size lives in Firebase
// (map/size {cols,rows}, default 20x14); view3d lays the SVG over the floor and owns the camera.
import { $, S, mapSize } from "./state.js";
import { put } from "./undo.js";
import { addBarButton } from "./ui.js";
import { MAX_CELLS } from "./bounds.js";
import { movableAt } from "./mapimg.js";

const svg = $("#map"), NS = "http://www.w3.org/2000/svg";
let resizing = false, space = false, panning = null, sizing = null, pinch = null;
const touches = new Map();   // active touch pointers, for pinch-zoom
const W = () => mapSize().cols * 40, H = () => mapSize().rows * 40;
const X = () => mapSize().x * 40, Y = () => mapSize().y * 40;   // left and top edge

export function applyView() {
  svg.setAttribute("viewBox", `${X()} ${Y()} ${W()} ${H()}`);
  drawHandles();
}
const toMap = (e) => { const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; return p.matrixTransform(svg.getScreenCTM().inverse()); };

// ---- resize handles (GM): drag the right / bottom edge or the corner to grow or shrink the grid ----
function drawHandles() {
  let g = $("#resize"); if (!g) { g = document.createElementNS(NS, "g"); g.id = "resize"; svg.append(g); }
  g.textContent = ""; if (!resizing || !S.isGM) return;
  const w = W(), h = H(), left = X(), top = Y(), s = w / 800;   // keep handles a constant on-screen size
  const lines = document.createElementNS(NS, "rect"); lines.setAttribute("x", left); lines.setAttribute("y", top); lines.setAttribute("width", w); lines.setAttribute("height", h); lines.setAttribute("fill", "url(#gridlines)"); lines.setAttribute("pointer-events", "none"); g.append(lines);   // grid lines over the whole map
  const mk = (x, y, ww, hh, mode, cur) => { const r = document.createElementNS(NS, "rect"); r.setAttribute("class", "rhandle"); r.dataset.mode = mode;
    r.setAttribute("x", x - ww / 2); r.setAttribute("y", y - hh / 2); r.setAttribute("width", ww); r.setAttribute("height", hh); r.setAttribute("rx", 4 * s); r.style.cursor = cur; g.append(r); };
  mk(left + w, top + h / 2, 14 * s, 60 * s, "x", "ew-resize"); mk(left + w / 2, top + h, 60 * s, 14 * s, "y", "ns-resize"); mk(left + w, top + h, 22 * s, 22 * s, "xy", "nwse-resize");
  const o = document.createElementNS(NS, "rect"); o.setAttribute("class", "rframe"); o.setAttribute("x", left); o.setAttribute("y", top); o.setAttribute("width", w); o.setAttribute("height", h); g.prepend(o);
}
function sizePreview(e) {
  const p = toMap(e), m = mapSize(), c = sizing.mode.includes("x") ? Math.max(10, Math.min(MAX_CELLS, Math.round(p.x / 40) - m.x)) : m.cols, r = sizing.mode.includes("y") ? Math.max(7, Math.min(MAX_CELLS, Math.round(p.y / 40) - m.y)) : m.rows;
  sizing.last = { cols: c, rows: r, x: m.x, y: m.y }; S.map.size = sizing.last; applyView();
}

export function initView() {
  svg.addEventListener("wheel", (e) => { e.preventDefault(); S.v3d?.zoom(e.deltaY > 0 ? 1.15 : 1 / 1.15, e.clientX, e.clientY); }, { passive: false });
  svg.addEventListener("pointerdown", (e) => {   // capture phase: handles and pan win over map tools
    if (e.pointerType === "touch") {
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touches.size === 2) { const [a, b] = [...touches.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) }; e.stopPropagation(); e.preventDefault(); return; }
    }
    const hnd = e.target.closest?.(".rhandle");
    if (hnd) { sizing = { mode: hnd.dataset.mode, before: { ...mapSize() } }; svg.setPointerCapture(e.pointerId); e.stopPropagation(); e.preventDefault(); return; }
    const idle = e.button === 0 && !S.tool && !S.placing && !S.puzzleMode && !S.pick && !resizing && !svg.matches(".aiming") && !e.target.closest?.(S.isGM ? ".token, .obj, .prop" : ".token, .obj") && !document.querySelector("#bar-ruler.on, #bar-ping.on, #bar-area.on") && !movableAt(toMap(e));
    if (e.button === 1 || (space && e.button === 0) || idle) { panning = { x: e.clientX, y: e.clientY }; svg.setPointerCapture(e.pointerId); svg.classList.add("panning"); e.stopPropagation(); e.preventDefault(); }
  }, true);
  svg.addEventListener("pointermove", (e) => {
    if (touches.has(e.pointerId)) touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && touches.size >= 2) {   // two fingers: zoom by the spread
      const [a, b] = [...touches.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
      S.v3d?.zoom(pinch.d / Math.max(d, 1)); pinch.d = d; e.stopPropagation(); return;
    }
    if (sizing) { sizePreview(e); e.stopPropagation(); return; }
    if (!panning) return; e.stopPropagation();
    S.v3d?.pan(e.clientX - panning.x, e.clientY - panning.y); panning.x = e.clientX; panning.y = e.clientY;
  }, true);
  const end = (e) => {
    if (touches.delete(e.pointerId) && pinch) { if (touches.size < 2) pinch = null; e.stopPropagation(); return; }
    if (sizing) { const s = sizing; sizing = null; e.stopPropagation(); if (s.last) put("map/size", s.last); else applyView(); }
    else if (panning) { panning = null; svg.classList.remove("panning"); e.stopPropagation(); }
  };
  svg.addEventListener("pointerup", end, true); svg.addEventListener("pointercancel", end, true);
  document.addEventListener("keydown", (e) => { if (e.code === "Space" && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) { space = true; svg.classList.add("pannable"); if (e.target === document.body) e.preventDefault(); } });
  document.addEventListener("keyup", (e) => { if (e.code === "Space") { space = false; svg.classList.remove("pannable"); } });
  let busy = false;
  const off = (...ids) => { busy = true; ids.forEach((i) => { const b = document.getElementById("bar-" + i); if (b?.classList.contains("on")) b.click(); }); busy = false; };
  const sel = addBarButton({ quick: true, id: "select", icon: "👆", label: "Select", title: "Select: click things to select them (3D: opens their menu)", toggle: true, onClick: (e, b) => { S.select3d = b.classList.contains("on"); if (S.select3d) off("ruler", "ping", "area"); S.v3d?.clearSelection(); } });
  setTimeout(() => ["ruler", "ping", "area"].forEach((i) => document.getElementById("bar-" + i)?.addEventListener("click", () => { if (S.select3d && !busy) sel.click(); })), 0);
  addBarButton({ quick: true, id: "fit", icon: "⤢", label: "Fit", title: "Show the whole map", onClick: () => S.v3d?.fit() });
  addBarButton({ quick: true, id: "grid", icon: "▦", label: "Grid", title: "Show the grid; in the top-down view drag the map edge to resize it", gmOnly: true, toggle: true, onClick: (e, b) => {
    const on = b.classList.contains("on");
    S.v3d?.setGrid(on); resizing = on && S.isGM; drawHandles(); } });   // top-down shows the resize handles
  applyView();
}
