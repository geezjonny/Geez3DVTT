// Build Controls > Blast (GM): click a wall, a floor, a tree or the ground to blow it up. Ctrl+Z puts it back.
import { patch } from "./undo.js";
import { now } from "../store.js";
import { S } from "./state.js";
import { toolbar, svg } from "./ui.js";
import { planBlast } from "./destroy-rules.js";

const ICON = '<path d="m12 2 2 6 6-3-3 6 6 2-6 2 3 6-6-3-2 6-2-6-6 3 3-6-6-2 6-2-3-6 6 3Z"/>';

export function initDestroy() {
  if (!S.isGM) return;
  let on = false, size = 2, down = null;
  const button = Object.assign(document.createElement("button"), { type: "button", className: "barbtn", id: "bar-blast", title: "Blast: blow up walls, floors and trees" });
  button.setAttribute("aria-label", "Blast"); button.innerHTML = svg(ICON);
  toolbar("build", "Build Controls", 180).body.append(button);
  const bar = Object.assign(document.createElement("div"), { id: "blast-bar", hidden: true });
  bar.style.cssText = "position:fixed;z-index:60;left:50%;top:12px;transform:translateX(-50%);display:flex;gap:6px;padding:6px;align-items:center;background:#000c;color:#fff;border-radius:10px;font:14px system-ui,sans-serif";
  const pick = document.createElement("select");
  for (const [n, name] of [[1, "Small"], [2, "Medium"], [3, "Large"], [5, "Huge"]]) pick.add(new Option(name, n, false, n === size));
  pick.addEventListener("change", () => { size = Number(pick.value); pick.blur(); });
  const label = document.createElement("label"); label.append("Blast ", pick);
  bar.append(label, "Click what to blow up. Esc to stop.");
  document.body.append(bar);
  function set(next) {
    on = next; down = null;
    button.classList.toggle("on", on); button.setAttribute("aria-pressed", on); bar.hidden = !on;
    document.getElementById("view3d")?.style.setProperty("cursor", on ? "crosshair" : "");
  }
  button.addEventListener("click", (e) => { e.stopPropagation(); set(!on); });
  // picking up any other tool puts this one down
  document.addEventListener("click", (e) => { if (on && e.target.closest?.(".barbtn") && !e.target.closest("#bar-blast, #bar-top, #bar-fit, #bar-grid")) set(false); }, true);
  addEventListener("keydown", (e) => { if (on && e.key === "Escape") set(false); });
  // Caught on the window, before the table's own handlers, so the click does not also drag a token or open a door.
  // Other mouse buttons still turn the view.
  const ours = (e) => on && S.v3d && e.button === 0 && e.target.closest?.("#view3d, #map");
  addEventListener("pointerdown", (e) => { if (!ours(e)) return; e.preventDefault(); e.stopPropagation(); down = { x: e.clientX, y: e.clientY }; }, true);
  addEventListener("pointerup", (e) => {
    if (!ours(e) || !down) return;
    e.stopPropagation();
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6; down = null;
    const spot = !moved && S.v3d.spotAt(e.clientX, e.clientY); if (!spot) return;
    const got = planBlast({ map: S.map, objects: S.objects }, { at: spot, size, level: S.level ?? 0, onFloor: !spot.wall, now: now() });
    if (got) patch(got.changes);
  }, true);
}
