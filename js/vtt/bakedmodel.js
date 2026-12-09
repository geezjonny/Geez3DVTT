// Builds a bone-and-animation model from baked data (tools/bake-dragon.cjs) with vertex colours: no files to load.
// bakedModel gives a maker: each call is a new copy sharing the geometry. Each copy is { group, pose(name, t), bones }.
// One draw call per bone: its cubes and meshes are merged.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { sample } from "./keyframes.js";

const rad = THREE.MathUtils.degToRad;
const turn = (o, r) => r && o.rotation.set(rad(r[0]), rad(r[1]), rad(r[2]), "ZYX");

export function bakedModel(data, material, boost = 1) {
  const colours = data.palette.map((hex) => new THREE.Color(hex).multiplyScalar(boost));
  const paint = (g, per, pick) => { // one palette colour for each run of `per` vertices
    const n = g.attributes.position.count, c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const k = pick(Math.floor(i / per)); if (k >= 0) colours[k].toArray(c, i * 3); }
    return g.setAttribute("color", new THREE.BufferAttribute(c, 3));
  };
  const SIDES = 6;
  function part(e, origin) {
    let g;
    if (e.v) {
      const pos = [], t = e.t;
      for (let i = 0; i < t.length; i += 4) for (let k = 0; k < 3; k++) pos.push(e.v[t[i + k] * 3], e.v[t[i + k] * 3 + 1], e.v[t[i + k] * 3 + 2]);
      g = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      g.computeVertexNormals();
      paint(g, 3, (tri) => t[tri * 4 + 3]);
    } else {
      const size = e.to.map((n, i) => n - e.from[i]);
      g = new THREE.BoxGeometry(...size).translate(...e.from.map((n, i) => n + size[i] / 2 - e.at[i])).toNonIndexed();
      g.deleteAttribute("uv");
      paint(g, 6, (side) => e.c[side % SIDES]);
      const keep = [], p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color; // a side nobody drew is left out
      for (let i = 0; i < p.count; i++) if (e.c[Math.floor(i / 6)] >= 0) keep.push(i);
      g = new THREE.BufferGeometry()
        .setAttribute("position", new THREE.Float32BufferAttribute(keep.flatMap((i) => [p.getX(i), p.getY(i), p.getZ(i)]), 3))
        .setAttribute("normal", new THREE.Float32BufferAttribute(keep.flatMap((i) => [n.getX(i), n.getY(i), n.getZ(i)]), 3))
        .setAttribute("color", new THREE.Float32BufferAttribute(keep.flatMap((i) => [c.getX(i), c.getY(i), c.getZ(i)]), 3));
    }
    const place = new THREE.Object3D();
    place.position.set(...e.at.map((n, i) => n - origin[i]));
    turn(place, e.rot);
    place.updateMatrix();
    return g.applyMatrix4(place.matrix);
  }

  const merged = new Map(); // bone -> geometry, shared by every copy
  function bone(b, parentOrigin, bones, named) {
    const node = new THREE.Group();
    node.position.set(...b.o.map((n, i) => n - parentOrigin[i]));
    turn(node, b.r);
    if (!merged.has(b) && b.e.length) { const parts = b.e.map((e) => part(e, b.o)); merged.set(b, mergeGeometries(parts)); parts.forEach((g) => g.dispose()); }
    if (merged.has(b)) { merged.get(b).userData.shared = true; node.add(new THREE.Mesh(merged.get(b), material)); }
    for (const k of b.k) node.add(bone(k, b.o, bones, named));
    bones.set(b.n, { node, position: node.position.clone(), rotation: node.rotation.clone() });
    named[b.n] = node;
    return node;
  }

  return () => {
    const bones = new Map(), named = {}, group = new THREE.Group();
    for (const b of data.bones) group.add(bone(b, [0, 0, 0], bones, named));
    const animations = Object.fromEntries(Object.entries(data.animations).map(([name, a]) => [name, {
      ...a, tracks: a.tracks.filter(([bn]) => bones.has(bn)).map(([bn, channel, keys]) => ({ bone: bones.get(bn), channel, keys: keys.map(([time, smooth, ...v]) => ({ time, smooth: !!smooth, v })) })),
    }]));
    // A "once" animation holds its last frame.
    function pose(name, t) {
      for (const b of bones.values()) { b.node.position.copy(b.position); b.node.rotation.copy(b.rotation); b.node.scale.set(1, 1, 1); }
      const a = animations[name];
      if (!a) return;
      const time = a.loop ? t % a.len : Math.min(t, a.len);
      for (const { bone: b, channel, keys } of a.tracks) {
        const [x, y, z] = sample(keys, time);
        if (channel === "scale") b.node.scale.set(x, y, z);
        else if (channel === "rotation") { b.node.rotation.x += rad(x); b.node.rotation.y += rad(y); b.node.rotation.z += rad(z); }
        else { b.node.position.x += x; b.node.position.y += y; b.node.position.z += z; }
      }
    }
    return { group, pose, animations, bones: named };
  };
}
