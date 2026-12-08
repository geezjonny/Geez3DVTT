// Loads a Blockbench .bbmodel (free format) into three.js: cubes, meshes, bones and keyframe animations.
// Elements are merged per bone, so a model costs one draw call per bone.
// loadBBModel gives back a maker: each call is a new copy sharing the geometry and texture.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { sample } from "./keyframes.js";

const rad = THREE.MathUtils.degToRad;
const SIDES = ["east", "west", "up", "down", "south", "north"]; // BoxGeometry's face order
const turn = (o, r = [0, 0, 0]) => o.rotation.set(rad(r[0]), rad(r[1]), rad(r[2]), "ZYX");

// shortcut: face UV rotation and `inflate` are ignored (no model here uses them), add when one does.
function cube(e, W, H) {
  const size = e.to.map((n, i) => n - e.from[i]);
  const g = new THREE.BoxGeometry(...size).translate(...e.from.map((n, i) => n + size[i] / 2 - e.origin[i])).toNonIndexed();
  const uv = g.attributes.uv;
  SIDES.forEach((side, f) => {
    const face = e.faces[side];
    for (let i = f * 6; i < f * 6 + 6; i++) {
      if (!face || face.texture == null) { uv.setXY(i, 0, 0); g.attributes.position.setXYZ(i, 0, 0, 0); continue; } // not drawn
      const [u1, v1, u2, v2] = face.uv;
      uv.setXY(i, (uv.getX(i) ? u2 : u1) / W, 1 - (uv.getY(i) ? v1 : v2) / H);
    }
  });
  return g;
}

// Blockbench does not store a quad's corners in drawing order: go round the centre.
function ring(ids, vertices) {
  const p = ids.map((id) => new THREE.Vector3(...vertices[id]));
  const c = p.reduce((s, v) => s.add(v), new THREE.Vector3()).divideScalar(p.length);
  const x = p[0].clone().sub(c), n = x.clone().cross(p[1].clone().sub(c)), y = n.clone().cross(x).normalize();
  x.normalize();
  const angle = (v) => { const d = v.clone().sub(c); return Math.atan2(d.dot(y), d.dot(x)); };
  return ids.map((id, i) => [id, angle(p[i])]).sort((a, b) => a[1] - b[1]).map((a) => a[0]);
}

function mesh(e, W, H) {
  const pos = [], uv = [];
  for (const face of Object.values(e.faces)) {
    if (face.vertices.length < 3) continue;
    const ids = face.vertices.length > 3 ? ring(face.vertices, e.vertices) : face.vertices;
    for (let i = 2; i < ids.length; i++) for (const id of [ids[0], ids[i - 1], ids[i]]) {
      pos.push(...e.vertices[id]);
      uv.push(face.uv[id][0] / W, 1 - face.uv[id][1] / H);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

export async function loadBBModel(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  const model = await res.json();
  // shortcut: one texture per model, group faces by texture when a model has more
  if (model.textures.length !== 1) throw new Error(`${url}: needs exactly one texture`);
  const map = await new THREE.TextureLoader().loadAsync(model.textures[0].source);
  map.magFilter = map.minFilter = THREE.NearestFilter;
  map.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshStandardMaterial({ map, roughness: 0.85, alphaTest: 0.1, side: THREE.DoubleSide });
  const { width: W, height: H } = model.resolution;
  const elements = new Map(model.elements.map((e) => [e.uuid, e]));
  const merged = new Map(); // bone uuid -> geometry, shared by every copy
  const groups = new Map((model.groups || []).map((g) => [g.uuid, g])); // 5.0 keeps bone data here, not in the outliner
  const flip = parseFloat(model.meta.format_version) < 5 ? -1 : 1; // 4.x keyframes have x and y mirrored

  function bone(group, parentOrigin, bones, named) {
    group = { ...groups.get(group.uuid), ...group };
    const node = new THREE.Group(), origin = group.origin || [0, 0, 0], parts = [];
    node.position.set(...origin.map((n, i) => n - parentOrigin[i]));
    turn(node, group.rotation);
    for (const child of group.children) {
      if (typeof child !== "string") { node.add(bone(child, origin, bones, named)); continue; }
      if (merged.has(group.uuid)) continue;
      const e = elements.get(child);
      if (!e || e.visibility === false) continue;
      const at = e.origin || [0, 0, 0];
      const g = e.type === "mesh" ? mesh(e, W, H) : cube({ ...e, origin: at }, W, H);
      const place = new THREE.Object3D();
      place.position.set(...at.map((n, i) => n - origin[i]));
      turn(place, e.rotation);
      place.updateMatrix();
      parts.push(g.applyMatrix4(place.matrix));
    }
    if (parts.length) merged.set(group.uuid, mergeGeometries(parts));
    if (merged.has(group.uuid)) node.add(new THREE.Mesh(merged.get(group.uuid), material));
    // the outermost node has no uuid: it is the caller's to size and place, so pose() leaves it alone
    if (group.uuid) bones.set(group.uuid, { node, position: node.position.clone(), rotation: node.rotation.clone() });
    named[group.name] = node;
    return node;
  }

  return () => {
  const bones = new Map(), named = {};
  const group = bone({ children: model.outliner }, [0, 0, 0], bones, named);

  const animations = Object.fromEntries((model.animations || []).map((a) => {
    const tracks = [];
    for (const [uuid, animator] of Object.entries(a.animators)) {
      for (const channel of ["rotation", "position", "scale"]) {
        // shortcut: numbers only, a Molang expression counts as 0
        const keys = (animator.keyframes || []).filter((k) => k.channel === channel)
          .map((k) => ({ time: k.time, smooth: k.interpolation === "catmullrom", v: ["x", "y", "z"].map((x) => parseFloat(k.data_points[0][x]) || 0) }))
          .sort((x, y) => x.time - y.time);
        if (keys.length && bones.has(uuid)) tracks.push({ bone: bones.get(uuid), channel, keys });
      }
    }
    return [a.name, { length: a.length, loop: a.loop === "loop", tracks }];
  }));

  // A "once" animation holds its last frame.
  function pose(name, t) {
    for (const b of bones.values()) { b.node.position.copy(b.position); b.node.rotation.copy(b.rotation); b.node.scale.set(1, 1, 1); }
    const a = animations[name];
    if (!a) return;
    const time = a.loop ? t % a.length : Math.min(t, a.length);
    for (const { bone: b, channel, keys } of a.tracks) {
      const [x, y, z] = sample(keys, time);
      if (channel === "scale") b.node.scale.set(x, y, z);
      else if (channel === "rotation") { b.node.rotation.x += flip * rad(x); b.node.rotation.y += flip * rad(y); b.node.rotation.z += rad(z); }
      else { b.node.position.x += flip * x; b.node.position.y += y; b.node.position.z += z; }
    }
  }

  return { group, pose, animations, bones: named };
  };
}
