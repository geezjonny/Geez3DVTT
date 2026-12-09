// Pure: distance counted the way the ruler does it, a diagonal square being 5 ft.
export const feet = (a, b) => Math.round(Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y)) / 40) * 5;
// This turn's movement after the mover is seen at `at`; returns `moved` itself when nothing changed.
// Going back to where the turn began wipes the count, so a mis-drag costs nothing.
export function track(moved, id, round, at) {
  const here = { x: at.x, y: at.y };
  if (moved?.id !== id || moved.round !== round) return { id, round, from: here, ...here, ft: 0 };
  if (moved.x === at.x && moved.y === at.y) return moved;
  const home = at.x === moved.from.x && at.y === moved.from.y;
  return { ...moved, ...here, ft: home ? 0 : moved.ft + feet(moved, at) };
}
