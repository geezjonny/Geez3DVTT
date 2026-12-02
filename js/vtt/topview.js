// The 3D prop models seen from straight above, for the flat map: whatever has no painting is drawn from the same
// shapes, so 2D and 3D match. Pure except raster(), so tests can run it. Units are grid squares.
import { statesOf, startOf } from "../puzzle/objects.js";

// Which model a trap or trigger shows in its present state.
export function modelName(o) {
  if (o.kind === "switch") return o.state === "on" ? "lever_on" : "lever";
  if (o.kind === "plate") return o.state === "down" ? "plate_down" : "plate";
  if (o.kind === "tripwire") return `${o.state === "tripped" ? "tripwire_down" : "tripwire"}:${o.len || 3}`;
  if (o.kind === "button") return "button";
  const n = ["dial", "gauge"].includes(o.kind) ? Math.max(0, statesOf(o).indexOf(o.state)) : Number(o.state !== startOf(o));
  return `trap_${o.kind}:${n}`;
}

const circle = (r, y, n) => Array.from({ length: n }, (_, i) => [r * Math.cos(i / n * Math.PI * 2), y, r * Math.sin(i / n * Math.PI * 2)]);
function corners({ g, a }) {
  if (g === "box") { const [w, h, d] = a.map((v) => v / 2); return [-w, w].flatMap((x) => [-h, h].flatMap((y) => [-d, d].map((z) => [x, y, z]))); }
  if (g === "cyl") { const [top, r, h, n] = a; return [...circle(top, h / 2, n), ...circle(r, -h / 2, n)]; }
  if (g === "ring") return circle(a[0], 0, 16).map(([x, , z]) => [x, z, 0]);   // a torus stands in the x-y plane
  const r = a[0]; return [[0, r, 0], [0, -r, 0], ...circle(r * 0.71, r * 0.71, 8), ...circle(r, 0, 8), ...circle(r * 0.71, -r * 0.71, 8)];   // ball, rock
}
const turn = (p, i, j, angle) => { const q = [...p], c = Math.cos(angle), s = Math.sin(angle); q[i] = p[i] * c - p[j] * s; q[j] = p[i] * s + p[j] * c; return q; };
function placed(part) {
  const [rx, ry, rz] = part.rot || [0, 0, 0];
  return corners(part).map(([x, y, z]) => turn(turn(turn([x, y * (part.sy || 1), z], 1, 2, rx), 2, 0, ry), 0, 1, rz).map((v, i) => v + part.at[i]));
}
function hull(points) {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]), cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list) => { const out = []; for (const q of list) { while (out.length > 1 && cross(out.at(-2), out.at(-1), q) <= 0) out.pop(); out.push(q); } return out.slice(0, -1); };
  return [...half(p), ...half(p.reverse())];
}
const shade = (c, k) => `#${[16, 8, 0].map((bit) => Math.max(0, Math.min(255, Math.round(((c >> bit) & 255) * k))).toString(16).padStart(2, "0")).join("")}`;
// Lowest first, higher shapes lighter. { pts: [[x, z]...], fill } or, for a ring, { pts, stroke, width }.
export function topShapes(parts, dim = 1) {
  return parts.map((part) => ({ part, at: placed(part) })).map((s) => ({ ...s, high: Math.max(...s.at.map((p) => p[1])) })).sort((a, b) => a.high - b.high).map(({ part, at, high }) => {
    const colour = shade(part.c, dim * (part.glow ? 1.05 : 0.7 + Math.max(0, Math.min(1, high)) * 0.35)), flat = at.map(([x, , z]) => [x, z]);
    return part.g === "ring" ? { pts: flat, stroke: colour, width: part.a[1] * 2 } : { pts: hull(flat), fill: colour };
  });
}
export function bounds(shapes) {
  const all = shapes.flatMap((s) => s.pts), pad = 0.05, xs = all.map((p) => p[0]), zs = all.map((p) => p[1]);
  const x = Math.min(...xs) - pad, y = Math.min(...zs) - pad;
  return { x, y, w: Math.max(...xs) + pad - x, h: Math.max(...zs) + pad - y };
}
// The same shapes as a small picture, drawn like the hand-made pixel art: lit from the top left, hard edges, dark outline.
const pictures = new Map(), INK = [23, 17, 26];
export function raster(key, shapes, box, ppc) {
  if (!pictures.has(key)) {
    const w = Math.ceil(box.w * ppc) + 2, h = Math.ceil(box.h * ppc) + 2;
    const c = Object.assign(document.createElement("canvas"), { width: w, height: h }), g = c.getContext("2d", { willReadFrequently: true }), px = 1 / ppc;
    g.scale(ppc, ppc); g.translate(px - box.x, px - box.y);
    const trace = (s, d = 0) => { g.beginPath(); s.pts.forEach(([x, y], i) => g[i ? "lineTo" : "moveTo"](x + d, y + d)); g.closePath(); };
    for (const s of shapes) {
      if (!s.fill) { trace(s); g.strokeStyle = s.stroke; g.lineWidth = Math.max(s.width, 2 * px); g.stroke(); continue; }
      g.save(); trace(s); g.fillStyle = s.fill; g.fill(); g.clip();
      g.fillStyle = "#fff5"; g.fill();                       // the lit rim ...
      trace(s, 1.6 * px); g.fillStyle = s.fill; g.fill();    // ... is what the shifted face leaves showing
      g.fillStyle = "#0002"; for (let y = box.y; y < box.y + box.h; y += 4 * px) g.fillRect(box.x, y, box.w, px);   // grain
      g.restore(); trace(s); g.strokeStyle = "#17111a"; g.lineWidth = px; g.stroke();
    }
    const img = g.getImageData(0, 0, w, h), d = img.data, solid = Array.from({ length: w * h }, (_, i) => d[i * 4 + 3] > 110);
    for (let i = 0; i < w * h; i++) {
      const edge = !solid[i] && ((i % w && solid[i - 1]) || (i % w < w - 1 && solid[i + 1]) || solid[i - w] || solid[i + w]);
      if (solid[i]) for (let k = 0; k < 3; k++) d[i * 4 + k] = Math.min(255, Math.round(d[i * 4 + k] / 24) * 24);
      else if (edge) INK.forEach((v, k) => (d[i * 4 + k] = v));
      d[i * 4 + 3] = solid[i] || edge ? 255 : 0;
    }
    g.putImageData(img, 0, 0); pictures.set(key, { url: c.toDataURL(), box: { x: box.x - px, y: box.y - px, w: w * px, h: h * px } });
  }
  return pictures.get(key);
}
