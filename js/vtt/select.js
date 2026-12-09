// GM: click a token, prop, picture or mount to select it; drag it to move, drag the corner to size it, the knob to turn it.
// A drag shows the new outline and is written once, on release (one undo step). Esc or a click elsewhere lets go.
import { $, S } from "./state.js";
import { patch } from "./undo.js";
import { PROP_CATALOG, el } from "./draw.js";
import { scaled, turned } from "./handles.js";
import { vehicleAt, canResize, resized } from "./vehicles.js";
import { vehicleSolid } from "./mapimg.js";

const lvNow = () => S.level ?? S.map.level ?? 0;
const record = ({ type, id }) => (type === "token" ? S.tokens[id] : type === "prop" ? S.map.props?.[id] : type === "vehicle" ? (canResize(S, id) ? S.map.vehicles[id] : undefined) : S.map.images?.[id]);
const path = ({ type, id }) => (type === "token" ? `tokens/${id}` : type === "prop" ? `map/props/${id}` : type === "vehicle" ? `map/vehicles/${id}` : `map/images/${id}`);
// The outline of a record: middle, half sides and turn, in map pixels.
function box(type, a) {
  if (type === "token") { const r = 20 * (Number(a.size) || 1); return { x: a.x, y: a.y, hw: r, hh: r, rot: a.rot || 0 }; }
  if (type === "prop") { const [w, h] = PROP_CATALOG[a.kind]?.size || [1, 1], s = a.s || 1; return { x: a.x, y: a.y, hw: w * 20 * s, hh: h * 20 * s, rot: a.rot || 0 }; }
  return { x: a.x + a.w / 2, y: a.y + a.h / 2, hw: a.w / 2, hh: a.h / 2, rot: Number(a.rot) || 0 };
}

export function initSelect() {
  if (!S.isGM) return;
  const svg = $("#map");
  let sel = null, down = null, drag = null, raf = 0, drawn = "";
  const at = (e) => { const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; return p.matrixTransform(svg.getScreenCTM().inverse()); };
  const busy = () => (S.v3d && !S.v3d.isTopDown()) || S.tool || S.placing || S.puzzleMode || S.pick || svg.matches(".aiming") || document.querySelector("#bar-ruler.on, #bar-ping.on, #bar-area.on");
  const pictureAt = (p) => Object.entries(S.map.images || {}).reverse().find(([, a]) => (a.lv ?? 0) === lvNow() && p.x >= a.x && p.x <= a.x + a.w && p.y >= a.y && p.y <= a.y + a.h)?.[0];
  function under(e) {
    const hit = e.target.closest?.(".token, .prop");
    if (hit) return { type: hit.classList.contains("token") ? "token" : "prop", id: hit.dataset.id };
    if (e.target.closest?.(".obj")) return null;
    const p = at(e), id = pictureAt(p); if (id) return { type: "picture", id };
    const vid = vehicleAt(S.map, p, lvNow(), vehicleSolid); return vid && canResize(S, vid) ? { type: "vehicle", id: vid } : null;
  }
  function draw() {
    raf = 0;
    const a = sel && record(sel);
    if (!a || (a.lv ?? 0) !== lvNow() || busy()) { sel = null; drawn = ""; $("#selbox")?.remove(); return; }
    const b = box(sel.type, drag?.preview ? { ...a, ...drag.preview } : a), unit = 1 / (svg.getScreenCTM()?.a || 1);   // one screen pixel
    const state = JSON.stringify([sel, b, unit]);
    if (state !== drawn || !$("#selbox")) {
      drawn = state; $("#selbox")?.remove();
      const g = el("g", { id: "selbox", transform: `translate(${b.x} ${b.y}) rotate(${b.rot})` }, svg);
      const frame = { x: -b.hw, y: -b.hh, width: b.hw * 2, height: b.hh * 2, fill: "transparent", stroke: "#a2cbff", "stroke-width": 2 * unit, "stroke-dasharray": `${6 * unit} ${4 * unit}` };
      // a picture takes no clicks of its own, so its frame is what drags it
      el("rect", sel.type === "picture" ? { ...frame, "data-act": "move", class: "selhandle", style: "cursor:move" } : { ...frame, "pointer-events": "none" }, g);
      const knob = (act, x, y, cursor) => el("circle", { cx: x, cy: y, r: 9 * unit, fill: "#a2cbff", stroke: "#15191f", "stroke-width": 2 * unit, "data-act": act, class: "selhandle", style: `cursor:${cursor};touch-action:none` }, g);
      knob("scale", b.hw, b.hh, "nwse-resize");
      if (sel.type !== "picture" && sel.type !== "vehicle") {   // a mount turns from its right-click menu
        el("line", { x1: 0, y1: -b.hh, x2: 0, y2: -b.hh - 22 * unit, stroke: "#a2cbff", "stroke-width": 2 * unit }, g); knob("turn", 0, -b.hh - 22 * unit, "grab"); }
    }
    raf = requestAnimationFrame(draw);   // follows zoom, drags and other people's moves
  }
  const show = (next) => { sel = next; drawn = ""; cancelAnimationFrame(raf); draw(); };
  document.addEventListener("pointerdown", (e) => {
    down = null;
    if (e.button !== 0 || e.target.closest?.("#map") !== svg || busy()) return;
    const knob = e.target.closest(".selhandle");
    if (knob && sel && record(sel)) {   // ours: nothing underneath may pan or draw
      e.stopPropagation(); e.preventDefault();
      const a = record(sel), p = at(e), b = box(sel.type, a);
      drag = { act: knob.dataset.act, a, p, b, far: Math.hypot(p.x - b.x, p.y - b.y) || 1, preview: null };
      return;
    }
    down = { x: e.clientX, y: e.clientY, hit: under(e) };
  }, true);
  document.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const p = at(e), { a, b } = drag;
    if (drag.act === "turn") drag.preview = { rot: turned(p.x - b.x, p.y - b.y, e.shiftKey) };
    else if (drag.act === "move") drag.preview = { x: Math.round(a.x + p.x - drag.p.x), y: Math.round(a.y + p.y - drag.p.y) };
    else {
      const f = Math.hypot(p.x - b.x, p.y - b.y) / drag.far;
      drag.preview = sel.type === "vehicle" ? resized(a, drag.p, p) : sel.type === "token" ? { size: scaled("token", Number(a.size) || 1, f) } : sel.type === "prop" ? { s: scaled("prop", a.s || 1, f) } : scaled("picture", a, f);
    }
  }, true);
  const up = (e) => {
    if (drag) {
      const { preview } = drag; drag = null;
      if (preview && e.type === "pointerup" && sel) patch(Object.fromEntries(Object.entries(preview).map(([k, v]) => [`${path(sel)}/${k}`, v])));
      return;
    }
    if (!down) return;
    const { hit, x, y } = down; down = null;
    if (hit) show(hit); else if (Math.hypot(e.clientX - x, e.clientY - y) < 6) show(null);   // a pan keeps the selection
  };
  document.addEventListener("pointerup", up, true); document.addEventListener("pointercancel", up, true);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") show(null); });
}
