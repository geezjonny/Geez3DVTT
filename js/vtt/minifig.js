// The Blockfolk 2 minifig: minifig_front_v10.stl cut into parts, plus hair, faces, armour and items built in code.
// The STL shapes are baked into minifig-data.js, so nothing is fetched; createMinifig() builds a figure at once, and dress(design) puts a
// design from blockfolk2-data.js on it.
import * as THREE from "three";
import { toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";
import { MESHES } from "./minifig-data.js";

// The figure is minifig_front_v10.stl, cut into parts so arms and legs move and each part takes its own colour.
const K = .04, LIFT = 37.27, HIP = -7.3; // 1 mm = .04 units; the STL's feet sit at y = -37.27 mm
// a baked mesh back as plain triangle positions, 9 numbers each
const unbake = (name) => {
  const m = MESHES[name], u16 = (t) => new Uint16Array(Uint8Array.from(atob(t), (c) => c.charCodeAt(0)).buffer);
  const v = u16(m.v), index = u16(m.i), out = new Float32Array(index.length * 3);
  index.forEach((n, i) => { for (let k = 0; k < 3; k++) out[i * 3 + k] = m.min[k] + v[n * 3 + k] * m.step; });
  return out;
};
const stl = unbake("minifig_front_v10");
const parts = (() => { // loose pieces = connected triangles; the one body piece is cut by height into legs, hips and torso
  const ids = new Map(), par = [], find = (a) => (par[a] === a ? a : (par[a] = find(par[a])));
  const n = stl.length / 9, tv = [];
  const vid = (i) => { const k = [0, 1, 2].map((j) => Math.round(stl[i * 3 + j] * 100)).join(); if (!ids.has(k)) { ids.set(k, par.length); par.push(par.length); } return ids.get(k); };
  for (let t = 0; t < n; t++) { const a = vid(t * 3), b = vid(t * 3 + 1), c = vid(t * 3 + 2); tv.push(a); par[find(a)] = find(b); par[find(b)] = find(c); }
  const box = new Map();
  for (let t = 0; t < n; t++) { const r = find(tv[t]); let b = box.get(r); if (!b) box.set(r, (b = { x0:1e9, x1:-1e9, y0:1e9, y1:-1e9 }));
    for (let k = 0; k < 3; k++) { const x = stl[(t * 3 + k) * 3], y = stl[(t * 3 + k) * 3 + 1]; b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x); b.y0 = Math.min(b.y0, y); b.y1 = Math.max(b.y1, y); } }
  const out = {};
  for (let t = 0; t < n; t++) {
    const b = box.get(find(tv[t])), cx = (b.x0 + b.x1) / 2, tri = stl.subarray(t * 9, t * 9 + 9), ty = (tri[1] + tri[4] + tri[7]) / 3, tx = (tri[0] + tri[3] + tri[6]) / 3;
    const side = cx < 0 ? "L" : "R";
    const name = b.y1 > 45 ? "head" : b.y0 > 20 && b.y1 < 30 ? "torso" /* neck */
      : b.y0 < -30 ? (ty < HIP ? "leg" + (tx < 0 ? "L" : "R") : ty < -2 ? "hips" : "torso")
      : Math.abs(cx) > 10 ? (b.y1 > 3.2 ? "arm" : "hand") + side : "torso";
    (out[name] ||= []).push(...tri);
  }
  return out;
})();
// Most hair comes from STL files, thinned to 15-20k triangles each. long: the 95225 piece, hp: the 62711 piece. The rest: "LEGO Hair Collection" by mpallison64 (CC BY, thingiverse.com/thing:6496645).
// s = file units -> scene units, z = file is z-up, turn = file faces -z, fit = how the piece sits on the head (the Hair fit sliders edit it).
export const HAIR_FILES = {
  long:{ f:"hair_long", s:.062, z:true, fit:{ w:1.16, h:1.17, d:1.285, y:.59, x:0, z:.005, rx:0, ry:0, rz:0 } },
  bald:{ f:"hair_bald", s:.04, skin:true, fit:{ w:.893, h:1.051, d:.873, x:0, y:.521, z:-.012, rx:0, ry:0, rz:0 } }, // a code-generated skull cap, skin colour
  hp:{ f:"hair_62711", s:.08, z:true, fit:{ w:1.05, h:1.05, d:1.05, x:0, y:.632, z:0, rx:0, ry:0, rz:0 } },
  quiff:{ f:"hair_quiff", s:.75, fit:{ w:1.055, h:1.11, d:1.125, x:0, y:.2, z:-.519, rx:-90, ry:0, rz:0 } },
};
for (const h of Object.values(HAIR_FILES)) h.fit ||= { w:1, h:1, d:1, x:0, y:.62, z:0, rx:0, ry:0, rz:0 };
const hairGeo = {};
for (const [k, h] of Object.entries(HAIR_FILES)) {
  const g = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(unbake(h.f), 3));
  if (h.z) g.rotateX(-Math.PI / 2); if (h.turn) g.rotateY(Math.PI); g.scale(h.s, h.s, h.s); g.computeBoundingBox();
  const c = g.boundingBox.getCenter(new THREE.Vector3()); g.translate(-c.x, -g.boundingBox.max.y, -c.z); // origin = middle of the hair, at its top
  hairGeo[k] = toCreasedNormals(g, Math.PI / 4);
  hairGeo[k].userData.shared = true; // every figure uses it, so a table must not dispose it
}

export function createMinifig() {
  const plastic = (c, r = 0.28) => new THREE.MeshStandardMaterial({ color:c, roughness:r, metalness:0.04 });
  const M = { plate:plastic(0x16a34a, .45), skin:plastic(0xffd000, .25), torso:plastic(0xef4444, .3), legs:plastic(0x1d4ed8, .32), hair:plastic(0x78350f, .4), hat:plastic(0x3b82f6, .4),
    cape:plastic(0xdc2626, .55), arms:plastic(0xef4444, .3), white:plastic(0xf8fafc, .22), metal:new THREE.MeshStandardMaterial({ color:0xcbd5e1, roughness:.2, metalness:.1 }), wood:plastic(0x78350f, .6), gold:plastic(0xfacc15, .3) };
  M.cape.side = THREE.DoubleSide;
  const mesh = (geo, mat, parent, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, n = 24) => new THREE.CylinderGeometry(a, b, h, n);

  const fig = new THREE.Group();
  // a part's geometry in mm -> units, moved so its pivot (mm) is the origin
  const bake = (name, px = 0, py = -LIFT, pz = 0) => {
    const g = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(parts[name], 3));
    g.translate(-px, -py, -pz); g.scale(K, K, K); return toCreasedNormals(g, Math.PI / 5);
  };
  const body = [mesh(bake("torso"), M.torso, fig), mesh(bake("hips"), M.legs, fig)];
  const legs = [-1, 1].map((s) => { const px = s * 8.4; return mesh(bake("leg" + (s < 0 ? "L" : "R"), px, HIP), M.legs, fig, px * K, (HIP + LIFT) * K, 0); });

  const arm = (s) => {
    const px = s * 17.55, py = 20.2, side = s < 0 ? "L" : "R", p = new THREE.Group(); p.position.set(px * K, (py + LIFT) * K, 0); fig.add(p);
    const sleeve = mesh(bake("arm" + side, px, py), M.arms, p), grip = mesh(bake("hand" + side, px, py), M.skin, p);
    const hand = new THREE.Group(); hand.position.set(s * .156, -.97, .274); p.add(hand); // the middle of the C: held items attach here
    return { p, hand, sleeve, grip };
  };
  const R = arm(-1), L = arm(1); // the figure faces +z, so its right arm is at -x

  // armour: a decal on the flat front of the torso (28 mm wide at the waist, 21 at the neck, 24 tall). 1 canvas px = .002 units.
  const ac = Object.assign(document.createElement("canvas"), { width:560, height:480 }), ax = ac.getContext("2d");
  const armorTex = new THREE.CanvasTexture(ac); armorTex.colorSpace = THREE.SRGBColorSpace; armorTex.anisotropy = 8; armorTex.premultiplyAlpha = true;
  const armorPlane = mesh(new THREE.PlaneGeometry(1.12, .96), new THREE.MeshStandardMaterial({ map:armorTex, transparent:true, depthWrite:false, premultipliedAlpha:true, polygonOffset:true, polygonOffsetFactor:-2, roughness:.5 }), fig, 0, 1.923, .322); armorPlane.castShadow = false;
  function drawArmor(type) {
    const x = ax; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, 560, 480); armorTex.needsUpdate = true;
    if (type === "none") return;
    x.save(); x.beginPath(); x.moveTo(68, 0); x.lineTo(492, 0); x.lineTo(560, 480); x.lineTo(0, 480); x.clip(); x.lineJoin = x.lineCap = "round";
    const shape = (pts, fill, w = 7) => { x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); x.fillStyle = fill; x.fill(); if (w) { x.lineWidth = w; x.strokeStyle = "#140c10"; x.stroke(); } };
    const dot = (a, b, r, c) => { x.beginPath(); x.arc(a, b, r, 0, 7); x.fillStyle = c; x.fill(); };
    const grad = (a, b) => { const g = x.createLinearGradient(0, 0, 560, 480); g.addColorStop(0, a); g.addColorStop(1, b); return g; };
    const belt = () => { shape([[0, 390], [560, 390], [560, 445], [0, 445]], "#2e1c10"); shape([[245, 380], [315, 380], [315, 455], [245, 455]], "#b8860b"); shape([[265, 400], [295, 400], [295, 435], [265, 435]], "#2e1c10", 4); };
    if (type === "leather") {
      shape([[95, 20], [215, 20], [280, 120], [345, 20], [465, 20], [545, 480], [15, 480]], grad("#8a5a32", "#4a2c17"));
      x.lineWidth = 6; x.strokeStyle = "#d9cfb8"; // laces
      for (let y = 145; y < 330; y += 50) { x.beginPath(); x.moveTo(255, y); x.lineTo(305, y + 40); x.moveTo(305, y); x.lineTo(255, y + 40); x.stroke(); }
      shape([[100, 40], [150, 30], [500, 370], [455, 400]], "#3a2314"); // shoulder strap
      for (const [a, b] of [[160, 75], [250, 160], [380, 285], [450, 350]]) dot(a, b, 10, "#c9a24b");
      belt();
    } else if (type === "chain") {
      shape([[0, 0], [560, 0], [560, 480], [0, 480]], "#2b2f36", 0);
      x.lineWidth = 5; x.strokeStyle = "#aab1bd";
      for (let r = 0; r < 28; r++) for (let c = 0; c < 26; c++) { x.beginPath(); x.arc(c * 24 + (r % 2) * 12, r * 18, 11, 0, Math.PI); x.stroke(); }
      shape([[170, 0], [390, 0], [350, 55], [280, 80], [210, 55]], "#5a3a22"); // collar
      belt();
    } else if (type === "plate") {
      shape([[0, 0], [560, 0], [560, 480], [0, 480]], "#3a3f47", 0);
      shape([[190, 0], [370, 0], [340, 45], [220, 45]], grad("#e5e7eb", "#6b7280")); // gorget
      shape([[90, 45], [280, 75], [470, 45], [450, 235], [280, 300], [110, 235]], grad("#e5e7eb", "#59616d"), 9); // breastplate
      x.beginPath(); x.moveTo(280, 80); x.lineTo(280, 295); x.lineWidth = 6; x.strokeStyle = "#374151"; x.stroke();
      for (const y of [285, 335]) shape([[75, y - 40], [280, y + 25], [485, y - 40], [495, y + 5], [280, y + 70], [65, y + 5]], grad("#cbd0d8", "#4b525d"));
      for (const [a, b] of [[120, 75], [440, 75], [135, 210], [425, 210]]) dot(a, b, 11, "#b8860b");
      belt();
    } else { // tabard
      shape([[145, 0], [415, 0], [455, 480], [105, 480]], grad("#9f2424", "#5c1414"));
      x.lineWidth = 12; x.strokeStyle = "#b8860b"; x.beginPath(); x.moveTo(172, 0); x.lineTo(137, 480); x.moveTo(388, 0); x.lineTo(423, 480); x.stroke();
      shape([[200, 120], [360, 120], [355, 235], [280, 310], [205, 235]], "#1f1d22"); // crest
      shape([[280, 135], [298, 190], [345, 190], [307, 220], [322, 275], [280, 242], [238, 275], [253, 220], [215, 190], [262, 190]], "#d4a017", 4);
      belt();
    }
    x.restore();
  }

  // head: the STL head, a face decal, and a group for hair and hats
  const stlHead = mesh(bake("head", 0, 37.08), M.skin, fig, 0, 2.974, 0);
  const head = new THREE.Group(); head.position.set(0, 2.974, 0); fig.add(head);

  // ---------- dark fantasy face: a see-through decal on the front of the STL head ----------
  const FW = 1024, FH = 536, CX = 512, EX = 180, EY = 270, MY = 440, INK = "#140c10"; // 1 canvas px = .001 units, so features keep their shape
  const fc = Object.assign(document.createElement("canvas"), { width:FW, height:FH }), fx = fc.getContext("2d");
  const faceTex = new THREE.CanvasTexture(fc); faceTex.colorSpace = THREE.SRGBColorSpace; faceTex.anisotropy = 8; faceTex.premultiplyAlpha = true; // premultiplied, or the clear pixels leave dark fringes
  const decal = new THREE.Mesh(new THREE.CylinderGeometry(.43, .43, .55, 48, 1, true, -1.22, 2.44),
    new THREE.MeshStandardMaterial({ map:faceTex, transparent:true, depthWrite:false, premultipliedAlpha:true, polygonOffset:true, polygonOffsetFactor:-2, roughness:.6 }));
  decal.position.y = .025; decal.scale.z = .955; head.add(decal); // y puts the eye line a little above the middle of the head
  const shade = (h, t) => "#" + [1, 3, 5].map((i) => { const v = parseInt(h.slice(i, i + 2), 16); return Math.round(t < 0 ? v * (1 + t) : v + (255 - v) * t).toString(16).padStart(2, "0"); }).join("");
  function drawFace(type, iris, fem) { // grim and inked: glowing slit eyes. fem: arched brows, lashes, full lips, softer shadows
    fx.setTransform(1, 0, 0, 1, 0, 0); fx.clearRect(0, 0, FW, FH); fx.lineCap = fx.lineJoin = "round";
    const path = (f, fill) => { fx.fillStyle = fill; fx.beginPath(); f(); fx.closePath(); fx.fill(); };
    const line = (w, f, c = INK) => { fx.strokeStyle = c; fx.lineWidth = w; fx.beginPath(); f(); fx.stroke(); };
    const soft = (x, y, rx, ry, a) => { fx.save(); fx.translate(x, y); fx.scale(rx, ry); const g = fx.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgba(30,10,25,${a})`); g.addColorStop(1, "rgba(30,10,25,0)"); fx.fillStyle = g; fx.fillRect(-1, -1, 2, 2); fx.restore(); };
    const angry = type === "angry", wide = type === "surprised", weary = type === "sleepy";
    for (const s of [-1, 1]) { // s = which side; drawn mirrored, +x is toward the nose
      const x = CX + s * EX;
      soft(x, EY + 5, 150, weary || wide ? 125 : 100, (weary || wide ? .75 : .55) * (fem ? .45 : 1)); // sunken sockets
      if (!fem) soft(CX + s * 270, MY - 40, 60, 130, .35); // hollow cheeks
      fx.save(); fx.translate(x, EY); fx.scale(-s, 1);
      const h = (wide ? 52 : weary ? 17 : angry ? 28 : 33) + (fem ? 9 : 0), tilt = angry ? 22 : weary ? -6 : fem ? 13 : 8; // tilt drops the inner corner
      if (fem) path(() => { fx.moveTo(-108, -tilt - 30); fx.quadraticCurveTo(-5, -h - 62, 75, tilt - 8); fx.quadraticCurveTo(-5, -h + 5, -80, -tilt); }, "rgba(85,30,75,.45)"); // eyeshadow
      const eye = () => { fx.moveTo(-80, -tilt); fx.quadraticCurveTo(-5, -h - 20, 75, tilt); fx.quadraticCurveTo(5, h + 12, -80, -tilt); };
      path(eye, "#d8d0c0");
      fx.save(); fx.clip();
      const r = wide ? 25 : 34;
      fx.shadowColor = iris; fx.shadowBlur = 35; path(() => fx.arc(0, 0, r, 0, 7), iris); fx.shadowBlur = 0;
      path(() => fx.ellipse(0, 0, wide ? 8 : 7, wide ? 8 : r - 5, 0, 0, 7), INK); // slit pupil
      path(() => fx.arc(-12, -11, 6, 0, 7), "#fff");
      fx.restore();
      line(15, () => { fx.moveTo(-92, -tilt - 4); fx.quadraticCurveTo(-5, -h - 24, 75, tilt); }); // heavy upper lid
      if (fem) for (const [ax, ay, bx, by, w] of [[-84, -6, -122, -30, 13], [-66, -22, -92, -56, 9], [-38, -34, -52, -66, 8]]) line(w, () => { fx.moveTo(ax, ay - tilt); fx.quadraticCurveTo((ax + bx) / 2 - 6, (ay + by) / 2 - tilt + 6, bx, by - tilt); }); // winged liner and lashes
      line(6, () => { fx.moveTo(75, tilt); fx.quadraticCurveTo(5, h + 12, -80, -tilt); });
      if (weary) line(6, () => { fx.moveTo(-55, 48); fx.quadraticCurveTo(0, 72, 50, 48); });
      const out = angry ? -125 : wide ? -135 : -100, inn = angry ? -38 : wide ? -150 : weary ? -85 : -62; // brow ends
      if (fem) line(11, () => { fx.moveTo(-100, out - 5); fx.quadraticCurveTo(-45, Math.min(out, inn) - 48, 72, inn - 12); }); // thin, high arch
      else path(() => { fx.moveTo(-105, out + 18); fx.quadraticCurveTo(-45, out - 25, 85, inn - 8); fx.lineTo(78, inn + 22); fx.quadraticCurveTo(-30, out + 12, -105, out + 18); }, INK);
      fx.restore();
    }
    if (angry) for (const s of [-1, 1]) line(7, () => { fx.moveTo(CX + s * 22, EY - 95); fx.lineTo(CX + s * 34, EY - 40); }); // furrow
    if (fem) line(7, () => { fx.moveTo(CX + 15, MY - 92); fx.quadraticCurveTo(CX + 18, MY - 68, CX - 6, MY - 68); }, "rgba(30,10,10,.45)"); // small nose
    else line(8, () => { fx.moveTo(CX + 12, EY + 25); fx.lineTo(CX + 28, MY - 75); fx.lineTo(CX - 8, MY - 65); }, "rgba(30,10,10,.55)"); // nose
    const fang = (x, y, d) => path(() => { fx.moveTo(x - 13, y); fx.lineTo(x + 13, y); fx.lineTo(x, y + d); }, "#eee6d2");
    if (fem) { // full lips: w = half width, lift raises the corners, gap opens the mouth
      const w = wide ? 42 : 70, gap = type === "smile" ? 30 : angry ? 24 : wide ? 44 : 0, lift = type === "smile" ? 20 : angry ? -14 : weary ? -6 : 7, c = MY - lift;
      if (gap) { path(() => { fx.moveTo(CX - w, c); fx.quadraticCurveTo(CX, MY - gap * .5, CX + w, c); fx.quadraticCurveTo(CX, MY + gap * 1.6, CX - w, c); }, INK); if (!wide) { fang(CX - 32, MY - gap * .2, 24); fang(CX + 32, MY - gap * .2, 24); } }
      path(() => { fx.moveTo(CX - w, c); fx.quadraticCurveTo(CX - w * .45, MY - 34 - gap * .4, CX, MY - 17 - gap * .3); fx.quadraticCurveTo(CX + w * .45, MY - 34 - gap * .4, CX + w, c); fx.quadraticCurveTo(CX, MY + 4 - gap * .6, CX - w, c); }, "#7c2138"); // upper lip
      path(() => { fx.moveTo(CX - w, c); fx.quadraticCurveTo(CX, MY + 4 + gap * 1.3, CX + w, c); fx.quadraticCurveTo(CX, MY + 54 + gap * 1.5, CX - w, c); }, "#a8344f"); // lower lip
      line(7, () => { fx.moveTo(CX - 20, MY + 19 + gap * 1.2); fx.quadraticCurveTo(CX, MY + 23 + gap * 1.2, CX + 14, MY + 19 + gap * 1.2); }, "rgba(255,210,215,.55)"); // shine
    }
    else if (type === "smile") { path(() => { fx.moveTo(CX - 115, MY - 28); fx.quadraticCurveTo(CX, MY + 5, CX + 125, MY - 45); fx.quadraticCurveTo(CX + 15, MY + 75, CX - 115, MY - 28); }, INK); fang(CX - 55, MY - 14, 36); fang(CX + 60, MY - 20, 36); }
    else if (angry) { path(() => { fx.moveTo(CX - 105, MY + 20); fx.quadraticCurveTo(CX, MY - 55, CX + 105, MY + 20); fx.quadraticCurveTo(CX, MY + 15, CX - 105, MY + 20); }, INK); fang(CX - 42, MY - 12, 28); fang(CX + 42, MY - 12, 28); }
    else if (wide) path(() => fx.ellipse(CX, MY + 5, 32, 44, 0, 0, 7), INK);
    else line(13, () => { fx.moveTo(CX - 75, MY + 8); fx.quadraticCurveTo(CX, MY - 14, CX + 75, MY + (weary ? 14 : 4)); });
    if (!fem) line(7, () => { fx.moveTo(CX - 30, MY + 48); fx.lineTo(CX + 30, MY + 48); }, "rgba(30,10,10,.45)"); // under the lip
    if (type === "wink") { // an old claw scar through one eye
      line(14, () => { fx.moveTo(CX + 110, EY - 170); fx.quadraticCurveTo(CX + 200, EY, CX + 215, EY + 150); }, "#8e2f2c");
      for (const [dx, dy] of [[135, -115], [197, 15], [212, 100]]) line(6, () => { fx.moveTo(CX + dx - 22, EY + dy + 8); fx.lineTo(CX + dx + 22, EY + dy - 8); }, "#8e2f2c");
    }
    faceTex.needsUpdate = true;
  }

  // Extras painted over the face: tattoo, then scar, then facial hair, then eyewear on top.
  function drawExtras({ tattoo, scar, beard, eyewear, hairC }) {
    const x = fx; x.save(); x.lineCap = x.lineJoin = "round";
    const stroke = (w, c, f) => { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); f(); x.stroke(); };
    const fill = (c, f, rule) => { x.fillStyle = c; x.beginPath(); f(); x.fill(rule); };
    const path = (pts) => () => pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b)));
    const noise = (i) => { const v = Math.sin(i * 91.7) * 43758.5; return v - Math.floor(v); }; // the same speckle every redraw

    if (tattoo === "warpaint") for (const side of [-1, 1]) for (const dy of [0, 38]) stroke(22, "rgba(150,20,20,.85)", path([[CX + side * 90, EY + 80 + dy], [CX + side * 300, EY + 50 + dy]]));
    if (tattoo === "tribal") for (const [w, d] of [[17, 0], [10, 34], [7, 62]]) stroke(w, "rgba(15,12,25,.85)", () => { x.moveTo(CX - 120 + d / 2, EY - 190 + d); x.bezierCurveTo(CX - 330 + d, EY - 170, CX - 330 + d, EY + 60, CX - 170 + d / 2, EY + 150 - d / 2); });
    if (tattoo === "runes") { x.shadowColor = "#38bdf8"; x.shadowBlur = 20;
      for (const pts of [[[470, 40], [470, 120], [505, 65], [470, 80]], [[530, 120], [555, 40], [580, 120]], [[555, 80], [530, 95]], [[240, 355], [240, 430], [275, 385], [240, 380]], [[785, 355], [750, 395], [785, 430], [785, 355]]]) stroke(9, "#7dd3fc", path(pts));
      x.shadowBlur = 0; }
    if (tattoo === "chin") { for (const dx of [-34, 0, 34]) stroke(13, "rgba(20,35,60,.85)", path([[CX + dx, MY + 42], [CX + dx * 1.3, FH - 12]])); fill("rgba(20,35,60,.85)", () => x.arc(CX, 75, 20, 0, 7)); }

    const wound = (pts, w = 15) => { stroke(w, "#8e2f2c", path(pts)); stroke(w / 3, "#e8a29a", path(pts)); };
    if (scar === "eye") wound([[350, 110], [318, 215], [338, 280], [300, 420]]);
    if (scar === "claw") for (const d of [0, 48, 96]) wound([[640 + d, 300 - d / 4], [720 + d, 380 - d / 4], [740 + d, 450 - d / 4]], 12);
    if (scar === "cross") { wound([[225, 340], [315, 425]]); wound([[315, 340], [225, 425]]); }
    if (scar === "lip") wound([[555, 390], [568, 440], [548, 500]], 12);
    if (scar === "burn") for (let i = 0; i < 70; i++) fill(`rgba(${150 + noise(i) * 60},50,45,.45)`, () => x.ellipse(780 + (noise(i + 1) - .5) * 190, 330 + (noise(i + 2) - .5) * 250, 12 + noise(i + 3) * 30, 10 + noise(i + 4) * 22, noise(i + 5) * 3, 0, 7));

    const moustache = () => fill(hairC, () => { x.moveTo(CX, MY - 52); x.bezierCurveTo(CX + 55, MY - 70, CX + 105, MY - 35, CX + 140, MY + 12); x.bezierCurveTo(CX + 85, MY - 12, CX + 45, MY - 8, CX, MY - 24); x.bezierCurveTo(CX - 45, MY - 8, CX - 85, MY - 12, CX - 140, MY + 12); x.bezierCurveTo(CX - 105, MY - 35, CX - 55, MY - 70, CX, MY - 52); });
    if (beard === "stubble") { x.globalAlpha = .75; for (let i = 0; i < 650; i++) { const a = (noise(i) - .5) * 2, b = noise(i + 999), px = CX + a * 300, py = MY - 55 + a * a * -60 + b * (FH - MY + 55); if (Math.hypot((px - CX) / 80, (py - MY) / 28) > 1) fill(hairC, () => x.arc(px, py, 3.2, 0, 7)); } x.globalAlpha = 1; }
    if (beard === "mustache") moustache();
    if (beard === "goatee") { moustache(); fill(hairC, () => { x.moveTo(CX - 112, MY - 14); x.quadraticCurveTo(CX - 120, FH, CX - 45, FH); x.lineTo(CX + 45, FH); x.quadraticCurveTo(CX + 120, FH, CX + 112, MY - 14); x.quadraticCurveTo(CX + 70, MY + 25, CX, MY + 32); x.quadraticCurveTo(CX - 70, MY + 25, CX - 112, MY - 14); }); }
    if (beard === "chops") for (const side of [-1, 1]) fill(hairC, path([[CX + side * 360, 150], [CX + side * 285, 190], [CX + side * 295, 340], [CX + side * 140, 440], [CX + side * 190, 500], [CX + side * 400, 440]]));
    if (beard === "full") moustache(); // the beard itself is a moulded piece, fullBeard

    const lens = (cx, square) => () => (square ? x.roundRect(cx - 105, EY - 68, 210, 140, 24) : x.arc(cx, EY + 5, 100, 0, 7));
    if (eyewear === "monocle") { fill("rgba(190,225,255,.22)", lens(CX + EX)); stroke(17, "#d4a017", lens(CX + EX)); stroke(7, "#d4a017", () => { x.moveTo(CX + EX + 75, EY + 72); x.quadraticCurveTo(CX + EX + 150, EY + 190, CX + EX + 110, FH); }); stroke(10, "rgba(255,255,255,.7)", () => x.arc(CX + EX, EY + 5, 72, 3.7, 4.5)); }
    if (eyewear === "round" || eyewear === "square") { const sq = eyewear === "square", frame = sq ? "#1b1410" : "#b08d57";
      for (const side of [-1, 1]) { fill("rgba(190,225,255,.18)", lens(CX + side * EX, sq)); stroke(sq ? 20 : 13, frame, lens(CX + side * EX, sq)); stroke(sq ? 18 : 12, frame, path([[CX + side * (EX + 100), EY - 20], [CX + side * 470, EY - 45]])); }
      stroke(sq ? 18 : 12, frame, () => { x.moveTo(CX - EX + 98, EY - 18); x.quadraticCurveTo(CX, EY - 55, CX + EX - 98, EY - 18); }); }
    x.restore(); faceTex.needsUpdate = true;
  }

  // elf ears: a decal on each side of the head; see-through shading, so it works on every skin colour
  const ears = new THREE.Group(); head.add(ears);
  for (const s of [1, -1]) {
    const c = Object.assign(document.createElement("canvas"), { width:300, height:450 }), x = c.getContext("2d");
    if (s < 0) { x.translate(300, 0); x.scale(-1, 1); } // both tips point to the back
    x.lineCap = x.lineJoin = "round"; x.strokeStyle = "rgba(60,25,10,.75)"; x.fillStyle = "rgba(60,25,10,.12)"; x.lineWidth = 16;
    x.beginPath(); x.moveTo(90, 190); x.quadraticCurveTo(170, 150, 285, 20); x.quadraticCurveTo(270, 230, 180, 340); x.quadraticCurveTo(110, 420, 70, 320); x.closePath(); x.fill(); x.stroke();
    x.lineWidth = 11; x.beginPath(); x.moveTo(115, 240); x.quadraticCurveTo(180, 205, 235, 115); x.quadraticCurveTo(210, 250, 125, 310); x.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.premultiplyAlpha = true;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(.432, .432, .45, 16, 1, true, s * Math.PI / 2 - .35, .7),
      new THREE.MeshStandardMaterial({ map:t, transparent:true, depthWrite:false, premultipliedAlpha:true, polygonOffset:true, polygonOffsetFactor:-2, roughness:.6 }));
    m.scale.z = .955; ears.add(m);
  }
  // a horn, tail or wing bone: a tube along the points that thins to a tip
  const taper = (pts, r, mat, parent) => {
    const path = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q)));
    const g = new THREE.TubeGeometry(path, 32, r, 12), p = g.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { const u = Math.floor(i / 13) / 32, c = path.getPointAt(u); v.fromBufferAttribute(p, i).sub(c).multiplyScalar(1 - .93 * u).add(c); p.setXYZ(i, v.x, v.y, v.z); } // 13 vertices per ring
    g.computeVertexNormals(); mesh(g, mat, parent); return path;
  };
  const HORNS = { // points for the +x side; the other side is mirrored
    tiefling:{ r:.12, pts:[[.2, .3, .27], [.34, .62, .34], [.44, .88, .12], [.4, .94, -.24]] },
    ram:{ r:.15, pts:[[.22, .36, .12], [.45, .6, -.08], [.64, .38, -.3], [.62, .02, -.18], [.58, -.04, .14], [.68, .14, .26]] },
    demon:{ r:.13, pts:[[.24, .3, .24], [.55, .5, .28], [.66, .82, .32], [.56, 1.18, .4]] },
  };
  const hornMat = plastic(0x3b1f1f, .45), horns = {};
  for (const [n, h] of Object.entries(HORNS)) { const g = horns[n] = new THREE.Group(); head.add(g); for (const s of [1, -1]) taper(h.pts.map(([x, y, z]) => [s * x, y, z]), h.r, hornMat, g); }

  // wings: built for the +x side from the shoulder blade, then mirrored
  const leather = plastic(0x5b1a1a, .6), boneMat = plastic(0x2a1214, .5), raven = plastic(0x1b1d26, .45); leather.side = THREE.DoubleSide;
  const WING = {
    bat:(g) => { const sh = new THREE.Shape(); sh.moveTo(0, .05); sh.lineTo(.6, .85); sh.lineTo(1.75, 1.05); sh.quadraticCurveTo(1.35, .55, 1.5, -.15); sh.quadraticCurveTo(1.05, .15, .9, -.5); sh.quadraticCurveTo(.55, -.1, .3, -.55); sh.lineTo(0, -.3); sh.closePath();
      mesh(new THREE.ExtrudeGeometry(sh, { depth:.02, bevelEnabled:false }), leather, g);
      taper([[0, 0, 0], [.6, .85, 0], [1.2, .98, 0], [1.75, 1.05, 0]], .08, boneMat, g);
      for (const end of [[1.5, -.15, 0], [.9, -.5, 0], [.3, -.55, 0]]) taper([[.6, .85, .01], end], .045, boneMat, g);
      taper([[.6, .85, 0], [.58, 1.1, 0]], .05, boneMat, g); }, // thumb claw
    feather:(g) => { taper([[0, 0, 0], [.5, .65, 0], [1.1, .85, 0], [1.6, .8, 0]], .12, raven, g);
      for (let i = 0; i < 11; i++) { const u = i / 10, x = .15 + 1.45 * u, y = .1 + .75 * Math.sin(u * 2), len = .7 + .45 * u, a = .1 + .9 * u * u; // a leans the outer feathers outward
        const f = mesh(new THREE.SphereGeometry(.5, 12, 10), raven, g, x + Math.sin(a) * len / 2, y - Math.cos(a) * len / 2, -.012 * i); f.scale.set(.24, len, .05); f.rotation.z = a; } },
  };
  const wings = {};
  for (const [n, fn] of Object.entries(WING)) { const g = wings[n] = new THREE.Group(); fig.add(g); for (const s of [1, -1]) { const w = new THREE.Group(); w.position.set(s * .15, 2.05, -.42); w.rotation.y = s * .45; w.scale.x = s; g.add(w); fn(w); } }

  // tails: from the back of the hips, down and curling up to one side; skin coloured
  const TAIL = {
    tiefling:(g) => { const path = taper([[0, 1.3, -.25], [0, .75, -.8], [.35, .4, -1.15], [.95, .5, -1.1], [1.25, 1, -.85]], .12, M.skin, g);
      const tip = mesh(new THREE.ConeGeometry(.17, .36, 4), M.skin, g); tip.position.copy(path.getPointAt(1)); tip.scale.z = .35; tip.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), path.getTangentAt(1)); },
    dragon:(g) => { const path = taper([[0, 1.35, -.2], [0, .7, -.85], [.25, .28, -1.45], [.95, .22, -1.6], [1.6, .3, -1.15]], .3, M.skin, g);
      for (let i = 1; i < 8; i++) { const u = i / 9, r = .3 * (1 - .93 * u), c = path.getPointAt(u); mesh(new THREE.ConeGeometry(r * .4, r * 1.3, 4), hornMat, g, c.x, c.y + r * 1.2, c.z); } },
  };
  const tails = {};
  for (const [n, fn] of Object.entries(TAIL)) { const g = tails[n] = new THREE.Group(); fig.add(g); fn(g); }

  // dragonborn head: a moulded replacement for the minifig head. Its horns are part of the mould.
  const dragonHead = new THREE.Group(); head.add(dragonHead);
  const belly = plastic(0xd9b98a, .35), dragonEye = plastic(0xf59e0b, .15), dark = plastic(0x140c10, .5), tooth = plastic(0xeee6d2, .3);
  // a smooth shape through cross-sections [z, top, bottom, halfWidth], back to front
  const loft = (sections, mat) => {
    const N = 24, pos = [], idx = [], sq = (v) => Math.sign(v) * Math.abs(v) ** .75; // a little squarer than an ellipse, like moulded plastic
    for (const [z, top, bottom, w] of sections) for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2; pos.push(sq(Math.cos(a)) * w, (top + bottom) / 2 + sq(Math.sin(a)) * (top - bottom) / 2, z); }
    for (let k = 0; k < sections.length - 1; k++) for (let i = 0; i < N; i++) { const a = k * N + i, b = k * N + (i + 1) % N; idx.push(a, b, b + N, a, b + N, a + N); }
    for (const [k, front] of [[0, false], [sections.length - 1, true]]) { const [z, top, bottom] = sections[k], c = pos.length / 3; pos.push(0, (top + bottom) / 2, z);
      for (let i = 0; i < N; i++) { const a = k * N + i, b = k * N + (i + 1) % N; idx.push(c, front ? a : b, front ? b : a); } }
    const g = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    return mesh(toCreasedNormals(g, Math.PI / 3.5), mat, dragonHead);
  };
  loft([[-.44, .24, -.16, .2], [-.3, .38, -.27, .39], [0, .42, -.22, .45], [.25, .36, -.12, .41], [.42, .2, -.1, .28], [.62, .14, -.1, .23], [.8, .15, -.08, .21], [.89, .08, -.05, .12]], M.skin); // skull and upper snout
  loft([[-.2, -.12, -.34, .3], [.08, -.14, -.36, .34], [.34, -.15, -.33, .25], [.6, -.16, -.27, .18], [.76, -.17, -.22, .09]], belly); // lower jaw
  loft([[.05, -.07, -.18, .27], [.45, -.07, -.18, .19], [.72, -.08, -.18, .11]], dark); // inside the mouth
  mesh(cyl(.27, .29, .14, 24), M.skin, dragonHead, 0, -.31, -.08); // neck
  const spike = (x, y, z, r, len, dir, mat = hornMat) => { const m = mesh(new THREE.ConeGeometry(r, len, 8), mat, dragonHead, x, y, z); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...dir).normalize()); return m; };
  for (const s of [1, -1]) {
    for (const [x, z, len] of [[.14, .75, .11], [.16, .62, .08], [.18, .48, .08], [.23, .36, .07]]) spike(s * x, -.11, z, .028, len, [0, -1, 0], tooth); // fangs and teeth
    taper([[s * .08, .18, .53], [s * .28, .25, .44], [s * .45, .33, .14], [s * .47, .41, -.12]], .1, M.skin, dragonHead); // brow ridge
    const eye = mesh(new THREE.SphereGeometry(.078, 20, 14), dragonEye, dragonHead, s * .28, .15, .37); eye.scale.set(1.1, .6, .7);
    mesh(box(.02, .075, .02), dark, dragonHead, s * .3, .147, .423).rotation.y = s * .45; // slit pupil
    mesh(new THREE.SphereGeometry(.038, 10, 8), dark, dragonHead, s * .09, .12, .84).scale.set(1, .7, .8); // nostril
    taper([[s * .27, .33, -.12], [s * .38, .55, -.34], [s * .42, .62, -.64], [s * .36, .78, -.82]], .12, hornMat, dragonHead);
    for (const [y, z, len] of [[.06, -.22, .32], [-.1, -.16, .26], [-.24, -.06, .18]]) spike(s * .43, y, z, .06, len, [s * .55, -.1, -.8]); // cheek frill
  }
  for (const [y, z, len] of [[.17, .72, .1], [.47, .06, .2], [.47, -.13, .18], [.4, -.3, .16], [.24, -.43, .13]]) spike(0, y, z, .055, len, [0, 1, -.45]); // crest, and a nose horn

  // bark arm: grooved wood on the arm and hand, with a few living twigs
  const barkTex = (() => { const c = Object.assign(document.createElement("canvas"), { width:256, height:256 }), x = c.getContext("2d");
    x.fillStyle = "#6b4a2c"; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 90; i++) { const px = (i * 73) % 256, py = (i * 151) % 256, len = 40 + (i * 37) % 90;
      x.strokeStyle = i % 3 ? "#2e1c0e" : "#9a7248"; x.lineWidth = 3 + (i % 5);
      for (const oy of [0, -256]) { x.beginPath(); x.moveTo(px, py + oy); x.bezierCurveTo(px + 12, py + oy + len * .3, px - 12, py + oy + len * .7, px + 4, py + oy + len); x.stroke(); } }
    for (let i = 0; i < 14; i++) { x.fillStyle = "rgba(90,125,45,.75)"; x.beginPath(); x.arc((i * 97) % 256, (i * 61) % 256, 5 + (i % 4) * 3, 0, 7); x.fill(); } // moss
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();
  const barkMat = new THREE.MeshStandardMaterial({ map:barkTex, bumpMap:barkTex, bumpScale:4, roughness:.95 }), leafMat = plastic(0x4d7c2f, .5);
  for (const a of [R, L]) {
    for (const m of [a.sleeve, a.grip]) { // the STL has no texture coordinates: wrap them round the arm
      const q = m.geometry.attributes.position, uv = [];
      for (let i = 0; i < q.count; i++) uv.push((q.getX(i) + q.getZ(i)) * 1.6, q.getY(i) * 1.1);
      m.geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    }
    const s = a === R ? -1 : 1, g = a.twigs = new THREE.Group(); a.p.add(g);
    for (const [pts, r] of [[[[s * .08, 0, -.05], [s * .27, .2, -.12], [s * .27, .44, -.08]], .06], [[[s * .1, .02, 0], [s * .35, .12, .06], [s * .5, .08, .1]], .045], [[[s * .14, -.4, -.02], [s * .34, -.36, -.12], [s * .4, -.18, -.18]], .045]]) {
      const path = taper(pts, r, barkMat, g), tip = path.getPointAt(1);
      for (const [dx, dy, turn] of [[.06, .02, -.8], [-.05, .05, .7], [.01, -.04, 2.4]]) { const leaf = mesh(new THREE.SphereGeometry(.085, 10, 8), leafMat, g, tip.x + dx, tip.y + dy, tip.z); leaf.scale.set(.55, 1, .18); leaf.rotation.z = turn; }
    }
  }

  // flame hair: moulded tongues of fire, red at the roots to yellow at the tips
  const fireMat = new THREE.MeshStandardMaterial({ vertexColors:true, roughness:.35, emissive:0xc2410c, emissiveIntensity:.45, side:THREE.DoubleSide });
  const fireHair = (g) => {
    const red = new THREE.Color(0xb91c1c), orange = new THREE.Color(0xf97316), yellow = new THREE.Color(0xfde047), c = new THREE.Color();
    const paint = (geo, heat) => { const q = geo.attributes.position, col = [];
      for (let i = 0; i < q.count; i++) { const h = heat(i); if (h < .5) c.copy(red).lerp(orange, h * 2); else c.copy(orange).lerp(yellow, h * 2 - 1); col.push(c.r, c.g, c.b); }
      geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); };
    const flame = (pts, r) => { taper(pts, r, fireMat, g); const geo = g.children.at(-1).geometry; paint(geo, (i) => Math.floor(i / 13) / 32); }; // 13 vertices per ring: heat rises toward the tip
    paint(mesh(dome(.59, .72), fireMat, g, 0, .2, 0).geometry, () => .15); // the scalp
    paint(mesh(new THREE.CylinderGeometry(.59, .52, .45, 28, 1, true, 1.5, Math.PI * 2 - 3), fireMat, g, 0, -.01, 0).geometry, () => .15); // back and sides
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + .3, x = Math.cos(a), z = Math.sin(a), up = (i % 3) * .15; // the crown
      flame([[x * .36, .38, z * .36], [x * .55, .65 + up, z * .45 - .12], [x * .34, .95 + up * 1.5, z * .3 - .34]], .2); }
    flame([[0, .45, .1], [.16, .95, .02], [-.08, 1.25, -.1], [.04, 1.55, -.3]], .27);
    flame([[-.1, .45, .35], [.05, .72, .55], [.28, .82, .4]], .17); // forelock
    for (const x of [-.48, -.25, 0, .25, .48]) flame([[x * .8, .25, -.4], [x * 1.3, -.1, -.62], [x * 1.1, -.45, -.55], [x * 1.55, -.55, -.8]], .2); // down the back
    for (const s of [1, -1]) flame([[s * .5, .3, .15], [s * .68, -.02, .1], [s * .55, -.34, .22], [s * .74, -.52, .2]], .15); // side locks
  };

  // full beard: a moulded piece that hugs the jaw from the sideburns and hangs over the chest
  const beardMat = plastic(0x4a2c17, .45); beardMat.side = THREE.DoubleSide;
  const fullBeard = (() => {
    const g = new THREE.PlaneGeometry(1, 1, 48, 14), q = g.attributes.position;
    for (let i = 0; i < q.count; i++) {
      const turn = q.getX(i) * 3, v = .5 - q.getY(i), a = Math.abs(turn) / 1.5; // turn = angle round the head, v = 0 top .. 1 bottom
      const top = -.215 + .33 * a * a, bottom = -.6 + .5 * a ** 1.6 + .035 * Math.abs(Math.sin(turn * 8)); // dips under the lips; ragged lower edge
      const r = .437 + .07 * Math.sin(Math.PI * v) * (1 - .85 * a * a) + .012 * Math.abs(Math.sin(turn * 11)) * Math.min(1, v * 4); // swells in the middle, grooved into locks
      q.setXYZ(i, Math.sin(turn) * r, top + (bottom - top) * v, Math.cos(turn) * r * .97);
    }
    g.computeVertexNormals(); return mesh(g, beardMat, head);
  })();

  // ponytail: one moulded shell with strands swept into the grooves, and a tail tied high at the back
  const ponyHair = (g) => {
    g.scale.set(1, 1, 1); // built to the head's real size, unlike the hats
    const mat = M.hair, ease = (t) => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c); };
    mat.side = THREE.DoubleSide;
    const surface = (cols, rows, point) => { const geo = new THREE.PlaneGeometry(1, 1, cols, rows), q = geo.attributes.position;
      for (let i = 0; i < q.count; i++) q.setXYZ(i, ...point(q.getX(i) + .5, .5 - q.getY(i)));
      return mesh(toCreasedNormals(geo, Math.PI / 4), mat, g); };
    surface(144, 24, (u, v) => { // u round the head (0.5 = front), v from the crown to the hem
      const turn = (u - .5) * Math.PI * 2, a = Math.abs(turn);
      const fringe = .25 - .11 * ease((turn + .9) / 1.8); // lower on one side
      const hem = a < 1.35 ? fringe + (-.1 - fringe) * ease((a - .8) / .5) : -.1 - .12 * ease((a - 1.6) / 1.2);
      const dome = Math.min(1, v / .55) * Math.PI / 2, low = Math.max(0, (v - .55) / .45);
      const strand = Math.abs(Math.sin(turn * 11 + v * 4.5)), lift = 1 + .045 * strand * Math.min(1, v * 3);
      const r = .475 * Math.sin(dome) * lift * (1 - .06 * low * low); // tucks in at the ends
      const y = low ? .24 + (hem - .035 * strand - .24) * low : .24 + .33 * Math.cos(dome) + .012 * strand;
      return [Math.sin(turn) * r, y, Math.cos(turn) * r * .98];
    });
    const path = new THREE.CatmullRomCurve3([[0, .4, -.36], [0, .62, -.62], [.02, .38, -.82], [.06, -.05, -.74], [.18, -.42, -.7]].map((q) => new THREE.Vector3(...q)));
    const frames = path.computeFrenetFrames(40), at = new THREE.Vector3();
    surface(60, 40, (u, v) => { // u round the tail, v from the tie to the tip
      const i = Math.round(v * 40), a = u * Math.PI * 2 + v * 3.2; // the twist
      const r = (.09 + .13 * Math.sin(Math.PI * Math.min(1, v * 1.15))) * (1 - ease((v - .75) / .25) * .95) * (1 + .13 * Math.abs(Math.sin(u * Math.PI * 7)));
      path.getPointAt(i / 40, at).addScaledVector(frames.normals[i], Math.cos(a) * r).addScaledVector(frames.binormals[i], Math.sin(a) * r);
      return at.toArray();
    });
    const tie = mesh(new THREE.TorusGeometry(.11, .035, 10, 24), M.gold, g); tie.position.copy(path.getPointAt(.08)); tie.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), path.getTangentAt(.08));
  };

  // head wear: each piece is a small group, only the chosen one is visible
  const dome = (r, sy = .8) => { const g = new THREE.SphereGeometry(r, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(1, sy, 1); return g; };
  const HAIR = {
    fire:fireHair,
    pony:ponyHair,
    ...Object.fromEntries(Object.keys(HAIR_FILES).map((k) => [k, (g) => hairGeo[k] && mesh(hairGeo[k], HAIR_FILES[k].skin ? M.skin : M.hair, g)])),
  };
  const HAT = {
    wizard:(g) => { mesh(cyl(.9, .9, .06, 32), M.hat, g, 0, .4, 0); mesh(new THREE.ConeGeometry(.55, 1.3, 24), M.hat, g, 0, 1.05, 0).rotation.z = .12; mesh(cyl(.57, .57, .12, 24), M.gold, g, 0, .5, 0); },
    cap:(g) => { mesh(dome(.66, .62), M.hat, g, 0, .4, 0); mesh(box(.62, .07, .42), M.hat, g, 0, .43, .72); mesh(cyl(.07, .07, .08, 12), M.gold, g, 0, .82, 0); },
    helmet:(g) => { // open-faced: the rim stays above the brows, guards cover the back, sides and nose
      const steel = M.metal.clone(); steel.side = THREE.DoubleSide;
      mesh(dome(.6, .75), steel, g, 0, .22, 0);
      mesh(new THREE.CylinderGeometry(.61, .63, .44, 32, 1, true, 1.25, Math.PI * 2 - 2.5), steel, g, 0, 0, 0);
      mesh(new THREE.TorusGeometry(.61, .035, 8, 40), M.gold, g, 0, .22, 0).rotation.x = Math.PI / 2;
      mesh(box(.1, .26, .05), M.gold, g, 0, .12, .62);
      const crest = new THREE.TorusGeometry(.6, .07, 10, 28, Math.PI * .75); crest.rotateZ(Math.PI / 8); crest.rotateY(Math.PI / 2); crest.scale(1, .75, 1); mesh(crest, M.hat, g, 0, .24, 0);
    },
  };
  const worn = {}; // the head is narrower than it was: the head wear is drawn for the old size, so shrink it sideways
  for (const [name, fn] of Object.entries({ ...HAIR, ...HAT })) { const g = new THREE.Group(); g.visible = false; head.add(g); g.scale.set(.78, 1, .78); fn(g); worn[name] = g; }
  // Hair fit: w/h/d scale the piece, rx/ry/rz turn it (degrees, 90 at a time), y/z move it (y = height of its top above the middle of the head).
  const fitHair = (k) => { const f = HAIR_FILES[k]?.fit; if (f) { worn[k].position.set(f.x, f.y, f.z); worn[k].rotation.set(f.rx * Math.PI / 180, f.ry * Math.PI / 180, f.rz * Math.PI / 180); worn[k].scale.set(f.w, f.h, f.d); } };
  Object.keys(HAIR_FILES).forEach(fitHair);

  // hand and back items
  // Held things are built around (0,0,0) = the middle of the C. The hand's hole runs front to back (z), so the grip goes through it along z and the blade or rod stands straight up from the grip's front end.
  const ITEM = {
    mug:(g) => { mesh(cyl(.18, .16, .34, 20), M.white, g, 0, .02, -.28); mesh(new THREE.TorusGeometry(.11, .035, 12, 20, Math.PI), M.white, g, 0, .02, -.11).rotation.set(0, -Math.PI / 2, -Math.PI / 2); }, // its handle loops through the hand
    // Swords and wands are one straight piece: pommel at the back, grip through the hand, then guard and blade carrying on forward along the same line (z).
    sword:(g) => {
      mesh(cyl(.05, .05, .62, 12), M.wood, g, 0, 0, .02).rotation.x = Math.PI / 2; mesh(new THREE.SphereGeometry(.07, 12, 8), M.gold, g, 0, 0, -.3); // grip and pommel
      mesh(box(.09, .5, .1), M.gold, g, 0, 0, .35); mesh(box(.07, .22, .08), M.gold, g, 0, 0, .42); // crossguard (tall) and collar
      mesh(box(.05, .22, .7), M.metal, g, 0, 0, .81); // blade: its flat side faces left and right, so it reads from the side
      const tg = new THREE.ConeGeometry(.09, .24, 4); tg.rotateY(Math.PI / 4); tg.scale(.28, 1, 1.22); tg.rotateX(Math.PI / 2); mesh(tg, M.metal, g, 0, 0, 1.28); },
    wand:(g) => { mesh(cyl(.04, .04, .6, 10), M.wood, g, 0, 0, .02).rotation.x = Math.PI / 2; mesh(cyl(.035, .05, .8, 10), M.wood, g, 0, 0, .71).rotation.x = Math.PI / 2; mesh(new THREE.OctahedronGeometry(.09), M.gold, g, 0, 0, 1.17); },
  };
  // Every item names its hand ("hand" = right, "off" = left), where its grip sits relative to the middle of the C (at), and how it is turned (rot, degrees).
  // Tune these numbers to move or turn an item on the hand; the builders above and below stay put.
  ITEM.shield = (g) => { const sh = new THREE.Shape(); sh.moveTo(-.34, .3); sh.lineTo(.34, .3); sh.lineTo(.34, -.1); sh.quadraticCurveTo(.34, -.45, 0, -.6); sh.quadraticCurveTo(-.34, -.45, -.34, -.1); sh.closePath();
    const e = new THREE.ExtrudeGeometry(sh, { depth:.06, bevelEnabled:true, bevelSize:.02, bevelThickness:.02, bevelSegments:2 });
    mesh(e, M.hat, g, .12, .1, .33); mesh(cyl(.09, .09, .06, 16), M.gold, g, .12, .1, .41).rotation.x = Math.PI / 2;
    mesh(cyl(.05, .05, .6, 10), M.wood, g, 0, 0, .1).rotation.x = Math.PI / 2; }; // the plate faces forward; its handle runs through the left hand
  ITEM.mace = (g) => { mesh(cyl(.05, .05, 1.05, 12), M.wood, g, 0, 0, .22).rotation.x = Math.PI / 2; mesh(new THREE.SphereGeometry(.2, 12, 10), M.metal, g, 0, 0, .86);
    for (const [x, y, z] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1]]) mesh(new THREE.ConeGeometry(.07, .18, 8), M.metal, g, x * .24, y * .24, .86 + z * .24).quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(x, y, z)); };
  ITEM.bow = (g) => { const limb = new THREE.TorusGeometry(.85, .05, 8, 32, 2.1); limb.rotateZ(-1.05); limb.rotateY(-Math.PI / 2); mesh(limb, M.wood, g, 0, 0, -.8);   // bulges forward through the hand
    mesh(cyl(.012, .012, 1.47, 6), M.white, g, 0, 0, -.38); };
  ITEM.lute = (g) => { const wood = plastic(0xb7791f, .4); mesh(new THREE.SphereGeometry(.38, 20, 14), wood, g, 0, -.2, .22).scale.set(.9, 1, .4); mesh(cyl(.1, .1, .02, 16), M.wood, g, 0, -.2, .375).rotation.x = Math.PI / 2;
    mesh(box(.11, .75, .08), M.wood, g, 0, .35, .22); mesh(box(.2, .17, .09), M.wood, g, 0, .78, .22); };
  ITEM.book = (g) => { mesh(box(.2, .6, .46), M.hat, g, 0, .08, .24); mesh(box(.14, .53, .46), M.white, g, 0, .08, .27); mesh(box(.22, .12, .12), M.gold, g, 0, .08, .24); };
  const MOUNT = {
    mace:  { on:"hand", at:[0, 0, 0], rot:[0, 0, 0] },
    bow:   { on:"off",  at:[0, 0, 0], rot:[33.3, 0, 0] },
    lute:  { on:"off",  at:[.12, 0, .05], rot:[33.3, 0, -20] },
    book:  { on:"off",  at:[0, 0, 0], rot:[33.3, 0, 0] },
    mug:   { on:"hand", at:[0, 0, 0], rot:[0, 0, 0], s:[1, 1, 1] },
    sword: { on:"hand", at:[0.001, -0.034, -0.021], rot:[0, 0, 0], s:[1, 2.233, 1.717] },
    wand:  { on:"hand", at:[0.015, 0.012, -0.262], rot:[0, 0, 0], s:[3.045, 1.999, 1.19] },
    shield:{ on:"off",  at:[0.018, 0.022, -0.089], rot:[30.6, -6.5, 3.2], s:[1.563, 1.563, 0.95] },
  };
  // The grip is the hand's calibrated holding frame: every item hangs from it, so setting it once with the calibration stick fixes all items.
  // Paste the numbers from "Copy grip values" here to make them the default; a locally saved calibration overrides them.
  const GRIP = { hand:{ at:[0, 0, 0.097], rot:[-33.3, 0, 0] }, off:{ at:[0, 0, 0.097], rot:[-33.3, 0, 0] } }, D2R = Math.PI / 180;
  try { Object.assign(GRIP, JSON.parse(localStorage.getItem("mf-grip") || "{}")); } catch {}
  try { const m = JSON.parse(localStorage.getItem("mf-mount") || "{}"); for (const n in m) if (MOUNT[n]) Object.assign(MOUNT[n], m[n]); } catch {}
  const HANDS = {}, STICK = new THREE.Group();
  for (const [k, h] of [["hand", R.hand], ["off", L.hand]]) { const g = HANDS[k] = new THREE.Group(); g.position.set(...GRIP[k].at); g.rotation.set(...GRIP[k].rot.map((d) => d * D2R)); h.add(g); }
  { const bm = (c) => new THREE.MeshBasicMaterial({ color:c, depthTest:false }), add = (geo, c, x, y, z) => { const m = mesh(geo, bm(c), STICK, x, y, z); m.renderOrder = 9; return m; };
    add(cyl(.045, .045, 1, 10), 0xdddddd, 0, 0, 0).rotation.x = Math.PI / 2;            // the stick runs front to back through the hand
    add(new THREE.SphereGeometry(.1, 12, 8), 0xff3030, 0, 0, .5);                       // red = front end
    add(new THREE.SphereGeometry(.07, 12, 8), 0x30ff30, 0, .5, 0);                      // green = up
    add(cyl(.03, .03, 1, 8), 0x30ff30, 0, .25, 0); STICK.visible = false; }
  const items = {};
  for (const [n, fn] of Object.entries(ITEM)) {
    const m = MOUNT[n], g = new THREE.Group(); g.visible = false; g.position.set(...m.at); g.rotation.set(...m.rot.map((d) => d * D2R)); g.scale.set(...(m.s || [1, 1, 1]));
    HANDS[m.on].add(g); fn(g); items[n] = g;
  }
  const cape = (() => { const sh = new THREE.Shape(); sh.moveTo(-.52, 0); sh.lineTo(.52, 0); sh.lineTo(.82, -1.35); sh.quadraticCurveTo(0, -1.5, -.82, -1.35); sh.closePath();
    const m = mesh(new THREE.ExtrudeGeometry(sh, { depth:.03, bevelEnabled:false }), M.cape, fig, 0, 2.42, -.34); m.rotation.x = .14; return m; })();

  // Proportions: everything above the legs rides in `upper`, so short legs lower it without squashing it. Only the trunk widens.
  const HIPY = (HIP + LIFT) * K, upper = new THREE.Group(), trunk = new THREE.Group();
  for (const o of [...fig.children]) if (!legs.includes(o) && !Object.values(tails).includes(o)) upper.add(o);
  trunk.add(...body, armorPlane, cape); upper.add(trunk); fig.add(upper);
  function proportion({ height, legLen, build }) {
    fig.scale.setScalar(height); upper.position.y = -HIPY * (1 - legLen); trunk.scale.set(build, 1, build);
    legs.forEach((l, i) => { const side = i ? 1 : -1; l.scale.set(build, legLen, 1); l.position.set(side * 8.4 * K * build, HIPY * legLen, 0); });
    R.p.position.x = -17.55 * K * build; L.p.position.x = 17.55 * K * build;
    for (const t of Object.values(tails)) t.scale.y = legLen; // the tail stays on the hips and off the ground
  }


  function dress(S) {
    M.torso.color.set(S.torso); M.legs.color.set(S.legs); M.skin.color.set(S.skin); M.hair.color.set(S.hairC); M.hat.color.set(S.hatC); M.cape.color.set(S.torso);
    drawFace(S.face, S.eyeC, S.faceStyle === "fem"); drawExtras(S); drawArmor(S.armor); armorPlane.visible = S.armor !== "none"; // a blank decal still costs a draw
    M.arms.color.set(S.sleeve === "bare" ? S.skin : S.sleeve === "own" ? S.armC : S.torso);
    for (const [a, side] of [[R, "right"], [L, "left"]]) { const wood = S.bark === side || S.bark === "both"; a.sleeve.material = wood ? barkMat : M.arms; a.grip.material = wood ? barkMat : M.skin; a.twigs.visible = wood; }
    for (const [n, g] of Object.entries(worn)) g.visible = n === S.hat || (n === S.hair && S.hat !== "helmet"); // no hair under a helmet
    for (const [n, g] of Object.entries(items)) g.visible = n === S[MOUNT[n].on];
    cape.visible = S.cape === "on";
    const draconic = S.headType === "dragon";
    dragonHead.visible = draconic; stlHead.visible = decal.visible = !draconic;
    ears.visible = !draconic && S.ears === "elf";
    fullBeard.visible = !draconic && S.beard === "full"; beardMat.color.set(S.hairC);
    if (draconic) for (const n in HAIR) worn[n].visible = false; // no hair on scales
    belly.color.set(S.skin).lerp(tooth.color, .45); dragonEye.color.set(S.eyeC); dragonEye.emissive.set(S.eyeC).multiplyScalar(.5);
    for (const [k, set] of Object.entries({ horns, wings, tail:tails })) for (const [n, g] of Object.entries(set)) g.visible = n === S[k];
    proportion(S);
  }
  return { fig, dress, M, mesh, box, cyl, legs, R, L, worn, items, HANDS, STICK, MOUNT, D2R, fitHair };
}
