// The shape an attack covers and which tokens it catches. Pure: no DOM, no Firebase.

// Aimed at cell c from the attacker's cell a: used for both the ghost and picking targets.
export function shapeOf(opt, a, c) {
  const ar = opt.area, dx = c.x - a.x, dy = c.y - a.y, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len, px = -uy, py = ux;
  if (!ar) return { kind: "cell", c };
  const size = ar.size * 40;
  if (ar.type === "sphere" || ar.type === "cylinder") return { kind: "circle", c, r: size };
  if (ar.type === "cube") return { kind: "rect", c, half: size / 2 };
  if (ar.type === "cone") return { kind: "poly", pts: [[a.x, a.y], [a.x + ux * size + px * size / 2, a.y + uy * size + py * size / 2], [a.x + ux * size - px * size / 2, a.y + uy * size - py * size / 2]] };
  const w = 20;   // line: 5 ft wide
  return { kind: "poly", pts: [[a.x + px * w, a.y + py * w], [a.x + ux * size + px * w, a.y + uy * size + py * w], [a.x + ux * size - px * w, a.y + uy * size - py * w], [a.x - px * w, a.y - py * w]] };
}
function holds(shape, x, y) {
  if (shape.kind === "circle") return Math.hypot(x - shape.c.x, y - shape.c.y) <= shape.r + 1;
  if (shape.kind === "rect") return Math.abs(x - shape.c.x) <= shape.half && Math.abs(y - shape.c.y) <= shape.half;
  let hit = false;   // point in polygon
  for (let i = 0, j = shape.pts.length - 1; i < shape.pts.length; j = i++) {
    const [xi, yi] = shape.pts[i], [xj, yj] = shape.pts[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}
// An area catches a big creature when it reaches the middle of any square its body fills.
function caught(shape, t) {
  const n = Math.max(1, Math.round(Number(t.size) || 1)), at = Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * 40);
  return at.some((dx) => at.some((dy) => holds(shape, t.x + dx, t.y + dy)));
}
// Token ids hit by `opt` aimed at cell c on floor lv. Without an area it is the token standing closest to the middle of
// that cell, so one that walked off-centre still counts and its neighbour does not (tokens on one spot are all listed).
export function targetsOf(opt, a, c, tokens, attackerId, lv = 0) {
  const shape = shapeOf(opt, a, c), self = opt.heal || opt.area?.type === "sphere";
  const there = Object.entries(tokens).filter(([id, t]) => (t.lv ?? 0) === lv && (self || id !== attackerId));
  if (shape.kind !== "cell") return there.filter(([, t]) => caught(shape, t)).map(([id]) => id);
  const off = (t) => Math.hypot(t.x - c.x, t.y - c.y), half = (t) => 20 * Math.max(1, Number(t.size) || 1);
  const on = there.filter(([, t]) => Math.abs(t.x - c.x) <= half(t) && Math.abs(t.y - c.y) <= half(t));
  const best = Math.min(...on.map(([, t]) => off(t)));
  return on.filter(([, t]) => off(t) === best).map(([id]) => id);
}
