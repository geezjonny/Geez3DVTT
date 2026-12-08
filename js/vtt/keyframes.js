// The value of one Blockbench animation channel at time t. keys: [{ time, v: [x, y, z], smooth }] sorted by time.
export function sample(keys, t) {
  let i = keys.findIndex((k) => k.time > t);
  if (i === 0) return keys[0].v;
  if (i < 0) return keys[keys.length - 1].v;
  const a = keys[i - 1], b = keys[i], u = (t - a.time) / (b.time - a.time);
  if (!a.smooth && !b.smooth) return a.v.map((n, k) => n + (b.v[k] - n) * u);
  const p = keys[i - 2] || a, n = keys[i + 1] || b; // Catmull-Rom
  return a.v.map((p1, k) => {
    const p0 = p.v[k], p2 = b.v[k], p3 = n.v[k];
    return 0.5 * (2 * p1 + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (3 * p1 - p0 - 3 * p2 + p3) * u * u * u);
  });
}
