// The illithid dragon (art/illithid_dragon.bbmodel, made in models/) as a token figure: token.model = "illithid_dragon".
import * as THREE from "three";
import { loadBBModel } from "./bbmodel.js";

const URL3D = "art/illithid_dragon.bbmodel";
const SCALE = 2 / 3173, FLOOR = 415; // model units: the wingspan covers two token widths; its lowest point at rest
let loading = null;

// Same shape as makeMini: { group, height, pose, hover }. The model arrives a moment later; ready() asks for a redraw.
export function makeDragon(ghost, ready) {
  const group = new THREE.Group();
  let dragon = null, blast = null;
  loading ||= loadBBModel(URL3D).catch((err) => { loading = null; throw err; });
  loading.then((make) => {
    dragon = make();
    let look = null;
    dragon.group.traverse((o) => {
      if (!o.isMesh) return;
      const map = o.material.map;
      look ||= new THREE.MeshLambertMaterial({ map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.25, side: THREE.DoubleSide, alphaTest: 0.1, flatShading: true, ...ghost });
      map.userData.shared = o.geometry.userData.shared = true; // every copy uses them, so rebuilding a token keeps them
      o.material = look; o.castShadow = !ghost.transparent;
    });
    // wings spread over other tokens, so clicks go through them
    for (const wing of ["wing_left", "wing_right"]) dragon.bones[wing]?.traverse((o) => { o.raycast = () => {}; });
    dragon.group.scale.setScalar(SCALE);
    dragon.group.rotation.y = Math.PI; // Blockbench faces -Z, the table's figures +Z
    dragon.group.position.y = -FLOOR * SCALE + 0.1;
    dragon.pose("flight", 0);
    group.add(dragon.group);
    ready();
  }).catch((err) => console.warn("dragon model", err.message)); // the base and name still show
  return {
    group, height: 1324 * SCALE + 0.1,
    pose: (name, t) => { blast = name === "mind_blast" ? t : null; },
    hover: (t) => dragon?.pose(blast == null ? "flight" : "mind_blast", blast ?? t),
  };
}
