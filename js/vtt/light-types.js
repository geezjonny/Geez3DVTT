// Light is built into things: these props, lava floors, and a token holding a torch. Pure: no DOM, Firebase, or VTT state.
import { MORE_PROPS } from "../core/propmodels.js";
const CELL = 40;
// radius in cells; flame = [height, depth] in cells of a burning prop's fire, where the 3D view puts its halo and embers
const lit = (radius, color, intensity, flame) => ({ radius, color, intensity, flame });
const lamp = lit(4, "#ffd27a", 1.1), rune = lit(3, "#8a70ff", .85);
export const PROP_LIGHTS = {
  torch_sconce: lit(3, "#ffb347", 1, [1.1, -.32]), standing_torch: lit(3, "#ffb347", 1, [1.4, 0]),
  brazier: lit(4, "#ff8a2a", 1.1, [.75, 0]), tall_brazier: lit(5, "#ff8a2a", 1.2, [1.3, 0]),
  campfire: lit(5, "#e05a3c", 1.2, [.3, 0]), candelabra: lit(2, "#ffe9a8", .7, [1, 0]),
  fireplace: lit(4, "#ff8a2a", 1.1, [.35, -.1]), hearth_oven: lit(2, "#ff8a2a", .8), forge: lit(3, "#ff8a2a", 1, [.75, -.08]),
  lamp, light: lamp, lamp_post: lamp, decal_rune_circle: rune, summoning_circle_stones: rune,
};
// The kit's newer lights: how far they reach follows from how strong they are.
for (const [kind, { light }] of Object.entries(MORE_PROPS)) if (light) PROP_LIGHTS[kind] = lit(Math.min(5, Math.max(2, Math.round(light[1] * .6))), light[2] || "#ffb347", Math.min(1.2, .6 + light[1] * .07));

// One glow per 2x2 block of lava, so a lake is not one light per square. A floor painted over lava puts it out.
function lavaLights(floors) {
  const list = Object.values(floors || {}); if (!list.some((f) => f.mat === "lava")) return [];
  const cells = new Map(), blocks = new Map();
  for (const f of list) for (let x = Math.floor(f.x / CELL); x * CELL < f.x + f.w; x++) for (let y = Math.floor(f.y / CELL); y * CELL < f.y + f.h; y++) cells.set(`${f.lv ?? 0},${x},${y}`, f.mat === "lava");
  for (const [key, lava] of cells) {
    if (!lava) continue;
    const [lv, x, y] = key.split(",").map(Number), id = `lava${lv},${Math.floor(x / 2)},${Math.floor(y / 2)}`;
    if (!blocks.has(id)) blocks.set(id, { lv, at: [] });
    blocks.get(id).at.push([(x + .5) * CELL, (y + .5) * CELL]);
  }
  const mean = (at, i) => at.reduce((sum, p) => sum + p[i], 0) / at.length;
  return [...blocks].map(([id, { lv, at }]) => ({ id, x: mean(at, 0), y: mean(at, 1), lv, radius: 2 * CELL, color: "#ff5a1a", intensity: .3 }));
}

// Every light the map gives off, in map px: lit props (not switched off or hidden) and lava.
export function mapLights({ props, floors } = {}) {
  const out = [];
  for (const [id, p] of Object.entries(props || {})) {
    const l = PROP_LIGHTS[p.kind]; if (!l || p.off || p.hidden) continue;
    const s = p.s || 1, a = (p.rot || 0) * Math.PI / 180;
    const flame = l.flame && { x: p.x - Math.sin(a) * l.flame[1] * s * CELL, y: p.y + Math.cos(a) * l.flame[1] * s * CELL, h: l.flame[0] * s };
    out.push({ id, x: p.x, y: p.y, lv: p.lv ?? 0, radius: l.radius * CELL, color: p.color || p.glow || l.color, intensity: l.intensity, ...(flame ? { flame } : {}) });
  }
  return out.concat(lavaLights(floors));
}

// A standalone light (old or imported) as a torch: a sconce on a wall within half a square, else a standing torch.
function torchFor(l, walls) {
  const lv = l.lv ?? 0;
  let best = null;
  for (const w of walls) {
    if ((w.lv ?? 0) !== lv) continue;
    const dx = w.x2 - w.x1, dy = w.y2 - w.y1, t = Math.max(0, Math.min(1, ((l.x - w.x1) * dx + (l.y - w.y1) * dy) / (dx * dx + dy * dy || 1)));
    const x = w.x1 + dx * t, y = w.y1 + dy * t, d = Math.hypot(l.x - x, l.y - y);
    if (!best || d < best.d) best = { x, y, d, dx, dy };
  }
  const keep = { lv, ...(l.vehicle ? { vehicle: l.vehicle } : {}), ...(l.hidden ? { hidden: true } : {}), ...(l.state === "off" ? { off: true } : {}), ...(l.color ? { glow: l.color } : {}) };   // glow: its own light colour, without tinting the model
  if (!best || best.d >= CELL / 2) return { kind: "standing_torch", x: l.x, y: l.y, ...keep };
  const len = Math.hypot(best.dx, best.dy) || 1;
  const [nx, ny] = best.d > 1 ? [(l.x - best.x) / best.d, (l.y - best.y) / best.d] : [-best.dy / len, best.dx / len];
  const out = .47 * CELL;   // the sconce model hangs this far behind its middle
  return { kind: "torch_sconce", x: Math.round(best.x + nx * out), y: Math.round(best.y + ny * out), rot: (Math.round(Math.atan2(-nx, ny) * 180 / Math.PI) + 360) % 360, ...keep };
}

// -> [[light id, torch prop]], skipping a light where something that already shines stands.
export function torchProps(lights, walls = [], props = []) {
  const shining = props.filter((p) => PROP_LIGHTS[p.kind]), out = [];
  for (const l of lights) {
    const t = torchFor(l, walls);
    if (shining.some((p) => (p.lv ?? 0) === t.lv && Math.abs(p.x - t.x) < CELL / 2 && Math.abs(p.y - t.y) < CELL / 2)) continue;
    shining.push(t); out.push([l.id, t]);
  }
  return out;
}
