// A brick figure is dozens of meshes, each its own draw call. bake() merges them into one skinned mesh, with every
// original mesh as a bone, so poses and hovering still move them. Far from the camera a lighter copy is drawn.
import * as THREE from "three";
import { mergeGeometries, toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";
import { thin } from "./brickart.js";

const DENSE = 100; // triangles; simpler pieces are left exactly as built
const FAR = 11;    // squares from the camera

// Vertices marked `glow` ignore the lighting, so eyes and runes need no mesh of their own.
function glows(material) {
  material.onBeforeCompile = (s) => {
    s.vertexShader = "attribute float glow; varying float vGlow;\n" + s.vertexShader.replace("#include <begin_vertex>", "vGlow = glow;\n#include <begin_vertex>");
    s.fragmentShader = "varying float vGlow;\n" + s.fragmentShader.replace("#include <opaque_fragment>", "outgoingLight = mix(outgoingLight, diffuseColor.rgb, vGlow);\n#include <opaque_fragment>");
  };
  material.customProgramCacheKey = () => "brick-figure";
  return material;
}

// One piece of the figure, ready to merge. cell: dense pieces are thinned to a grid this fine, in table squares.
function piece({ source, matrix, material: m, glow }, bone, cell) {
  let g = source.index ? source.toNonIndexed() : source.clone();
  g.applyMatrix4(matrix);
  const own = m.vertexColors && g.attributes.color;
  if (!own && g.attributes.position.count > DENSE * 3) {
    const rough = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(thin(g.attributes.position.array, cell), 3));
    g.dispose(); g = toCreasedNormals(rough, Math.PI / 4);
  }
  for (const name of Object.keys(g.attributes)) if (name !== "position" && name !== "normal" && !(own && name === "color")) g.deleteAttribute(name);
  if (matrix.determinant() < 0) for (const a of Object.values(g.attributes)) { // mirrored: keep faces facing out
    for (let i = 0; i < a.count; i += 3) for (let k = 0; k < a.itemSize; k++) { const t = a.array[(i + 1) * a.itemSize + k]; a.array[(i + 1) * a.itemSize + k] = a.array[(i + 2) * a.itemSize + k]; a.array[(i + 2) * a.itemSize + k] = t; }
  }
  const n = g.attributes.position.count, color = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    color[i * 3] = m.color.r * (own ? g.attributes.color.getX(i) : 1);
    color[i * 3 + 1] = m.color.g * (own ? g.attributes.color.getY(i) : 1);
    color[i * 3 + 2] = m.color.b * (own ? g.attributes.color.getZ(i) : 1);
  }
  g.setAttribute("color", new THREE.BufferAttribute(color, 3));
  g.setAttribute("glow", new THREE.BufferAttribute(new Float32Array(n).fill(glow), 1));
  g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(new Uint16Array(n * 4).map((_, i) => (i % 4 ? 0 : bone)), 4));
  g.setAttribute("skinWeight", new THREE.Float32BufferAttribute(new Float32Array(n * 4).map((_, i) => (i % 4 ? 0 : 1)), 4));
  return g;
}

// group: a figure not yet placed on the table. ghost: material options for a hidden token.
// near and far: how finely dense pieces are drawn close up and at a distance.
export function bake(group, ghost = {}, near = 0.03, far = 0.09) {
  group.updateMatrixWorld(true);
  const parts = [], bones = [], inverses = [], size = new THREE.Sphere();
  let shiny = false;
  group.traverse((o) => {
    const m = o.material;
    // pictures (faces, armour decals) stay separate meshes
    if (!o.isMesh || !o.visible || Array.isArray(m) || m.map || !m.depthTest || (m.transparent && !ghost.transparent) || !o.matrixWorld.determinant()) return;
    const glow = m.isMeshBasicMaterial ? 1 : m.emissive?.getHex() > 0 ? Math.min(1, m.emissiveIntensity) : 0;
    o.geometry.computeBoundingSphere();
    // studs, claws and the like are under a pixel from far off
    const tiny = !glow && size.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld).radius < 0.045;
    shiny ||= !!m.isMeshStandardMaterial;
    parts.push({ source: o.geometry, matrix: o.matrixWorld.clone(), material: m, glow, tiny });
    bones.push(o); inverses.push(o.matrixWorld.clone().invert());
  });
  if (!parts.length) return;
  const look = { vertexColors: true, side: THREE.DoubleSide, ...ghost };
  const material = glows(shiny ? new THREE.MeshStandardMaterial({ ...look, roughness: 0.35, metalness: 0.04 }) : new THREE.MeshLambertMaterial(look));
  const skeleton = new THREE.Skeleton(bones, inverses), lod = new THREE.LOD();
  for (const [cell, distance] of [[near, 0], [far, FAR]]) {
    const pieces = parts.map((p, bone) => (distance && p.tiny ? null : piece(p, bone, cell))).filter(Boolean);
    const geometry = mergeGeometries(pieces);
    pieces.forEach((g) => g.dispose());
    const mesh = new THREE.SkinnedMesh(geometry, material);
    mesh.bind(skeleton, new THREE.Matrix4());
    geometry.computeBoundingSphere();
    mesh.boundingSphere = geometry.boundingSphere.clone();
    mesh.boundingSphere.radius *= 1.6; // room for poses
    mesh.castShadow = !ghost.transparent;
    mesh.raycast = () => {};
    lod.addLevel(mesh, distance);
  }
  group.add(lod);
  for (const o of bones) o.layers.set(1); // the camera skips the originals; clicks still reach them
}
