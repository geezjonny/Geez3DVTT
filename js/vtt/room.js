// Where Build > Room stands its props: spread around the inside of the walls, backs to the wall. Pure.
export function roomProps({ x, y, w, h }, kinds) {
  const cols = w / 40, rows = h / 40, spots = [];
  const add = (i, j, rot) => spots.push({ x: x + i * 40 + 20, y: y + j * 40 + 20, rot });
  for (let i = 0; i < cols; i++) add(i, 0, 0);   // clockwise from the top-left
  for (let j = 1; j < rows; j++) add(cols - 1, j, 90);
  if (rows > 1) for (let i = cols - 2; i >= 0; i--) add(i, rows - 1, 180);
  if (cols > 1) for (let j = rows - 2; j > 0; j--) add(0, j, 270);
  const edge = spots.length;
  for (let j = 1; j < rows - 1; j++) for (let i = 1; i < cols - 1; i++) add(i, j, 0);   // only when the walls are full
  const n = kinds.length;
  return kinds.slice(0, spots.length).map((kind, k) => ({ kind, ...spots[n <= edge ? (Math.floor(cols / 2) + Math.floor(k * edge / n)) % edge : k] }));
}
