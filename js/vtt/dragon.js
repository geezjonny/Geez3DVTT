// The illithid dragon (art/illithid_dragon.bbmodel, made in models/) as a token figure: token.model = "illithid_dragon".
import * as THREE from "three";
import { loadBBModel } from "./bbmodel.js";

const URL3D = "art/illithid_dragon.bbmodel";
const SCALE = 9 / 3173, FLOOR = 415; // model units: the wingspan covers nine token widths (27 squares when huge); its lowest point at rest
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
    // wings and tail spread over other tokens, so clicks go through them
    for (const wing of ["wing_left", "wing_right", "tail"]) dragon.bones[wing]?.traverse((o) => { o.raycast = () => {}; });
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

// The mind blast itself: a burst of light, then shock rings and domes rolling out from `at`.
// size is the token's, calm is reduced motion (no screen flash). Returns step(), which is false once it is over.
export function mindBlast(root, at, size, calm = false, now = () => performance.now()) {
  const reach = size * 11, group = new THREE.Group(); // in squares: 33 for a huge dragon, well past its wings
  group.position.copy(at); root.add(group);
  const glowing = (color) => ({ color, transparent: true, opacity: 0, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
  const parts = [];
  const add = (object, delay, ms, frame) => { object.renderOrder = 14; object.raycast = () => {}; object.visible = false; group.add(object); parts.push({ object, delay, ms, frame }); };
  const ring = new THREE.RingGeometry(0.82, 1, 72).rotateX(-Math.PI / 2), dome = new THREE.SphereGeometry(1, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2);
  for (let i = 0; i < 6; i++) { // one after another, so it reverberates
    add(new THREE.Mesh(ring, new THREE.MeshBasicMaterial(glowing(i % 2 ? 0xe3b5ff : 0x9b30ff))), i * 220, 1300, (o, k, out) => { o.scale.setScalar(0.2 + out * reach); o.position.y = 0.15 + i * 0.03; o.material.opacity = (1 - k) * (1 - i * 0.08); });
    if (i % 2 === 0) add(new THREE.Mesh(dome, new THREE.MeshBasicMaterial(glowing(0x7a1fd6))), i * 220, 1200, (o, k, out) => { o.scale.set(out * reach * 0.8, out * reach * 0.35, out * reach * 0.8); o.material.opacity = 0.3 * (1 - k); });
  }
  const c = Object.assign(document.createElement("canvas"), { width: 128, height: 128 }), g = c.getContext("2d"), fade = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  fade.addColorStop(0, "#fff"); fade.addColorStop(0.3, "#c27bff"); fade.addColorStop(1, "rgba(90,0,160,0)"); g.fillStyle = fade; g.fillRect(0, 0, 128, 128);
  const map = new THREE.CanvasTexture(c);
  add(new THREE.Sprite(new THREE.SpriteMaterial({ ...glowing(0xffffff), map })), 0, 700, (o, k) => { o.position.y = size * 1.6; o.scale.setScalar(size * (5 + k * 12)); o.material.opacity = 1 - k; });
  if (!calm) { // one flash over the whole screen, never a strobe
    const flash = document.createElement("div");
    flash.style.cssText = "position:fixed;inset:0;z-index:99999;pointer-events:none;background:radial-gradient(circle,#f3e2ff,#9b30ff 55%,#3a0766)";
    document.body.append(flash);
    flash.animate([{ opacity: 0 }, { opacity: 0.85, offset: 0.12 }, { opacity: 0 }], { duration: 900, easing: "ease-out" }).onfinish = () => flash.remove();
  }
  const start = now(), end = Math.max(...parts.map((p) => p.delay + p.ms));
  return function step() {
    const t = now() - start;
    for (const { object, delay, ms, frame } of parts) {
      const k = (t - delay) / ms;
      object.visible = k >= 0 && k < 1;
      if (object.visible) frame(object, k, 1 - (1 - k) ** 3);
    }
    if (t < end) return true;
    root.remove(group); ring.dispose(); dome.dispose(); map.dispose(); parts.forEach((p) => p.object.material.dispose());
    return false;
  };
}
