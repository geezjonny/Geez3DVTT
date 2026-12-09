// Translates a Blockcreature monster code into Lego pieces: each choice (body, limbs, eyes, horns...) becomes the
// closest bricks, cones and round pieces. Used for monster tokens in the brick look (gm-brick.html).
const U = 0.17;            // one stud, in table squares
const H = 1.2;             // a brick's height, in studs

// body -> bricks [x, y, z, wide, tall, deep] in studs (x, z at the centre, y at the bottom), where the face goes,
// how high limbs start, and how far they sit from the middle
const BODIES = {
  squid:   { bricks: [[0, 0, 0, 2, H, 2], [0, H, 0, 2, H, 2]], point: [0, 2 * H, 0, 2], face: [0, H, 1], hips: 0.5, reach: 1 },
  blob:    { bricks: [[0, 0, 0, 4, H, 4], [0, H, 0, 3, H, 3], [0, 2 * H, 0, 2, H / 2, 2]], face: [0, H + 0.4, 1.5], hips: 0.4, reach: 2 },
  orb:     { bricks: [[0, 0, 0, 2, H / 2, 2], [0, H / 2, 0, 3, 2 * H, 3], [0, 2.5 * H, 0, 2, H / 2, 2]], face: [0, 1.5 * H, 1.5], hips: 0.3, reach: 1 },
  beast:   { bricks: [[0, 0, -0.5, 2, 1.5 * H, 4], [0, H, 2, 2, 1.5 * H, 2]], face: [0, 1.9 * H, 3], hips: 0, reach: 1 },
  lion:    { bricks: [[0, 0, -0.5, 2, 1.5 * H, 4], [0, H / 2, 1.5, 3, 2.5 * H, 1], [0, H, 2.5, 2, 1.5 * H, 2]], face: [0, 1.9 * H, 3.5], hips: 0, reach: 1 },
  brute:   { bricks: [[0, 0, 0, 2, H, 2], [0, H, 0, 4, 2 * H, 2], [0, 3 * H, 0, 2, H, 2]], face: [0, 3.5 * H, 1], hips: 0, reach: 2 },
  bug:     { bricks: [[0, 0, -1.5, 3, 1.5 * H, 3], [0, 0, 0.8, 2, H, 2]], face: [0, H * 0.6, 1.8], hips: 0.5, reach: 1.5 },
  serpent: { bricks: [[0, 0, -1, 4, H, 4], [0, H, -1, 3, H, 3], [0, 2 * H, -0.5, 2, H, 2], [0, 3 * H, 0, 2, H, 2], [0, 4 * H, 0.5, 2, H, 3]], face: [0, 4.5 * H, 2], hips: 0, reach: 2 },
};

let shapes;
function geometries(THREE) {
  if (shapes) return shapes;
  const share = (g) => { g.userData.shared = true; return g; };
  return (shapes = {
    box: share(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)),
    stud: share(new THREE.CylinderGeometry(0.31, 0.31, 0.2, 10).translate(0, 0.1, 0)),
    round: share(new THREE.CylinderGeometry(0.5, 0.5, 1, 10).translate(0, 0.5, 0)),
    ball: share(new THREE.SphereGeometry(0.5, 8, 6)),
    cone: share(new THREE.ConeGeometry(0.5, 1, 10).translate(0, 0.5, 0)),
    pyramid: share(new THREE.ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4).translate(0, 0.5, 0)),
  });
}

// m: a code that has been through cleanCreature. ghost: material options for a hidden token.
// Returns the same shape as makeMini: { group, height, pose, hover }.
export function brickCreature(THREE, m, ghost = {}) {
  const G = geometries(THREE), group = new THREE.Group(), figure = new THREE.Group(), looks = new Map(), wiggly = [];
  const look = (color, glows = false) => {
    const key = color + glows;
    if (!looks.has(key)) looks.set(key, new THREE.MeshLambertMaterial({ color, emissive: glows ? color : 0x000000, emissiveIntensity: glows ? 0.7 : 0, ...ghost }));
    return looks.get(key);
  };
  const add = (into, shape, color, x, y, z, sx = 1, sy = 1, sz = 1, glows = false) => {
    const mesh = new THREE.Mesh(G[shape], look(color, glows));
    mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz); mesh.castShadow = !ghost.transparent;
    into.add(mesh);
    return mesh;
  };
  const brick = (x, y, z, w, h, d, color, studs = true) => {
    add(figure, "box", color, x, y, z, w - 0.06, h - 0.04, d - 0.06);
    if (studs) for (let i = 0; i < Math.floor(w); i++) for (let k = 0; k < Math.floor(d); k++) add(figure, "stud", color, x - Math.floor(w) / 2 + i + 0.5, y + h - 0.04, z - Math.floor(d) / 2 + k + 0.5);
  };
  // a smooth tapered piece (like Lego's tentacles and tails) through `steps` of [out, up], from (x, y, z) heading `turn`
  // radians round from the front
  const chain = (x, y, z, turn, steps, color, thick = 0.9) => {
    const g = new THREE.Group();
    g.position.set(x, y, z); g.rotation.y = turn;
    let out = 0, up = 0.3;
    const points = [new THREE.Vector3(0, up, 0), ...steps.map(([o, u]) => new THREE.Vector3(0, (up += u), (out += o)))];
    const curve = new THREE.CatmullRomCurve3(points), along = 20, around = 8;
    const tube = new THREE.TubeGeometry(curve, along, thick / 2, around), at = tube.attributes.position;
    for (let i = 0; i < at.count; i++) {   // narrow each ring towards the tip
      const ring = Math.floor(i / (around + 1)) / along, c = curve.getPointAt(ring), k = 1 - 0.6 * ring;
      at.setXYZ(i, c.x + (at.getX(i) - c.x) * k, c.y + (at.getY(i) - c.y) * k, c.z + (at.getZ(i) - c.z) * k);
    }
    const mesh = new THREE.Mesh(tube, look(color));
    mesh.castShadow = !ghost.transparent;
    g.add(mesh);
    add(g, "ball", color, 0, up, out, thick * 0.4, thick * 0.4, thick * 0.4);   // rounded tip
    figure.add(g);
    return g;
  };

  const B = BODIES[m.body], walks = ["legs", "paws", "spider"].includes(m.limbs);
  const legTall = walks ? 2 * m.limbLen : 0;
  const lift = Math.max(legTall, m.limbs === "tentacles" ? 1.4 * m.limbLen : 0);
  const wide = Math.max(...B.bricks.map((b) => b[3])), top = Math.max(...B.bricks.map((b) => b[1] + b[4])) + lift;

  B.bricks.forEach(([x, y, z, w, h, d], i) => brick(x, y + lift, z, w, h, d, m.markings === "stripes" && i % 2 ? m.accent : m.skin, !(B.point && i === B.bricks.length - 1)));
  if (B.point) { const [x, y, z, w] = B.point; add(figure, "pyramid", m.skin, x, y + lift - 0.04, z, w - 0.06, 2, w - 0.06); }
  if (m.markings === "spots" || m.markings === "runes") for (const side of [-1, 1]) for (const [dy, dz] of [[0.35, -0.4], [1.1, 0.4]]) {
    add(figure, "box", m.markings === "runes" ? m.glow : m.accent, side * B.bricks[0][3] / 2, lift + dy, dz, 0.14, 0.4, 0.4, m.markings === "runes");
  }

  // eyes: round tiles on the face, up to three to a row
  const [fx, fy, fz] = B.face, eyes = m.eyes, size = 0.55 * m.eyeSize * (eyes === 1 ? 2 : 1);
  for (let i = 0; i < eyes; i++) {
    const row = Math.floor(i / 3), inRow = Math.min(3, eyes - row * 3);
    const x = fx + (i % 3 - (inRow - 1) / 2) * (inRow === 2 ? 1 : 0.65), y = fy + lift + 0.35 - row * 0.65;
    add(figure, "round", m.glow, x, y, fz, size, 0.25, size, true).rotation.x = Math.PI / 2;
    add(figure, "round", "#15121a", x, y, fz + 0.2, size * 0.4, 0.12, size * 0.4).rotation.x = Math.PI / 2;
  }

  const low = fy + lift - (eyes > 3 ? 1.1 : 0.6);
  if (m.mouth === "beak") add(figure, "pyramid", m.accent, fx, low, fz - 0.05, 0.8, 1, 0.8).rotation.x = Math.PI / 2;
  if (m.mouth === "smile" || m.mouth === "maw") add(figure, "box", "#15121a", fx, low - 0.2, fz, 1.3, m.mouth === "maw" ? 0.7 : 0.25, 0.1);
  if (m.mouth === "fangs") for (const s of [-0.45, 0.45]) add(figure, "cone", "#f2efe4", fx + s, low + 0.2, fz + 0.15, 0.35, 0.7, 0.35).rotation.x = Math.PI;
  if (m.mouth === "tentacles") for (const s of [-0.5, 0, 0.5]) wiggly.push(chain(fx + s, low, fz, 0, [[0.3, 0], [0.15, -0.6], [0.15, -0.6]], m.accent, 0.45));

  if (m.limbs === "tentacles") for (let i = 0; i < m.count; i++) {
    const turn = (i + 0.5) / m.count * Math.PI * 2, r = B.reach * 0.75, k = m.limbLen;
    wiggly.push(chain(Math.sin(turn) * r, lift + B.hips, Math.cos(turn) * r, turn, [[0.1, -0.4], [0.65 * k, -0.6 * k], [0.75 * k, -0.3 * k], [0.8 * k, 0], [0.55 * k, 0.5 * k]], m.skin));
  }
  if (walks) for (let i = 0; i < m.count; i++) {
    const side = i % 2 ? 1 : -1, pairs = m.count / 2, z = pairs === 1 ? 0 : 1.2 - Math.floor(i / 2) * 2.7 / (pairs - 1);
    if (m.limbs === "spider") {
      const x = side * (B.reach + 1.2);
      add(figure, "box", m.skin, side * (B.reach + 0.5), lift + 0.2, z, 1.6, 0.35, 0.4);
      add(figure, "round", m.skin, x, 0, z, 0.5, lift + 0.55, 0.5);
    } else {
      const x = side * (m.count === 2 ? 0.6 : B.reach * 0.75);
      add(figure, "round", m.skin, x, 0, z, 0.85, lift, 0.85);
      brick(x, 0, z + 0.3, 1, 0.5, m.limbs === "paws" ? 1.5 : 1, m.limbs === "paws" ? m.accent : m.skin);
    }
  }
  if (m.arms !== "none") for (const side of [-1, 1]) {
    const x = side * (wide / 2 + 0.4), y = lift + Math.max(B.hips, top - lift - 2 * H);
    if (m.arms === "tentacles") { wiggly.push(chain(x, y, 0, side * 0.9, [[0.2, -0.2], [0.6, -0.5], [0.7, -0.3], [0.6, 0.3]], m.skin, 0.8)); continue; }
    add(figure, "round", m.skin, x, y - 1.2, 0.2, 0.8, 1.8, 0.8).rotation.z = side * 0.3;
    const hx = x + side * 0.35;
    if (m.arms === "pincers") for (const s of [-0.3, 0.3]) add(figure, "pyramid", m.accent, hx + s, y - 1.2, 0.5, 0.4, 1.3, 0.4).rotation.set(Math.PI / 2, 0, -s);
    else for (const s of [-0.3, 0, 0.3]) add(figure, "cone", "#f2efe4", hx + s, y - 1.3, 0.35, 0.25, 0.65, 0.25).rotation.x = Math.PI * 0.8;
  }

  const headZ = fz - 1;
  if (m.horns === "horns" || m.horns === "antlers") for (const s of [-1, 1]) {
    add(figure, "cone", m.accent, s * 0.8, top - 0.2, headZ, 0.55, 1.6, 0.55).rotation.z = -s * 0.5;
    if (m.horns === "antlers") add(figure, "cone", m.accent, s * 1.3, top + 0.3, headZ, 0.35, 1, 0.35).rotation.z = -s * 1.4;
  }
  if (m.horns === "spikes") for (const [x, z] of [[-0.8, 0], [0.8, 0], [0, -0.8], [0, 0.8]]) add(figure, "cone", m.accent, x, top - 0.2, headZ + z, 0.45, 1.1, 0.45).rotation.set(z * 0.5, 0, -x * 0.5);
  if (m.horns === "crown") for (let i = 0; i < 6; i++) add(figure, "cone", "#e0b02c", Math.sin(i * Math.PI / 3) * 0.75, top + 0.1, headZ + Math.cos(i * Math.PI / 3) * 0.75, 0.4, 0.9, 0.4);

  const back = Math.min(...B.bricks.map((b) => b[2] - b[5] / 2)), spine = lift + B.bricks[0][4];
  if (m.back === "spines") for (let z = 0.5; z > back; z -= 0.9) add(figure, "cone", m.accent, 0, spine, z, 0.55, 1, 0.55);
  if (m.back === "fins") for (const s of [-1, 1]) add(figure, "box", m.accent, s * (wide / 2 + 0.5), lift + 1.2, -0.2, 1.4, 0.3, 1).rotation.z = s * 0.5;
  if (m.back.endsWith("wings")) for (const s of [-1, 1]) {
    // three plates stepping out and up, each shorter than the last
    const color = m.back === "batwings" ? m.accent : "#e8e2d4";
    for (let i = 0; i < 3; i++) add(figure, "box", color, s * (wide / 2 + 0.7 + i * 1.2), spine + i * 0.6, -0.5 - i * 0.25, 1.3, 0.3, 2.4 - i * 0.6).rotation.z = s * 0.45;
  }
  if (m.tail !== "none") {
    wiggly.push(chain(0, lift + 0.4, back - 0.3, Math.PI, [[0, 0], [0.7, -0.1], [0.7, -0.1], [0.7, 0.2], [0.5, 0.5]], m.skin));
    const end = [0, lift + 1.6, back - 2.9];
    if (m.tail === "spiked" || m.tail === "stinger") add(figure, "pyramid", m.accent, ...end, 0.8, 1.2, 0.8);
    if (m.tail === "fish") add(figure, "box", m.accent, ...end, 1.8, 0.25, 0.9);
    if (m.tail === "lion") add(figure, "round", m.accent, ...end, 0.9, 0.9, 0.9);
  }

  const floating = m.float === "yes", rise = floating ? 0.8 : 0;
  figure.position.y = rise * U * m.size;
  figure.scale.setScalar(U * m.size);
  group.add(figure);
  const rest = wiggly.map((g) => g.rotation.y);
  return {
    group,
    height: (top + (B.point ? 2 : 0.5) + rise) * U * m.size,
    pose: () => {},   // shortcut: bricks do not act out attacks or walks; add per-limb poses when that is missed
    hover: (t) => {
      if (floating) figure.position.y = (rise + Math.sin(t * 2.2) * 0.25) * U * m.size;
      wiggly.forEach((g, i) => { g.rotation.y = rest[i] + Math.sin(t * 1.8 + i * 1.7) * 0.16; });
    },
  };
}
