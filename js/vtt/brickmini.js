// Translates a Blockcreature monster code into Lego pieces: each choice (body, limbs, eyes, horns...) becomes the
// closest bricks, cones and round pieces. Used for monster tokens in the brick look and by blockcreature.html?brick.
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
  ooze:    { bricks: [[0, 0, 0, 4, H / 2, 4], [0, H / 2, 0, 2, 2 * H, 2], [0, 2.5 * H, 0, 4, 1.5 * H, 2], [0, 4 * H, 0, 2, H, 2]], face: [0, 4.5 * H, 1], hips: 0, reach: 2 },
  figure:  { bricks: [[0, 0, 0, 2, 2 * H, 2], [0, 2 * H, 0, 3, 2 * H, 2], [0, 4 * H, 0, 2, H, 2]], face: [0, 4.5 * H, 1], hips: 0, reach: 1.5 },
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

  // a four-legged beast with a dragon head gets its own long, winged build
  if (m.body === "beast" && m.head === "dragon" && (m.limbs === "legs" || m.limbs === "paws")) return finish(dragon(), 5);

  const B = BODIES[m.body], walks = ["legs", "paws", "spider", "hooves"].includes(m.limbs);
  const legTall = walks ? 2 * m.limbLen : 0;
  const lift = Math.max(legTall, m.limbs === "tentacles" ? 1.4 * m.limbLen : 0);
  const wide = Math.max(...B.bricks.map((b) => b[3])), top = Math.max(...B.bricks.map((b) => b[1] + b[4])) + lift;

  B.bricks.forEach(([x, y, z, w, h, d], i) => brick(x, y + lift, z, w, h, d, m.markings === "stripes" && i % 2 ? m.accent : m.skin, !(B.point && i === B.bricks.length - 1)));
  if (B.point) { const [x, y, z, w] = B.point; add(figure, "pyramid", m.skin, x, y + lift - 0.04, z, w - 0.06, 2, w - 0.06); }
  if (m.markings === "spots" || m.markings === "runes") for (const side of [-1, 1]) for (const [dy, dz] of [[0.35, -0.4], [1.1, 0.4]]) {
    add(figure, "box", m.markings === "runes" ? m.glow : m.accent, side * B.bricks[0][3] / 2, lift + dy, dz, 0.14, 0.4, 0.4, m.markings === "runes");
  }

  // a chosen head is its own block on the front of the body; "auto" wears the face on the body
  let [fx, fy, fz] = B.face, crown = top, mouthZ;
  if (m.head !== "auto") {
    const s = m.headSize, w = 2.2 * s, h = 2 * s, d = 1.6 * s, y = fy + lift - h / 2, z = fz + d / 2 - 0.4;
    const bone = "#e8dfc8", hide = m.head === "skull" ? bone : m.skin;
    brick(fx, y, z, w, h, d, hide);
    crown = Math.max(top, y + h);
    fz = z + d / 2;
    if (m.head === "beast" || m.head === "dragon") {
      const long = (m.head === "dragon" ? 1.5 : 0.8) * s;
      brick(fx, y + 0.25 * s, fz + long / 2, 1.3 * s, 0.6 * s, long, hide, false);
      for (const side of [-1, 1]) add(figure, "pyramid", m.accent, fx + side * 0.75 * s, y + h, z - 0.2, 0.55 * s, (m.head === "beast" ? 0.9 : 0.5) * s, 0.55 * s);
      mouthZ = fz + long;
    }
    if (m.head === "skull") brick(fx, y - 0.4 * s, z + 0.2, 1.4 * s, 0.4 * s, d * 0.7, bone, false);
    if (m.head === "bird") add(figure, "pyramid", "#e8a83a", fx, y + 0.65 * s, fz - 0.05, 0.9 * s, 1.5 * s, 0.7 * s).rotation.x = Math.PI / 2;
    if (m.head === "pharaoh") {
      brick(fx, y + h, z - 0.15, w + 0.5, 0.5 * s, d, m.accent);
      for (const side of [-1, 1]) brick(fx + side * (w / 2 + 0.25), y - 0.5 * s, z - 0.2, 0.5, h + 0.5 * s, d * 0.8, m.accent, false);
      add(figure, "box", "#e0b02c", fx, y + h - 0.25 * s, fz, w, 0.25 * s, 0.15);
      crown += 0.5 * s;
    }
    fy = y + h * 0.6 - lift;
  }
  mouthZ ??= fz;

  // eyes: round tiles on the face, up to three to a row
  const eyes = m.eyes, size = 0.55 * m.eyeSize * (eyes === 1 ? 2 : 1);
  for (let i = 0; i < eyes; i++) {
    const row = Math.floor(i / 3), inRow = Math.min(3, eyes - row * 3);
    const x = fx + (i % 3 - (inRow - 1) / 2) * (inRow === 2 ? 1 : 0.65), y = fy + lift + 0.35 - row * 0.65;
    add(figure, "round", m.glow, x, y, fz, size, 0.25, size, true).rotation.x = Math.PI / 2;
    add(figure, "round", "#15121a", x, y, fz + 0.2, size * 0.4, 0.12, size * 0.4).rotation.x = Math.PI / 2;
  }

  const low = fy + lift - (eyes > 3 ? 1.1 : 0.6) * (m.head === "auto" ? 1 : m.headSize);
  if (m.mouth === "beak") add(figure, "pyramid", m.accent, fx, low, mouthZ - 0.05, 0.8, 1, 0.8).rotation.x = Math.PI / 2;
  if (m.mouth === "smile" || m.mouth === "maw") add(figure, "box", "#15121a", fx, low - 0.2, mouthZ, 1.3, m.mouth === "maw" ? 0.7 : 0.25, 0.1);
  if (m.mouth === "fangs") for (const s of [-0.45, 0.45]) add(figure, "cone", "#f2efe4", fx + s, low + 0.2, mouthZ + 0.15, 0.35, 0.7, 0.35).rotation.x = Math.PI;
  if (m.mouth === "tentacles") for (const s of [-0.5, 0, 0.5]) wiggly.push(chain(fx + s, low, mouthZ, 0, [[0.3, 0], [0.15, -0.6], [0.15, -0.6]], m.accent, 0.45));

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
    add(figure, "cone", m.accent, s * 0.8, crown - 0.2, headZ, 0.55, 1.6, 0.55).rotation.z = -s * 0.5;
    if (m.horns === "antlers") add(figure, "cone", m.accent, s * 1.3, crown + 0.3, headZ, 0.35, 1, 0.35).rotation.z = -s * 1.4;
  }
  if (m.horns === "spikes") for (const [x, z] of [[-0.8, 0], [0.8, 0], [0, -0.8], [0, 0.8]]) add(figure, "cone", m.accent, x, crown - 0.2, headZ + z, 0.45, 1.1, 0.45).rotation.set(z * 0.5, 0, -x * 0.5);
  if (m.horns === "crown") for (let i = 0; i < 6; i++) add(figure, "cone", "#e0b02c", Math.sin(i * Math.PI / 3) * 0.75, crown + 0.1, headZ + Math.cos(i * Math.PI / 3) * 0.75, 0.4, 0.9, 0.4);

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

  return finish(Math.max(top + (B.point ? 2 : 0.5), crown + 0.5), wide);

  // Low and long with fanned wings, after Lego's Creator "Medieval Dragon". z is forward, in studs.
  // Returns its height in studs.
  function dragon() {
    const g = new THREE.Group(), k = 0.75;
    g.scale.setScalar(k);
    figure.add(g);
    const skin = m.skin, ivory = "#e9dcb0", black = "#26242a";
    const belly = m.markings === "stripes" ? m.accent
      : "#" + [1, 3, 5].map((i, n) => Math.round((parseInt(skin.slice(i, i + 2), 16) + [255, 235, 90][n] * 2) / 3).toString(16).padStart(2, "0")).join("");
    // a brick lying along the line from [z, y] to [z, y]
    const beam = ([z0, y0], [z1, y1], wide, tall, color, { x = 0, studs = false, into = g } = {}) => {
      const part = new THREE.Group(), long = Math.hypot(z1 - z0, y1 - y0);
      part.position.set(x, (y0 + y1) / 2, (z0 + z1) / 2); part.rotation.x = -Math.atan2(y1 - y0, z1 - z0);
      into.add(part);
      add(part, "box", color, 0, -tall / 2, 0, wide, tall, long + 0.15);
      if (studs) for (let i = 0; i < Math.floor(long / 0.7); i++) for (const dx of wide > 1.2 ? [-0.35, 0.35] : [0]) add(part, "stud", color, dx, tall / 2, (i - (Math.floor(long / 0.7) - 1) / 2) * 0.7);
    };
    const spike = (z, y, size, tip = -0.6) => { add(g, "cone", m.accent, 0, y, z, size * 0.55, size, size * 0.55).rotation.x = tip; };

    // body and neck, pale underneath
    beam([-2.3, 3], [0.1, 3.5], 2, 1.6, skin, { studs: true });
    beam([-0.2, 3.5], [1.8, 4.6], 2.2, 1.8, skin, { studs: true });
    beam([1.5, 4.5], [2.8, 5.8], 1.3, 1.2, skin, { studs: true });
    beam([2.6, 5.7], [3.9, 6.4], 1.1, 1, skin);
    beam([-2, 2.2], [0.1, 2.65], 1.5, 0.45, belly);
    beam([0.1, 2.65], [2, 3.7], 1.7, 0.5, belly);
    beam([2.1, 4], [3.1, 5.1], 1, 0.45, belly);
    beam([3, 5.15], [4, 5.9], 0.85, 0.35, belly);
    for (const [z, y] of [[-1.8, 3.7], [-0.9, 3.9], [0.1, 4.3], [1, 5.4], [2, 5.9], [2.8, 6.4]]) spike(z, y, 0.8);

    // head: heavy brow, long snout, open jaw
    beam([3.6, 6.6], [4.9, 6.6], 1.5, 1.1, skin, { studs: true });
    beam([4.8, 6.5], [6.4, 6.25], 1.1, 0.6, skin, { studs: true });
    beam([4.2, 5.9], [6, 5.35], 0.9, 0.35, skin);
    beam([4.5, 6.05], [5.8, 5.65], 0.5, 0.14, "#c4457a");
    if (m.mouth !== "none") for (const x of [-0.45, 0.45]) for (const z of [5.1, 5.65, 6.2]) {
      add(g, "cone", ivory, x, 6.05 - (z - 4.8) * 0.17, z, 0.2, 0.42, 0.2).rotation.x = Math.PI;
      add(g, "cone", ivory, x * 0.8, 6 - (z - 4.5) * 0.3, z - 0.3, 0.18, 0.32, 0.18);
    }
    if (m.mouth === "tentacles") for (const s of [-0.4, 0, 0.4]) wiggly.push(chain(s * k, 5.6 * k, 5.4 * k, 0, [[0.35, -0.2], [0.2, -0.7], [0.2, -0.7]], m.accent, 0.4));
    for (const s of [-1, 1]) {
      if (m.eyes) { // narrow slits, slanting down to the snout under a heavy brow
        const size = 0.68 * m.eyeSize, eye = new THREE.Group();
        eye.position.set(s * 0.84, 6.68, 4.55); eye.rotation.set(0.42, -s * 0.25, 0);
        g.add(eye);
        add(eye, "box", m.glow, 0, -size * 0.35, 0, 0.16, size * 0.6, size, true);
        add(eye, "box", "#15121a", s * 0.08, -size * 0.35, size * 0.12, 0.05, size * 0.6, size * 0.22);
        add(eye, "box", black, s * 0.04, size * 0.2, 0, 0.34, 0.26, size * 1.35);
      }
      if (m.horns === "none") continue;
      const color = m.horns === "crown" ? "#e0b02c" : ivory;
      add(g, "cone", color, s * 0.55, 6.95, 3.8, 0.45, 1.9, 0.45).rotation.set(-1.05, 0, -s * 0.35);
      add(g, "cone", color, s * 0.7, 6.4, 3.8, 0.35, 1.3, 0.35).rotation.set(-1.5, 0, -s * 0.5);
      add(g, "cone", color, s * 0.4, 7.05, 4.7, 0.25, 0.7, 0.25).rotation.x = -0.7;
    }

    for (const s of [-1, 1]) {
      const x = s * 1.45;
      // hind leg: haunch, backward shin, clawed foot
      beam([-1.5, 3.4], [-0.5, 1.9], 0.8, 1.2, skin, { x, studs: true });
      beam([-0.5, 1.9], [-2, 0.7], 0.65, 0.75, skin, { x });
      beam([-2.2, 0.3], [-0.9, 0.3], 0.95, 0.55, skin, { x });
      // front leg reaching forward
      beam([1.2, 3.9], [1.7, 2.1], 0.7, 0.85, skin, { x });
      beam([1.7, 2.1], [2.8, 0.55], 0.55, 0.65, skin, { x });
      beam([2.6, 0.3], [3.4, 0.3], 0.85, 0.5, skin, { x });
      for (const [y, z] of [[1.9, -0.5], [2.1, 1.7]]) add(g, "ball", black, x + s * 0.2, y, z, 0.85, 0.85, 0.85);
      for (const z of [-0.65, 3.6]) for (const dx of [-0.3, 0, 0.3]) add(g, "cone", ivory, x + dx, 0.32, z, 0.22, 0.75, 0.22).rotation.x = Math.PI * 0.6;

      if (!m.back.endsWith("wings")) continue;
      // wing: an arm up to the wrist, then fingers fanning back with skin between them
      const wing = new THREE.Group();
      wing.position.set(s * 1, 4.7, 0.6); wing.rotation.set(0, -s * 0.5, -s * 0.95);
      g.add(wing);
      const web = m.back === "batwings" ? m.accent : "#e8e2d4";
      const wrist = [-0.4, 2.7], tips = [[-5.8, 6], [-7, 4.3], [-6.4, 2.6], [-5, 1.2], [-3, 0.3]];
      const edge = [[0.4, 0], wrist, tips[0]];
      for (let i = 1; i < tips.length; i++) edge.push([(tips[i - 1][0] + tips[i][0]) * 0.4, (tips[i - 1][1] + tips[i][1]) * 0.4 + wrist[1] * 0.2], tips[i]);
      edge.push([-1, 0]);
      const shape = new THREE.Shape(edge.map(([z, y]) => new THREE.Vector2(z, y)));
      const skinOf = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.14, bevelEnabled: false }).translate(0, 0, -0.07).rotateY(-Math.PI / 2), look(web));
      skinOf.castShadow = !ghost.transparent;
      wing.add(skinOf);
      beam([0, 0], wrist, 0.6, 0.65, m.accent, { into: wing, studs: true });
      for (const [z, y] of tips) {
        beam(wrist, [z, y], 0.34, 0.34, black, { into: wing });
        add(wing, "cone", m.accent, 0, y, z, 0.4, 0.9, 0.4).rotation.x = Math.atan2(z - wrist[0], y - wrist[1]);
      }
      add(wing, "ball", black, 0, wrist[1], wrist[0], 0.9, 0.9, 0.9);
      add(wing, "cone", ivory, 0, wrist[1] + 0.2, wrist[0] + 0.2, 0.35, 1.1, 0.35).rotation.x = 0.7;
    }
    if (m.markings === "spots" || m.markings === "runes") for (const s of [-1, 1]) for (const [y, z] of [[3.4, -1], [3.8, 0.4], [4.4, 1.2]]) {
      add(g, "box", m.markings === "runes" ? m.glow : m.accent, s * 1.12, y, z, 0.14, 0.4, 0.4, m.markings === "runes");
    }
    if (m.tail !== "none") {
      const path = [[-2.1, 3], [-3.6, 2.4], [-5.1, 1.9], [-6.5, 1.3], [-7.9, 1], [-9, 1.4]];
      for (let i = 0; i + 1 < path.length; i++) {
        const thick = 1.3 - i * 0.26;
        beam(path[i], path[i + 1], thick, thick, skin, { studs: i < 2 });
        spike(path[i + 1][0] + 0.5, path[i + 1][1] + thick * 0.35, 0.75 - i * 0.1);
      }
      if (m.tail === "fish") add(g, "box", m.accent, 0, 1.35, -9.2, 1.8, 0.25, 0.9);
      else if (m.tail === "lion") add(g, "ball", m.accent, 0, 1.45, -9.2, 1, 1, 1);
      else add(g, "pyramid", m.accent, 0, 1.38, -8.9, 0.8, 1.2, 0.8).rotation.x = -1.2;
    }
    return 8.5 * k;
  }

  function finish(tall, wide) {
  const floating = m.float === "yes", rise = floating ? 0.8 : 0;
  figure.position.y = rise * U * m.size;
  figure.scale.set(U * m.size * m.bulk, U * m.size, U * m.size * m.bulk);
  const body = new THREE.Group(), unit = U * m.size; // poses move body, hovering moves figure inside it
  body.add(figure);
  group.add(body);
  if (m.aura === "yes") for (let i = 0; i < 16; i++) add(group, "round", m.glow, Math.sin(i * Math.PI / 8) * (wide / 2 + 2) * unit, 0, Math.cos(i * Math.PI / 8) * (wide / 2 + 2) * unit, 0.5 * unit, 0.15 * unit, 0.5 * unit, true);
  const rest = wiggly.map((g) => g.rotation.y);
  return {
    group,
    height: (tall + rise) * unit,
    // shortcut: the whole build hops, lunges and leans; add per-limb poses when that is missed
    pose: (name, t) => {
      const beat = Math.abs(Math.sin(t * 8)), once = Math.sin(Math.PI * Math.min(1, t / 0.77));
      let y = 0, z = 0, tilt = 0, turn = 0, roll = 0;
      if (name === "walk") { y = beat * 0.35; tilt = 0.06; }
      else if (name === "attack") { z = once * 3; tilt = once * 0.25; }
      else if (name === "hurt") { z = -once * 1.5; tilt = -once * 0.4; }
      else if (["cheer", "jump", "laugh", "fart"].includes(name)) y = beat * 2;
      else if (name === "dance") { y = beat; turn = t * 4; }
      else if (["bow", "facepalm", "cry"].includes(name)) tilt = 0.35 * Math.min(1, t * 4);
      else if (name === "yes") tilt = Math.sin(t * 13) * 0.12;
      else if (name === "no") turn = Math.sin(t * 13) * 0.3;
      else if (name === "wave" || name === "flex" || name === "shrug" || name === "point") roll = Math.sin(t * 7) * 0.12;
      else if (name === "sleep") roll = 0.25;
      body.position.set(0, y * unit, z * unit);
      body.rotation.set(tilt, turn, roll);
    },
    hover: (t) => {
      if (floating) figure.position.y = (rise + Math.sin(t * 2.2) * 0.25) * U * m.size;
      wiggly.forEach((g, i) => { g.rotation.y = rest[i] + Math.sin(t * 1.8 + i * 1.7) * 0.16; });
    },
  };
  }
}
