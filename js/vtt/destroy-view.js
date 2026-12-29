// The rubble a blast leaves (map/debris): flying when it has just happened, lying there ever after. Every screen works
// out the same pile from the saved pieces. Units are the table's: 1 = one square.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { propParts } from "../core/propmodels.js";
import { STONE, WOOD, PLATE } from "./destroy-rules.js";

const BW = 1 / 3 - 0.02, BH = 0.36;
const shared = (g) => { g.userData.shared = true; return g; };
const stud = (r, y, x = 0, z = 0) => new THREE.CylinderGeometry(r, r, 0.07, 10).translate(x, y, z);
const SHAPES = {
  square: shared(mergeGeometries([new THREE.BoxGeometry(BW, BH, BW), stud(0.1, BH / 2 + 0.035)])),
  round: shared(mergeGeometries([new THREE.CylinderGeometry(BW / 2, BW / 2, BH, 14), stud(0.1, BH / 2 + 0.035)])),
  plate: shared(mergeGeometries([new THREE.BoxGeometry(0.97, 0.14, 0.97), ...[-1, 0, 1].flatMap((i) => [-1, 0, 1].map((k) => stud(0.103, 0.105, i / 3, k / 3)))])),
  chunk: shared(new THREE.BoxGeometry(0.22, 0.13, 0.16)),
  board: shared(new THREE.BoxGeometry(0.7, 0.06, 0.2)),
};
const COLORS = { [STONE]: [0x8a8690, 0x77727e, 0x6a6672, 0xa09a92], [WOOD]: [0x7a5230, 0x6b4a2a, 0x8a6038], [PLATE]: [0x7a5230, 0x6b4a2a] };
// the same "random" number for piece i on every screen
const rnd = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };

function pile(d, bricks, gap, material) {
  const pieces = (d.bits || []).map(([x, z, up, kind], i) => {
    const slab = kind === PLATE;
    const shape = slab ? (bricks ? "plate" : "board") : !bricks ? "chunk" : rnd(i, 1) < 0.5 ? "square" : "round";
    const side = (shape === "square" || shape === "round") && rnd(i, 2) < 0.4;   // some land on their side
    const rest = shape === "plate" ? 0.07 : shape === "board" ? 0.04 : shape === "chunk" ? 0.065 : side ? BW / 2 : BH / 2;
    const dx = x - d.x / 40, dz = z - d.y / 40, far = Math.hypot(dx, dz) || 1;
    const push = d.fell ? 0.2 + rnd(i, 3) * 1.2 : (1 + rnd(i, 3) * 2.2) * (slab ? 0.6 : 1);
    const vx = (d.fell ? rnd(i, 4) - 0.5 : dx / far) * push + rnd(i, 5) - 0.5, vz = (d.fell ? rnd(i, 6) - 0.5 : dz / far) * push + rnd(i, 7) - 0.5;
    const vy = d.fell ? 0 : 1 + rnd(i, 8) * 2.5, y = up * gap;
    const wait = d.fell ? rnd(i, 9) * 0.3 + up * 0.18 : 0;   // a collapsing building goes from the bottom up
    const air = (vy + Math.sqrt(vy * vy + 19.6 * Math.max(0, y - rest))) / 9.8;
    const spin = [(rnd(i, 10) - 0.5) * 12, (rnd(i, 11) - 0.5) * 12, (rnd(i, 12) - 0.5) * 12];
    const color = COLORS[kind][Math.floor(rnd(i, 13) * COLORS[kind].length)];
    return { shape, color, x, y, z, vx, vy, vz, wait, air, spin, rest, turn: rnd(i, 14) * 6.3, tip: side ? Math.PI / 2 : 0 };
  });
  const group = new THREE.Group(), meshes = new Map(), look = material(), c = new THREE.Color();
  for (const p of pieces) { if (!meshes.has(p.shape)) meshes.set(p.shape, []); meshes.get(p.shape).push(p); }
  const made = [...meshes].map(([shape, list]) => {
    const mesh = new THREE.InstancedMesh(SHAPES[shape], look, list.length);
    list.forEach((p, i) => mesh.setColorAt(i, c.set(p.color)));
    mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.raycast = () => {};
    group.add(mesh);
    return { mesh, list };
  });
  const o = new THREE.Object3D(); o.rotation.order = "YXZ";
  const pose = (age) => {
    let flying = false;
    for (const { mesh, list } of made) {
      list.forEach((p, i) => {
        const t = Math.max(0, Math.min(p.air, age - p.wait)), down = t >= p.air;
        if (!down) flying = true;
        o.position.set(p.x + p.vx * t, down ? p.rest : p.y + p.vy * t - 4.9 * t * t, p.z + p.vz * t);
        if (down) o.rotation.set(p.tip, p.turn, 0); else o.rotation.set(p.spin[0] * t, p.spin[1] * t, p.spin[2] * t);
        o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
    return flying;
  };
  return { group, pose };
}

// A felled tree: the stump stays, the rest topples away from the blast.
function log(l, material) {
  const [trunk, ...crown] = propParts(l.kind), [top, base, height] = trunk.a, snap = 0.22;
  const shape = (p) => {
    const g = p.g === "cyl" ? new THREE.CylinderGeometry(...p.a) : p.g === "ball" ? new THREE.IcosahedronGeometry(p.a[0], 0) : new THREE.BoxGeometry(...p.a);
    if (p.sy) g.scale(1, p.sy, 1);
    if (p.rot) g.rotateX(p.rot[0]).rotateY(p.rot[1]).rotateZ(p.rot[2]);
    const m = new THREE.Mesh(g.translate(...p.at), material(p.c));
    m.castShadow = m.receiveShadow = true; m.raycast = () => {};
    return m;
  };
  const group = new THREE.Group(), upper = new THREE.Group();
  group.position.set(l.x / 40, 0, l.y / 40); group.scale.setScalar(l.s);
  group.add(shape({ ...trunk, a: [base * 0.9, base, snap, trunk.a[3]], at: [0, snap / 2, 0] }));
  upper.add(shape({ ...trunk, a: [top, base * 0.9, height - snap, trunk.a[3]], at: [0, (height - snap) / 2, 0] }));
  for (const p of crown) { const m = shape(p); m.position.y -= snap; upper.add(m); }
  group.add(upper);
  const axis = new THREE.Vector3(Math.sin(l.to), 0, -Math.cos(l.to));
  const pose = (age) => {
    const k = Math.max(0, Math.min(1, age / 1.2)), swing = k * k;   // starts slow, as a falling thing does
    upper.quaternion.setFromAxisAngle(axis, swing * Math.PI / 2); upper.position.y = snap * (1 - swing * 0.5);
    return k < 1;
  };
  return { group, pose };
}

// d: one map/debris record; material(color) makes a lit material. pose(seconds since the blast) is true while it moves.
export function buildDebris(d, { bricks, gap, material }) {
  const parts = [pile(d, bricks, gap, material), ...(d.logs || []).map((l) => log(l, material))], group = new THREE.Group();
  for (const p of parts) group.add(p.group);
  return { group, pose: (age) => parts.map((p) => p.pose(age)).includes(true) };
}
