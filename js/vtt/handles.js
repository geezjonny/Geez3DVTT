// Pure sizing for the select handles (select.js): what a drag of the corner or the turn knob means.
export const TOKEN_SIZES = [0.5, 0.75, 1, 2, 3, 4];   // the token menu's Tiny .. Gargantuan
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// start: the record's size when the drag began; f: how much further from the middle the pointer is now.
export function scaled(type, start, f) {
  if (type === "token") return TOKEN_SIZES.reduce((best, s) => (Math.abs(s - start * f) < Math.abs(best - start * f) ? s : best));
  if (type === "prop") return clamp(Math.round(start * f * 20) / 20, 0.25, 12);
  const k = clamp(f, 20 / Math.min(start.w, start.h), 40);   // a picture: both sides together, about its middle
  const w = Math.round(start.w * k), h = Math.round(start.h * k);
  return { x: Math.round(start.x + (start.w - w) / 2), y: Math.round(start.y + (start.h - h) / 2), w, h };
}
// Degrees clockwise with the knob straight up as 0; steps of 15 unless free.
export function turned(dx, dy, free = false) {
  const deg = Math.atan2(dy, dx) * 180 / Math.PI + 90, step = free ? 1 : 15;
  return ((Math.round(deg / step) * step) % 360 + 360) % 360;
}
