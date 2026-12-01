// Which props a player's screen is worth drawing: near a party token, and not lost in darkness. Pure.
export const PROP_REACH = 10;   // squares around a party token; a token that sees further uses its own range

export const reachOf = (t) => Math.max(PROP_REACH, Number(t.vision) || 0);

// p: a prop in map px; size: its longest side in squares; party: tokens on its floor; seen(x, y): has that square been seen.
export function propInSight(p, size, party, seen) {
  const half = size * (p.s || 1) / 2, x = p.x / 40, y = p.y / 40;
  if (!party.some((t) => Math.hypot(t.x / 40 - x, t.y / 40 - y) <= reachOf(t) + half)) return false;
  const r = Math.max(0, Math.ceil(half - 0.5)), cx = Math.floor(x), cy = Math.floor(y);
  for (let i = cx - r; i <= cx + r; i++) for (let j = cy - r; j <= cy + r; j++) if (seen(i, j)) return true;
  return false;
}
