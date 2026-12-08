// Masks are row arrays sampled twice per cell, aligned at their top-left corners.
export function silhouette(masks, cols, rows) {
  const ext = [];
  for (let x = 0; x < cols * 2; x++) {
    let lo = Infinity, hi = -1;
    for (let y = 0; y < rows * 2; y++) if (masks.some((m) => m[y]?.[x])) { lo = Math.min(lo, y / 2); hi = (y + 1) / 2; }
    ext.push(hi < 0 ? null : { x: (x + .5) / 2, lo, hi });
  }
  const first = ext.findIndex(Boolean), last = ext.findLastIndex(Boolean); if (first < 0) return [];
  const line = ext.slice(first, last + 1);
  for (let i = 0; i < line.length; i++) if (!line[i]) line[i] = { ...line[i - 1], x: (first + i + .5) / 2 };
  // shortcut: column extents ignore concave dents and side-to-side ships; use contour tracing if those are needed.
  for (let pass = 0; pass < 3; pass++) {
    const copy = line.map((p) => ({ ...p }));
    line.forEach((p, i) => { const near = copy.slice(Math.max(0, i - 2), i + 3); for (const k of ["lo", "hi"]) p[k] = near.reduce((a, q) => a + q[k], 0) / near.length; });
  }
  const side = (p, i, s) => { const mid = (p.lo + p.hi) / 2, taper = Math.min(1, (i + .5) / 4, (line.length - i - .5) / 4); return { x: p.x, y: mid + s * (p.hi - p.lo) / 2 * taper }; };
  const stern = { x: first / 2, y: (line[0].lo + line[0].hi) / 2 }, end = line.at(-1), bow = { x: (last + 1) / 2, y: (end.lo + end.hi) / 2 };
  return [stern, ...line.map((p, i) => side(p, i, -1)), bow, ...line.map((p, i) => side(p, i, 1)).reverse(), { ...stern }];
}

export const HULL_STYLES = {
  galleon: { plank: "#80502c", bulwark: .24, bow: .12, stern: .09, castle: .65, masts: 3, sail: "square", posts: true },
  brig: { plank: "#94643b", bulwark: .18, bow: .1, stern: .06, castle: 0, masts: 2, sail: "triangle", posts: true },
  longship: { plank: "#69452e", bulwark: .14, bow: .06, stern: .06, castle: 0, masts: 1, sail: "square", posts: false },
  barge: { plank: "#797052", bulwark: .12, bow: .02, stern: .02, castle: 0, masts: 0, sail: "none", posts: true },
};

function planks(T) {
  const data = new Uint8Array(32 * 32 * 4);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const i = (y * 32 + x) * 4, v = y % 8 === 0 || (x + Math.floor(y / 8) * 11) % 32 === 0 ? 105 : 225 + (x * 7 + y * 3) % 30; data.set([v, v, v, 255], i); }
  const t = new T.DataTexture(data, 32, 32); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; return t;
}

function band(T, a, b, top, bottom) {
  const pos = [], uv = [], idx = []; let u = 0;
  a.forEach((p, i) => { if (i) u += Math.hypot(p.x - a[i - 1].x, p.y - a[i - 1].y); pos.push(p.x, top, p.y, b[i].x, bottom, b[i].y); uv.push(u, top, u, bottom); if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); } });
  const g = new T.BufferGeometry().setAttribute("position", new T.Float32BufferAttribute(pos, 3)).setAttribute("uv", new T.Float32BufferAttribute(uv, 2)).setIndex(idx); g.computeVertexNormals(); return g;
}

function spots(ring, step) {
  const out = []; let next = 0, u = 0;
  for (let i = 1; i < ring.length; i++) {
    const a = ring[i - 1], b = ring[i], dx = b.x - a.x, dz = b.y - a.y, len = Math.hypot(dx, dz); if (!len) continue;
    while (next < u + len) { const t = (next - u) / len; out.push({ x: a.x + dx * t, z: a.y + dz * t, angle: Math.atan2(dz, -dx) }); next += step; } u += len;
  }
  return out;
}

function batch(T, group, geo, mat, points, y) {
  if (!points.length) { geo.dispose(); return; }
  const mesh = new T.InstancedMesh(geo, mat, points.length), at = new T.Object3D();
  points.forEach((p, i) => { at.position.set(p.x, y, p.z); at.rotation.y = p.angle; at.updateMatrix(); mesh.setMatrixAt(i, at.matrix); }); group.add(mesh);
}

// above selects one storey for the table; omitted, the creator gets the whole ship.
export function buildHull(T, spec, { deep }) {
  const group = new T.Group(), s = Object.hasOwn(HULL_STYLES, spec.style) && HULL_STYLES[spec.style];
  const ring = spec.ring;
  if (!s || !Number.isFinite(deep) || deep <= 0 || !Number.isInteger(spec.floors) || spec.floors < 1 || spec.floors > 200 || !Array.isArray(ring) || ring.length < 4 || ring.length > 2000 || ring.some((p) => !Number.isFinite(p?.x) || !Number.isFinite(p?.y) || Math.abs(p.x) > 200 || Math.abs(p.y) > 200)) return group;
  const xs = ring.map((p) => p.x), ys = ring.map((p) => p.y), left = Math.min(...xs), right = Math.max(...xs), cx = (left + right) / 2, cz = (Math.min(...ys) + Math.max(...ys)) / 2, len = right - left;
  const wood = new T.MeshLambertMaterial({ color: s.plank, map: planks(T), side: T.DoubleSide }), dark = new T.MeshLambertMaterial({ color: "#352719", side: T.DoubleSide });
  const atDepth = (d) => { const k = Math.min(1, Math.max(0, d / (spec.floors * deep))); return ring.map((p) => ({ x: p.x + (p.x < cx ? len * s.stern : -len * s.bow) * k * Math.abs(p.x - cx) / (len / 2 || 1), y: cz + (p.y - cz) * (1 - .28 * k) })); };
  const add = (g, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); group.add(o); return o; };
  const levels = spec.above == null ? Array.from({ length: spec.floors }, (_, i) => i) : [spec.above];
  for (const above of levels) {
    const y = (spec.above == null ? spec.floors - 1 - above : 0) * deep, a = atDepth(above * deep), b = atDepth((above + 1) * deep);
    add(band(T, a, b, y, y - deep), wood);
    if (above < spec.floors - 1) batch(T, group, new T.CircleGeometry(.12, 8), dark, spots(atDepth((above + .5) * deep), 1.2), y - deep / 2);
    if (above) continue;
    add(band(T, a, a, y + s.bulwark, y), wood);
    add(band(T, a, a, y + s.bulwark + .24, y + s.bulwark + .3), dark);
    if (s.posts) batch(T, group, new T.BoxGeometry(.055, .3, .055), dark, spots(a, .65), y + s.bulwark + .15);
    fittings(T, group, s, ring, { left, right, cz, len, y }, add, wood, dark);
  }
  return group;
}

function fittings(T, group, s, ring, { left, right, cz, len, y }, add, wood, dark) {
  const center = (x) => { const near = ring.filter((p) => Math.abs(p.x - x) < .6); return near.length ? (Math.min(...near.map((p) => p.y)) + Math.max(...near.map((p) => p.y))) / 2 : cz; };
  const height = Math.max(2, Math.min(6, len * .4));
  for (let i = 0; i < Math.max(1, s.masts); i++) {
    const x = left + len * (i + 1) / (Math.max(1, s.masts) + 1), z = center(x), h = s.masts ? height : 1.8;
    add(new T.CylinderGeometry(.055, .09, h, 6), dark, x, y + h / 2, z);
    if (!s.masts) continue;
    const w = Math.min(3, len / (s.masts + 1) * .8), cloth = new T.MeshLambertMaterial({ color: "#eee1c3", side: T.DoubleSide });
    add(new T.CylinderGeometry(.04, .04, w, 5).rotateZ(Math.PI / 2), dark, x, y + h * .85, z);
    const shape = new T.Shape(); shape.moveTo(-w / 2, 0); shape.lineTo(w / 2, 0); shape.lineTo(s.sail === "triangle" ? -w / 2 : w / 2, -h * .45); if (s.sail !== "triangle") shape.lineTo(-w / 2, -h * .45); shape.closePath();
    add(new T.ShapeGeometry(shape), cloth, x, y + h * .83, z);
  }
  if (s.castle) { const x = left + len * .18, z = center(x), near = ring.filter((p) => Math.abs(p.x - x) < .6), width = near.length ? Math.max(...near.map((p) => p.y)) - Math.min(...near.map((p) => p.y)) : 1; add(new T.BoxGeometry(len * .15, s.castle, width * .7), wood, x, y + s.castle / 2, z); }
  if (s === HULL_STYLES.longship) {
    batch(T, group, new T.CircleGeometry(.23, 8), wood, spots(ring, .8), y + .2);
    const bow = ring.reduce((a, b) => a.x > b.x ? a : b);
    const points = [[0, 0], [.25, .35], [.35, .8], [.15, 1.05], [-.1, .9]].map(([x, h]) => new T.Vector3(bow.x + x, y + h, bow.y));
    add(new T.TubeGeometry(new T.CatmullRomCurve3(points), 8, .09, 5, false), wood);
  }
}
