// A shell is just a roof that sits on the map's own walls. Pure geometry: takes THREE so tests can pass a stub.
// parts: [{ x, y, w, h }] in cells from the shell's top-left, biggest first (see splitRects in shell.js).
// loops: the outline in table cells, used by the castle's flat roof instead of parts.
export const ROOF_STYLES = [["tavern", "Tavern"], ["keep", "Castle"], ["chapel", "Chapel"], ["palace", "Palace"], ["hut", "Hut"], ["mausoleum", "Mausoleum"]];

const COL = { wood: 0x4a3018, batten: 0x1a120c, chimney: 0x77747a, stone: 0x77747a, plaster: 0xe2d5af, gold: 0xd9ad45, slate: 0x4a5260, tile: 0x7a4430, thatch: 0xbda459, marble: 0xd6d4ca, blue: 0x3d5a8a, castle: 0x777980, merlon: 0x92959a };
const SKINS = { slate: ["roof", "stone"], tile: ["roof", "tile"], thatch: ["roof", "thatch"], blue: ["roof", "tile"], castle: ["roof", "stone"], plaster: ["wall", "plaster"], wood: ["wall", "wood"], stone: ["wall", "stone"], chimney: ["wall", "stone"], merlon: ["wall", "stone"], marble: ["wall", "marble"] };
const GABLED = {
  tavern: { roof: "tile", gable: "plaster", rise: (s) => Math.min(3.4, s * 0.38), battens: true },
  hut: { roof: "thatch", gable: "wood", rise: (s) => Math.min(2, s * 0.3), battens: true },
  chapel: { roof: "slate", gable: "stone", rise: (s) => Math.min(5, s * 0.65) },
};

export function buildRoof(THREE, { style, parts = [], loops = [], floors = 1, open = false }, { deep = 3.1, wall = 3 } = {}) {
  const group = new THREE.Group(), dummy = new THREE.Object3D(), geo = new THREE.BoxGeometry(1, 1, 1), top = floors * deep - 0.12, ov = 0.5;
  const material = (kind, color = COL[kind]) => {
    const made = new THREE.MeshLambertMaterial({ color, flatShading: true, side: THREE.DoubleSide });
    if (SKINS[kind]) made.userData = { ...made.userData, skin: SKINS[kind] };   // the painted look reads this
    return made;
  };
  let seed = 5, boxes = {}; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const box = (kind, x, y, z, w, h, d, tilt = 0, jitter = 0) => {   // jitter keeps the roof from looking printed
    dummy.position.set(x, y, z); dummy.rotation.set(tilt, 0, 0); dummy.scale.set(w, h, d); dummy.updateMatrix();
    (boxes[kind] ||= []).push({ m: dummy.matrix.clone(), c: new THREE.Color(COL[kind]).multiplyScalar(1 + (rnd() - 0.5) * jitter) });
  };
  const build = (into) => {
    for (const [kind, list] of Object.entries(boxes)) {
      const mesh = new THREE.InstancedMesh(geo, material(kind, 0xffffff), list.length);
      list.forEach((it, i) => { mesh.setMatrixAt(i, it.m); mesh.setColorAt(i, it.c); });
      mesh.name = kind; into.add(mesh);
    }
    boxes = {};
  };
  const solid = (into, kind, geometry, x, y, z) => { const m = new THREE.Mesh(geometry, material(kind)); m.position.set(x, y, z); into.add(m); return m; };
  // a four-sided point over a w × d rectangle
  const pyramid = (into, kind, x, y, z, w, h, d) => { const m = solid(into, kind, new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1, false, Math.PI / 4), x, y + h / 2, z); m.scale.set(w, h, d); };

  if (style === "keep") {   // flat stone with battlements round the edge; Open top leaves only the battlements
    const y = floors * deep;
    for (const loop of loops) for (let i = 0; i < loop.length - 1; i++) {
      const [ax, az] = loop[i], [bx, bz] = loop[i + 1], length = Math.abs(bx - ax) + Math.abs(bz - az);
      box("merlon", (ax + bx) / 2, y + 0.1, (az + bz) / 2, az === bz ? length : 0.3, 0.2, az === bz ? 0.3 : length);
      for (let n = 0.35; n < length; n += 1) box("merlon", ax + (bx - ax) * n / length, y + 0.45, az + (bz - az) * n / length, 0.5, 0.5, 0.5, 0, 0.15);
    }
    build(group);
    if (!open) {
      const clockwise = (l) => THREE.ShapeUtils.isClockWise(l.map((p) => new THREE.Vector2(...p))), flip = (l) => l.map(([x, z]) => new THREE.Vector2(x, -z));
      for (const loop of loops.filter((l) => !clockwise(l))) {
        const shape = new THREE.Shape(flip(loop));
        for (const hole of loops.filter(clockwise)) {
          const [x, z] = hole[0];
          let inside = false;
          for (let i = 0, j = loop.length - 2; i < loop.length - 1; j = i++) {
            const a = loop[i], b = loop[j];
            if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
          }
          if (inside) shape.holes.push(new THREE.Path(flip(hole)));
        }
        solid(group, "castle", new THREE.ShapeGeometry(shape), 0, y, 0).rotation.x = -Math.PI / 2;
      }
    }
    return group;
  }
  if (open) return group;

  if (style === "mausoleum") for (const loop of loops) for (const [x, z] of loop.slice(0, -1)) {   // a column, base and capital at every corner of the walls
    solid(group, "marble", new THREE.CylinderGeometry(0.17, 0.2, wall, 8), x, top - wall / 2, z);
    solid(group, "marble", new THREE.BoxGeometry(0.55, 0.2, 0.55), x, top - wall + 0.1, z);
    solid(group, "marble", new THREE.BoxGeometry(0.55, 0.2, 0.55), x, top - 0.1, z);
  }

  parts.forEach((p, i) => {   // each part is built in its own frame (ridge along the longer side) and turned into place
    const L = Math.max(p.w, p.h), S = Math.min(p.w, p.h), holder = new THREE.Group(), main = i === 0;
    holder.position.set(p.x + p.w / 2, 0, p.y + p.h / 2); holder.rotation.y = p.h > p.w ? Math.PI / 2 : 0; group.add(holder);
    if (style === "palace") {   // low blue hip roofs with a gold edge, and a golden dome on the main block
      const rise = Math.min(2.2, S * 0.28);
      pyramid(holder, "blue", 0, top, 0, L + 2 * ov, rise, S + 2 * ov);
      for (const s of [-1, 1]) { box("gold", 0, top + 0.05, s * (S / 2 + ov), L + 2 * ov, 0.18, 0.18); box("gold", s * (L / 2 + ov), top + 0.05, 0, 0.18, 0.18, S + 2 * ov); }
      if (main) {
        const r = Math.min(2.6, S * 0.2), drum = top + rise * 0.5;
        solid(holder, "plaster", new THREE.CylinderGeometry(r, r, rise, 16), 0, drum + rise / 2, 0);
        solid(holder, "gold", new THREE.SphereGeometry(r * 1.08, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0, drum + rise, 0);
        box("gold", 0, drum + rise + r * 1.08 + 0.4, 0, 0.12, 0.9, 0.12);
      }
      build(holder);
      return;
    }
    if (style === "mausoleum") {   // a stone cornice, a low roof with a pediment at each end, a cross
      const rise = Math.min(1.4, S * 0.22), run = S / 2 + 0.3, tilt = Math.atan2(rise, run), base = top + 0.35;
      box("marble", 0, top + 0.12, 0, L + 0.7, 0.24, S + 0.7);
      box("stone", 0, top + 0.3, 0, L + 0.5, 0.12, S + 0.5);
      for (const side of [-1, 1]) box("stone", 0, base + rise / 2, side * run / 2, L + 0.6, 0.16, Math.hypot(run, rise), side * tilt, 0.1);
      for (const e of [-1, 1]) {
        const gable = new THREE.Shape([new THREE.Vector2(-run + 0.1, 0), new THREE.Vector2(run - 0.1, 0), new THREE.Vector2(0, rise - 0.05)]);
        solid(holder, "marble", new THREE.ShapeGeometry(gable), e * (L / 2 + 0.25), base, 0).rotation.y = Math.PI / 2;
      }
      if (main) { box("marble", L / 2, base + rise + 0.55, 0, 0.14, 1.1, 0.14); box("marble", L / 2, base + rise + 0.75, 0, 0.14, 0.14, 0.6); }
      build(holder);
      return;
    }
    const look = GABLED[style] || GABLED.tavern, rise = look.rise(S), run = S / 2 + ov, slope = Math.hypot(run, rise), tilt = Math.atan2(rise, run);
    for (const side of [-1, 1]) {
      box(look.roof, 0, top + rise / 2 - 0.02, side * run / 2, L + 2 * ov, 0.18, slope + 0.1, side * tilt, 0.2);
      if (look.battens) for (let q = 0.12; q < 0.97; q += 0.14) box("batten", 0, top + rise * q + 0.1, side * run * (1 - q), L + 2 * ov - 0.1, 0.05, 0.1, side * tilt);
    }
    box("wood", 0, top + rise + 0.05, 0, L + 2 * ov, 0.2, 0.2);
    for (const e of [-1, 1]) {
      const gable = new THREE.Shape([new THREE.Vector2(-S / 2, 0), new THREE.Vector2(S / 2, 0), new THREE.Vector2(0, rise)]);
      solid(holder, look.gable, new THREE.ShapeGeometry(gable), e * (L / 2 - 0.02), top, 0).rotation.y = Math.PI / 2;
    }
    if (main && style === "tavern") { box("chimney", -L * 0.3, top + rise * 0.6, S * 0.1, 0.8, rise + 1.6, 0.8, 0, 0.1); box("chimney", -L * 0.3, top + rise * 1.1 + 0.89, S * 0.1, 1, 0.18, 1); }
    if (main && style === "chapel") {   // a steeple at one end of the ridge, with its cross
      const w = Math.min(1.8, S * 0.45), x = -L / 2 + w / 2, tall = rise + 1.6, tip = top + tall + 3;
      box("stone", x, top + tall / 2, 0, w, tall, w);
      pyramid(holder, "slate", x, top + tall, 0, w + 0.4, 3, w + 0.4);
      box("gold", x, tip + 0.4, 0, 0.12, 0.9, 0.12); box("gold", x, tip + 0.55, 0, 0.12, 0.12, 0.5);
    }
    build(holder);
  });
  return group;
}
