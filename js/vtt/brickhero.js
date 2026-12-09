// A table token's Blockfolk hero as a Blockfolk 2 brick minifig.
import * as THREE from "three";
import { createMinifig } from "./minifig.js";
import { clean, fromBlockfolk } from "./blockfolk2-data.js";

const SCALE = 0.3; // minifig units -> table squares: a human stands about one square tall
const HIP = 1.2;   // hip height in minifig units

// `own`: a design made in Blockfolk 2 for this token, used instead of translating `code`.
// `look`: what a character's active effects change on their figure (S.look).
// shortcut: glows only recolour, and Bark Skin's tree guardian and blade glow are not shown, until someone misses them
// Returns the same shape as makeMini: { group, height, pose, hover }.
export function brickHero(code, look = {}, ghost = {}, own) {
  const design = own ? clean(own) : fromBlockfolk({ ...code, ...look }).design;
  if (own && look.face === "monocle") design.eyewear = "monocle";
  if (look.hairGlow) design.hairC = look.hairGlow;
  if (look.eyeGlow) design.eyeC = look.eyeGlow;
  if (look.barkArm) design.bark = "left";
  const f = createMinifig(), { fig, R, L, legs } = f;
  f.dress(design);
  const unused = [];
  fig.traverse((o) => { if (!o.visible) unused.push(o); });
  for (const o of unused) o.removeFromParent(); // every hat, item and wing is built; keep only what is worn
  if (ghost.transparent) fig.traverse((o) => { if (o.material) { Object.assign(o.material, ghost); o.castShadow = false; } });

  const group = new THREE.Group(), body = new THREE.Group(), sized = new THREE.Group();
  sized.scale.setScalar(SCALE); sized.add(fig); body.add(sized); group.add(body);
  const height = new THREE.Box3().setFromObject(group).max.y + 0.2;

  const pose = (name, t) => {
    let right = 0, left = 0, step = 0, sit = false, bob = 0, lean = 0, turn = 0, down = false;
    const beat = Math.sin(t * 9);
    if (name === "walk") { step = beat * 0.6; right = step; left = -step; bob = Math.abs(Math.cos(t * 9)) * 0.03; }
    else if (name === "attack") right = -2.8 + 2.6 * Math.min(1, t / 0.5);
    else if (name === "wave") right = -2.7 + Math.sin(t * 8) * 0.25;
    else if (name === "cheer" || name === "flex") { right = left = -2.9; bob = Math.abs(Math.sin(t * 5)) * 0.08; }
    else if (name === "dance") { right = -1.5 + beat; left = -1.5 - beat; turn = Math.sin(t * 4) * 0.7; bob = Math.abs(beat) * 0.06; }
    else if (name === "jump") bob = Math.max(0, Math.sin(Math.min(1, t / 0.9) * Math.PI)) * 0.4;
    else if (name === "point") right = -1.57;
    else if (name === "facepalm" || name === "cry") { right = -2.2; left = name === "cry" ? -2.2 : 0; lean = 0.15; }
    else if (name === "shrug") right = left = -0.9;
    else if (name === "laugh") bob = Math.abs(beat) * 0.05;
    else if (name === "bow") lean = 0.6 * Math.sin(Math.min(1, t / 1.6) * Math.PI);
    else if (name === "yes") lean = Math.abs(Math.sin(t * 7)) * 0.2;
    else if (name === "no") turn = Math.sin(t * 9) * 0.35;
    else if (name === "hurt") lean = -0.35 * Math.sin(Math.min(1, t / 0.5) * Math.PI);
    else if (name === "sit") sit = true;
    else if (name === "sleep") down = true;
    R.p.rotation.x = right; L.p.rotation.x = left;
    legs[0].rotation.x = sit ? -Math.PI / 2 : step; legs[1].rotation.x = sit ? -Math.PI / 2 : -step;
    body.rotation.set(down ? -Math.PI / 2 : lean, turn, 0);
    body.position.set(0, sit ? -HIP * design.legLen * design.height * SCALE * 0.75 : down ? 0.15 : bob, down ? 0.5 : 0);
  };
  return { group, height, pose, hover: null };
}
