// glb.html: a second, watch-only renderer. It reads the same table data as the normal view and never writes.
import * as THREE from "three";
import { MapControls } from "three/addons/controls/MapControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { watch } from "../store.js";
import { mapLights } from "./light-types.js";
import { propParts } from "./propmodels.js";
import { visibilityPolygon } from "./vision.js";
import { decodeCells } from "./explored.js";
import { structure, sight, showToken, exploredCells, isPc } from "./glbplan.js";

const U = 40, params = new URLSearchParams(location.search), GM = params.has("gm");
const $ = (id) => document.getElementById(id);
const say = (text) => { $("info").textContent = text; };
$("back").href = (GM ? "gm.html" : "index.html") + (params.has("root") ? `?root=${encodeURIComponent(params.get("root"))}` : "");

/* ---------------- quality, renderer ---------------- */
const LEVELS = { low: { scale: 0.75, maxPr: 1, aa: false, shadow: 0 }, medium: { scale: 1, maxPr: 1.25, aa: true, shadow: 1024 }, high: { scale: 1, maxPr: 2, aa: true, shadow: 2048 } };
// the same automatic pick as guessQuality() in view3d.js
function guessQuality() {
  const gl = document.createElement("canvas").getContext("webgl2");
  const info = gl?.getExtension("WEBGL_debug_renderer_info"), gpu = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : "";
  gl?.getExtension("WEBGL_lose_context")?.loseContext();
  if (/swiftshader|llvmpipe|software|basic render/i.test(gpu) || (navigator.deviceMemory || 8) <= 2 || (navigator.hardwareConcurrency || 8) <= 2) return "low";
  if (matchMedia("(pointer: coarse)").matches || (navigator.hardwareConcurrency || 8) <= 4 || /intel|mali|adreno|powervr/i.test(gpu)) return "medium";
  return "high";
}
const level = params.get("q") in LEVELS ? params.get("q") : guessQuality(), Q = LEVELS[level];
const flicker = level !== "low" && !matchMedia("(prefers-reduced-motion: reduce)").matches;
let renderer;
try { renderer = new THREE.WebGLRenderer({ antialias: Q.aa, powerPreference: "high-performance" }); } catch (e) { say("This browser cannot draw the test view. Use the normal table."); throw e; }
renderer.setPixelRatio(Math.min(devicePixelRatio, Q.maxPr) * Q.scale); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
renderer.shadowMap.enabled = Q.shadow > 0; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
document.body.append(renderer.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0d0b10);
const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 1500);
const controls = new MapControls(camera, renderer.domElement); controls.maxPolarAngle = 1.35; controls.minDistance = 2.5; controls.maxDistance = 220;
controls.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.ROTATE, RIGHT: THREE.MOUSE.ROTATE };
let dirty = true, pending = false;
controls.addEventListener("change", () => { dirty = true; });
addEventListener("resize", () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); dirty = true; });
const moon = new THREE.DirectionalLight(0x8fa0d8, 0.9);
scene.add(moon, moon.target, new THREE.HemisphereLight(0x8a92c0, 0x2a1e14, 0.9));

/* ---------------- torch light and fog, painted on a floor plan ---------------- */
const plan = document.createElement("canvas"), mask = document.createElement("canvas");
const U3 = { torchMap: { value: null }, fogMap: { value: null }, torchPower: { value: 2.8 }, planAt: { value: new THREE.Vector2() }, planSize: { value: new THREE.Vector2(1, 1) } };
function torchLit(material) {
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U3);
    s.vertexShader = "varying vec3 vAt; varying vec3 vFace;\n" + s.vertexShader.replace("#include <project_vertex>", `#include <project_vertex>
      vec4 at = vec4(transformed, 1.0); vec3 face = objectNormal;
      #ifdef USE_INSTANCING
        at = instanceMatrix * at; face = mat3(instanceMatrix) * face;
      #endif
      vAt = (modelMatrix * at).xyz; vFace = normalize(mat3(modelMatrix) * face);`);
    // The painted light says how bright a spot is; its slope says where it comes from, so surface detail still catches it.
    s.fragmentShader = "varying vec3 vAt; varying vec3 vFace; uniform sampler2D torchMap, fogMap; uniform float torchPower; uniform vec2 planAt, planSize;\n" + s.fragmentShader.replace("#include <opaque_fragment>", `
      vec2 uvp = (vAt.xz + vFace.xz * 0.16 - planAt) / planSize, step = 0.35 / planSize;
      vec3 torch = texture2D(torchMap, uvp).rgb;
      vec3 lum = vec3(0.33);
      vec3 from = normalize(vec3(dot(texture2D(torchMap, uvp + vec2(step.x, 0.0)).rgb - texture2D(torchMap, uvp - vec2(step.x, 0.0)).rgb, lum) * 3.0, 0.45,
                                 dot(texture2D(torchMap, uvp + vec2(0.0, step.y)).rgb - texture2D(torchMap, uvp - vec2(0.0, step.y)).rgb, lum) * 3.0));
      vec3 bumped = inverseTransformDirection(normal, viewMatrix);
      outgoingLight += diffuseColor.rgb * torch * torchPower * (0.35 + 0.9 * max(dot(bumped, from), 0.0));
      outgoingLight *= texture2D(fogMap, (vAt.xz + vFace.xz * 0.35 - planAt) / planSize).r;
      #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => "glb-torch";
  return material;
}
function planTexture(canvas, w, h, key, color) {
  if (canvas.width !== w || canvas.height !== h || !U3[key].value) {
    canvas.width = w; canvas.height = h; U3[key].value?.dispose();
    U3[key].value = Object.assign(new THREE.CanvasTexture(canvas), { flipY: false, generateMipmaps: false, minFilter: THREE.LinearFilter, colorSpace: color });
  }
  U3[key].value.needsUpdate = true;
  return canvas.getContext("2d");
}

/* ---------------- models ---------------- */
const models = new Map(); // name -> { at, parts: [[geometry, material]] }
const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
function adopt(gltf) {
  for (const node of gltf.scene.children) {
    const name = node.name, parts = [], glow = name.endsWith("_glow");
    node.updateMatrixWorld(true);
    const inverse = new THREE.Matrix4().makeTranslation(-node.position.x, -node.position.y, -node.position.z);
    node.traverse((o) => {
      if (!o.isMesh) return;
      const geo = o.geometry.clone().applyMatrix4(inverse.clone().multiply(o.matrixWorld));
      const old = o.material;
      if (!old.userData.ready) {
        old.userData.ready = true;
        if (!glow) torchLit(old);
        else if (!old.emissive?.getHex()) old.userData.flat = glowMat;
      }
      parts.push([geo, old.userData.flat || old]);
    });
    if (parts.length) models.set(name, { at: node.position.clone(), parts });
  }
}
// Props nobody has made a GLB for are built from the same shapes the normal view uses.
const propMat = torchLit(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85 }));
const SHAPES = { box: (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl: (top, r, h, n) => new THREE.CylinderGeometry(top, r, h, n), ball: (r) => new THREE.IcosahedronGeometry(r, 0), rock: (r) => new THREE.DodecahedronGeometry(r, 0), ring: (r, t) => new THREE.TorusGeometry(r, t, 4, 10) };
function shape(part) {
  let g = SHAPES[part.g](...part.a);
  if (g.index) g = g.toNonIndexed();
  g.deleteAttribute("uv");
  if (part.sy) g.scale(1, part.sy, 1);
  if (part.rot) g.rotateX(part.rot[0]).rotateY(part.rot[1]).rotateZ(part.rot[2]);
  g.translate(...part.at);
  const c = new THREE.Color(part.c), n = g.attributes.position.count;
  g.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3));
  return g;
}
const loader = new GLTFLoader();
let folk;
try {
  const [kit, people, props] = await Promise.all(["bg3_set", "townsfolk", "props_kit"].map((n) => loader.loadAsync(`art/${n}.glb`)));
  adopt(kit);
  adopt(props);
  for (const node of props.scene.children) fit(node.name);
  folk = people.scene;
  const lifted = new Map();
  folk.traverse((o) => {
    if (!o.isMesh) return;
    const m = o.material;
    if (!lifted.has(m)) lifted.set(m, torchLit(new THREE.MeshStandardMaterial({ map: m.map, normalMap: m.normalMap, color: m.color.clone().multiplyScalar(1.4), alphaTest: m.alphaTest, side: m.side, roughness: 0.8, emissive: m.map ? m.color.clone().multiplyScalar(0.45) : 0, emissiveMap: m.map }))); // figures stay readable in the dark
    o.material = lifted.get(m);
  });
} catch (e) { say("The models did not load. Use the normal table."); throw e; }

// A pack prop takes the place of the table's own shape: same footprint, same spot (many sit back against a wall), same floor.
function fit(kind) {
  const old = propParts(kind), mine = models.get(kind);
  if (!old || !mine) return;
  const box = (geos) => geos.reduce((b, g) => { g.computeBoundingBox(); return b.union(g.boundingBox); }, new THREE.Box3());
  const want = box(old.map(shape)), have = box(mine.parts.map(([g]) => g));
  const w = want.getSize(new THREE.Vector3()), h = have.getSize(new THREE.Vector3());
  const turn = (w.x - w.z) * (h.x - h.z) < 0 && Math.max(h.x, h.z) > 1.3 * Math.min(h.x, h.z) ? Math.PI / 2 : 0; // long side the same way
  const k = Math.min(1.3, Math.max(w.x, w.z) / Math.max(h.x, h.z), 1.25 * w.y / h.y);
  const place = new THREE.Matrix4().makeRotationY(turn).scale(new THREE.Vector3(k, k, k));
  const moved = have.clone().applyMatrix4(place), a = want.getCenter(new THREE.Vector3()), b = moved.getCenter(new THREE.Vector3());
  place.premultiply(new THREE.Matrix4().makeTranslation(a.x - b.x, want.min.y - moved.min.y, a.z - b.z));
  for (const [g] of mine.parts) g.applyMatrix4(place);
}

function model(kind) {
  if (!models.has(kind)) {
    const all = propParts(kind) || propParts("crate");
    for (const [name, list, material] of [[kind, all.filter((p) => !p.glow), propMat], [kind + "_glow", all.filter((p) => p.glow), glowMat]]) {
      models.set(name, { at: new THREE.Vector3(), parts: list.length ? [[mergeGeometries(list.map(shape)), material]] : [] });
    }
  }
  return models.get(kind);
}

/* ---------------- floors: one flat mesh for each kind ---------------- */
// The 3D floor tile is photographed once from above into colour and bump textures, so a square costs 2 triangles, not thousands.
const floorMats = new Map();
function floorMaterial(name) {
  if (floorMats.has(name)) return floorMats.get(name);
  const above = new THREE.OrthographicCamera(-0.5, 0.5, 0.5, -0.5, 0.1, 5), stage = new THREE.Scene();
  above.position.set(0, 2, 0); above.up.set(0, 0, -1); above.lookAt(0, 0, 0);
  const size = level === "low" ? 256 : 512;
  const shot = (look, colorSpace) => {
    stage.clear();
    for (const [geo, m] of models.get(name).parts) stage.add(new THREE.Mesh(geo, look(geo, m)));
    const target = new THREE.WebGLRenderTarget(size, size, { colorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    target.texture.anisotropy = 4;
    renderer.setRenderTarget(target); renderer.render(stage, above); renderer.setRenderTarget(null);
    stage.children.forEach((o) => o.material.dispose());
    return target.texture;
  };
  const map = shot((geo, m) => new THREE.MeshBasicMaterial({ map: m.map, color: m.color, vertexColors: !!geo.attributes.color }), THREE.SRGBColorSpace);
  const normalMap = shot((geo, m) => new THREE.MeshNormalMaterial({ normalMap: m.normalMap }), THREE.NoColorSpace);
  floorMats.set(name, torchLit(new THREE.MeshStandardMaterial({ map, normalMap, roughness: 0.9 })));
  return floorMats.get(name);
}
function floorMesh(squares, boards) { // squares: [x, y]; turned so the pattern does not repeat in rows, boards only end for end
  const position = [], uv = [], normal = [], index = [], corners = [[0, 0], [0, 1], [1, 1], [1, 0]], tex = [[0, 1], [0, 0], [1, 0], [1, 1]];
  squares.forEach(([x, y], i) => {
    const turn = (Math.abs(x * 7 + y * 13) % 4) & (boards ? 2 : 3);
    corners.forEach(([dx, dz], k) => { position.push(x + dx, 0, y + dz); normal.push(0, 1, 0); uv.push(...tex[(k + turn) % 4]); });
    index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(position, 3)).setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3)).setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)).setIndex(index);
  return geo;
}

/* ---------------- the table's data ---------------- */
const data = { map: { walls: {}, floors: {}, props: {}, fog: {}, size: null, level: 0 }, objects: {}, tokens: {}, explored: {}, wallHeight: 1.1 };
const changed = () => { pending = true; };
for (const k of ["walls", "floors", "props", "fog"]) watch(`map/${k}`, (v) => { data.map[k] = v || {}; changed(); });
for (const k of ["size", "level", "exploredEnabled"]) watch(`map/${k}`, (v) => { data.map[k] = v; changed(); });
for (const k of ["objects", "tokens", "explored"]) watch(k, (v) => { data[k] = v || {}; changed(); });
watch("wallHeight", (v) => { data.wallHeight = Math.max(0.25, Math.min(2.4, Number(v) || 1.1)); changed(); });

const FLOORS = { wood: "floor_wood", stone: "floor_stone", slab: "floor_stone", tile: "floor_stone", marble: "floor_stone", dirt: "floor_dirt", mud: "floor_dirt", sand: "floor_dirt", grass: "floor_dirt", cave: "floor_dirt" };
const WALLS = { wood: "wall_wood", timber: "wall_wood", palisade: "wall_wood", brick: "wall_brick", plaster: "wall_plaster" };
const pick = (name, fallback) => (models.has(name) ? name : fallback);

const world = new THREE.Group(); scene.add(world);
const dummy = new THREE.Object3D();
const matrix = (x, y, z, turn = 0, sx = 1, sy = 1, sz = 1) => { dummy.position.set(x, y, z); dummy.rotation.set(0, turn, 0); dummy.scale.set(sx, sy, sz); dummy.updateMatrix(); return dummy.matrix.clone(); };
const along = (dx, dz) => Math.atan2(-dz, dx);
let framed = "";

function rebuild() {
  pending = false; dirty = true;
  for (const o of world.children) { if (o.isInstancedMesh) o.dispose(); if (o.userData.floor) o.geometry.dispose(); if (o.userData.label) { o.material.map.dispose(); o.material.dispose(); } }
  world.clear();
  const { map } = data, lv = Number(map.level) || 0, here = (r) => (r.lv ?? 0) === lv;
  const { walls, doors, blocking } = structure(map, data.objects, lv, GM);
  const seen = sight({ map, tokens: data.tokens, blocking, explored: exploredCells(data.explored, lv, decodeCells), lv, gm: GM });
  const { cols, rows, x: x0, y: y0 } = seen;
  const shows = (x, y) => seen.value(Math.floor(x / U), Math.floor(y / U)) > 0;

  // fog: one dot a square, smoothed by the graphics card
  const fog = planTexture(mask, cols, rows, "fogMap", THREE.NoColorSpace), dots = fog.createImageData(cols, rows);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { const v = seen.value(x0 + x, y0 + y), i = (y * cols + x) * 4; dots.data.set([v, v, v, 255], i); }
  fog.putImageData(dots, 0, 0);
  U3.planAt.value.set(x0, y0); U3.planSize.value.set(cols, rows);

  // light, stopped by walls and shut doors
  const ppc = Math.min(24, (level === "low" ? 1024 : 2048) / Math.max(cols, rows));
  const g = planTexture(plan, Math.round(cols * ppc), Math.round(rows * ppc), "torchMap", THREE.SRGBColorSpace);
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "source-over"; g.fillStyle = "#000"; g.fillRect(0, 0, plan.width, plan.height);
  g.setTransform(plan.width / cols / U, 0, 0, plan.height / rows / U, -x0 * plan.width / cols, -y0 * plan.height / rows); g.globalCompositeOperation = "lighter";
  const lights = mapLights(map).filter(here).concat(Object.values(data.tokens).filter((t) => here(t) && t.torch && !t.hidden).map((t) => ({ x: t.x, y: t.y, radius: 3 * U, color: "#ffb347", intensity: 1 })));
  for (const l of lights) {
    const r = l.radius * 1.3, poly = visibilityPolygon(l, r, blocking);
    if (!poly.length) continue;
    g.save(); g.beginPath(); poly.forEach((p, i) => g[i ? "lineTo" : "moveTo"](p.x, p.y)); g.closePath(); g.clip();
    const c = new THREE.Color(l.color || "#ffb347"), rgba = (a) => `rgba(${c.clone().convertLinearToSRGB().toArray().map((v) => Math.round(Math.min(1, v) * 255))},${Math.min(1, a * l.intensity)})`;
    const grad = g.createRadialGradient(l.x, l.y, 0, l.x, l.y, r);
    grad.addColorStop(0, rgba(0.85)); grad.addColorStop(0.4, rgba(0.4)); grad.addColorStop(1, rgba(0));
    g.fillStyle = grad; g.fillRect(l.x - r, l.y - r, r * 2, r * 2); g.restore();
  }

  // one batch per model and 10x10 block of squares, so blocks off screen are not drawn
  const batches = new Map();
  const add = (name, m) => { const key = `${name} ${Math.floor(m.elements[12] / 10)},${Math.floor(m.elements[14] / 10)}`; if (!batches.has(key)) batches.set(key, { name, list: [] }); batches.get(key).list.push(m); };

  // floors; a map with none (a picture map) is paved all over
  const cells = new Map();
  for (const a of Object.values(map.floors || {}).filter(here)) for (let y = Math.floor(a.y / U); y * U < a.y + a.h; y++) for (let x = Math.floor(a.x / U); x * U < a.x + a.w; x++) cells.set(`${x},${y}`, a.mat);
  if (!cells.size) for (let y = y0; y < y0 + rows; y++) for (let x = x0; x < x0 + cols; x++) cells.set(`${x},${y}`, "cobble");
  const paved = new Map(); // floor kind -> its squares
  for (const [key, mat] of cells) {
    const [x, y] = key.split(",").map(Number), name = pick(FLOORS[mat], "floor_cobble");
    if (!seen.value(x, y)) continue;
    if (!paved.has(name)) paved.set(name, []);
    paved.get(name).push([x, y]);
  }
  for (const [name, squares] of paved) {
    const mesh = new THREE.Mesh(floorMesh(squares, name === "floor_wood"), floorMaterial(name));
    mesh.receiveShadow = true; mesh.userData.floor = true; world.add(mesh);
  }

  const H = data.wallHeight;
  for (const { seg, mat } of walls) {
    const [x1, z1, x2, z2] = seg.map((v) => v / U), len = Math.hypot(x2 - x1, z2 - z1);
    if (len < 0.01) continue;
    const n = Math.max(1, Math.round(len)), name = pick(WALLS[mat] || "wall_stone", "wall_wood");
    for (let i = 0; i < n; i++) { const k = (i + 0.5) / n; add(name, matrix(x1 + (x2 - x1) * k, 0, z1 + (z2 - z1) * k, along(x2 - x1, z2 - z1), len / n, H / 1.5)); }
  }

  const leaf = models.get("door_leaf");
  for (const d of doors) {
    const [x1, z1, x2, z2] = d.seg.map((v) => v / U), len = Math.hypot(x2 - x1, z2 - z1), turn = along(x2 - x1, z2 - z1), mid = new THREE.Vector3((x1 + x2) / 2, 0, (z1 + z2) / 2);
    add("door_frame", matrix(mid.x, 0, mid.z, turn, len, H / 1.5));
    if (d.kind === "arch") continue;
    for (const side of d.kind === "double" ? [1, -1] : [1]) { // the second leaf is the first, turned to hinge at the far end
      const width = d.kind === "double" ? len / 2 : len, hinge = new THREE.Vector3(side * leaf.at.x * len, 0, 0).applyAxisAngle(THREE.Object3D.DEFAULT_UP, turn).add(mid);
      add("door_leaf", matrix(hinge.x, 0, hinge.z, turn + (side < 0 ? Math.PI : 0) + (d.open ? -1.7 * side : 0), width, H / 1.5));
    }
  }

  for (const p of Object.values(map.props || {})) {
    if (!here(p) || (!GM && (p.hidden || !shows(p.x, p.y)))) continue;
    const m = matrix(p.x / U, 0, p.y / U, -(p.rot || 0) * Math.PI / 180, (p.flip ? -1 : 1) * (p.s || 1), p.s || 1, p.s || 1);
    model(p.kind); add(p.kind, m);
    if (!p.off && models.get(p.kind + "_glow")?.parts.length) add(p.kind + "_glow", m);
  }

  for (const { name, list } of batches.values()) for (const [geo, material] of models.get(name).parts) {
    const mesh = new THREE.InstancedMesh(geo, material, list.length);
    list.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.castShadow = mesh.receiveShadow = !name.endsWith("_glow");
    mesh.computeBoundingSphere(); world.add(mesh);
  }

  for (const [id, t] of Object.entries(data.tokens)) {
    if (!showToken(t, { map, lv, gm: GM, now: seen.now })) continue;
    const size = Number(t.size) || 1, token = new THREE.Group();
    const base = new THREE.Mesh(baseGeo, baseMat(t.color || (isPc(t) ? "#2f6f8f" : "#7a2a22")));
    const body = folk.getObjectByName(figureFor(id)).clone();
    base.position.y = 0.045; body.position.y = 0.08; token.add(base, body); token.scale.setScalar(size); token.position.set(t.x / U, 0, t.y / U);
    token.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    world.add(token);
    if (t.label) { const s = nameTag(t.label); s.position.set(t.x / U, 1.45 * size, t.y / U); world.add(s); }
  }

  const reach = Math.hypot(cols, rows) / 2, cx = x0 + cols / 2, cz = y0 + rows / 2;
  moon.target.position.set(cx, 0, cz); moon.position.set(cx - reach * 0.7, reach * 1.1, cz + reach * 0.5); moon.castShadow = Q.shadow > 0;
  if (moon.castShadow) { moon.shadow.mapSize.set(Q.shadow, Q.shadow); moon.shadow.bias = -0.0004; moon.shadow.normalBias = 0.03; Object.assign(moon.shadow.camera, { left: -reach - 2, right: reach + 2, top: reach + 2, bottom: -reach - 2, near: 0.5, far: reach * 4 }); moon.shadow.camera.updateProjectionMatrix(); }
  renderer.shadowMap.needsUpdate = true;
  if (map.size && framed !== `${cols}x${rows}`) { // first look at a map: players start on their party
    framed = `${cols}x${rows}`;
    const party = Object.values(data.tokens).filter((t) => here(t) && isPc(t) && !t.hidden);
    const at = !GM && party.length ? party.reduce((s, t) => s.add(new THREE.Vector3(t.x / U / party.length, 0, t.y / U / party.length)), new THREE.Vector3()) : new THREE.Vector3(cx, 0, cz);
    const far = GM ? reach * 1.8 : Math.min(reach * 1.8, 16);
    controls.target.copy(at); camera.position.set(at.x, far * 0.8, at.z + far * 0.65); controls.update();
  }
}

// shortcut: a figure is picked from the token's id; store a chosen one on the token if players should pick.
const FIGURES = ["ranger_m", "ranger_f", "peasant_f", "barmaid", "mercenary", "dwarf"];
const figureFor = (id) => FIGURES[[...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 0) % FIGURES.length];
const baseGeo = new THREE.CylinderGeometry(0.36, 0.4, 0.07, 24), bases = new Map();
const baseMat = (color) => { if (!bases.has(color)) bases.set(color, torchLit(new THREE.MeshStandardMaterial({ color, roughness: 0.6 }))); return bases.get(color); };
function nameTag(text) {
  const c = document.createElement("canvas"), g = c.getContext("2d"), font = "600 40px system-ui";
  g.font = font; c.width = Math.ceil(g.measureText(text).width) + 24; c.height = 56;
  g.font = font; g.fillStyle = "#0c0a0acc"; g.fillRect(0, 0, c.width, c.height); g.fillStyle = "#f0e2c0"; g.textBaseline = "middle"; g.fillText(text, 12, 30);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: Object.assign(new THREE.CanvasTexture(c), { colorSpace: THREE.SRGBColorSpace }), toneMapped: false }));
  s.scale.set(c.width / 200, c.height / 200, 1); s.userData.label = true;
  return s;
}

/* ---------------- draw only when something changed ---------------- */
let drawn = 0, frames = 0;
renderer.setAnimationLoop((ms) => {
  if (pending) rebuild();
  controls.update();
  if (!dirty && !(flicker && ms - drawn >= 32)) return;
  if (flicker) U3.torchPower.value = 2.8 + Math.sin(ms / 90) * 0.12 + Math.sin(ms / 37) * 0.07;
  renderer.render(scene, camera);
  dirty = false; drawn = ms; frames++;
});
setInterval(() => {
  const r = renderer.info.render;
  say(`${frames} redraws/s · ${r.calls} draws · ${Math.round(r.triangles / 1000)}k triangles · quality ${level}`);
  frames = 0;
}, 1000);
