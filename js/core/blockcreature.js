// Blockcreature's monsters, built from the same faceted kit as the Blockfolk heroes (blockfolk.js passes it in, and
// merges the result into a mini). Units match the heroes: a human is about 18 tall. +z is the front.
import * as THREE from "three";
import { MONSTER_PARTS } from "./monsterparts-data.js";
import { PARTS as SPHINX } from "./sphinxparts-data.js";

const BONE = "#e8dfc8", DARK = "#160d14";
const at = (name) => SPHINX[name].at.map((n) => n / 100); // a sphinx part's joint in the assembled creature

// Eyes on the face, as fractions of its radius: [x, y, size]
function eyeSpots(n) {
  const pair = (x, y, r) => [[-x, y, r], [x, y, r]];
  if (n === 1) return [[0, 0.15, 1.9]];
  if (n <= 3) return [...pair(0.38, 0.12, 1.1), ...(n === 3 ? [[0, 0.55, 0.9]] : [])];
  if (n <= 5) return [...pair(0.34, 0.02, 1), ...pair(0.58, 0.42, 0.8), ...(n === 5 ? [[0, 0.55, 0.8]] : [])];
  return [...pair(0.35, -0.12, 1.12), ...pair(0.73, 0.32, 0.82), ...pair(0.26, 0.5, 0.75), ...(n === 7 ? [[0, 0.8, 0.6]] : n === 8 ? pair(0.66, -0.25, 0.6) : [])];
}

// The part of a mesh where every keep(point) is zero or more, cut cleanly along that line.
export function clipped(geometry, ...keeps) {
  let from = (geometry.index ? geometry.toNonIndexed() : geometry).attributes.position;
  let points = Array.from({ length: from.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(from, i));
  for (const keep of keeps) {
    const out = [];
    for (let i = 0; i < points.length; i += 3) {
      const corners = [];
      for (let k = 0; k < 3; k++) {
        const a = points[i + k], b = points[i + (k + 1) % 3], u = keep(a), v = keep(b);
        if (u >= 0) corners.push(a);
        if ((u >= 0) !== (v >= 0)) corners.push(a.clone().lerp(b, u / (u - v)));
      }
      for (let k = 2; k < corners.length; k++) out.push(corners[0], corners[k - 1], corners[k]);
    }
    points = out;
  }
  return new THREE.BufferGeometry().setFromPoints(points.map((p) => p.clone()));
}

// where an ooze's big hand ends up, from its shoulder; side -1 is the figure's right
export const oozeHand = (s, ll) => [s * 3.2 * ll, (s > 0 ? -4.2 : -5.4) * ll, (s > 0 ? 3.2 : 1.6) * ll];

// Animal heads, in head radii. skull and jaw rings are [z, half width, half height, middle y]; eye is [x, y, z];
// turn: how far round to the side the eyes face; bite: how low the upper teeth start
const ANIMALS = {
  beast: { skull: [[-0.9, 0.45, 0.45, 0.05], [-0.4, 0.88, 0.8, 0.05], [0.2, 0.9, 0.74, 0.05], [0.65, 0.66, 0.52, -0.04], [1, 0.42, 0.33, -0.2], [1.6, 0.32, 0.26, -0.25], [1.95, 0.22, 0.18, -0.26]], jaw: [[0.1, 0.55, 0.2, -0.55], [0.8, 0.34, 0.15, -0.62], [1.7, 0.18, 0.1, -0.6]], eye: [0.4, 0.13, 0.86], turn: 0.55, scowl: 0.38, bite: 0.42, ears: "point", ear: 1.05, ruff: true },
  cat: { skull: [[-0.9, 0.5, 0.5, 0.05], [-0.4, 0.95, 0.85, 0.05], [0.25, 0.95, 0.8, 0.05], [0.65, 0.75, 0.6, -0.08], [1, 0.52, 0.38, -0.2], [1.35, 0.36, 0.26, -0.22]], jaw: [[0.1, 0.6, 0.22, -0.55], [0.7, 0.42, 0.17, -0.6], [1.2, 0.22, 0.12, -0.56]], eye: [0.45, 0.12, 0.92], turn: 0.4, scowl: 0.3, bite: 0.44, ears: "point", ear: 0.7, ruff: true },
  bear: { skull: [[-0.9, 0.6, 0.6, 0.05], [-0.4, 1.05, 0.95, 0.05], [0.3, 1, 0.85, 0], [0.75, 0.6, 0.52, -0.15], [1.25, 0.42, 0.36, -0.22], [1.6, 0.3, 0.26, -0.24]], jaw: [[0.1, 0.65, 0.25, -0.6], [0.9, 0.35, 0.17, -0.65], [1.45, 0.22, 0.12, -0.6]], eye: [0.45, 0.16, 0.9], turn: 0.4, scowl: 0.25, bite: 0.5, ears: "round" },
  horse: { skull: [[-0.8, 0.45, 0.55, 0.1], [-0.2, 0.68, 0.75, 0.05], [0.5, 0.62, 0.68, -0.05], [1.2, 0.42, 0.48, -0.3], [1.9, 0.36, 0.4, -0.5], [2.35, 0.4, 0.38, -0.6]], jaw: [[0, 0.5, 0.25, -0.55], [0.9, 0.3, 0.18, -0.75], [2.2, 0.25, 0.12, -0.92]], eye: [0.66, 0.18, 0.4], turn: 1.25, scowl: 0.1, bite: 0.88, ears: "point", ear: 1.1, nostrils: true, mane: true },
  boar: { skull: [[-0.9, 0.55, 0.55, 0.05], [-0.3, 0.95, 0.85, 0.05], [0.35, 0.85, 0.72, -0.05], [0.9, 0.5, 0.45, -0.22], [1.6, 0.36, 0.32, -0.3], [1.75, 0.42, 0.38, -0.3]], jaw: [[0.1, 0.55, 0.22, -0.6], [0.9, 0.3, 0.16, -0.68], [1.5, 0.2, 0.11, -0.66]], eye: [0.55, 0.24, 0.66], turn: 0.75, scowl: 0.4, bite: 0.56, ears: "point", ear: 0.8, snout: true, tusks: true, mane: true },
  croc: { skull: [[-0.6, 0.6, 0.4, 0], [0, 0.82, 0.5, 0.05], [0.6, 0.55, 0.34, -0.05], [1.4, 0.4, 0.2, -0.15], [2.4, 0.34, 0.18, -0.18], [3, 0.38, 0.2, -0.16]], jaw: [[-0.2, 0.72, 0.2, -0.42], [1, 0.42, 0.13, -0.48], [2.9, 0.32, 0.1, -0.45]], eye: [0.42, 0.48, 0.42], turn: 0.8, scowl: 0.2, bite: 0.3, nostrils: true },
  bull: { skull: [[-0.9, 0.6, 0.6, 0.05], [-0.4, 1, 0.9, 0.05], [0.3, 0.9, 0.8, 0], [0.9, 0.6, 0.58, -0.25], [1.5, 0.62, 0.45, -0.35]], jaw: [[0.1, 0.6, 0.24, -0.62], [0.9, 0.45, 0.18, -0.75], [1.4, 0.42, 0.13, -0.74]], eye: [0.62, 0.18, 0.7], turn: 0.8, scowl: 0.42, bite: 0.7, ears: "point", ear: 0.5, nostrils: true, horns: true },
};

export function buildCreature(c, kit) {
  const { grp, sph, cyl, cone, box, add, T, glow, gel, shade, random, MM, GOLD } = kit;
  const rnd = random(29), model = new THREE.Group(), limbs = [];
  const { skin, accent, bulk: k, limbLen: ll } = c, dark = shade(skin, -0.3), pale = shade(skin, 0.28);
  const joint = (parent, kind, x, y, z, side = 1, phase = 0) => { const g = grp(parent, x, y, z); g.rotation.order = "YXZ"; limbs.push({ node: g, kind, side, phase }); return g; };
  // a tapering rod from a to b
  const rod = (p, a, b, r0, r1, hex, segments = 6) => {
    const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), d = to.clone().sub(from), m = cyl(p, r1, r0, d.length(), hex, 0, 0, 0, segments);
    m.position.copy(from).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return m;
  };

  // one continuous tube: a ring around each [x, y, z, radius] of the path, joined band by band, pale underneath
  const sweep = (path, hexOf, parent = body) => {
    const mids = path.map(([x, y, z]) => new THREE.Vector3(x, y, z));
    let side = null;
    const rings = path.map(([, , , r], i) => {
      const ahead = mids[Math.min(i + 1, mids.length - 1)].clone().sub(mids[Math.max(i - 1, 0)]).normalize();
      side ||= new THREE.Vector3(0, 1, 0).cross(ahead);
      side.addScaledVector(ahead, -side.dot(ahead)).normalize(); // carried along, so the tube never twists
      const top = ahead.clone().cross(side);
      return Array.from({ length: 8 }, (_, j) => { const a = j / 8 * Math.PI * 2; return mids[i].clone().addScaledVector(side, Math.cos(a) * r * k).addScaledVector(top, Math.sin(a) * r * k); });
    });
    for (let i = 0; i + 1 < rings.length; i++) {
      const hide = [], belly = [], rising = mids[i + 1].y - mids[i].y > 0.6 * mids[i + 1].distanceTo(mids[i]);
      const under = new THREE.Vector3(0, rising ? 0 : -1, rising ? 1 : 0);
      for (let j = 0; j < 8; j++) {
        const a = rings[i][j], b = rings[i][(j + 1) % 8], d = rings[i + 1][j], e = rings[i + 1][(j + 1) % 8];
        const out = a.clone().add(b).add(d).add(e).multiplyScalar(0.25).sub(mids[i].clone().add(mids[i + 1]).multiplyScalar(0.5)).normalize();
        (out.dot(under) > 0.75 ? belly : hide).push(a, b, e, a, e, d);
      }
      for (const [points, hex] of [[hide, hexOf(i)], [belly, pale]]) if (points.length) add(parent, new THREE.BufferGeometry().setFromPoints(points), hex);
    }
  };

  // a Blockbench part (art/sphinx.bbmodel) hung on its joint: sized by s, moved by [x, y, z]
  const colors = { skin, accent, dark: shade(skin, -0.45), pale: shade(skin, 0.4), glow: glow(c.glow), bone: BONE, gold: GOLD };
  const piece = (parent, name, s = [1, 1, 1], offset = []) => {
    const { v, f } = SPHINX[name];
    for (const [slot, ids] of Object.entries(f)) {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(ids.flatMap((i) => s.map((by, axis) => v[i * 3 + axis] * by / 100)), 3));
      g.computeVertexNormals(); // glowing slots too: merging with other glowing meshes needs the same attributes
      add(parent, g, colors[slot], ...offset);
    }
  };

  if (c.body === "swarm") return swarm();
  const floating = c.float === "yes", paws = c.limbs === "paws", hoofed = c.limbs === "hooves", walking = hoofed || c.limbs === "legs", legged = paws || walking || c.limbs === "spider";
  const stand = walking || paws ? 4.6 * ll : c.limbs === "spider" ? 3 * ll : c.limbs === "tentacles" ? 2.2 * ll : 0;
  const lift = stand + (floating ? (c.limbs === "tentacles" ? 1.2 : 3) : 0);
  const body = grp(model, 0, lift, 0);

  // ---- body: sets the shape, where things attach, and where the face goes when there is no separate head
  let B; // { rx, rz, top, mid, front: {y, z, rx, ry, rz}, headAt, rear: [y, z], back: [[y, z]] }
  const shell = (rings, n = 9, cols = [dark, skin, skin, skin, skin, pale]) => T(body, rings.map(([y, x, z, ox = 0, oz = 0]) => [y, x * k, z * k, ox, oz * k]), { n, cols });
  if (c.body === "squid") {
    shell([[0.1, 1.7, 1.7], [1.2, 3.4, 3.2], [3.0, 3.8, 3.5], [4.8, 3.3, 3.0, 0, -0.4], [6.6, 2.2, 2.0, 0, -1.3], [8.2, 1.0, 0.9, 0, -2.2], [9.1, 0.15, 0.15, 0, -2.9]]);
    B = { rx: 3.8 * k, rz: 3.5 * k, top: 8, mid: 3, front: { y: 3.1, z: 0, rx: 3.9 * k, ry: 3.9, rz: 3.55 * k }, headAt: [0, 8.6, -1], rear: [2.2, -3.2 * k], back: [[7.6, -3 * k], [6, -3.2 * k], [4.2, -3.6 * k], [2.4, -3.5 * k]] };
  } else if (c.body === "orb") {
    sph(body, 4.4, skin, 0, 4.4, 0, k, 1, k, 8);
    B = { rx: 4.4 * k, rz: 4.4 * k, top: 8.8, mid: 4, front: { y: 4.4, z: 0, rx: 4.4 * k, ry: 4.4, rz: 4.4 * k }, headAt: [0, 10, 0], rear: [3.6, -4 * k], back: [[8.4, -1.4], [7, -3.3 * k], [5, -4.3 * k], [3, -3.9 * k]] };
  } else if (c.body === "blob") {
    shell([[0, 4.6, 4.6], [0.8, 5.4, 5.2], [2.6, 4.7, 4.5], [4.6, 3.4, 3.2], [6.0, 1.7, 1.6], [6.5, 0.15, 0.15]], 10, [dark, skin, skin, pale, pale]);
    B = { rx: 5.2 * k, rz: 5 * k, top: 6.4, mid: 2.4, front: { y: 2.7, z: 0, rx: 5 * k, ry: 4.2, rz: 4.8 * k }, headAt: [0, 7.4, 0], rear: [1.4, -4.8 * k], back: [[6, -1], [4.6, -3.2 * k], [3, -4.4 * k], [1.6, -5 * k]] };
  } else if (c.body === "beast") {
    // [z, half width, half height, middle y]: round haunches, tucked waist, deep chest
    const rings = [[-5.3, 0.6, 0.7, 3.2], [-4.6, 1.7, 1.7, 3], [-3.4, 2.3, 2.2, 2.8], [-1.8, 1.7, 1.8, 3.1], [-0.4, 1.7, 1.9, 3], [1.2, 2.5, 2.7, 2.7], [2.8, 2.7, 3, 2.7], [4.1, 2.1, 2.4, 3.2], [5, 1.1, 1.3, 3.9]];
    T(body, rings.map(([z, x, y, cy]) => [z, x * k, y * k, 0, cy]), { n: 10, axis: "z", cols: [skin] });
    T(body, rings.slice(2, 8).map(([z, x, y, cy]) => [z, x * 0.62 * k, 0.5 * k, 0, cy - y * k + 0.36 * k]), { n: 8, axis: "z", cols: [pale] });
    B = { rx: 2.6 * k, rz: 5 * k, top: 2.7 + 3 * k, mid: 2.8, headAt: [0, 5.6, 5.4], rear: [3.1, -5], back: [[2.8 + 2.1 * k, -3.6], [3 + 1.8 * k, -1.4], [2.8 + 2.5 * k, 0.8], [2.7 + 2.9 * k, 2.6]] };
  } else if (c.body === "lion") {
    const oy = at("body")[1], y = (n) => oy - 4.6 + (n - oy) * k; // modelled standing 4.6 off the ground; bulk grows it round its spine
    piece(body, "body", [k, k, 1], [0, y(oy), 0]);
    const [, hy, hz] = at("head"), [, ty, tz] = at("tail");
    B = { rx: 3.3 * k, rz: 5.6, top: y(9.8), mid: y(oy), headAt: [0, y(hy), hz], rear: [y(ty), tz], back: [[y(8.95), -3.2], [y(8.2), -1], [y(8.7), 0.8], [y(9.5), 2.8]] };
  } else if (c.body === "brute") {
    shell([[0, 2.0, 1.7], [1.6, 2.6, 2.3, 0, 0.3], [4.2, 3.9, 2.8, 0, 0.1], [6.2, 4.1, 2.6, 0, -0.2], [7.6, 1.6, 1.4]], 8, [accent, skin, skin, skin]);
    B = { rx: 3.9 * k, rz: 2.6 * k, top: 7.6, mid: 3.6, headAt: [0, 8.6, 1.4], rear: [1, -2.2 * k], back: [[7.2, -2 * k], [5.8, -2.8 * k], [4, -2.8 * k], [2.2, -2.4 * k]] };
  } else if (c.body === "ooze") { // a hunched giant of jelly pouring up out of its own puddle
    sph(body, 4.4, dark, 0, 0.2, -0.3, k, 0.14, k, 8);
    for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 3.2 + rnd() * 2.6; sph(body, 0.25 + rnd() * 0.55, i % 3 ? skin : pale, Math.sin(a) * r * k, 0.35 + (i % 5 ? 0 : rnd() * 2), Math.cos(a) * r * k, 1, 0.7, 1); }
    sweep([[4.2, 0.4, -1.4, 0.2], [3.4, 0.6, 1.6, 0.7], [0.6, 1.1, 2.6, 1.2], [-2.2, 2, 1.3, 1.6], [-1.7, 3.4, -0.9, 1.7], [-0.2, 4.6, -0.8, 1.8], [0, 6, -0.3, 1.7]], () => skin);
    T(body, [[5.4, 1.6, 1.4, -0.3], [6.8, 1.8, 1.5, 0], [8.4, 2.9, 2.2, 0.2], [10, 3.9, 2.5, 0.2], [11.3, 3.4, 2.1, -0.1], [12.2, 1.4, 1.2, 0.2]].map(([y, x, z, oz]) => [y, x * k, z * k, 0, oz]), { n: 10, cols: [dark, skin, skin, skin, pale] });
    sph(body, 1.2, glow(shade(c.glow, -0.3)), 0, 9.4, 0.3, 0.8, 1.1, 0.7, 8); // the core, seen through the jelly
    for (const [x, y, z, r] of [[-2.6, 11.8, 0.4, 0.8], [2.2, 12, -0.5, 0.95], [-0.8, 11.9, -1.6, 0.7], [3.4, 9, 1.2, 0.45], [-3, 8.2, 1, 0.5]]) sph(body, r * k, pale, x * k, y, z);
    B = { rx: 3.9 * k, rz: 2.5 * k, top: 12.4, mid: 8, headAt: [0, 13, 1.1], rear: [6, -2 * k], back: [[11.6, -1.8 * k], [10.2, -2.3 * k], [8.6, -2 * k], [7, -1.5 * k]] };
  } else if (c.body === "serpent") {
    const path = Array.from({ length: 40 }, (_, i) => { const t = i / 39; if (t < 0.7) { const a = t / 0.7 * Math.PI * 3 - Math.PI * 2.4, r = 4.6 - t * 3; return [Math.cos(a) * r, 0.5 + t * 2.6, Math.sin(a) * r, 0.5 + t * 1.8]; } const u = (t - 0.7) / 0.3; return [Math.cos(Math.PI * 0.6) * 2.5 * (1 - u), 2.3 + u * 6.2, Math.sin(Math.PI * 0.6) * 2.5 * (1 - u) + u * 1.2, 1.8 - u * 0.4]; });
    sweep(path, (i) => (i % 5 ? skin : c.markings === "stripes" ? accent : dark));
    for (const i of [0, path.length - 1]) sph(body, path[i][3] * k, skin, ...path[i].slice(0, 3), 1, 1, 1, 8);
    B = { rx: 4.8 * k, rz: 4.8 * k, top: 8.5, mid: 3, headAt: [0, 9.6, 1.8], rear: [0.6, -4], back: [[8, -0.4], [6.2, -0.2], [4.4, -0.4], [3, -1.6]] };
  } else if (c.body === "bird") {
    // [z, half width, half height, middle y]: a deep breast tapering to the tail
    T(body, [[-3, 0.35, 0.3, 2.8], [-1.9, 1.15, 0.95, 2.4], [-0.2, 1.75, 1.7, 2.3], [1.2, 1.65, 1.8, 2.7], [2.3, 0.95, 1.15, 3.7]].map(([z, x, y, cy]) => [z, x * k, y * k, 0, cy]), { n: 8, axis: "z", cols: [skin] });
    sph(body, 1.35 * k, accent, 0, 2.2, 1.1, 0.95, 1.05, 0.85, 8);
    for (const a of [-0.32, 0, 0.32]) { const f = cone(body, 0.7 * k, 3.6, a ? dark : skin, Math.sin(a) * 1.6, 2.9, -4.1, 4); f.rotation.set(Math.PI / 2, 0, a); f.scale.z = 0.25; }
    if (c.back === "none") for (const s of [-1, 1]) sph(body, 1.5 * k, dark, s * 1.45 * k, 2.8, -0.5, 0.35, 0.8, 1.5, 8); // folded wings
    B = { rx: 1.7 * k, rz: 3, top: 4.4, mid: 2.4, headAt: [0, 4.4 + 1.1 * c.headSize, 2.6], rear: [2.8, -3], back: [[3.3, -1.9], [3.9, -1], [3.9, -0.2], [4.3, 1.2]] };
  } else if (c.body === "fish") {
    const rings = [[-4.2, 0.2, 0.55, 3.1], [-2.6, 0.8, 1.2, 3.05], [-0.2, 1.6, 2, 3], [2, 1.6, 1.85, 3], [3.7, 1.05, 1.15, 2.95], [4.7, 0.35, 0.4, 2.9]];
    T(body, rings.map(([z, x, y, cy]) => [z, x * k, y * k, 0, cy]), { n: 8, axis: "z", cols: [skin] });
    T(body, rings.slice(1, 5).map(([z, x, y, cy]) => [z, x * 0.75 * k, y * 0.45 * k, 0, cy - y * 0.6 * k]), { n: 8, axis: "z", cols: [pale] });
    const fin = (parent, r, h, x, y, z, rx, ry, rz) => { const f = cone(parent, r, h, accent, x, y, z, 3); f.rotation.set(rx, ry, rz); return f; };
    fin(body, 1.1, 2.6, 0, 3 + 2.6 * k, -0.6, -0.5, 0, 0).scale.x = 0.2;
    for (const s of [-1, 1]) {
      fin(joint(model, "wing", s * 1.2 * k, lift + 2.2, 1, s), 0.9, 3, s * 1.3, -0.5, -0.5, -0.5, 0, -s * 2).scale.z = 0.25;
      for (let i = 0; i < Math.min(c.eyes, 2) / 2; i++) { sph(body, 0.42 * c.eyeSize, glow(c.glow), s * 1.3 * k, 3.5, 2.7, 0.6, 1, 1, 8); sph(body, 0.24 * c.eyeSize, glow(DARK), s * (1.3 * k + 0.16 * c.eyeSize), 3.5, 2.75, 0.6, 1, 1, 8); }
    }
    const fluke = joint(model, "tail", 0, lift + 3.1, -3.9);
    for (const s of [-1, 1]) fin(fluke, 0.9, 3.2, 0, s * 1.2, -0.9, s > 0 ? -0.6 : Math.PI + 0.6, 0, 0).scale.x = 0.2;
    B = { rx: 1.6 * k, rz: 4, top: 3 + 2 * k, mid: 3, front: { y: 3, z: 1.6, rx: 1.5 * k, ry: 1.8 * k, rz: 2.9 }, headAt: [0, 4, 4], rear: [3.1, -4], back: [[3.9, -3], [4.5, -1.8], [4.9, 0.4], [4.8, 1.8]] };
  } else { // bug
    sph(body, 3.5, skin, 0, 3.4, -3.2, k, 0.85, 1.15, 8); sph(body, 2.1, dark, 0, 2.7, 1.2, k, 0.9, 1, 8);
    B = { rx: 3.2 * k, rz: 5.5, top: 6.4, mid: 2.8, headAt: [0, 3.2, 4.1], rear: [3, -6.8], back: [[5.6, -5.6], [6.4, -3.6], [5.8, -1.4], [4.4, 1]] };
  }

  const trunk = body.children.slice(); // the body itself, before anything is stuck on it

  // ---- head and face
  const ownHead = !!B.front && c.head === "auto"; // squid, orb and blob wear their face on the body
  const dragon = c.head === "dragon";
  if (dragon && c.body !== "serpent") { // a dragon carries its head out on a neck
    const [hx, hy, hz] = B.headAt;
    B.headAt = [hx, hy + 4.2, hz + 1.4];
    if (c.body === "beast") sweep([[0, 3.4, 3, 2], [0, 5.3, 4.8, 1.5], [0, 7.3, 5.3, 1.15], [0, 9, 5.9, c.headSize], [0, 9.8, 6.6, 0.9 * c.headSize]], () => skin);
    else {
      const bend = [0, hy + 1.2, hz - 0.8];
      rod(body, [0, hy - 2.3, hz - 2.5], bend, 1.9 * k, 1.4 * k, skin); sph(body, 1.4 * k, skin, ...bend, 1, 1, 1, 8);
      rod(body, bend, [0, hy + 4, hz + 0.9], 1.4 * k, 1.1 * c.headSize, skin);
    }
  } else if (c.body === "beast" && c.head !== "auto") sweep([[0, 3.2, 3.2, 1.9], [0, 4.5, 4.5, 1.5], [0, 5.5, 5.3, 1.2]], () => skin);
  let head, F, headTop;
  if (ownHead) { head = body; F = B.front; headTop = [0, B.top - 0.6, B.front.z]; }
  else {
    const r = 2.1 * c.headSize, [hx, hy, hz] = B.headAt;
    head = joint(model, "head", hx, lift + hy, hz);
    const kind = c.head;
    if (kind === "skull") { sph(head, r, BONE, 0, 0, 0, 1, 1, 1, 8); box(head, r * 1.1, r * 0.55, r * 0.8, shade(BONE, -0.08), 0, -r * 0.85, r * 0.35); }
    else if (!dragon && kind !== "pharaoh" && !ANIMALS[kind]) sph(head, r, skin, 0, 0, 0, 1, 0.92, 1, 8);
    if (kind === "pharaoh") {
      const hs = c.headSize, origin = at("head");
      piece(head, "head", [hs, hs, hs]);
      // shortcut: a modelled face has its two eyes or none; model more eye parts if a head needs more
      if (c.eyes) for (const name of ["eye.r", "eye.l"]) piece(grp(head, ...at(name).map((n, i) => (n - origin[i]) * hs)), name, Array(3).fill(hs * c.eyeSize));
    }
    const A = ANIMALS[kind];
    if (A) {
      // [z, half width, half height, middle y] in head radii
      const loft = (rings, hex) => T(head, rings.map(([z, x, y, cy]) => [z * r, x * r, y * r, 0, cy * r]), { n: 8, axis: "z", cols: [hex] });
      const tip = A.skull.at(-1), end = tip[0], [ex, ey, ez] = A.eye;
      loft(A.skull, skin); loft(A.jaw, pale);
      if (A.snout) { sph(head, r * 0.4, pale, 0, r * tip[3], r * end, 1, 0.9, 0.3, 8); for (const s of [-1, 1]) sph(head, r * 0.08, DARK, s * r * 0.15, r * tip[3], r * (end + 0.11)); }
      else if (A.nostrils) for (const s of [-1, 1]) sph(head, r * 0.09, DARK, s * r * tip[1] * 0.6, r * (tip[3] + tip[2] * 0.6), r * (end - 0.05));
      else sph(head, r * 0.17, DARK, 0, r * (tip[3] + 0.1), r * (end + 0.01), 1.2, 0.85, 1, 6);
      for (const s of [-1, 1]) {
        if (A.ears === "point") {
          cone(head, r * 0.3, r * A.ear, dark, s * r * 0.58, r * 0.95, -r * 0.3, 4).rotation.z = -s * 0.3;
          cone(head, r * 0.16, r * A.ear * 0.65, accent, s * r * 0.57, r * 0.9, -r * 0.14, 3).rotation.z = -s * 0.3;
        }
        if (A.ears === "round") { sph(head, r * 0.32, dark, s * r * 0.72, r * 0.82, -r * 0.3, 1, 1, 0.5, 8); sph(head, r * 0.17, accent, s * r * 0.72, r * 0.82, -r * 0.15, 1, 1, 0.4, 8); }
        if (A.ruff) for (const [y, len] of [[-0.15, 0.9], [-0.5, 0.7]]) cone(head, r * 0.3, r * len, skin, s * r * 0.95, r * y, -r * 0.2, 4).rotation.z = -s * 2;
        if (A.tusks) cone(head, r * 0.11, r * 0.8, BONE, s * r * 0.42, -r * 0.3, r * (end - 0.35), 4).rotation.z = -s * 0.5;
        if (A.horns) { cone(head, r * 0.22, r * 1.1, BONE, s * r * 1.15, r * 0.65, -r * 0.1, 5).rotation.z = -s * 1.35; cone(head, r * 0.13, r * 0.8, shade(BONE, -0.12), s * r * 1.72, r * 1.08, -r * 0.1, 5).rotation.z = -s * 0.25; }
        box(head, r * 0.6, r * 0.16, r * 0.34, dark, s * r * ex * 0.95, r * (ey + 0.21), r * (ez - 0.1)).rotation.set(0.25, s * 0.45, s * A.scowl);
        if (c.mouth === "fangs" || c.mouth === "maw") for (const [back, x, len] of [[0.3, 0.19, 0.42], [0.7, 0.27, 0.24], [1, 0.33, 0.2]]) cone(head, r * 0.07, r * len, BONE, s * r * x, -r * (A.bite + len / 2), r * (end - back), 3).rotation.x = Math.PI;
      }
      if (A.mane) for (let i = 0; i < 6; i++) cone(head, r * 0.16, r * 0.75, accent, 0, r * (0.95 - i * 0.04), r * (0.3 - i * 0.28), 4).rotation.x = -0.6;
      for (let i = 0; i < c.eyes; i++) { // pairs under the brow; an odd one sits on the forehead
        const middle = i === c.eyes - 1 && c.eyes % 2, s = middle ? 0 : i % 2 ? 1 : -1, row = Math.floor(i / 2), size = r * 0.34 * c.eyeSize * (row ? 0.7 : 1);
        const eye = grp(head, s * r * (ex + row * 0.12), r * (middle ? 0.6 : ey + row * 0.27), r * (middle ? 0.62 : ez - row * 0.3));
        eye.rotation.set(middle ? -0.7 : 0, s * A.turn, s * 0.32);
        add(eye, new THREE.CircleGeometry(size * 0.55, 6), glow(c.glow), 0, 0, r * 0.04).scale.y = 0.5;
        add(eye, new THREE.PlaneGeometry(size * 0.12, size * 0.48), glow(DARK), 0, 0, r * 0.05);
      }
    }
    if (dragon) {
      const colors = { skin, accent, dark, glow: glow(c.glow), bone: BONE };
      for (const { v, f } of Object.values(MONSTER_PARTS)) for (const [slot, ids] of Object.entries(f)) {
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.Float32BufferAttribute(ids.flatMap((i) => v.slice(i * 3, i * 3 + 3).map((n) => n * r / 100)), 3));
        g.computeVertexNormals();
        add(head, g, colors[slot]);
      }
      for (const s of [-1, 1]) {
        if (c.mouth === "fangs" || c.mouth === "maw") for (let i = 0; i < 4; i++) {
          const z = 0.85 + i * 0.4, x = s * r * (0.5 - i * 0.065);
          cone(head, r * 0.08, r * (i === 3 ? 0.6 : 0.32), BONE, x, -r * 0.45, r * z, 3).rotation.x = Math.PI;
          if (i < 3) cone(head, r * 0.07, r * 0.28, BONE, x * 0.85, -r * (0.56 + i * 0.075), r * (z + 0.15), 3);
        }
      }
      for (let i = 0; i < c.eyes; i++) { // narrow slit eyes along the sides; an odd one sits on the forehead
        const middle = i === c.eyes - 1 && c.eyes % 2, s = middle ? 0 : i % 2 ? 1 : -1, row = Math.floor(i / 2), size = r * 0.27 * c.eyeSize * (row ? 0.7 : 1);
        const eye = grp(head, s * r * (0.68 + row * 0.05), r * (middle ? 0.62 : 0.15 + row * 0.14), r * (middle ? 0.62 : 0.68 - row * 0.4)); eye.rotation.y = s * 0.4;
        add(eye, new THREE.PlaneGeometry(size * 1.1, size * 0.7), glow(c.glow), 0, 0, size * 0.55);
        add(eye, new THREE.PlaneGeometry(size * 0.16, size * 0.65), glow(DARK), 0, 0, size * 0.56);
      }
    }
    if (kind === "bird") cone(head, r * 0.5, r * 1.4, "#e8a83a", 0, -r * 0.3, r * 1.35, 4).rotation.x = Math.PI / 2 + 0.2;
    F = { y: 0, z: 0, rx: r, ry: r, rz: r }; headTop = [0, r * 0.75, 0];
    if (kind === "pharaoh") { F = { y: 0, z: 0, rx: r * 0.72, ry: r * 0.9, rz: r * 0.76 }; headTop = [0, r, 0]; }
  }
  const faceZ = (x, y) => F.z + F.rz * Math.sqrt(Math.max(0.05, 1 - (x / F.rx) ** 2 - ((y - F.y) / F.ry) ** 2));
  const brutish = c.body === "brute" && c.head === "auto", cyclops = brutish && c.eyes === 1;
  if (c.eyes && !dragon && !(ownHead && c.body === "fish") && c.head !== "pharaoh" && !ANIMALS[c.head]) for (const [fx, fy, size] of eyeSpots(c.eyes)) {
    const muzzle = !ownHead && c.head !== "auto" && c.head !== "skull";
    const r = F.rx * 0.24 * size * c.eyeSize * (c.eyes > 5 ? 1.18 : 1) * (ownHead ? 1 : 1.05), x = fx * F.rx * 0.88, y = F.y + (fy + (muzzle ? 0.22 : 0)) * F.ry * 0.82;
    const eye = grp(head, x, y, faceZ(x, y) - r * 0.28); eye.rotation.set(-Math.max(0, fy) * 0.35, Math.asin(Math.max(-1, Math.min(1, x / F.rx))), 0);
    const ball = (hex, q, at = 0, sx = 1, sy = 1, sz = 0.6) => sph(eye, r * q, hex, 0, 0, r * at, sx, sy, sz, 8);
    const glint = (at) => sph(eye, r * 0.13, glow("#ffffff"), -r * 0.18, r * 0.22, r * at, 1, 1, 0.6, 6);
    if (c.body === "squid") { ball(dark, 1); ball(glow(c.glow), 0.82, 0.28, 1, 1, 0.55); ball(glow(DARK), 0.48, 0.6, 1, 1, 0.45); glint(0.84); }
    else if (c.body === "blob") { gel(ball(dark, 0.8, 0.35, 0.8, 1.15), shade(skin, -0.75)); glint(0.85); } // two see-through drops in the jelly
    else if (c.body === "ooze") ball(glow(c.glow), 0.25, 0.45); // two small dots
    else if (c.body === "bug") { ball(glow(shade(c.glow, -0.4)), 0.68, 0.25, 1, 1, 0.9); glint(0.9); } // a cluster of beads
    else if (c.body === "orb") { // one watchful eye under heavy lids
      eye.position.z -= r * 0.22; // sunk in its socket, still bulging enough to read side-on
      ball("#e8ddc8", 0.98, 0.1, 1, 1, 1); ball(glow(c.glow), 0.66, 0.68, 1, 1, 0.6); ball(glow(DARK), 0.42, 1.03, 0.35, 1.2, 0.3); sph(eye, r * 0.07, glow("#ffffff"), -r * 0.16, r * 0.2, r * 1.19);
      for (const [from, len, tip] of [[0, 0.34, 0.5], [0.74, 0.26, -0.35]]) add(eye, new THREE.SphereGeometry(r * 1.1, 10, 4, 0, Math.PI * 2, Math.PI * from, Math.PI * len), skin, 0, 0, r * 0.12).rotation.x = tip;
    } else if (cyclops) { ball(dark, 1.15, 0.1); ball("#f2e8d4", 1, 0.25); ball(glow(c.glow), 0.6, 0.66, 1, 1, 0.5); ball(glow(DARK), 0.32, 0.92, 1, 1, 0.4); }
    else { // a narrow glare in a dark socket
      const s = Math.sign(x);
      ball(glow(DARK), 0.85, 0.2, 1.1, 0.75, 0.5);
      eye.rotation.z = s * 0.3;
      add(eye, new THREE.CircleGeometry(r * 0.62, 6), glow(c.glow), 0, 0, r * 0.66).scale.y = 0.45;
      add(eye, new THREE.PlaneGeometry(r * 0.14, r * 0.46), glow(DARK), 0, 0, r * 0.67);
    }
  }
  const spidery = c.body === "bug" && c.head === "auto";
  if (brutish) { // heavy brow, broad nose, a jaw that juts past it
    const r = F.rx;
    if (cyclops) box(head, r * 1.3, r * 0.24, r * 0.5, shade(skin, -0.12), 0, r * 0.7, r * 0.76).rotation.x = 0.4;
    for (const s of [-1, 1]) {
      if (!cyclops) box(head, r * 0.85, r * 0.26, r * 0.45, shade(skin, -0.12), s * r * 0.38, r * 0.4, r * 0.8).rotation.set(0.2, s * 0.35, s * 0.28);
      cone(head, r * 0.24, r * 0.8, skin, s * r * 1.15, r * 0.05, 0, 4).rotation.z = -s * 1.35;
    }
    sph(head, r * 0.24, shade(skin, -0.1), 0, -r * 0.1, r * 0.95, 1.3, 0.9, 0.9, 6);
    sph(head, r * 0.82, skin, 0, -r * 0.55, r * 0.28, 1.15, 0.62, 1, 8);
  }
  if (c.mouth === "tentacles") { // a mind flayer's face: a beard of writhing feelers
    const w = F.rx, y = dragon ? -w * 0.3 : F.y - F.ry * 0.4, z = dragon ? w * 2.1 : ANIMALS[c.head] ? w * 1.4 : faceZ(0, y);
    for (let i = 0; i < 8; i++) {
      const u = (i - 3.5) / 3.5, len = w * (2.6 + (i * 5 % 3) * 0.65), at = [u * w * (dragon ? 0.45 : 0.6), y, z - Math.abs(u) * w * (dragon ? 1 : 0.4)];
      const g = ownHead ? joint(model, "feeler", at[0], at[1] + lift, at[2], 1, i * 1.3) : joint(head, "feeler", ...at, 1, i * 1.3);
      let from = [0, 0, 0];
      if (dragon) { // Flat tapered ribbons keep even eight animated feelers within the head budget.
        const points = [];
        for (let j = 0; j < 3; j++) {
          const tip = (n, side) => { const t = n / 3; return [u * w * 1.1 * t + side * w * 0.16 * (1 - t), -len * (t < 0.75 ? t : 1.5 - t), w * 0.8 * Math.sin(t * Math.PI * 0.9)]; };
          points.push(...tip(j, -1), ...tip(j, 1), ...tip(j + 1, 1), ...tip(j, -1), ...tip(j + 1, 1), ...tip(j + 1, -1));
        }
        const geometry = new THREE.BufferGeometry();
        const backs = [];
        for (let j = 0; j < points.length; j += 9) backs.push(...points.slice(j + 6, j + 9), ...points.slice(j + 3, j + 6), ...points.slice(j, j + 3));
        geometry.setAttribute("position", new THREE.Float32BufferAttribute([...points, ...backs], 3));
        add(g, geometry, accent);
        continue;
      }
      for (let j = 1; j <= 5; j++) {
        const t = j / 5, to = [u * w * 1.1 * t + Math.sin(t * 5 + i) * w * 0.2, -len * (t < 0.75 ? t : 1.5 - t), w * 0.8 * Math.sin(t * Math.PI * 0.9)];
        rod(g, from, to, w * 0.21 * (1 - (j - 1) / 5.5), w * 0.21 * (1 - j / 5.5), j > 3 ? shade(accent, 0.3) : accent); from = to;
      }
    }
  } else if (brutish && c.mouth === "fangs") { // an underbite: tusks standing up from the lower lip
    const r = F.rx;
    box(head, r * 1.15, r * 0.1, r * 0.2, DARK, 0, -r * 0.42, r * 1.02);
    for (const s of [-1, 1]) {
      cone(head, r * 0.15, r * 0.65, BONE, s * r * 0.48, -r * 0.18, r * 1.1, 4).rotation.z = -s * 0.2;
      cone(head, r * 0.07, r * 0.22, BONE, s * r * 0.17, -r * 0.33, r * 1.12, 3);
    }
  } else if (spidery && c.mouth === "fangs") { // two thick jaws with hooked fangs
    const r = F.rx;
    for (const s of [-1, 1]) {
      sph(head, r * 0.34, dark, s * r * 0.34, -r * 0.6, r * 0.82, 1, 1.4, 1, 8);
      cone(head, r * 0.13, r * 0.75, BONE, s * r * 0.3, -r * 1.25, r * 0.9, 4).rotation.z = Math.PI - s * 0.3;
    }
  } else if (c.mouth !== "none" && (!(dragon || ANIMALS[c.head]) || c.mouth === "smile" || c.mouth === "beak")) {
    const snouted = !ownHead && !!ANIMALS[c.head];
    const y = F.y - F.ry * (snouted ? 0.55 : c.body === "blob" ? 0.3 : 0.5), z = dragon ? F.rz * 2.45 : snouted ? F.rz * (ANIMALS[c.head].skull.at(-1)[0] + 0.02) : c.body === "blob" ? faceZ(0, y) + F.rz * 0.09 : faceZ(0, y), w = F.rx * (snouted ? 0.35 : 0.45);
    if (c.mouth === "smile") add(head, new THREE.TorusGeometry(w * 0.6, w * 0.09, 4, 8, Math.PI), DARK, 0, y + w * 0.2, z + 0.05).rotation.z = Math.PI;
    if (c.mouth === "beak") cone(head, w * 0.5, w, "#f0c46a", 0, y, z + w * 0.15, 4).rotation.x = Math.PI * 0.72;
    if (c.mouth === "fangs") { box(head, w * 1.3, w * 0.12, w * 0.2, DARK, 0, y, z); for (const s of [-1, 1]) cone(head, w * 0.17, w * 0.75, "#f8f2e2", s * w * 0.45, y - w * 0.38, z + 0.05, 3).rotation.x = Math.PI; }
    if (c.mouth === "maw") { sph(head, w, glow(DARK), 0, y, z - w * 0.35, 1.15, 0.75, 0.55, 8); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) cone(head, w * 0.13, w * 0.45, "#f8f2e2", (i - 2.5) * w * 0.34, y + s * w * 0.48, z + w * 0.12, 3).rotation.x = s > 0 ? Math.PI : 0; }
  }
  if (c.horns !== "none") {
    const [, ty, tz] = headTop, r = F.rx * (ownHead ? 0.7 : 0.75), s0 = F.rx / 2.4;
    if (c.horns === "horns") for (const s of [-1, 1]) { const g = grp(head, s * r * 0.8, ty, tz); g.rotation.set(dragon ? -0.9 : 0, 0, -s * 0.6); cone(g, 0.55 * s0, 2.2 * s0, BONE, 0, s0, 0, 5); const tip = grp(g, 0, 1.9 * s0, 0); tip.rotation.x = -0.7; cone(tip, 0.3 * s0, 1.4 * s0, shade(BONE, -0.12), 0, 0.6 * s0, 0, 5); }
    if (c.horns === "antlers") for (const s of [-1, 1]) { const g = grp(head, s * r * 0.7, ty, tz); g.rotation.z = -s * 0.5; rod(g, [0, 0, 0], [0, 3.6 * s0, 0], 0.28 * s0, 0.14 * s0, BONE, dragon ? 3 : 6); for (const [h, side] of [[1.4, 1], [2.4, -1], [3.2, 1]]) rod(g, [0, h * s0, 0], [side * s * 1.2 * s0, (h + 1.1) * s0, 0], 0.18 * s0, 0.05, shade(BONE, -0.08), dragon ? 3 : 6); }
    if (c.horns === "spikes") for (let i = -2; i <= 2; i++) cone(head, 0.4 * s0, (2 - Math.abs(i) * 0.35) * s0, accent, i * r * 0.42, ty + 0.5 * s0 - Math.abs(i) * 0.25 * s0, tz, 4).rotation.z = -i * 0.3;
    if (c.horns === "crown") { const cr = r * 0.75, y = ty + 0.25 * s0; add(head, new THREE.CylinderGeometry(cr, cr * 1.05, 0.7 * s0, 8, 1, true), { metal: GOLD, dbl: 1 }, 0, y, tz); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; cone(head, 0.22 * s0, 0.8 * s0, MM(GOLD), Math.cos(a) * cr, y + 0.7 * s0, tz + Math.sin(a) * cr, 3); } sph(head, 0.22 * s0, glow(c.glow), 0, y, tz + cr); }
  }
  if (c.heads === "two" && !ownHead) { // side by side, each leaning out a little
    const x = F.rx * 1.15, twin = head.clone();
    model.add(twin); limbs.push({ ...limbs.find((l) => l.node === head), node: twin });
    head.position.x -= x; twin.position.x += x; head.rotation.set(0, -0.25, 0.16); twin.rotation.set(0, 0.25, -0.16);
  }

  // ---- back
  if (c.back === "spines") B.back.forEach(([y, z], i) => cone(body, 0.55, 2.2 - i * 0.2, accent, 0, y + 0.55, z + 0.2, 4).rotation.x = z < 0 && c.body !== "beast" && c.body !== "bug" ? -1 : -0.25);
  if (c.back === "fins") for (const s of [-1, 1]) { const f = cone(body, 1.5, 3.4, pale, s * B.rx * 0.72, B.top * 0.78, c.body === "squid" ? -1.7 : -0.8, 3); f.scale.set(1, 1, 0.22); f.rotation.z = -s * 0.75; }
  if (["batwings", "featherwings", "eaglewings"].includes(c.back)) for (const s of [-1, 1]) {
    const [y, z] = B.back[2], wing = joint(model, "wing", s * B.rx * 0.45, lift + y, c.body === "beast" ? 0.6 : c.body === "bug" ? -0.5 : z + 0.4, s);
    const span = Math.max(0.8, B.rx / 3);
    if (c.back === "eaglewings") piece(wing, s < 0 ? "wing.r" : "wing.l", Array(3).fill(Math.max(0.8, B.rx / 3.3)));
    else if (c.back === "batwings") { // one scalloped membrane stretched over the finger bones
      const p = (x, y, z) => [s * x * span, y * span, z];
      const root = p(0, 0, 0), elbow = p(3.2, 3.6, -0.7), wrist = p(6, 5.4, -1.2), tips = [p(11, 2.6, -2.6), p(8.2, -1.2, -2.2), p(4.6, -2.4, -1.5)];
      const edge = [wrist, tips[0], p(8, 1.5, -2), tips[1], p(5.6, 0.1, -1.6), tips[2], p(2.2, -0.9, -0.9), p(0.3, -2.2, -0.3), root];
      const skinOf = new THREE.BufferGeometry();
      skinOf.setAttribute("position", new THREE.Float32BufferAttribute(edge.slice(1).flatMap((q, i) => [...elbow, ...edge[i], ...q]), 3));
      add(wing, skinOf, accent);
      rod(wing, root, elbow, 0.55, 0.4, dark); rod(wing, elbow, wrist, 0.4, 0.28, dark); rod(wing, wrist, p(6.5, 7, -1), 0.22, 0.02, BONE);
      for (const tip of tips) rod(wing, wrist, tip, 0.24, 0.05, dark);
    } else {
      rod(wing, [0, 0, 0], [s * 6.4 * span, 3 * span, -1.2], 0.45, 0.2, pale);
      [1, 0.9, 0.76, 0.6, 0.44].forEach((l, i) => { const h = 6.5 * l * span, a = 0.3 + 0.09 * i, x = (1.2 + i * 1.2) * span, f = cone(wing, 0.9 * span, h, i % 2 ? pale : shade(skin, 0.5), s * (x + Math.sin(a) * h / 2), x * 0.47 - Math.cos(a) * h / 2, -0.25 - x * 0.18, 4); f.rotation.z = Math.PI + s * a; f.scale.z = 0.16; });
    }
  }

  // ---- tail
  if (c.tail === "lion") piece(joint(model, "tail", 0, lift + B.rear[0], B.rear[1]), "tail", [k, ll, ll]);
  else if (c.tail === "horse") { // a brush of hair falling from the rump
    const [y, z] = B.rear, root = joint(model, "tail", 0, lift + y + 0.6, z);
    rod(root, [0, 0, 0], [0, -0.4, -1.4], 0.55 * k, 0.45 * k, skin);
    for (const [x, len, back] of [[0, 5, 1.9], [-0.45, 4.2, 1.6], [0.45, 4.2, 1.6], [0, 3.4, 2.4]]) rod(root, [x * 0.5, -0.4, -1.4], [x, -len * ll, -back - 1], 0.55, 0.03, accent);
  } else if (c.tail !== "none") {
    const [y, z] = B.rear, root = joint(model, "tail", 0, lift + y, z);
    const sting = c.tail === "stinger", n = 7, pts = Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return sting ? [0, Math.sin(t * Math.PI * 0.85) * 7 * ll, -Math.sin(t * Math.PI * 1.15) * 5 * ll] : [0, -Math.min(y + lift - 0.5, 3) * Math.sin(t * Math.PI * 0.7), -t * 9 * ll]; });
    for (let i = 0; i < n; i++) rod(root, pts[i], pts[i + 1], 1.25 * k * (1 - i / (n + 1)), 1.25 * k * (1 - (i + 1) / (n + 1)), i % 2 && c.markings === "stripes" ? accent : skin);
    const [ex, ey, ez] = pts[n];
    if (c.tail === "spiked") { sph(root, 0.75, dark, ex, ey, ez); for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -0.4, -1], [0.7, 0.7, -0.4], [-0.7, 0.7, -0.4]]) rod(root, [ex, ey, ez], [ex + dx * 1.8, ey + dy * 1.8, ez + dz * 1.8], 0.35, 0.02, BONE); }
    if (sting) { sph(root, 0.7, accent, ex, ey, ez); rod(root, [ex, ey, ez], [ex, ey - 1.8, ez + 1.4], 0.4, 0.02, BONE); }
    if (c.tail === "fish") for (const s of [-1, 1]) { const f = cone(root, 1.4, 3.2, accent, ex + s * 1.1, ey, ez - 0.8, 3); f.rotation.set(-Math.PI / 2, 0, -s * 0.7); f.scale.z = 0.2; }
  }

  // ---- legs, tentacles, arms
  const sucker = (g, x, y, z, r) => sph(g, r, c.markings === "none" ? shade(accent, 0.2) : glow(c.glow), x, y, z);
  if (c.limbs === "tentacles") {
    const n = c.count, thick = Math.min(1.25, Math.sqrt(8 / n)) * k;
    for (let i = 0; i < n; i++) {
      const a = (i + 0.5) / n * Math.PI * 2, rr = Math.max(1.5, B.rx * 0.4), g = joint(model, "tentacle", Math.sin(a) * rr, lift + 0.7, Math.cos(a) * rr, 1, i * 1.7);
      g.rotation.y = a;
      T(g, [[0, 1.15, 0.95, 0, 0], [1.8, 0.95, 0.8, 0, -1.2], [3.5, 0.72, 0.62, 0, -2.1], [5.0, 0.5, 0.45, 0, -2.2], [6.2, 0.32, 0.3, 0, -1.5], [6.7, 0.12, 0.12, 0, -0.6]].map(([z, x, y, ox, oy]) => [z * ll, x * thick, y * thick, ox, oy * ll]), { n: 6, axis: "z", cols: [skin, skin, skin, pale, pale] });
      for (const [j, [z, y]] of [[1.3, -1.5], [2.6, -2.35], [3.9, -2.7], [5.1, -2.6], [6.1, -1.75]].entries()) for (const s of [-1, 1]) sucker(g, s * (0.72 - j * 0.11) * thick, y * ll + 0.35, z * ll, 0.24 - j * 0.03);
    }
  }
  if (legged) {
    const pairs = Math.ceil(c.count / 2), long = c.body === "beast" || c.body === "bug" ? 7 : c.body === "lion" ? 6.8 : 3;
    for (let i = 0; i < pairs; i++) for (const s of [-1, 1]) {
      const spread = pairs === 1 ? 0 : i / (pairs - 1) - 0.5, z = spread * long, hipY = lift + 1.2;
      const paw = spread > 0 ? "paw.front" : "paw.rear";
      const g = joint(model, "leg", s * (paws && c.body === "lion" ? at(paw)[0] * k : B.rx * (c.limbs === "spider" ? 0.6 : 0.62)), hipY, pairs === 1 && c.body === "beast" ? -2 : z, s, (i + (s > 0 ? 0 : 1)) % 2 * Math.PI);
      const ground = -(hipY - (floating ? lift - stand : 0));
      if (paws) { // stretched from the hip so the foot always reaches the ground
        const t = k * Math.min(1.3, Math.sqrt(4 / c.count));
        piece(g, paw, [t, -ground / at(paw)[1], t]);
      } else if (c.limbs === "spider") {
        const knee = [s * 3.4 * ll, 2.6 * ll, spread * 3.6], foot = [s * 6.2 * ll, ground, spread * 7.5];
        rod(g, [0, 0, 0], knee, 0.55 * k, 0.35 * k, skin); sph(g, 0.45 * k, accent, ...knee); rod(g, knee, foot, 0.35 * k, 0.08, dark);
      } else if (c.body === "bird") { // thin scaly shanks with spread toes
        const shank = "#d9a03a";
        rod(g, [0, 1.4, 0], [0, ground * 0.35, -0.2], 0.7 * k, 0.3 * k, dark); rod(g, [0, ground * 0.35, -0.2], [0, ground + 0.2, 0.2], 0.2, 0.18, shank);
        for (const a of [-0.5, 0, 0.5, Math.PI]) rod(g, [0, ground + 0.2, 0.2], [Math.sin(a) * 1.1, ground + 0.1, 0.2 + Math.cos(a) * 1.1], 0.18, 0.06, shank);
      } else if (c.body === "beast") { // a hunting animal's legs: shoulder and elbow in front, haunch, knee and hock behind
        const t = k * Math.min(1.3, Math.sqrt(4 / c.count));
        // [y, half width, half depth, out, forward]
        const rings = spread > 0 && pairs > 1
          ? [[1.2, 0.5, 0.8, 0, -0.1], [0.3, 1, 1.35, 0, 0], [-0.9, 0.85, 1.05, 0.15, -0.1], [ground * 0.45, 0.55, 0.65, 0.2, -0.35], [ground * 0.75, 0.42, 0.45, 0.25, 0.05], [ground + 0.5, 0.45, 0.5, 0.25, 0.25]]
          : [[1.1, 0.5, 0.9, 0, 0], [0.1, 1.05, 1.6, 0, 0.1], [-1.3, 0.85, 1.25, 0.15, 0.55], [ground * 0.45, 0.55, 0.7, 0.2, 0.95], [ground * 0.72, 0.38, 0.42, 0.25, -0.55], [ground + 0.5, 0.42, 0.45, 0.25, 0]];
        T(g, rings.map(([y, x, z, out, fwd]) => [y, x * t, z * t, s * out, fwd]), { n: 8, cols: [skin] });
        if (hoofed) { cyl(g, 0.45 * t, 0.62 * t, 0.9, DARK, s * 0.25, ground + 0.45, 0.1, 8); continue; }
        T(g, [[-0.55, 0.4, 0.3, 0.35], [0.2, 0.75, 0.5, 0.5], [1, 0.8, 0.42, 0.42], [1.45, 0.55, 0.25, 0.28]].map(([z, x, y, up]) => [z, x * t, y, s * 0.25, ground + up]), { n: 8, axis: "z", cols: [shade(skin, -0.18)] });
        for (const x of [-0.45, 0, 0.45]) cone(g, 0.16 * t, 0.65, BONE, s * 0.25 + x * t, ground + 0.22, 1.6, 3).rotation.x = Math.PI / 2 + 0.3;
      } else {
        const t = k * Math.min(1.3, Math.sqrt(4 / c.count)), knee = [s * 0.35, ground * 0.5, 0.5], foot = [s * 0.4, ground + 0.4, 0.1];
        rod(g, [0, 0.3, 0], knee, 1.25 * t, 0.8 * t, skin); rod(g, knee, foot, 0.8 * t, 0.55 * t, skin);
        box(g, 1.5 * t, 0.8, 2.2 * t, dark, s * 0.4, ground + 0.4, 0.55);
        for (const x of [-0.45, 0, 0.45]) cone(g, 0.18 * t, 0.7, BONE, s * 0.4 + x * t, ground + 0.25, 0.55 + 1.3 * t, 3).rotation.x = Math.PI / 2;
      }
    }
  }
  if (c.arms !== "none") for (const s of [-1, 1]) {
    if (c.body === "ooze") { // heavy pouring arms that swell into big dripping hands
      const g = joint(model, "arm", s * 3.3 * k, lift + 10.4, 0, s), hand = oozeHand(s, ll);
      sweep([[0, 0, 0, 1.6], [s * 1.6 * ll, -1 * ll, -0.2, 1.25], [s * 2.6 * ll, -2.8 * ll, 0, 0.85], [s * 3 * ll, -4.2 * ll, hand[2] * 0.6, 1.2], [...hand, 1.35]], () => skin, g);
      sph(g, 1.45 * k, skin, ...hand, 1, 0.9, 1, 8);
      for (const [x, fwd] of [[-1, 0.8], [0, 1.6], [1, 0.9]]) { const tip = [hand[0] + x * 1.5 * k, hand[1] - 1.9, hand[2] + fwd]; rod(g, hand, tip, 0.65 * k, 0.22, skin); sph(g, 0.3, pale, ...tip); }
      for (const [x, y, z, r] of [[1.8, -3.4, 0, 0.4], [2.4, -5.9, 0.6, 0.3], [3.2, -8.4, 1.8, 0.22]]) sph(g, r, pale, s * x * ll, y * ll, z * ll, 0.8, 1.6, 0.8);
      continue;
    }
    const y = c.body === "brute" ? 5.8 : Math.min(B.mid + 0.6, 4), z = c.body === "beast" || c.body === "bug" ? 2.8 : 0.4;
    const g = joint(model, "arm", s * B.rx * 0.92, lift + y, z, s), reach = (c.body === "brute" ? 1 : 0.8) * ll;
    const elbow = [s * 1.8 * reach, -2.4 * reach, 0.6], hand = [s * 2.0 * reach, -4.6 * reach, 2.6 * reach];
    if (c.arms === "tentacles") { const mid = [s * 3 * reach, -1.4 * reach, 2.4 * reach], end = [s * 2.4 * reach, 0.4, 5.6 * reach]; rod(g, [0, 0, 0], elbow, k, 0.75 * k, skin); rod(g, elbow, mid, 0.75 * k, 0.45 * k, skin); rod(g, mid, end, 0.45 * k, 0.1, pale); for (const p of [elbow, mid]) sucker(g, p[0], p[1] - 0.5, p[2] + 0.4, 0.28); continue; }
    rod(g, [0, 0, 0], elbow, 1.1 * k, 0.85 * k, skin); sph(g, 0.9 * k, skin, ...elbow); rod(g, elbow, hand, 0.85 * k, 0.65 * k, skin); sph(g, 0.95 * k, c.arms === "pincers" ? accent : skin, ...hand);
    if (c.arms === "claws") for (const x of [-0.6, 0, 0.6]) rod(g, [hand[0] + x * k, hand[1], hand[2] + 0.5], [hand[0] + x * 1.5 * k, hand[1] - 0.6, hand[2] + 2.2], 0.28, 0.02, BONE);
    else for (const x of [-1, 1]) { const mid = [hand[0] + x * 1.2 * k, hand[1] + 0.1, hand[2] + 1.6 * k]; rod(g, hand, mid, 0.7 * k, 0.45 * k, accent); rod(g, mid, [hand[0] + x * 0.25 * k, hand[1], hand[2] + 3.3 * k], 0.45 * k, 0.03, accent); }
  }

  // ---- markings
  const onSkin = ["squid", "orb", "blob"].includes(c.body);
  if (c.markings === "spots" || c.markings === "runes") for (let i = 0; i < 24; i++) {
    const a = (rnd() < 0.5 ? -1 : 1) * (0.8 + rnd() * 2.2);
    if (onSkin) { const y = 1.4 + rnd() * (B.top - 2.8), f = B.front, w = Math.sqrt(Math.max(0.12, 1 - ((y - f.y) / (c.body === "squid" ? 6.2 : f.ry)) ** 2)), off = c.body === "squid" ? -Math.max(0, y - 3) * 0.42 : 0; sph(body, 0.1 + rnd() * 0.14, glow(c.glow), Math.sin(a) * B.rx * w * 0.98, y, Math.cos(a) * B.rz * w * 0.96 + off); }
    else { const [y, z] = B.back[i % B.back.length]; sph(body, 0.2 + rnd() * 0.2, c.markings === "runes" ? glow(c.glow) : accent, (rnd() - 0.5) * B.rx * 1.4, y - 0.1 - rnd() * 0.5, z + (rnd() - 0.5) * 1.6); }
  }
  if (c.markings === "runes" && onSkin) {
    const y = c.body === "squid" ? 6.15 : B.top * 0.78, z = c.body === "squid" ? 1.05 * k : faceZ(0, y) + 0.05;
    add(body, new THREE.TorusGeometry(0.55, 0.15, 4, 9, Math.PI * 1.3), glow(c.glow), 0, y, z).rotation.set(-0.5, 0, 0.9);
    if (c.body === "squid") for (const [py, pz, r] of [[7.35, 0, 0.32], [5.25, 2.25, 0.28]]) add(body, new THREE.OctahedronGeometry(r), glow(c.glow), 0, py, pz * k);
  }
  if (c.markings === "stripes" && c.body !== "serpent") {
    if (onSkin) for (const t of [0.22, 0.42, 0.7]) { const y = B.top * t + 0.3, f = B.front, w = Math.sqrt(Math.max(0.15, 1 - ((y - f.y) / (c.body === "squid" ? 6.2 : f.ry)) ** 2)); const ring = add(body, new THREE.TorusGeometry(1, 0.07, 3, 14, Math.PI * 1.1), accent, 0, y, c.body === "squid" ? -Math.max(0, y - 3) * 0.42 : 0); ring.rotation.set(-Math.PI / 2, 0, Math.PI * 0.95); ring.scale.set(B.rx * w, B.rz * w, 3); }
    else { // slices of the body lifted a hair: level rings round an upright one, saddles across a lying one
      const upright = c.body === "brute", axis = upright ? "y" : "z", mid = upright ? 0 : B.mid;
      for (const mesh of trunk) {
        mesh.updateMatrix();
        const shape = mesh.geometry.clone().applyMatrix4(mesh.matrix);
        for (const [y, z] of B.back) {
          const at = upright ? y : z, band = clipped(shape, (p) => p[axis] - at + 0.35, (p) => at + 0.35 - p[axis], upright ? (p) => 0.8 - p.z : (p) => p.y - mid);
          if (band.attributes.position.count) add(body, band.translate(0, -mid, 0).scale(1.03, upright ? 1 : 1.03, upright ? 1.03 : 1).translate(0, mid, 0), accent);
        }
      }
    }
  }

  // Many small animals milling about: seven groups of three, each turning round the middle at its own pace.
  function swarm() {
    const wings = c.back !== "none", bugs = c.limbs === "spider", rats = !wings && !bugs && c.limbs !== "none", air = c.float === "yes", high = air ? 9 : 0;
    for (let i = 0; i < 21; i++) {
      const g = i % 3 ? limbs.at(-1).node : joint(model, "mote", 0, 0, 0, 1, i * 0.9), a = i * 2.4 + rnd() * 0.5, r = (1 + Math.sqrt(i / 21) * 5.2) * k;
      const p = grp(g, Math.sin(a) * r, air ? 2 + rnd() * high : bugs ? rnd() * 0.6 : 0, Math.cos(a) * r), hide = i % 4 ? skin : dark;
      p.rotation.y = a + Math.PI / 2 + (rnd() - 0.5); p.scale.setScalar((0.85 + rnd() * 0.4) * (bugs ? 0.7 : 1));
      sph(p, 0.8, hide, 0, 0.75, 0, 0.75, 0.75, 1.35); sph(p, 0.5, hide, 0, 0.9, 1.2, 0.85, 0.85, 1.1);
      if (c.eyes) for (const s of [-1, 1]) sph(p, 0.13 * c.eyeSize, glow(c.glow), s * 0.25, 1.1, 1.6);
      if (wings) for (const s of [-1, 1]) { const f = cone(p, 0.75, 2.5, c.back === "batwings" ? accent : i % 2 ? dark : skin, s * 1.4, 1.3, -0.1, 3); f.rotation.z = -s * (1.1 + rnd() * 0.5); f.scale.z = 0.2; }
      else if (bugs) for (const s of [-1, 1]) for (const z of [-0.6, 0, 0.6]) rod(p, [0, 0.7, z], [s * 1.4, 0, z * 1.6], 0.09, 0.05, accent, 3);
      else if (rats) { rod(p, [0, 0.5, -1], [0.3, 0.2, -2.7], 0.15, 0.04, accent, 4); for (const s of [-1, 1]) { sph(p, 0.22, accent, s * 0.35, 1.35, 1.05, 1, 1, 0.4); rod(p, [s * 0.4, 0.5, 0.5], [s * 0.5, 0, 0.7], 0.16, 0.12, dark, 4); } }
      else for (const s of [-1, 1]) { const f = cone(p, 0.45, 1.1, accent, 0, 0.75 + s * 0.35, -1.4, 3); f.rotation.x = s > 0 ? -0.8 : Math.PI + 0.8; f.scale.x = 0.25; }
    }
    return { model, limbs, sc: c.size, height: (air ? high + 4 : 3) * c.size, floating: air, aura: c.aura === "yes" ? c.glow : null };
  }

  if (c.body === "ooze") model.traverse((o) => { if (o.isMesh && !o.material.isMeshBasicMaterial) gel(o); }); // all jelly but what glows

  const height = lift + (ownHead ? B.top : Math.max(B.top, B.headAt[1] + 2.2 * c.headSize)) + (c.horns === "none" ? 0 : 2) + (c.tail === "stinger" ? 1.5 : 0);
  return { model, limbs, sc: c.size, height: height * c.size, floating, aura: c.aura === "yes" ? c.glow : null };
}

// Moves a monster t seconds into an animation: each joint offsets from how it was built, and the body does its own part.
export function moveCreature(limbs, name, t) {
  const walk = name === "walk", still = name === "sleep" || name === "sit", strike = Math.sin(Math.PI * Math.min(1, t / 0.77));
  const up = ["cheer", "flex", "shrug"].includes(name);
  for (const { node, kind, side, phase, rest } of limbs) {
    let x = 0, y = 0, z = 0;
    if (kind === "tentacle") x = Math.sin(t * (walk || name === "attack" ? 11 : still ? 1.4 : 6) + phase) * (walk ? 0.38 : still ? 0.06 : 0.22) - (up || name === "attack" ? 0.55 : 0);
    if (kind === "leg") x = walk ? Math.sin(t * 11 + phase) * 0.45 : name === "dance" ? Math.sin(t * 8 + phase) * 0.35 : 0;
    if (kind === "arm") x = name === "attack" ? -1.2 * strike : up ? -1.3 : name === "wave" && side < 0 ? -1.3 + Math.sin(t * 9) * 0.35 : name === "point" && side < 0 ? -1.2 : walk ? Math.sin(t * 9 + side) * 0.35 : Math.sin(t * 6 + side) * 0.12;
    if (kind === "feeler") x = Math.sin(t * (still ? 1.4 : 4) + phase) * (still ? 0.05 : 0.15) - (name === "attack" ? 0.5 : 0);
    if (kind === "wing") z = still ? -side * 0.35 : side * Math.sin(t * (walk ? 11 : 8)) * 0.45;
    if (kind === "mote") y = still ? 0 : Math.sin(t * (walk || name === "attack" ? 5 : 2.5) + phase) * 0.6;
    if (kind === "tail") y = Math.sin(t * (walk ? 9 : still ? 1.4 : 5)) * (still ? 0.08 : 0.35);
    if (kind === "head") { x = name === "attack" ? 0.45 * strike : name === "yes" ? Math.sin(t * 13) * 0.35 : name === "hurt" ? -0.35 : still ? 0.35 : up ? -0.35 : 0; y = name === "no" ? Math.sin(t * 13) * 0.6 : 0; }
    node.rotation.set(rest.x + x, rest.y + y, rest.z + z);
  }
  let y = 0, z = 0, tilt = 0, sway = 0, spin = 0;
  if (name === "walk") { tilt = 0.06; y = Math.abs(Math.sin(t * 9)) * 0.35; }
  else if (name === "attack") { z = strike * 3; tilt = strike * 0.25; }
  else if (name === "hurt") { const h = Math.sin(Math.PI * (t % 0.5) / 0.5); tilt = -0.4 * h; z = -1.5 * h; }
  else if (["cheer", "jump", "laugh", "fart"].includes(name)) y = Math.abs(Math.sin(t * 7)) * 2.2;
  else if (name === "dance") { spin = t * 4; y = Math.abs(Math.sin(t * 6)) * 1.2; sway = Math.sin(t * 5) * 0.2; }
  else if (["bow", "facepalm", "cry"].includes(name)) tilt = 0.35 * Math.min(1, t * 4);
  else if (name === "yes") tilt = Math.sin(t * 13) * 0.12;
  else if (name === "no") spin = Math.sin(t * 13) * 0.3;
  else if (still) { y = -1; if (name === "sleep") { sway = 0.14; tilt = -0.08; } }
  return { y, z, tilt, sway, spin };
}
