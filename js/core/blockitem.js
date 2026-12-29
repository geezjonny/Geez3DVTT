// Builds a Blockitem design into a faceted model with its effects. y = 0 is where the grip meets the head.
import * as THREE from "three";

const solid = (color, kind = "matte") => new THREE.MeshStandardMaterial({ color, flatShading: true, side: THREE.DoubleSide,
  roughness: kind === "metal" ? 0.3 : kind === "crystal" ? 0.1 : 0.85, metalness: kind === "metal" ? 0.7 : 0,
  ...(kind === "crystal" && { transparent: true, opacity: 0.78, emissive: color, emissiveIntensity: 0.25 }) });
const light = (color, opacity = 0.9, dark = false) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false,
  blending: dark ? THREE.NormalBlending : THREE.AdditiveBlending });
function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, material); m.position.set(x, y, z); parent.add(m); return m;
}
let haloMap;
function halo(parent, color, size, y) {
  if (!haloMap) {
    const c = document.createElement("canvas"); c.width = c.height = 64;
    const g = c.getContext("2d"), f = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    f.addColorStop(0, "rgba(255,255,255,.8)"); f.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = f; g.fillRect(0, 0, 64, 64);
    haloMap = new THREE.CanvasTexture(c); haloMap.userData.keep = true;
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloMap, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  s.position.y = y; s.scale.set(size, size * 1.3, 1); parent.add(s);
}

function headGeometry({ form, outline, thick }) {
  if (form === "round") {
    const points = [[0, outline[0][1]], ...outline, [0, outline.at(-1)[1]]].map(([x, y]) => new THREE.Vector2(x, y));
    return new THREE.LatheGeometry(points, 8);
  }
  if (form === "ring") return new THREE.LatheGeometry([...outline, outline[0]].map(([x, y]) => new THREE.Vector2(Math.max(0.2, x), y)), 14);
  const all = form === "side" ? outline : [...outline, ...[...outline].reverse().filter(([x]) => x > 0).map(([x, y]) => [-x, y])];
  const shape = new THREE.Shape(all.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelThickness: thick * 0.4, bevelSize: 0.15, bevelOffset: -0.15, bevelSegments: 1 });
  return g.translate(0, 0, -thick / 2);
}

function hilt(group, item) {
  const { grip, guard, pommel } = item, wrap = solid(item.wrap), gold = solid(item.accent, "metal"), gem = solid(item.glow, "crystal");
  if (grip) {
    mesh(group, new THREE.CylinderGeometry(0.5, 0.45, grip, 6), wrap, 0, -grip / 2);
    for (let y = 0.6; y < Math.min(grip, 6); y += 0.7) mesh(group, new THREE.CylinderGeometry(0.56, 0.56, 0.12, 6), gold, 0, -y);
  }
  const w = Math.max(...item.outline.slice(0, 2).map(([x]) => Math.abs(x)), 1);
  if (guard === "bar") { mesh(group, new THREE.BoxGeometry(w * 2 + 2.4, 0.6, 1.1), gold); for (const s of [-1, 1]) mesh(group, new THREE.OctahedronGeometry(0.55), gold, s * (w + 1.2)); }
  if (guard === "wings") for (const s of [-1, 1]) mesh(group, new THREE.ConeGeometry(0.7, w + 2.6, 4), gold, s * (w + 1) / 1.3, 0.5).rotation.z = -s * 1.2;
  if (guard === "crescent") { const m = mesh(group, new THREE.TorusGeometry(w + 0.9, 0.35, 4, 10, Math.PI), gold, 0, w + 0.6); m.rotation.z = Math.PI; }
  if (guard === "disc") mesh(group, new THREE.CylinderGeometry(w + 0.6, w + 0.4, 0.5, 8), gold);
  const y = -grip - 0.6;
  if (pommel === "ball") mesh(group, new THREE.IcosahedronGeometry(0.9), gold, 0, y);
  if (pommel === "gem" && item.form === "ring") { mesh(group, new THREE.OctahedronGeometry(1.2), gem, 0, item.outline.reduce((s, p) => s + p[1], 0) / item.outline.length, Math.max(...item.outline.map(([x]) => x)) + 0.7); return; } // set in the band
  if (pommel === "spike" && item.form === "ring") { const top = Math.max(...item.outline.map((p) => p[1])), r = item.outline.find((p) => p[1] === top)[0]; for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; mesh(group, new THREE.ConeGeometry(0.75, 2.6, 4), solid(item.metal, item.material), Math.sin(a) * r, top + 1.1, Math.cos(a) * r); } return; } // points of a crown
  if (pommel === "gem") { mesh(group, new THREE.OctahedronGeometry(0.9), gem, 0, y); mesh(group, new THREE.CylinderGeometry(0.6, 0.6, 0.3, 6), gold, 0, y + 0.6); }
  if (pommel === "ring") mesh(group, new THREE.TorusGeometry(0.8, 0.22, 4, 10), gold, 0, y - 0.2);
  if (pommel === "spike") mesh(group, new THREE.ConeGeometry(0.55, 2.4, 5), gold, 0, y - 0.4).rotation.x = Math.PI;
}

const frac = (v) => v - Math.floor(v);
const noise = (i, k = 1) => frac(Math.sin(i * 127.1 + k * 311.7) * 43758.5453);
// Each effect adds its meshes and returns how they move at time t.
function effect(name, group, item, box) {
  const size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3()), color = item.glow;
  const many = (n, geometry, material) => Array.from({ length: n }, () => mesh(group, geometry, material));
  const across = (i, k) => mid.x + (noise(i, k) - 0.5) * (size.x + 0.6);
  const up = (f) => box.min.y + f * size.y;
  const deep = (i) => (noise(i, 9) - 0.5) * (size.z + 1.2);
  if (name === "glow") { halo(group, color, Math.max(size.x * 2.4, size.y), mid.y); return; }
  if (name === "runes") {
    const m = light(color), bits = [];
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) for (let j = 0; j < 3; j++) {
      const b = mesh(group, new THREE.BoxGeometry(0.12, 0.55, 0.08), m, mid.x + (noise(i, j) - 0.5) * 0.5, up(0.15 + i * 0.12) + (noise(j, i) - 0.5) * 0.4, s * (size.z / 2 + 0.06));
      b.rotation.z = (noise(i, j + 5) - 0.5) * 2.4; bits.push(b);
    }
    return (t) => { m.opacity = 0.55 + 0.4 * Math.sin(t * 2.5); };
  }
  if (name === "flame") {
    const bits = [...many(18, new THREE.ConeGeometry(0.55, 1.8, 4), light("#ff6a14", 0.7)), ...many(18, new THREE.ConeGeometry(0.3, 1.1, 4), light("#ffd95a", 0.8))];
    return (t) => bits.forEach((b, i) => { const f = frac(t * 0.9 + noise(i)); b.position.set(across(i, 2), up(noise(i, 3)) + f * 3, deep(i) * (1 - f)); b.scale.setScalar(1.1 - f); });
  }
  if (name === "frost") {
    many(22, new THREE.OctahedronGeometry(0.45), light("#bfeaff", 0.75)).forEach((b, i) => { b.position.set(across(i, 4), up(noise(i, 5)), (noise(i, 6) - 0.5) * size.z); b.scale.set(0.5, 1.6, 0.5); b.rotation.z = (noise(i, 7) - 0.5) * 2; });
    const flakes = many(16, new THREE.OctahedronGeometry(0.15), light("#ffffff"));
    return (t) => flakes.forEach((b, i) => { const f = frac(t * 0.25 + noise(i)); b.position.set(across(i, 8) * 1.4 + Math.sin(t + i), up(1 - f), deep(i) * 2); });
  }
  if (name === "lightning") {
    const bits = many(24, new THREE.BoxGeometry(0.14, 1, 0.14), light(color, 1)), yAxis = new THREE.Vector3(0, 1, 0);
    return (t) => {
      const frame = Math.floor(t * 12);
      const at = (arc, k) => new THREE.Vector3(mid.x + (noise(frame + arc, k) - 0.5) * (size.x + 2.5), up(k / 8), (noise(frame + k, arc) - 0.5) * (size.z + 2));
      bits.forEach((b, i) => {
        const arc = Math.floor(i / 8) * 31, a = at(arc, i % 8), d = at(arc, i % 8 + 1).sub(a);
        b.position.copy(a).addScaledVector(d, 0.5); b.scale.y = d.length(); b.quaternion.setFromUnitVectors(yAxis, d.normalize());
      });
    };
  }
  if (name === "poison") {
    const bits = many(16, new THREE.IcosahedronGeometry(0.3), light("#7dff3a", 0.8));
    return (t) => bits.forEach((b, i) => { const f = frac(t * 0.6 + noise(i)); b.position.set(across(i, 11), up(noise(i, 12)) - f * f * 6, deep(i) / 2); b.scale.set(1 - f * 0.6, 1 + f, 1 - f * 0.6); });
  }
  if (name === "sparkle") {
    const bits = many(18, new THREE.OctahedronGeometry(0.4), light("#fff6c8", 1));
    return (t) => bits.forEach((b, i) => { const turn = t * 0.5 + noise(i), n = i + Math.floor(turn) * 37; b.position.set(across(n, 13) * 1.3, up(noise(n, 14)), deep(n) * 1.5); b.scale.setScalar(Math.sin(frac(turn) * Math.PI)); });
  }
  if (name === "water") {
    const bits = many(26, new THREE.IcosahedronGeometry(0.3, 1), light(color, 0.6));
    return (t) => bits.forEach((b, i) => { const f = frac(t * 0.3 + noise(i)); b.position.set(across(i, 17) * 1.2 + Math.sin(t * 2 + i) * 0.3, up(f), deep(i)); b.scale.setScalar(0.5 + noise(i, 18)); });
  }
  if (name === "shadow") {
    const bits = many(20, new THREE.IcosahedronGeometry(0.9), light("#140a22", 0.45, true));
    return (t) => bits.forEach((b, i) => { const a = t * 0.8 + i * 2.4, r = size.x / 2 + 0.7 + noise(i, 15); b.position.set(mid.x + Math.cos(a) * r, up(frac(noise(i, 16) + t * 0.08)), Math.sin(a) * r); });
  }
}

export function buildItem(item) {
  const group = new THREE.Group(), head = mesh(group, headGeometry(item), solid(item.metal, item.material));
  hilt(group, item);
  const box = new THREE.Box3().setFromObject(head), moves = item.fx.map((f) => effect(f, group, item, box)).filter(Boolean);
  const tick = (t) => moves.forEach((move) => move(t));
  tick(0);
  return { group, tick };
}
export function freeItem(group) {
  group.traverse((o) => { if (o.isMesh) o.geometry.dispose(); o.material?.dispose(); });
}
