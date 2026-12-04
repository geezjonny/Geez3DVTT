// How big a dropped picture is on the grid. Pure: no DOM.
const SIZE = /(?:^|[^\d])(\d{1,3})\s*x\s*(\d{1,3})(?!\d)/i;   // "ship 12x30.png"

// -> { cols, rows, ppg }: the width from a "12x30" in the name, else 70 picture px a square; longest side at most `max`.
// The height always follows the picture's own shape.
export function pictureCells({ width, height }, name, max) {
  const named = Number(SIZE.exec(name)?.[1]);
  let cols = named || Math.max(1, Math.round(width / 70));
  cols = Math.min(cols, max, max * width / height);
  return { cols, rows: cols * height / width, ppg: Math.max(1, Math.round(width / cols)) };
}
export const nameFrom = (file) => String(file || "").replace(/\.\w+$/, "").slice(0, 40) || "Picture";
