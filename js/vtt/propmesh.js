// The prop models (propmodels.js) as coloured geometry, and trees at town size.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { propParts } from './propmodels.js';

// propmodels.js fits a prop in one 5 ft cell; a tree beside a building has to overhang it.
export const BIG = { tree: [1.9, 2.8, 1.9], pine_tree: [1.9, 3, 1.9], willow_tree: [1.9, 2.8, 1.9], palm_tree: [1.9, 2.8, 1.9], dead_tree: [1.8, 2.6, 1.8], bush: [1.3, 1.3, 1.3] };
export const LEAVES = new Set([0x3f9a3a, 0x5fb04a]); // propmodels' two greens: these sway

const SHAPES = {
  box: (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl: (top, r, h, n) => new THREE.CylinderGeometry(top, r, h, n),
  ball: r => new THREE.IcosahedronGeometry(r, 0), rock: r => new THREE.DodecahedronGeometry(r, 0), ring: (r, t) => new THREE.TorusGeometry(r, t, 4, 10),
};
const tint = new THREE.Color();
// One part of a model, its colour on the vertices.
export function partGeometry(p) {
  let g = SHAPES[p.g](...p.a);
  if (p.sy) g.scale(1, p.sy, 1);
  if (p.rot) g.rotateX(p.rot[0]).rotateY(p.rot[1]).rotateZ(p.rot[2]);
  g.translate(...p.at);
  if (g.index) g = g.toNonIndexed();
  g.deleteAttribute('uv');
  tint.set(p.c);
  return g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => tint.toArray()).flat(), 3));
}

const trees = {};
// A whole tree at town size, standing on the origin: { crown, trunk }.
export const tree = kind => trees[kind] ||= (() => {
  const parts = propParts(kind), half = leaves => mergeGeometries(parts.filter(p => LEAVES.has(p.c) === leaves).map(p => partGeometry(p).scale(...BIG[kind])));
  return { crown: half(true), trunk: half(false) };
})();
