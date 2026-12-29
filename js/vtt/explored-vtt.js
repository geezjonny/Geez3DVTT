// Player-side persistence of explored memory. Rules are never run here.
import { put as save, watch } from "../store.js";
import { S, mapSize } from "./state.js";
import { cellsForHoles, decodeCells, encodeCells, mergeCells } from "./explored.js";

let key = null, off = null, floors = {}, dirtyFloors = new Set(), timer = 0;   // floors: { <level>: Set of cells }
const deviceKey = () => {
  try {
    let id = localStorage.getItem("vtt-device-id");
    if (!id) { id = `device-${crypto.randomUUID?.() || Math.random().toString(36).slice(2)}`; localStorage.setItem("vtt-device-id", id); }
    return id;
  } catch { return "device-session"; }
};
export const playerKey = () => { let me = null; try { me = JSON.parse(localStorage.getItem("vtt-me")); } catch { /* ignore */ } return me?.id || deviceKey(); };
const redraw = () => S.exploredRedraw?.();
const levelNow = () => S.level ?? S.map.level ?? 0;
function current() { const lv = levelNow(); S.exploredByLevel = floors; return (S.exploredCells = floors[lv] ||= new Set()); }
const flush = () => { clearTimeout(timer); timer = 0; if (key && S.map.exploredEnabled !== false) for (const lv of dirtyFloors) if (floors[lv]) save(`explored/${key}/f${lv}`, encodeCells(floors[lv])); dirtyFloors.clear(); };
const schedule = () => { clearTimeout(timer); timer = setTimeout(flush, 700); };

export function initExplored() {
  S.currentVisible = new Set(); current();
  if (S.isGM) {
    watch("map/exploredEnabled", (v) => { S.map.exploredEnabled = v !== false; redraw(); });
    return;
  }
  const start = () => {
    flush(); off?.();   // the last character's memory is saved and no longer listened to
    key = playerKey(); floors = {}; dirtyFloors.clear(); current();
    off = watch(`explored/${key}`, (v) => {
      if (!v) dirtyFloors.clear();   // a new scene: nothing of the old map may be saved again
      floors = Object.fromEntries(Object.entries(v && typeof v === "object" ? v : {}).map(([k, runs]) => [k.slice(1), decodeCells(runs)]));
      current(); redraw();
    });
  };
  start();
  addEventListener("vtt-me-changed", start);
  document.addEventListener("levelchange", () => { current(); redraw(); });
}

export function visibilityFromHoles(holes) {
  // Hook: replace this adapter with vision.js polygon coverage when live sight is wired to it.
  const { cols, rows, x, y } = mapSize();
  return cellsForHoles(holes, cols, rows, x, y);
}

export function recordVisible(holes) {
  if (!S.isGM && !(S.wallsIn && S.doorsIn)) return;   // still loading: without its doors a room would be seen, and remembered, through them
  const visible = visibilityFromHoles(holes); S.currentVisible = visible;
  const cells = current();
  if (S.isGM || S.map.exploredEnabled === false) return;
  const next = mergeCells(cells, visible);
  if (next.size === cells.size) return;
  floors[levelNow()] = next; current(); dirtyFloors.add(levelNow()); schedule(); redraw();
}

export const isCurrentlyVisible = (x, y) => S.isGM || S.map.exploredEnabled === false || S.currentVisible?.has(`${Math.floor(x / 40)},${Math.floor(y / 40)}`);
