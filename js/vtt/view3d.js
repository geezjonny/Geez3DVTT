// 3D view: the dark fantasy renderer (code-built low-poly stone, the lights painted into one texture, fog of war as
// another) driven by the live table state. Every floor is drawn, stacked; only the floor you are on gets lights,
// shadows and detail, the others are cheap dim shells. Prop kit, roofs, picking, ruler, ping and first person come
// from the GeezSheets 3D view. 1 unit = 1 grid cell = 5 ft = 40 map px. Map (x, y) -> world (x/40, z/40).
import { mapLights } from "./light-types.js";
import * as THREE from "three";
import { MapControls } from "three/addons/controls/MapControls.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { S, mapSize } from "./state.js";
import { watch, put, now as dbNow } from "../store.js";
import { isPcToken, wallPieces, PROP_CATALOG } from "./draw.js";
import { propInSight } from "./propsight.js";
import { visibleToPlayer } from "./visibility.js";
import { isCurrentlyVisible } from "./explored-vtt.js";
import { getRefImage } from "./refimage.js";
import { doorSeg } from "./reach.js";
import { doorKind } from "../core/door-segment.js";
import { makeMini, itemOnGround } from "../core/blockfolk.js";
import { cleanItem } from "../core/blockitem-data.js";
import { makeDragon, mindBlast } from "./dragon.js";
import { buildDebris } from "./destroy-view.js";
import { cleanHero } from "../core/blockfolk-data.js";
import { cleanCreature, PRESETS as MONSTERS } from "../core/blockcreature-data.js";
import { SAYS, restOf, RESTS, conditionPose } from "../core/acts.js";
import { CONDITIONS, conditionsOf } from "./conditions.js";
import { FLAT_COLOR } from "../core/codetex.js";
import { propParts } from "../core/propmodels.js"; import { modelName } from "./propstate.js";
import { SOURCES, statesOf, startOf } from "../puzzle/objects.js";
import { animate, animKey, animPixels, moves } from "./anim.js";
import { vehicleImage, vehicleSolid } from "./mapimg.js";
import { vehicleAt, pivotOf, turnOf, decks } from "./vehicles.js";
import { shellLoops, shellLevels, shellMask, splitRects } from "../core/shell.js";
import { buildRoof } from "../core/roofs.js";
import { buildHull } from "./hullmodel.js";
import { floorTile, TILE } from "./floor-textures.js";
import { BLOCKS, SCATTER, layFloor, scatterFloor } from "./floor-blocks.js";

const U = 40, THICK = 0.22, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const stored = (k, d) => { try { return localStorage.getItem("geez3d." + k) ?? d; } catch { return d; } };
const keep = (k, v) => { try { localStorage.setItem("geez3d." + k, v); } catch { /* private mode */ } };
let WALL_H = clamp(Number(stored("height", 1.1)) || 1.1, 0.25, 2.4);
const floorGap = () => WALL_H + 0.14; // how far apart stacked floors sit

/* ---------------- quality ---------------- */
const PRESETS = {
  low:    { scale: 0.75, maxPr: 1,    aa: false, shadow: 0,    tex: 2048, other: 1024, light: 1024, ppc: 12, blocks: false, glow: false, flicker: false },
  medium: { scale: 1,    maxPr: 1.25, aa: true,  shadow: 1024, tex: 4096, other: 1536, light: 2048, ppc: 20, blocks: true,  glow: true,  flicker: true },
  high:   { scale: 1,    maxPr: 2,    aa: true,  shadow: 2048, tex: 8192, other: 2048, light: 4096, ppc: 32, blocks: true,  glow: true,  flicker: true }
};
function guessQuality() {
  const gl = document.createElement("canvas").getContext("webgl2");
  const info = gl?.getExtension("WEBGL_debug_renderer_info"), gpu = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : "";
  gl?.getExtension("WEBGL_lose_context")?.loseContext();
  if (/swiftshader|llvmpipe|software|basic render/i.test(gpu) || (navigator.deviceMemory || 8) <= 2 || (navigator.hardwareConcurrency || 8) <= 2) return "low";
  if (matchMedia("(pointer: coarse)").matches || (navigator.hardwareConcurrency || 8) <= 4 || /intel|mali|adreno|powervr/i.test(gpu)) return "medium";
  return "high";
}
let choice = new URLSearchParams(location.search).get("q") || stored("quality", "auto");
if (choice !== "auto" && !PRESETS[choice]) choice = "auto";
let level = choice === "auto" ? guessQuality() : choice, Q = PRESETS[level];

/* ---------------- shared shader pieces ---------------- */
const U3 = { uTown: { value: 0 }, uLM: { value: null }, uFog: { value: null }, uSize: { value: new THREE.Vector2(1, 1) }, uOrigin: { value: new THREE.Vector2(0, 0) }, uGain: { value: 1 }, uSat: { value: 1 }, uTime: { value: 0 }, uAnimTime: { value: 0 }, uPx: { value: 1 }, uCarry: { value: Array.from({ length: 12 }, () => new THREE.Vector4()) } };
const WORLD_POS = `#include <fog_vertex>
  vec4 wp4 = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    wp4 = instanceMatrix * wp4;
  #endif
  vWp = (modelMatrix * wp4).xyz;`;
function lit(material) {
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uLM: U3.uLM, uFog: U3.uFog, uSize: U3.uSize, uOrigin: U3.uOrigin, uGain: U3.uGain, uSat: U3.uSat, uCarry: U3.uCarry, uTown: U3.uTown });
    s.vertexShader = "varying vec3 vWp;\n" + s.vertexShader.replace("#include <fog_vertex>", WORLD_POS);
    s.fragmentShader = "uniform sampler2D uLM, uFog; uniform vec2 uSize, uOrigin; uniform float uGain, uSat, uTown; uniform vec4 uCarry[12]; varying vec3 vWp;\n" + s.fragmentShader.replace("#include <opaque_fragment>", `
      vec3 fn = normalize(cross(dFdx(vWp), dFdy(vWp)));
      vec3 glow = texture2D(uLM, (vWp.xz + fn.xz * 0.25 - uOrigin) / uSize).rgb * uGain * mix(0.55, 1.0, abs(fn.y));
      outgoingLight = mix(vec3(dot(outgoingLight, vec3(0.3, 0.59, 0.11))), outgoingLight, uSat); // moonlight drains colour
      for (int i = 0; i < 12; i++) { // x, z, radius, strength
        if (uCarry[i].w <= 0.0) continue;
        float near = max(0.0, 1.0 - distance(vWp.xz, uCarry[i].xy) / uCarry[i].z);
        glow += vec3(1.0, 0.55, 0.22) * (near * near * uCarry[i].w);
      }
      outgoingLight += diffuseColor.rgb * glow / (1.0 + glow * 0.5);
      vec2 inMap = vWp.xz - uOrigin;
      float edge = min(min(inMap.x, uSize.x - inMap.x), min(inMap.y, uSize.y - inMap.y));
      outgoingLight *= (0.5 + 0.5 * smoothstep(0.0, 3.0, edge)) * max(texture2D(uFog, (vWp.xz + fn.xz * 0.35 - uOrigin) / uSize).r, uTown * step(0.12, vWp.y)); // fog of war; Show buildings keeps what stands up from the ground faintly visible
      #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => "geez-lit";
  return material;
}
// Floors you are not on: no map lights, no shadows, just dim, and only where that floor has been seen.
function dimmed(material, mask) {
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uMask: { value: mask }, uSize: U3.uSize, uOrigin: U3.uOrigin });
    s.vertexShader = "varying vec3 vWp;\n" + s.vertexShader.replace("#include <fog_vertex>", WORLD_POS);
    s.fragmentShader = "uniform sampler2D uMask; uniform vec2 uSize, uOrigin; varying vec3 vWp;\n" + s.fragmentShader.replace("#include <opaque_fragment>", `
      float seen = texture2D(uMask, (vWp.xz - uOrigin) / uSize).r;
      if (seen < 0.15) discard;
      outgoingLight *= 0.42 * seen;
      #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => "geez-dim";
  return material;
}
// Flames and glows are unlit, but must still vanish in the dark.
function fogged(material, flicker = false) {
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uFog: U3.uFog, uSize: U3.uSize, uOrigin: U3.uOrigin, uTime: U3.uTime });
    let v = s.vertexShader.replace("#include <fog_vertex>", WORLD_POS);
    if (flicker) v = v.replace("#include <begin_vertex>", `#include <begin_vertex>
      transformed.xz *= 1.0 + 0.18 * sin(uTime * 11.0 + instanceMatrix[3][0] * 7.0);
      transformed.y *= 1.0 + 0.25 * sin(uTime * 7.0 + instanceMatrix[3][2] * 5.0);`);
    s.vertexShader = "uniform float uTime; varying vec3 vWp;\n" + v;
    s.fragmentShader = "uniform sampler2D uFog; uniform vec2 uSize, uOrigin; varying vec3 vWp;\n" + s.fragmentShader.replace("#include <opaque_fragment>", `
      if (texture2D(uFog, (vWp.xz - uOrigin) / uSize).r < 0.8) discard;
      #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => "geez-fogged" + flicker;
  return material;
}
const emberMaterial = (colour = "1.0, 0.25 + 0.45 * vLife, 0.05", spread = "0.18", dot = "0.045", max = "5.0") => new THREE.ShaderMaterial({
  uniforms: { uTime: U3.uTime, uPx: U3.uPx, uFog: U3.uFog, uSize: U3.uSize, uOrigin: U3.uOrigin }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: `attribute float seed; uniform float uTime, uPx; uniform sampler2D uFog; uniform vec2 uSize, uOrigin; varying float vLife;
    void main() {
      float t = fract(uTime * (0.35 + fract(seed * 7.3) * 0.3) + seed);
      vec3 p = position + vec3(sin(seed * 40.0 + uTime * 2.0) * ${spread} * t, t * 0.9, cos(seed * 23.0 + uTime * 1.7) * ${spread} * t);
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mv; gl_PointSize = clamp(uPx * ${dot} / -mv.z, 1.0, ${max});
      vLife = (1.0 - t) * step(0.8, texture2D(uFog, (position.xz - uOrigin) / uSize).r);
    }`,
  fragmentShader: `varying float vLife; void main() { gl_FragColor = vec4(${colour}, vLife); }`
});

// The painted look: walls, floors, doors and roofs drawn in code.
const glb = (await import("../core/glbart.js")).loadArt(THREE, lit);
// The brick look: floors, walls, doors and figures built from bricks instead. The GM picks it for the whole table; the
// browser remembers it so the next load starts right, and ?look=brick or ?look=classic overrides it. The brick code
// only loads when it is on.
const chosenLook = new URLSearchParams(location.search).get("look") || stored("look", "classic");
document.documentElement.dataset.look = chosenLook;
const brick = chosenLook === "brick" ? (await import("./brickart.js")).brickArt(THREE, { lit, glb }) : null;
const brickCreature = brick && (await import("../core/brickmini.js")).brickCreature;
const bakeFigure = brick && (await import("./bake.js")).bake; // one draw call per brick figure
const bake = (group, ghost) => bakeFigure(group, ghost, ...(Q.blocks ? [0.03, 0.09] : [0.07, 0.12])); // rougher on the low setting
// heroes become Blockfolk 2 minifigs; if their STL files do not load, they keep the old figure
const { brickHero, brickMonster } = brick ? await import("../core/brickhero.js").catch((e) => (console.warn("brick heroes", e.message), {})) : {};

/* ---------------- scene, renderer, camera ---------------- */
const scene = new THREE.Scene(); scene.background = new THREE.Color(); scene.fog = new THREE.Fog(0x000000, 40, 120);
const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 1500);
const hemi = new THREE.HemisphereLight(), sun = new THREE.DirectionalLight();
const world = new THREE.Group(), floorRoot = new THREE.Group(), others = new THREE.Group(), tokenRoot = new THREE.Group(), fxRoot = new THREE.Group();
scene.add(hemi, sun, sun.target, world, floorRoot, others, tokenRoot, fxRoot);
let renderer = null, controls, host, raf = 0, dirty = true, pending = true, framedFor = "";
let root = world; // where the prop kit adds its models

const TIMES = [ // moonlit night, blood dusk, overcast day
  { sky: 0x6a8cc0, ground: 0x2c2230, hemi: 1.65, sun: 0x86a6ee, sunI: 1.5, gain: 4.0, sat: 0.5, bg: 0x04060a, open: 0x131c3a },
  { sky: 0xa092ac, ground: 0x422a22, hemi: 1.75, sun: 0xdc7442, sunI: 2.0, gain: 3.0, sat: 0.68, bg: 0x0d080c, open: 0x94505a },
  { sky: 0xc4d0dc, ground: 0x6a5f54, hemi: 1.9, sun: 0xeadcc4, sunI: 2.1, gain: 1.1, sat: 0.75, bg: 0x181d24, open: 0x8fbce6 }
];
const HOURS = [[0, 0], [5, 0], [6.5, 0.5], [8.5, 1], [16.5, 1], [18.5, 0.5], [20.5, 0], [24, 0]];
let hourNow = null;
function applyTime() {
  const hour = ((Number(S.atmosphere?.time ?? 12) % 24) + 24) % 24;
  if (hour === hourNow) return;
  hourNow = hour;
  let day = 0;
  for (let i = 1; i < HOURS.length; i++) if (hour <= HOURS[i][0]) { const [h0, v0] = HOURS[i - 1], [h1, v1] = HOURS[i]; day = v0 + (v1 - v0) * (hour - h0) / (h1 - h0); break; }
  const t = day * 2, i = Math.min(1, Math.floor(t)), f = t - i, a = TIMES[i], b = TIMES[i + 1];
  const num = (k) => a[k] + (b[k] - a[k]) * f, col = (target, k) => target.setHex(a[k]).lerp(new THREE.Color(b[k]), f);
  col(hemi.color, "sky"); col(hemi.groundColor, "ground"); col(sun.color, "sun"); col(scene.background, fp ? "open" : "bg");   // first person looks up at a sky
  hemi.intensity = num("hemi"); sun.intensity = num("sunI"); U3.uGain.value = num("gain"); U3.uSat.value = num("sat");
  scene.fog.color.copy(scene.background); dirty = true;
}

function makeRenderer() {
  const target = controls?.target.clone();
  if (renderer) { controls.dispose(); renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove(); sun.shadow.map?.dispose(); sun.shadow.map = null; }
  renderer = new THREE.WebGLRenderer({ antialias: Q.aa, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, Q.maxPr) * Q.scale);
  renderer.shadowMap.enabled = Q.shadow > 0; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  host.prepend(renderer.domElement);
  controls = new MapControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = 0.15; controls.maxPolarAngle = 1.35; controls.minDistance = 2.5; controls.maxDistance = 220; controls.zoomToCursor = true;
  controls.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.ROTATE, RIGHT: THREE.MOUSE.ROTATE };
  if (target) controls.target.copy(target);
  controls.addEventListener("change", () => { dirty = true; });
  lockView(); applyControls(); fpLook(renderer.domElement); resize();
}
function init() {
  host = document.createElement("div"); host.id = "view3d"; host.hidden = true; document.body.append(host);
  const vignette = document.createElement("div"); vignette.className = "v3-vignette"; host.append(vignette);
  const opts = document.createElement("div"); opts.className = "v3-opts";
  opts.innerHTML = `<label>Quality <select><option value="auto">Auto</option><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></label>${S.isGM ? '<label>Look <select data-pick="look"><option value="classic">Classic</option><option value="brick">Bricks</option></select></label><label>Walls <input type="range" min="0.25" max="2.4" step="0.05"></label>' : ""}`;
  document.body.append(opts); // above the top-down input layer
  opts.addEventListener("pointerdown", (e) => e.stopPropagation());
  const q = opts.querySelector("select"), h = opts.querySelector("input"); q.value = choice;
  const looks = opts.querySelector('[data-pick="look"]');
  let saving = false;
  const follow = (want) => { // everything is built differently, so the page starts over
    keep("look", want);
    if (stored("look", "") !== want) return; // a browser that won't remember it would reload for ever
    const url = new URL(location.href); url.searchParams.delete("look");
    history.replaceState(null, "", url); location.reload();
  };
  if (looks) {
    looks.value = brick ? "brick" : "classic";
    looks.addEventListener("change", async () => {
      saving = true; // reload only once the table has it
      await put("look", looks.value);
      follow(looks.value);
    });
  }
  watch("look", (v) => {
    if (saving || new URLSearchParams(location.search).has("look")) return;
    if (v == null && S.isGM) return put("look", brick ? "brick" : "classic"); // first time: share what this GM sees
    const want = v === "brick" ? "brick" : "classic";
    if (want !== (brick ? "brick" : "classic")) follow(want);
  });
  q.addEventListener("change", () => { choice = q.value; keep("quality", choice); setLevel(choice === "auto" ? guessQuality() : choice); q.blur(); });
  h?.addEventListener("change", () => { put("wallHeight", Number(h.value)); h.blur(); });
  watch("wallHeight", (v) => { // one height for the whole table, set by the GM
    if (v == null && S.isGM) return put("wallHeight", WALL_H); // first time: share the height this GM browser last used
    WALL_H = clamp(Number(v) || 1.1, 0.25, 2.4); if (h) h.value = WALL_H; staticSig = ""; pending = true;
  });
  makeRenderer();
  new ResizeObserver(resize).observe(host);
  flat = document.getElementById("map");
  }
function setLevel(next) {
  level = next; Q = PRESETS[level]; dropVehicleTextures(); makeRenderer();   // sizes depend on the quality
  U3.uLM.value?.dispose(); U3.uLM.value = null; staticSig = ""; pending = true;
}
function resize() {
  if (!host) return;
  if (!renderer) return; const w = host.clientWidth || 800, h = host.clientHeight || 560;
  renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); dirty = true;
}

/* ---------------- 2D geometry ---------------- */
function rayHit(x, z, dx, dz, s) {
  const ex = s[2] - s[0], ez = s[3] - s[1], den = dx * ez - dz * ex;
  if (Math.abs(den) < 1e-9) return Infinity;
  const px = s[0] - x, pz = s[1] - z, t = (px * ez - pz * ex) / den, u = (px * dz - pz * dx) / den;
  return t > 0 && u >= -1e-6 && u <= 1 + 1e-6 ? t : Infinity;
}
function visibility(x, z, r, segs, rays = 200) {
  const near = segs.filter((s) => Math.min(s[0], s[2]) <= x + r && Math.max(s[0], s[2]) >= x - r && Math.min(s[1], s[3]) <= z + r && Math.max(s[1], s[3]) >= z - r);
  return Array.from({ length: rays }, (_, i) => {
    const a = i / rays * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a);
    let t = r;
    for (const s of near) { const hit = rayHit(x, z, dx, dz, s); if (hit > 0.08 && hit < t) t = hit; }
    return [x + dx * t, z + dz * t];
  });
}
function closest(x, z, s) {
  const ex = s[2] - s[0], ez = s[3] - s[1], u = clamp(((x - s[0]) * ex + (z - s[1]) * ez) / (ex * ex + ez * ez || 1), 0, 1);
  const cx = s[0] + ex * u, cz = s[1] + ez * u;
  return { x: cx, z: cz, d: Math.hypot(x - cx, z - cz), ex, ez };
}

/* ---------------- model helpers ---------------- */
const random = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const dummy = new THREE.Object3D();
const matrix = (x, y, z, ry, sx, sy, sz) => { dummy.position.set(x, y, z); dummy.rotation.set(0, ry, 0); dummy.scale.set(sx, sy, sz); dummy.updateMatrix(); return dummy.matrix.clone(); };
const along = (dx, dz) => Math.atan2(-dz, dx); // rotation about Y that points local +x along (dx, dz)
const part = ([x1, z1, x2, z2], a, b) => [x1 + (x2 - x1) * a, z1 + (z2 - z1) * a, x1 + (x2 - x1) * b, z1 + (z2 - z1) * b];
const onSeg = ([x1, z1, x2, z2], y, h, thick, shrink = 1) => matrix((x1 + x2) / 2, y, (z1 + z2) / 2, along(x2 - x1, z2 - z1), Math.hypot(x2 - x1, z2 - z1) * shrink, h, thick);
function instances(geo, material, list, { shadows = true, into = world } = {}) {
  if (!list.length) { geo.dispose(); material.dispose(); return null; }
  const mesh = new THREE.InstancedMesh(geo, material, list.length);
  list.forEach((it, i) => { mesh.setMatrixAt(i, it.m); if (it.c) mesh.setColorAt(i, it.c); });
  mesh.castShadow = mesh.receiveShadow = shadows; into.add(mesh);
  return mesh;
}
function chunk(jitter) {
  const g = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), p = g.attributes.position;
  const h = (x, y, z, k) => { const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + k * 19.3) * 43758.5453; return (n - Math.floor(n) - 0.5) * 2 * jitter; };
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); p.setXYZ(i, x + h(x, y, z, 1), y + h(x, y, z, 2), z + h(x, y, z, 3)); }
  g.computeVertexNormals(); return g;
}
function painted(geo, hex) {
  const c = new THREE.Color(hex), data = new Float32Array(geo.attributes.position.count * 3);
  for (let i = 0; i < data.length; i += 3) c.toArray(data, i);
  return geo.setAttribute("color", new THREE.BufferAttribute(data, 3));
}
const merged = (parts) => { const g = mergeGeometries(parts); parts.forEach((p) => p.dispose()); return g; };
const part3 = (geo, hex, x, y, z, rx = 0) => painted(geo.rotateX(rx).translate(x, y, z), hex);
const stoneMat = () => lit(new THREE.MeshLambertMaterial({ flatShading: true }));
function canvasTexture(w, h, draw) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function sprite(text, { color = "#e6ebf1", size = 0.34, bg = "#0c0a0acc" } = {}) {
  const probe = document.createElement("canvas").getContext("2d"); probe.font = "600 40px system-ui";
  const w = Math.ceil(probe.measureText(text).width) + 24;
  const tex = canvasTexture(w, 56, (g) => { g.fillStyle = bg; g.beginPath(); g.roundRect(0, 0, w, 56, 10); g.fill(); g.font = "600 40px system-ui"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = color; g.fillText(text, w / 2, 30); });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
  s.scale.set(size * w / 56, size, 1); s.raycast = () => {}; return s;
}

/* ---------------- props ---------------- */
const PARCHMENT = 0xa8763a, SOLID = 0x8c8894, BRASS = 0xb08a30;
const mats = new Map();
const tone = (c) => { const col = new THREE.Color(c), hsl = col.getHSL({}); return col.setHSL(hsl.h, hsl.s * 0.7, hsl.l * 0.75); }; // muted, to sit with the stone
const mat = (c) => { if (!mats.has(c)) { const m = lit(new THREE.MeshLambertMaterial({ color: tone(c), flatShading: true })); m.userData.shared = true; mats.set(c, m); } return mats.get(c); };
function carve(geo, amt) { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), h = (k) => { const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + k * 19.3) * 43758.5453; return (n - Math.floor(n)) * 2 - 1; }; p.setXYZ(i, x + h(1) * amt, y + h(2) * amt, z + h(3) * amt); } p.needsUpdate = true; geo.computeVertexNormals(); return geo; }
const boxGeo = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const flatHex = (list) => Object.fromEntries(Object.entries(list).map(([k, c]) => [k, parseInt(c.slice(1), 16)]));   // the kit's colours as numbers
const ROOF_COL = { ...flatHex(FLAT_COLOR.roof), thatch: 0x8a7238, slate: 0x48505c, tile: 0x7a3a28, flat: 0x55524d, wood: 0x5a3a1c, stone: 0x6d6a78 }, ROOF_DEF = 0x6a3828;
function roofMesh(a) {   // a gabled roof over a map rectangle: ridge along the long side, a little overhang, sitting on top of the walls
  const o = .25, w = a.w / U + 2 * o, d = a.h / U + 2 * o, hw = w / 2, hd = d / 2, alongX = w >= d, rh = Math.max(.6, Math.min(2.4, Math.min(w, d) * .4));
  const y0 = WALL_H, y1 = WALL_H + rh, V = (x, y, z) => new THREE.Vector3(x, y, z);
  const A = V(-hw, y0, -hd), B = V(hw, y0, -hd), C = V(hw, y0, hd), D = V(-hw, y0, hd);
  const R1 = alongX ? V(-hw, y1, 0) : V(0, y1, -hd), R2 = alongX ? V(hw, y1, 0) : V(0, y1, hd);
  const tris = alongX ? [[A, B, R2], [A, R2, R1], [D, C, R2], [D, R2, R1], [A, D, R1], [B, C, R2]] : [[A, D, R2], [A, R2, R1], [B, C, R2], [B, R2, R1], [A, B, R1], [D, C, R2]];
  const center = V(0, y0 + rh / 3, 0), pos = [], uv = [];
  for (let [p, q, r] of tris) {
    const n = new THREE.Vector3().crossVectors(q.clone().sub(p), r.clone().sub(p)), mid = p.clone().add(q).add(r).multiplyScalar(1 / 3).sub(center);
    if (n.dot(mid) < 0) [q, r] = [r, q];   // wind every face outward
    for (const v of [p, q, r]) { pos.push(v.x, v.y, v.z); uv.push(2 * (alongX ? v.x : v.z), 2 * (v.y + (alongX ? Math.abs(v.z) : Math.abs(v.x)))); }   // two shingle tiles per cell
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.computeVertexNormals();
  const tex = a.mat === "stone" ? "stone" : a.mat === "wood" ? "wood" : "shingle";
  const m = new THREE.Mesh(geo, mat(ROOF_COL[a.mat] ?? ROOF_DEF, tex));
  m.position.set((a.x + a.w / 2) / U, 0, (a.y + a.h / 2) / U); m.userData.structural = true; m.raycast = () => {};   // clicks pass through to what's under it
  return m;
}


// Each kind's shapes (propmodels.js) are merged once into one vertex-coloured mesh, plus one for anything that glows.
const kits = new Map(); // kind -> [[geometry, material], ...]
const SHAPES = { box: (w, h, d) => boxGeo(w, h, d), cyl: (top, r, h, n) => new THREE.CylinderGeometry(top, r, h, n), ball: (r) => new THREE.IcosahedronGeometry(r, 0), rock: (r) => carve(new THREE.DodecahedronGeometry(r, 0), r * 0.16), ring: (r, t) => new THREE.TorusGeometry(r, t, 4, 10) };
function shape(part) {
  let g = SHAPES[part.g](...part.a);
  if (g.index) { const flatGeo = g.toNonIndexed(); g.dispose(); g = flatGeo; }
  g.deleteAttribute("uv"); // mergeGeometries wants the same attributes on every piece
  if (part.sy) g.scale(1, part.sy, 1);
  if (part.rot) { const [x, y, z] = part.rot; g.rotateX(x).rotateY(y).rotateZ(z); }
  return painted(g.translate(...part.at), part.glow ? part.c : tone(part.c));
}
let solidMat = null, glowMat = null;
const shared = (m) => { m.userData.shared = true; return m; };
function kit(kind) {
  if (!kits.has(kind)) {
    const parts = propParts(kind) || propParts("crate"); // a kind nobody has modelled shows as a crate
    solidMat ||= shared(lit(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })));
    glowMat ||= shared(fogged(new THREE.MeshBasicMaterial({ vertexColors: true })));
    kits.set(kind, [[parts.filter((p) => !p.glow), solidMat], [parts.filter((p) => p.glow && !p.flame), glowMat], [parts.filter((p) => p.flame), glowMat, true]].filter(([list]) => list.length).map(([list, m, flame]) => {
      const geo = merged(list.map(shape)); geo.userData.shared = true; return [geo, m, flame];
    }));
  }
  return kits.get(kind);
}
// A Blockitem lying on the table, drawn in the props' own materials.
function itemKit(design) {
  const key = JSON.stringify(design);
  if (!kits.has(key)) try {
    kit("crate"); // makes the shared materials
    const [body, glowing, sheer] = itemOnGround(cleanItem(design));
    kits.set(key, [[body, solidMat], [glowing, glowMat], [sheer, solidMat]].filter(([geo]) => geo));
  } catch (err) { console.warn("item on the table", err.message); kits.set(key, kit("crate")); }
  return kits.get(key);
}
let offMat = null, ghostMat = null; // a glowing piece switched off, and the GM's view of something hidden
const unlit = () => (offMat ||= shared(lit(new THREE.MeshLambertMaterial({ vertexColors: true, color: 0x505050, flatShading: true }))));
const ghost3 = () => (ghostMat ||= shared(lit(new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.35, depthWrite: false, flatShading: true }))));
const tints = new Map(); // a recoloured prop is one flat colour
const tinted = (color) => { if (!tints.has(color)) tints.set(color, shared(lit(new THREE.MeshLambertMaterial({ color, flatShading: true })))); return tints.get(color); };
let lids = []; // chest lids on screen
const lidSwings = new Map(); // prop id -> how far open, kept across rebuilds so lids animate
// shortcut: the code-built chest has no separate lid, so it opens without moving
function prop(p, pid) {
  const g = new THREE.Group(); g.position.set(p.x / U, p.elevation || 0, p.y / U); g.rotation.y = -(p.rot || 0) * Math.PI / 180; g.scale.set((p.flip ? -1 : 1) * (p.s || 1), p.s || 1, p.s || 1); g.userData.pick = { type: "prop", id: pid }; root.add(g);
  const model = p.kind === "block_item" ? itemKit(p.item) : kit(p.kind);
  const add = (into, [geo, m]) => { const mesh = new THREE.Mesh(geo, p.hidden ? ghost3() : p.off && m === glowMat ? unlit() : p.color ? tinted(p.color) : m); mesh.castShadow = mesh.receiveShadow = (m === solidMat || !!m.userData.solid) && !p.hidden; into.add(mesh); return mesh; };
  for (const part of model) if (!(p.off && part[2])) add(g, part);
  if (!model.lid) return;
  const { parts, hinge, axis, open } = model.lid, pivot = new THREE.Group(), at = lidSwings.get(pid) ?? (p.open ? 1 : 0);
  pivot.position.copy(hinge); pivot.quaternion.setFromAxisAngle(axis, open * at); g.add(pivot);
  for (const part of parts) add(pivot, part).position.copy(hinge).negate();
  lidSwings.set(pid, at); lids.push({ id: pid, pivot, axis, open });
}


// Pieces the old kit drew as a plain box: stairs, ladders and portals.
function stairsProp(p, pid) {
  const g = new THREE.Group(); g.position.set(p.x / U, p.elevation || 0, p.y / U); g.rotation.y = -(p.rot || 0) * Math.PI / 180; g.scale.setScalar(p.s || 1); g.userData.pick = { type: "prop", id: pid }; root.add(g);
  const add = (geo, c, x, y, z) => { const m = new THREE.Mesh(geo, c.isMaterial ? c : mat(c)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = !c.isMaterial; g.add(m); return m; };
  const up = p.to == null || Number(p.to) > (p.lv ?? 0);
  if (p.kind === "stairs") for (let i = 0; i < 5; i++) { const h = up ? 0.09 * (i + 1) : 0.09 * (5 - i); add(boxGeo(0.84, h, 0.17), i % 2 ? SOLID : 0x76727e, 0, h / 2, 0.34 - i * 0.17); }
  else if (p.kind === "ladder") { for (const x of [-0.22, 0.22]) add(boxGeo(0.07, 1.4, 0.07), PARCHMENT, x, 0.7, 0); for (let i = 0; i < 6; i++) add(boxGeo(0.44, 0.05, 0.05), PARCHMENT, 0, 0.18 + i * 0.22, 0); }
  else {
    add(new THREE.TorusGeometry(0.46, 0.08, 5, 12), 0x4a4458, 0, 0.56, 0);
    add(new THREE.CircleGeometry(0.42, 20), new THREE.MeshBasicMaterial({ color: p.color || 0x8a4dff, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }), 0, 0.56, 0);
  }
}
function buildProp(p, id) {
  (["stairs", "ladder", "portal"].includes(p.kind) ? stairsProp : prop)(p, id);
  root.children.at(-1).userData.prop = p;
}

// Identical props draw together: one instanced mesh per shape and material on each floor. Each prop keeps its own
// meshes on layer 1, which the camera skips and clicks still reach. Mirrored and see-through pieces draw on their own.
let batchStale = false;
const twins = new WeakMap(); // batches get their own materials, so one is never shared between the two kinds of mesh
function twin(m) {
  if (!twins.has(m)) { const c = m.clone(); c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; twins.set(m, c); }
  return twins.get(m);
}
const slotMatrix = (g, mesh) => { g.updateMatrix(); mesh.updateMatrix(); return g.matrix.clone().multiply(mesh.matrix); };
function batchProps() {
  batchStale = false;
  for (const into of [world, ...others.children]) {
    for (const old of into.children.filter((c) => c.userData.batch)) { into.remove(old); old.dispose(); }
    const lots = new Map();
    for (const g of into.children) {
      if (!g.userData.prop) continue;
      for (const mesh of g.children) {
        mesh.layers.set(0); delete mesh.userData.slot;
        if (!g.visible || !mesh.geometry?.userData.shared || mesh.material.transparent) continue;
        const m = slotMatrix(g, mesh); if (m.determinant() < 0) continue;
        const key = `${mesh.geometry.id} ${mesh.material.id} ${mesh.castShadow}`;
        if (!lots.has(key)) lots.set(key, []);
        lots.get(key).push({ mesh, m });
      }
    }
    for (const list of lots.values()) {
      const first = list[0].mesh, inst = new THREE.InstancedMesh(first.geometry, twin(first.material), list.length);
      inst.castShadow = first.castShadow; inst.receiveShadow = first.receiveShadow; inst.userData.batch = true; inst.raycast = () => {};
      list.forEach(({ mesh, m }, i) => { inst.setMatrixAt(i, m); mesh.layers.set(1); mesh.userData.slot = { inst, i }; });
      into.add(inst);
    }
  }
  renderer.shadowMap.needsUpdate = true;
}

/* ---------------- map state -> world ---------------- */
let data = null; // the current floor, in cells
const lvOf = (r) => r.lv ?? 0;
const nowLv = () => S.level ?? S.map.level ?? 0;
const here = (r) => lvOf(r) === nowLv();
const party = () => Object.values(S.tokens).filter((t) => isPcToken(t) && !t.hidden);
// Props are drawn on the floor you are viewing and on floors a party token stands on.
const occupied = () => [...new Set([nowLv(), ...party().map(lvOf)])].sort((a, b) => a - b);
const seenByRules = (r) => visibleToPlayer(r, Object.values(S.map.fog || {}).filter(here), S.isGM, S.currentVisible, S.map.exploredEnabled !== false);
const canExist = (r) => S.isGM || !r.hidden;
const FLOOR_COL = { ...FLAT_COLOR.floor, wood: "#6b4a2a", stone: "#6e6a72", slab: "#5e5b55", cobble: "#5d5566", marble: "#9a9a94", tile: "#7a4a3a", carpet: "#5a2a38", dirt: "#4a3a2a", cave: "#3a3438", iron: "#44525e", gravel: "#6a5f4c", sand: "#8a7648", grass: "#33502a", snow: "#aab4b8", water: "#1d4a62", shallow: "#3a6670", mud: "#4a321e", ice: "#6a98a8", lava: "#a02c14", swamp: "#33402a", bone: "#8a8270", void: "#0c0c14", moss: "#3a4a28" };
const WALL_COL = { ...flatHex(FLAT_COLOR.wall), stone: 0x6a6672, ashlar: 0x6e6a66, marble: 0x8c8c86, brick: 0x6a362c, fieldstone: 0x56524e, plaster: 0x857a66, timber: 0x4a3018, wood: 0x5a3a1c, palisade: 0x3e2a1a, cave: 0x3c383a, hedge: 0x2c4024, earth: 0x4a3624, cobble: 0x4a4254, iron: 0x35444f };

const imageCache = new Map();
function cachedImage(url) {
  let img = imageCache.get(url);
  if (!img) { img = new Image(); img.crossOrigin = "anonymous"; img.onload = () => { pending = true; }; img.src = url; imageCache.set(url, img); }
  return img.complete && img.naturalWidth ? img : null;
}
function levels() { // every floor that has anything on it, plus the one you are on
  const set = new Set([nowLv()]);
  for (const part of [S.map.floors, S.map.walls, S.map.props, S.map.vehicles, S.objects]) for (const r of Object.values(part || {})) set.add(lvOf(r));
  for (const k of Object.keys(S.pictures || {})) set.add(Number(k));
  return [...set].sort((a, b) => a - b);
}
// What a floor's map picture is right now (the current floor honours the Reference show/hide button).
const pictureOf = (lv) => (lv === nowLv() ? getRefImage() && { url: getRefImage().dataUrl, cols: getRefImage().cols, rows: getRefImage().rows } : S.pictures?.[lv]) || null;
// One floor painted flat: ground, map picture, floor swatches drawn over it, placed images. The bottom floor is solid; higher floors
// are see-through where they have nothing, so the floors under them show.
// Floors of a drawn ship are not part of the ground: they ride on their own layer above it.
const blocksOn = () => Q.blocks;
const onShip = (a) => !!S.map.vehicles?.[a.vehicle]?.drawn;
const groundFloors = (lv) => Object.values(S.map.floors || {}).filter((a) => lvOf(a) === lv && !onShip(a));
// The floor swatches, drawn in squares. ground: painted animations move these.
function paintFloors(g, floors, lv, built, ground) {
  for (const a of floors) {
    const x = a.x / U, z = a.y / U, w = a.w / U, h = a.h / U;
    const flat = FLOOR_COL[a.mat] || "#5c5346", pattern = FLOOR_COL[a.mat] && g.createPattern(glb ? glb.tile(a.mat) : floorTile(a.mat, flat), "repeat");
    pattern?.setTransform(new DOMMatrix().scaleSelf(1 / TILE));   // one tile to a square
    const mortar = built && BLOCKS[a.mat] && `#${new THREE.Color(flat).multiplyScalar(0.35).getHexString()}`;
    g.fillStyle = mortar || pattern || flat; g.fillRect(x, z, w, h);
    const r = random(Math.round(x * 91 + z * 17) | 0);
    for (let cx = x; cx < x + w - 0.01; cx++) for (let cz = z; cz < z + h - 0.01; cz++) {
      if (ground && moves(S.map.anims?.[animKey(lv, Math.floor(cx), Math.floor(cz))], a.mat)) { if (pattern) { g.fillStyle = pattern; g.fillRect(cx, cz, 1, 1); } r(); r(); continue; }   // moving floors show the tile alone, with no seams to hold still
      if (mortar) { r(); r(); continue; }
      g.fillStyle = r() > 0.5 ? `rgba(255,255,255,${r() * 0.07})` : `rgba(0,0,0,${r() * 0.16})`; g.fillRect(cx, cz, 1, 1);
      g.strokeStyle = "rgba(0,0,0,0.25)"; g.lineWidth = 0.025; g.strokeRect(cx, cz, 1, 1);
    }
  }
}
function floorCanvas(lv, maxSize, solid, built = false, ships = false) {   // built: block floors get 3D pieces, so only their mortar is painted
  const { cols, rows, x: x0, y: y0 } = mapSize(), pic = pictureOf(lv), img = pic && cachedImage(pic.url);
  const floors = ships ? Object.values(S.map.floors || {}).filter((a) => lvOf(a) === lv) : groundFloors(lv), images = Object.values(S.map.images || {}).filter((a) => a?.url && lvOf(a) === lv);
  const ppc = Math.min(64, maxSize / Math.max(cols, rows), img ? Math.max(24, img.naturalWidth / (pic.cols || cols)) : 48);
  const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(cols * ppc)); c.height = Math.max(1, Math.round(rows * ppc));
  const g = c.getContext("2d"); g.setTransform(c.width / cols, 0, 0, c.height / rows, -x0 * c.width / cols, -y0 * c.height / rows);
  const bare = S.map.blank ? "#6b6f76" : "#26221f";   // a blank grid is plain slate, so the lines read
  if (solid) {
    g.fillStyle = bare; g.fillRect(x0, y0, cols, rows);
    const rnd = random(11);
    for (let i = 0; !S.map.blank && i < cols * rows * 3; i++) { g.fillStyle = rnd() > 0.5 ? "rgba(255,240,220,0.035)" : "rgba(0,0,0,0.16)"; g.beginPath(); g.arc(x0 + rnd() * cols, y0 + rnd() * rows, 0.03 + rnd() * 0.12, 0, 7); g.fill(); }
  }
  if (img) g.drawImage(img, 0, 0, pic.cols || cols, pic.rows || rows);
  for (const a of Object.values(S.map.holes || {}).filter((a) => lvOf(a) === lv)) {   // cut out of the picture: the floors below show through
    const at = [a.x / U, a.y / U, a.w / U, a.h / U]; g.clearRect(...at); if (solid) { g.fillStyle = bare; g.fillRect(...at); }
  }
  paintFloors(g, floors, lv, built, true);
  for (const a of images) { const im = cachedImage(a.url); if (im) { g.globalAlpha = a.op ?? 1; g.drawImage(im, a.x / U, a.y / U, a.w / U, a.h / U); g.globalAlpha = 1; } }
  return c;
}
function floorTexture(canvas) {
  const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return tex;
}
function ground(into, material, y = 0) {
  const { cols, rows, x, y: z } = mapSize(), floor = new THREE.Mesh(new THREE.PlaneGeometry(cols, rows).rotateX(-Math.PI / 2), material);
  floor.position.set(x + cols / 2, y, z + rows / 2); into.add(floor); return floor;
}
function slab(into) { // the block of earth the whole stack stands on
  const { cols, rows, x, y } = mapSize(), m = new THREE.Mesh(boxGeo(cols + 0.4, 0.9, rows + 0.4), new THREE.MeshLambertMaterial({ color: 0x17121a, flatShading: true }));
  m.position.set(x + cols / 2, -0.47, y + rows / 2); into.add(m);
}

let animated = false; // something on screen moves by itself, so keep drawing
function moving(material, lv) {   // gives a floor's material its animated cells, if it has any
  const size = mapSize(), px = animPixels(S.map.anims, groundFloors(lv), lv, size, !!pictureOf(lv));
  if (!px) return material;
  const tex = new THREE.DataTexture(px, size.cols, size.rows, THREE.RGBAFormat); tex.needsUpdate = true;
  material.userData.anim = tex; animated = true;
  return animate(material, { uAnim: { value: tex }, uAnimTime: U3.uAnimTime });
}
// A vehicle's picture is made into a texture once and kept, so a rebuild (every drop) does not upload it again.
const vehicleTextures = new Map(); // picture -> texture
const pictureKey = (a) => a.src || a.id;
function vehicleTexture(a, img) {
  if (!vehicleTextures.has(pictureKey(a))) {
    const k = Math.min(1, Math.min(Q.tex, renderer.capabilities.maxTextureSize) / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    const texture = floorTexture(c); texture.userData.shared = true; vehicleTextures.set(pictureKey(a), texture);
  }
  return vehicleTextures.get(pictureKey(a));
}
function dropVehicleTextures(keep = new Set()) {
  for (const [key, texture] of vehicleTextures) if (!keep.has(key)) { texture.dispose(); vehicleTextures.delete(key); }
}
// One floor of a drawn ship seen from above, in the box f (map px), ppc pixels to a square: floors, walls, doors and props flat on
// a see-through picture. For Snapshot to picture ship.
export function shipPicture(id, lv, f, ppc) {
  const c = document.createElement("canvas"), mine = (a) => a.vehicle === id && lvOf(a) === lv, hex = (n) => `#${n.toString(16).padStart(6, "0")}`;
  c.width = Math.max(1, Math.round(f.w / U * ppc)); c.height = Math.max(1, Math.round(f.h / U * ppc));
  const g = c.getContext("2d"); g.setTransform(ppc, 0, 0, ppc, -f.x / U * ppc, -f.y / U * ppc); g.lineCap = "round";
  paintFloors(g, Object.values(S.map.floors || {}).filter(mine), lv, false, false);
  const line = (x1, y1, x2, y2, color, width) => { g.strokeStyle = color; g.lineWidth = width; g.beginPath(); g.moveTo(x1 / U, y1 / U); g.lineTo(x2 / U, y2 / U); g.stroke(); };
  for (const w of Object.values(S.map.walls || {}).filter(mine)) line(w.x1, w.y1, w.x2, w.y2, hex(WALL_COL[w.mat] ?? 0x6d6a76), 0.2);
  for (const o of Object.values(S.objects || {}).filter((o) => o.kind === "door" && o.seg && mine(o))) line(o.seg[0], o.seg[1], o.seg[2], o.seg[3], "#7a4a22", 0.14);
  g.fillStyle = "#4a3320"; for (const p of Object.values(S.map.props || {}).filter(mine)) { g.beginPath(); g.arc(p.x / U, p.y / U, 0.25, 0, 7); g.fill(); }
  return c;
}
// The outside of a ship on one level: a planked side around the floors' box plus a curved, pointed bow (+x) and a rounded stern,
// one storey deep so stacked levels read as one hull. The top level gets a bulwark, a rail on posts, a mast and a sail; levels
// above the lowest get portholes (the lowest one's side is under the sea). shortcut: the box of the floors, not their exact outline.
let plankTex = null;
function planks() {   // four boards to a square, with seams and butt joints
  if (plankTex) return plankTex;
  const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"), rnd = random(5);
  for (let i = 0; i < 4; i++) { g.fillStyle = `hsl(28, 38%, ${30 + rnd() * 10}%)`; g.fillRect(0, i * 16, 64, 16); g.fillStyle = "#2c1a0c"; g.fillRect(0, i * 16, 64, 1.5); g.fillRect((i * 23 + 9) % 64, i * 16, 1.5, 16); }
  plankTex = new THREE.CanvasTexture(c); plankTex.wrapS = plankTex.wrapT = THREE.RepeatWrapping; plankTex.colorSpace = THREE.SRGBColorSpace; plankTex.userData.shared = true;
  return plankTex;
}
// The hull's outline as a closed ring of { x, z, nx, nz (outward), u (distance along) }, in cells.
function hullRing(x, y, w, h, shrink = 0) {   // shrink: how far the bow and stern points are drawn in, 0 to 1 (a raked stem)
  const z1 = y + h, zc = y + h / 2, X = x + w, b = Math.min(h * 0.6, 4) * (1 - shrink), s = Math.min(h / 4, 1) * (1 - shrink), pts = [[x, y], [X, y]];
  const bend = (a, c, d) => { for (let i = 1; i <= 8; i++) { const t = i / 8, k = 1 - t; pts.push([k * k * a[0] + 2 * k * t * c[0] + t * t * d[0], k * k * a[1] + 2 * k * t * c[1] + t * t * d[1]]); } };
  bend([X, y], [X + b * 0.6, y], [X + b, zc]); bend([X + b, zc], [X + b * 0.6, z1], [X, z1]); pts.push([x, z1]);
  bend([x, z1], [x - s, z1], [x - s, zc]); bend([x - s, zc], [x - s, y], [x, y]);
  pts.pop();   // the last point is the first again
  const n = pts.length, sign = pts.reduce((a, p, i) => a + p[0] * pts[(i + 1) % n][1] - pts[(i + 1) % n][0] * p[1], 0) > 0 ? 1 : -1;
  let u = 0;
  const ring = pts.map((p, i) => {
    const a = pts[(i + n - 1) % n], c = pts[(i + 1) % n], dx = c[0] - a[0], dz = c[1] - a[1], len = Math.hypot(dx, dz) || 1;
    if (i) u += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]);
    return { x: p[0], z: p[1], nx: sign * dz / len, nz: -sign * dx / len, u };
  });
  return ring.concat({ ...ring[0], u: u + Math.hypot(pts[0][0] - pts[n - 1][0], pts[0][1] - pts[n - 1][1]) });
}
function hullStrip(rows, along = rows[0].ring) {   // rows [{ ring, y }] from top to bottom, joined into one band; u is the distance along `along` (the same for every row, so boards do not shear where the bow is drawn in), v is the height
  const pos = [], uv = [], idx = [], n = rows[0].ring.length;
  rows.forEach(({ ring, y }) => ring.forEach((p, i) => { pos.push(p.x, y, p.z); uv.push(along[i].u, y); }));
  for (let j = 1; j < rows.length; j++) for (let i = 1; i < n; i++) { const a = (j - 1) * n + i - 1, b = j * n + i - 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const geo = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)).setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)).setIndex(idx);
  geo.computeVertexNormals(); return geo;
}
function alongRing(ring, step) {   // points every `step` cells along the outline
  const out = []; let next = 0;
  for (let i = 1; i < ring.length; i++) while (next <= ring[i].u) { const a = ring[i - 1], b = ring[i], t = (next - a.u) / ((b.u - a.u) || 1); out.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, nx: a.nx, nz: a.nz }); next += step; }
  return out;
}
// above: how many floors of the ship are over this one; count: how many floors it has. The stem rakes in toward the waterline.
function shipHull(group, material, x, y, w, h, above, count) {
  const masted = above === 0, lowest = above === count - 1, zc = y + h / 2, deep = floorGap(), both = { side: THREE.DoubleSide };
  const waterline = (count - 1) * deep, shrinkAt = (d) => (waterline > 0 ? 0.6 * Math.min(1, (Math.max(0, d) / waterline) ** 2) : 0);   // how far in the bow and stern are at depth d below the top deck
  const ringAt = (d) => hullRing(x, y, w, h, shrinkAt(d)), ring = ringAt(above * deep);
  const add = (geo, mat) => { const o = new THREE.Mesh(geo, mat); group.add(o); return o; };
  const dots = (geo, mat, list, up) => {   // one batch of small flat things on the side or standing on the deck
    const inst = new THREE.InstancedMesh(geo, mat, list.length), m = new THREE.Matrix4(), q = new THREE.Quaternion();
    list.forEach((p, i) => { q.setFromEuler(new THREE.Euler(0, Math.atan2(p.nx, p.nz), 0)); inst.setMatrixAt(i, m.compose(new THREE.Vector3(p.x + p.nx * (p.out || 0), up ?? p.y, p.z + p.nz * (p.out || 0)), q, new THREE.Vector3(1, 1, 1))); });
    group.add(inst);
  };
  const rows = [...(masted ? [{ ring, y: 0.18 }] : []), ...[0, 1, 2, 3, 4].map((j) => ({ ring: ringAt((above + j / 4) * deep), y: -deep * j / 4 }))];
  add(hullStrip(rows, hullRing(x, y, w, h)), material({ map: planks(), color: 0xffffff, ...both }));   // the side, with a bulwark on the top level
  add(new THREE.ShapeGeometry(new THREE.Shape(ring.slice(0, -1).map((p) => new THREE.Vector2(p.x, -p.z)))).rotateX(-Math.PI / 2).translate(0, -0.004, 0), material({ color: 0x7a5530, ...both }));   // deck out to the bow and stern
  if (!lowest) {
    const spots = alongRing(ringAt((above + 0.5) * deep), 0.9).filter((p) => p.nx < 0.8);
    dots(new THREE.CircleGeometry(0.14, 10), material({ color: 0xb08a3a }), spots.map((p) => ({ ...p, out: 0.012, y: -deep / 2 })));
    dots(new THREE.CircleGeometry(0.1, 10), material({ color: 0x141e28 }), spots.map((p) => ({ ...p, out: 0.02, y: -deep / 2 })));
  }
  if (!masted) return;
  const dark = material({ color: 0x3a2614, ...both });
  add(hullStrip([{ ring, y: 0.42 }, { ring, y: 0.48 }]), dark);
  dots(new THREE.BoxGeometry(0.05, 0.26, 0.05), material({ color: 0x3a2614 }), alongRing(ring, 0.5), 0.31);
  const m = clamp(w * 0.5, 3, 6), mx = x + w * 0.45, wood = material({ color: 0x4a3320 }), put = (geo, mat, px, py) => { const o = new THREE.Mesh(geo, mat); o.position.set(px, py, zc); group.add(o); };
  put(new THREE.CylinderGeometry(0.07, 0.1, m, 6), wood, mx, m / 2);
  const sail = Math.min(w * 0.35, 4);   // a fore-and-aft sail behind the mast, so the side camera sees it flat on
  put(new THREE.CylinderGeometry(0.05, 0.05, sail, 5).rotateZ(Math.PI / 2), wood, mx - sail / 2, m * 0.35);
  put(boxGeo(sail, m * 0.55, 0.04), material({ color: 0xe9e2cf }), mx - sail / 2, m * 0.65);
}
// A drawn ship's floors on this level: one group, so it drags as one, a little above the ground.
function buildShips(into, lv, material, built) {
  for (const [id, v] of Object.entries(S.map.vehicles || {})) {
    const floors = v.drawn ? Object.values(S.map.floors || {}).filter((a) => a.vehicle === id && lvOf(a) === lv) : [];
    if (!floors.length) continue;
    const x = Math.min(...floors.map((a) => a.x)) / U, y = Math.min(...floors.map((a) => a.y)) / U;
    const w = Math.max(...floors.map((a) => a.x + a.w)) / U - x, h = Math.max(...floors.map((a) => a.y + a.h)) / U - y, ppc = Math.min(48, Math.min(Q.other, renderer.capabilities.maxTextureSize) / Math.max(w, h));
    const c = document.createElement("canvas"); c.width = Math.ceil(w * ppc); c.height = Math.ceil(h * ppc);
    const g = c.getContext("2d"); g.setTransform(c.width / w, 0, 0, c.height / h, -x * c.width / w, -y * c.height / h);
    paintFloors(g, floors, lv, built, false);
    const group = new THREE.Group(), deck = new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2), material({ map: floorTexture(c), alphaTest: 0.5 }));
    deck.position.set(x + w / 2, 0, y + h / 2); deck.receiveShadow = true; group.add(deck);
    if (built) buildFloorBlocks(group, lv, floors, false);
    const levels = [...new Set(Object.values(S.map.floors || {}).filter((a) => a.vehicle === id).map(lvOf))];
    shipHull(group, material, x, y, w, h, levels.filter((l) => l > lv).length, levels.length);
    group.position.y = 0.016; group.userData.pick = { type: "vehicle", id }; group.traverse((o) => { o.raycast = () => {}; }); into.add(group);
  }
}
// Vehicles sit on their own layer just above a floor, so the floor under them keeps moving.
function buildVehicles(into, lv, material) {
  for (const [id, a] of Object.entries(S.map.vehicles || {})) {
    const img = lvOf(a) === lv && vehicleImage(a); if (!img) continue;
    const look = material({ map: vehicleTexture(a, img), alphaTest: 0.5, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    // One group per floor, placed at the ship's pivot and turned by its rot, so a ship's floors turn together.
    const pv = pivotOf(S.map.vehicles, id), g = new THREE.Group(), m = new THREE.Mesh(new THREE.PlaneGeometry(a.w / U, a.h / U).rotateX(-Math.PI / 2), look);
    g.position.set(pv.x / U, 0.016, pv.y / U); g.rotation.y = -turnOf(S.map.vehicles, id) * Math.PI / 180;
    m.position.set((a.x + a.w / 2 - pv.x) / U, 0, (a.y + a.h / 2 - pv.y) / U); m.receiveShadow = true; g.add(m);
    const lead = S.map.vehicles[a.ship || id], levels = [...new Set(decks(S.map.vehicles, id).map((k) => lvOf(S.map.vehicles[k])))];
    if (lead?.hull && typeof lead.hull === "object") {
      const hull = buildHull(THREE, { ...lead.hull, floors: levels.length, above: levels.filter((l) => l > lvOf(a)).length }, { deep: floorGap() }), looks = new Map();
      hull.traverse((o) => { if (!o.material) return; const old = o.material; if (!looks.has(old)) { looks.set(old, material({ color: old.color, map: old.map, side: old.side })); old.dispose(); } o.material = looks.get(old); });
      hull.position.set((lead.x - pv.x) / U, 0, (lead.y - pv.y) / U); g.add(hull);
    } else if (lead?.hull) shipHull(g, material, (a.x - pv.x) / U, (a.y - pv.y) / U, a.w / U, a.h / U, levels.filter((l) => l > lvOf(a)).length, levels.length);
    g.userData.pick = { type: "vehicle", id }; g.traverse((o) => { o.raycast = () => {}; }); into.add(g);   // the name is for dragPiece; clicks go through to the floor
  }
}
let sampler = null; // small copy of the current floor picture, used to tint stone to match the art
function buildFloor(bottom) {
  disposeTree(floorRoot); floorRoot.clear();
  const canvas = floorCanvas(nowLv(), Math.min(Q.tex, renderer.capabilities.maxTextureSize), bottom, blocksOn());
  const { cols, rows } = mapSize(), small = document.createElement("canvas"); small.width = Math.min(512, cols * 12); small.height = Math.min(512, rows * 12);
  const sg = small.getContext("2d", { willReadFrequently: true }); sg.drawImage(canvas, 0, 0, small.width, small.height);
  const { x: x0, y: y0 } = mapSize(), kx = small.width / cols, ky = small.height / rows;
  for (const a of Object.values(S.map.vehicles || {})) { const img = here(a) && vehicleImage(a); if (img) sg.drawImage(img, (a.x / U - x0) * kx, (a.y / U - y0) * ky, a.w / U * kx, a.h / U * ky); }
  for (const a of Object.values(S.map.floors || {})) if (here(a) && onShip(a)) { sg.fillStyle = FLOOR_COL[a.mat] || "#5c5346"; sg.fillRect((a.x / U - x0) * kx, (a.y / U - y0) * ky, a.w / U * kx, a.h / U * ky); }
  try { sampler = sg.getImageData(0, 0, small.width, small.height); } catch { sampler = null; } // a picture from another site may not be readable
  if (!brick) ground(floorRoot, moving(lit(new THREE.MeshLambertMaterial({ color: 0xe8e2d8, map: floorTexture(canvas), alphaTest: bottom ? 0 : 0.5 })), nowLv())).receiveShadow = true;
  if (bottom) { slab(floorRoot); if (brick) floorRoot.children.at(-1).position.y -= 0.2; }   // out of the way of sunken water
  if (brick) buildBrickFloors(floorRoot, bottom, canvas);
  else if (blocksOn() || glb) buildFloorBlocks(floorRoot, nowLv(), groundFloors(nowLv()), true);
  for (const a of Object.values(S.map.floors || {}).filter((a) => here(a) && Number(a.elev))) {
    const e = a.elev / U, m = new THREE.Mesh(boxGeo(a.w / U, Math.max(0.04, Math.abs(e)), a.h / U), glb ? glb.skin(lit(new THREE.MeshLambertMaterial()), "floor", a.mat) : mat(parseInt((FLOOR_COL[a.mat] || "#5c5346").slice(1), 16)));
    m.position.set((a.x + a.w / 2) / U, e / 2, (a.y + a.h / 2) / U); m.receiveShadow = true; floorRoot.add(m);
  }
}
function stone(x, z, rnd, matName) {
  const base = new THREE.Color(WALL_COL[matName] ?? 0x5d6268), { cols, rows, x: x0, y: y0 } = mapSize();
  if (!WALL_COL[matName] && sampler) {
    const px = clamp(Math.round((x - x0) / cols * sampler.width), 1, sampler.width - 2), pz = clamp(Math.round((z - y0) / rows * sampler.height), 1, sampler.height - 2);
    let r = 0, g = 0, b = 0, n = 0;
    for (let i = -1; i <= 1; i++) for (let k = -1; k <= 1; k++) { const o = ((pz + k) * sampler.width + px + i) * 4; if (sampler.data[o + 3] > 8) { r += sampler.data[o]; g += sampler.data[o + 1]; b += sampler.data[o + 2]; n++; } }
    if (n) base.lerp(new THREE.Color().setRGB(r / n / 255, g / n / 255, b / n / 255, THREE.SRGBColorSpace), 0.35);
  }
  const hsl = base.getHSL({});
  return base.setHSL(hsl.h, hsl.s * 0.6, clamp(hsl.l, 0.11, 0.34) * (0.75 + rnd() * 0.5));
}
// The floor you are on, laid like the walls: low jittered blocks over dark mortar. On the ground, animated squares and
// squares under a vehicle stay painted.
function buildFloorBlocks(into, lv, floors, ground) {
  const cells = new Map();
  for (const a of floors) {
    for (let y = Math.floor(a.y / U); y < (a.y + a.h) / U; y++) for (let x = Math.floor(a.x / U); x < (a.x + a.w) / U; x++) cells.set(`${x},${y}`, { mat: a.mat, elev: Number(a.elev) || 0 });
  }
  if (ground) for (const [key, { mat }] of cells) {
    const [x, y] = key.split(",").map(Number);
    if (moves(S.map.anims?.[animKey(lv, x, y)], mat) || vehicleAt(S.map, { x: (x + 0.5) * U, y: (y + 0.5) * U }, lv, vehicleSolid)) cells.delete(key);
  }
  if (glb) for (const mesh of glb.floors(cells)) into.add(mesh);
  if (!blocksOn()) return;
  const moss = new THREE.Color(0x2c3a1c);
  const list = layFloor(cells).map((b) => {
    const c = new THREE.Color(FLOOR_COL[b.mat]).multiplyScalar(0.75 + b.shade * 0.5); if (b.moss) c.lerp(moss, 0.55);
    const h = 0.05, top = Math.max(0, b.elev / U) + 0.004 + b.lift * 0.006;
    return { m: matrix(b.x, top - h / 2, b.z, b.turn, b.w, h, b.d), c };
  });
  const bits = scatterFloor(cells).map((b) => ({ tuft: b.tuft, c: new THREE.Color(FLOOR_COL[b.mat]).multiplyScalar(SCATTER[b.mat].tint * (0.75 + b.shade * 0.5)), m: matrix(b.x, Math.max(0, b.elev / U) + b.tall * 0.4, b.z, b.turn, b.size * b.long, b.tall, b.size) }));
  for (const [geo, some] of [[chunk(0.025), list], [new THREE.IcosahedronGeometry(0.55, 0), bits.filter((b) => !b.tuft)], [new THREE.ConeGeometry(0.5, 1, 3), bits.filter((b) => b.tuft)]]) {
    const mesh = instances(geo, stoneMat(), some, { into, shadows: false });
    if (mesh) mesh.receiveShadow = true;
  }
}
// The current floor as bricks. Squares with no floor get a studded plate printed with the map picture or placed images
// (from the flat floor canvas); with no art, the bottom floor gets a bare baseplate.
function buildBrickFloors(into, bottom, canvas) {
  const art = !!pictureOf(nowLv()) || Object.values(S.map.images || {}).some((a) => a?.url && here(a));
  const cells = new Map(), { cols, rows, x: x0, y: y0 } = mapSize();
  const each = (a, f) => { for (let y = Math.floor(a.y / U); y < (a.y + a.h) / U; y++) for (let x = Math.floor(a.x / U); x < (a.x + a.w) / U; x++) f(`${x},${y}`); };
  if (bottom || art) {
    each({ x: x0 * U, y: y0 * U, w: cols * U, h: rows * U }, (k) => cells.set(k, { mat: null, elev: 0 }));
    for (const a of Object.values(S.map.holes || {}).filter(here)) each(a, (k) => cells.delete(k));
  }
  for (const a of groundFloors(nowLv())) each(a, (k) => cells.set(k, { mat: a.mat, elev: Number(a.elev) || 0 }));
  const bare = art ? brick.picture(floorTexture(canvas), mapSize(), bottom) : S.map.blank ? "#6b6f76" : "#3d3f45";
  brick.floors(into, cells, { bare, studs: Q.blocks });
}
// A wooden wall: long level planks over a dark core, with a top beam. No stone wear.
const BARE_WALL = "plaster"; // painted look: walls nobody gave a material, such as imported ones
function wallPlanks([x1, z1, x2, z2], H, rnd, into) {
  const len = Math.hypot(x2 - x1, z2 - z1), ry = along(x2 - x1, z2 - z1);
  const put = (a, b, y, h, thick, k) => into.push({ m: matrix(x1 + (x2 - x1) * (a + b) / 2 / len, y, z1 + (z2 - z1) * (a + b) / 2 / len, ry, b - a, h, thick), c: new THREE.Color(WALL_COL.wood).multiplyScalar(k) });
  put(0, len, H / 2, H, THICK * 0.7, 0.4);
  const rows = Math.max(1, Math.round(H / 0.24)), rh = H / rows, n = Math.max(1, Math.round(len / 3.5));
  for (let r = 0; r < rows; r++) {
    const cuts = [0, ...Array.from({ length: n - 1 }, (_, i) => (i + (r % 2 ? 0.65 : 1.15)) * len / n), len];
    for (let i = 1; i < cuts.length; i++) put(cuts[i - 1] + (i > 1 ? 0.006 : 0), cuts[i] - (i < cuts.length - 1 ? 0.006 : 0), rh * (r + 0.5), rh - 0.018, THICK * (0.96 + rnd() * 0.08), 0.9 + rnd() * 0.2);
  }
  put(0, len, H + 0.045, 0.09, THICK + 0.07, 1.15);
}
function buildWalls(H) {
  const blocks = [], boards = [], posts = [], spires = [], rnd = random(7), moss = new THREE.Color(0x1f2b16), pieces = new Map(); // pieces: GLB model -> where
  const piece = (model, m) => { if (!pieces.has(model)) pieces.set(model, []); pieces.get(model).push({ m }); };
  for (const { seg: [x1, z1, x2, z2], mat: m } of brick ? [] : data.walls) {
    const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz), ry = along(dx, dz);
    if (len < 0.01) continue;
    if (glb) { // the GLB wall is 1 long and 1.5 high
      const n = Math.max(1, Math.round(len));
      for (let i = 0; i < n; i++) piece(glb.wall(m || BARE_WALL), matrix(x1 + dx * (i + 0.5) / n, 0, z1 + dz * (i + 0.5) / n, ry, len / n, H / 1.5, 1));
      continue;
    }
    if (m === "wood") { wallPlanks([x1, z1, x2, z2], H, rnd, boards); continue; }
    const put = (t, y, sx, sy, sz, c, wobble = 0) => blocks.push({ m: matrix(x1 + dx * t, y, z1 + dz * t, ry + wobble, sx, sy, sz), c });
    const n = Math.max(1, Math.round(len / 0.55)), tint = (t) => stone(x1 + dx * t, z1 + dz * t, rnd, m);
    if (Q.blocks) {
      put(0.5, H / 2, len, H, THICK * 0.7, tint(0.5).multiplyScalar(0.45)); // mortar core
      const rows = Math.max(1, Math.round(H / 0.36)), rh = H / rows;
      for (let r = 0; r < rows; r++) {
        const cuts = [0, ...Array.from({ length: n - 1 }, (_, i) => (i + (r % 2 ? 0.5 : 1)) / n), ...(r % 2 && n > 1 ? [(n - 0.5) / n] : []), 1];
        for (let i = 1; i < cuts.length; i++) {
          const t = (cuts[i] + cuts[i - 1]) / 2, w = (cuts[i] - cuts[i - 1]) * len, c = tint(t);
          if (r === 0 && rnd() < 0.45) c.lerp(moss, 0.4 + rnd() * 0.4);
          put(t, rh * (r + 0.5), Math.max(0.05, w - 0.03), rh - 0.03, THICK * (0.85 + rnd() * 0.4), c, (rnd() - 0.5) * 0.1);
        }
      }
      for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, tall = 0.05 + rnd() * 0.13; if (rnd() > 0.14) put(t, H + tall / 2, len / n * (0.75 + rnd() * 0.25), tall, THICK + 0.03 + rnd() * 0.08, tint(t).multiplyScalar(1.15), (rnd() - 0.5) * 0.22); }
      for (let i = 0; i < len; i++) if (rnd() < 0.4) { // rubble at the foot of the wall
        const t = (i + rnd()) / Math.ceil(len), off = (rnd() < 0.5 ? -1 : 1) * (THICK * 0.7 + rnd() * 0.12), size = 0.07 + rnd() * 0.13;
        blocks.push({ m: matrix(x1 + dx * t - dz / len * off, size * 0.3, z1 + dz * t + dx / len * off, rnd() * 6, size * 1.3, size * 0.7, size), c: tint(t) });
      }
    } else { put(0.5, H / 2, len, H, THICK, tint(0.5)); put(0.5, H + 0.04, len, 0.09, THICK + 0.07, tint(0.5).multiplyScalar(1.3)); }
  }
  const joints = new Map(), key = (x, z) => `${Math.round(x * 20)},${Math.round(z * 20)}`;
  for (const { seg: [x1, z1, x2, z2], mat: m } of data.walls) for (const [x, z, ox, oz] of [[x1, z1, x2, z2], [x2, z2, x1, z1]]) {
    const k = key(x, z), len = Math.hypot(ox - x, oz - z) || 1;
    if (!joints.has(k)) joints.set(k, { x, z, dirs: [] });
    joints.get(k).dirs.push([(ox - x) / len, (oz - z) / len]);
    if (m === "wood") joints.get(k).wood = true;
  }
  const post = (x, z, r, h) => {
    if (joints.get(key(x, z))?.wood) return boards.push({ m: matrix(x, h / 2, z, 0, r * 0.3, h, r * 0.3), c: new THREE.Color(WALL_COL.wood).multiplyScalar(0.75) });
    const c = stone(x, z, rnd), spin = rnd() * 6; posts.push({ m: matrix(x, h / 2, z, spin, r, h, r), c }); spires.push({ m: matrix(x, h + 0.13 * r, z, spin, r, r, r), c: c.clone().multiplyScalar(0.75) }); };
  if (!glb) for (const { x, z, dirs } of joints.values()) if (dirs.length !== 2 || dirs[0][0] * dirs[1][0] + dirs[0][1] * dirs[1][1] > -0.9) post(x, z, 1, H + 0.16);
  const frameModel = glb?.frame;
  if (brick) brick.walls(world, data.walls, data.doors, H, mapSize(), BARE_WALL);
  else if (glb) for (const { seg: [x1, z1, x2, z2], kind, window } of data.doors) if (kind !== "secret" && !window) piece(frameModel, matrix((x1 + x2) / 2, 0, (z1 + z2) / 2, along(x2 - x1, z2 - z1), Math.hypot(x2 - x1, z2 - z1), H / 1.5, 1));
  if (!glb) for (const d of data.doors) if (d.kind !== "secret") { post(d.seg[0], d.seg[1], 0.85, H + 0.2); post(d.seg[2], d.seg[3], 0.85, H + 0.2); }
  for (const d of data.doors.filter((d) => !glb && d.kind === "arch")) { // an open archway: lintel and two stepped shoulders
    const [x1, z1, x2, z2] = d.seg, len = Math.hypot(x2 - x1, z2 - z1), c = stone((x1 + x2) / 2, (z1 + z2) / 2, rnd, d.o.mat);
    const add = (from, to, y, h) => blocks.push({ m: onSeg(part(d.seg, from, to), H * y, H * h, THICK * 1.05), c });
    add(0, 1, 0.95, 0.14);
    for (const [w, y] of [[0.6, 0.83], [0.38, 0.72], [0.24, 0.61]]) { add(0, w / len, y, 0.11); add(1 - w / len, 1, y, 0.11); }
  }
  for (const d of data.doors.filter((d) => d.kind === "curtain")) blocks.push({ m: onSeg(d.seg, H * 0.98, 0.05, 0.05), c: new THREE.Color(0x6b5430) }); // the rod
  if (glb) for (const d of data.doors.filter((d) => d.window)) { // sill and lintel in the wall it sits in
    const near = (w) => [0, 2].some((i) => [0, 2].some((k) => Math.hypot(w.seg[i] - d.seg[k], w.seg[i + 1] - d.seg[k + 1]) < 0.1));
    instances(boxGeo(1, 1, 1), glb.skin(lit(new THREE.MeshLambertMaterial()), "wall", d.o.mat || data.walls.find(near)?.mat || BARE_WALL), [{ m: onSeg(d.draw, H * 0.18, H * 0.36, brick ? 0.34 : 0.2) }, { m: onSeg(d.draw, H * 0.92, H * 0.16, brick ? 0.34 : 0.2) }]);
  }
  for (const d of data.doors.filter((d) => !glb && d.window)) { // windows share the stone: sill and lintel
    const x = (d.seg[0] + d.seg[2]) / 2, z = (d.seg[1] + d.seg[3]) / 2;
    blocks.push({ m: onSeg(d.seg, H * 0.18, H * 0.36, THICK * 1.05), c: stone(x, z, rnd) });
    blocks.push({ m: onSeg(d.seg, H * 0.92, H * 0.16, THICK * 1.05), c: stone(x, z, rnd) });
  }
  for (const [model, list] of pieces) for (const [geo, m] of model) instances(geo, m, list);
  instances(chunk(Q.blocks ? 0.045 : 0), stoneMat(), blocks);
  instances(boxGeo(1, 1, 1), stoneMat(), boards);
  instances(new THREE.CylinderGeometry(0.14, 0.2, 1, 6), stoneMat(), posts);
  instances(new THREE.ConeGeometry(0.2, 0.28, 4), stoneMat(), spires);
}

let leaves = [];
const swings = new Map(); // door id -> current swing, kept across rebuilds so doors animate
const isOpenDoor = (o) => !!o && (o.state === "open" || doorKind(o) === "arch");
const doorOpen = (id) => isOpenDoor(S.objects[id]);
const lifts = (d) => d.kind === "portcullis";
const seeThrough = (d) => d.kind === "portcullis" || d.kind === "bars";
function doorMatrix(d, H, side = 0) { // side: the second leaf of a double door, hinged at the far end
  const [x1, z1, x2, z2] = d.draw, dx = x2 - x1, dz = z2 - z1, s = swings.get(d.id) || 0, len = Math.hypot(dx, dz);
  if (lifts(d)) return matrix(x1, s * H * 0.85, z1, along(dx, dz), len, H * 0.95, 0.07);
  if (d.kind === "curtain") return matrix(x1, 0, z1, along(dx, dz), len * (1 - s * 0.8), H * 0.95, 0.12); // drawn aside
  if (d.kind !== "double") return matrix(x1, 0, z1, along(dx, dz) + s * 1.75, len, H * 0.95, 0.12);
  return side ? matrix(x2, 0, z2, along(-dx, -dz) - s * 1.75, len / 2, H * 0.95, 0.12) : matrix(x1, 0, z1, along(dx, dz) + s * 1.75, len / 2, H * 0.95, 0.12);
}
// What a door leaf is made of.
function doorStyle(d) {
  if (["portcullis", "bars", "curtain"].includes(d.kind)) return d.kind;
  if (d.kind === "iron" || d.o.mat === "iron") return "iron";
  return d.o.mat && !["wood", "timber", "palisade"].includes(d.o.mat) && WALL_COL[d.o.mat] ? d.o.mat : "wood";
}
// One leaf, 1 long and 1 high; n is its width in squares, so details repeat instead of stretching.
function doorLeaf(style, n) {
  const box = (w, h, t, c, x, y, z = 0) => part3(new THREE.BoxGeometry(w, h, t), c, x, y, z);
  const row = (count, make) => { const k = Math.max(1, Math.round(count)); return Array.from({ length: k }, (_, i) => make((i + 0.5) / k, i, k)).flat(); };
  const rings = () => [-0.85, 0.85].map((z) => part3(new THREE.TorusGeometry(0.065, 0.016, 4, 8).scale(1 / n, 1, 1), 0x8a6a34, 1 - 0.2 / n, 0.46, z));
  if (style === "curtain") return merged(row(5 * n, (x, i, count) => box(0.95 / count, 0.96, 0.5, i % 2 ? 0x5c1f3a : 0x6e2746, x, 0.5, i % 2 ? 0.3 : -0.3)));
  if (style === "portcullis") return merged([...row(6 * n, (x) => [box(0.05 / n, 0.94, 1, 0x2b2f38, x, 0.53), part3(new THREE.ConeGeometry(0.045, 0.09, 4).rotateX(Math.PI).scale(1 / n, 1, 1), 0x8a8f96, x, 0.015, 0)]), ...[0.2, 0.45, 0.7, 0.95].map((y) => box(1, 0.05, 1.1, 0x2b2f38, 0.5, y))]);
  if (style === "bars") return merged([...row(7 * n, (x) => box(0.028 / n, 0.96, 0.4, 0x6a7078, x, 0.5)), ...[0.04, 0.5, 0.96].map((y) => box(1, 0.05, 0.8, 0x3a3f48, 0.5, y)),
    ...[0.02, 0.98].map((x) => box(0.045 / n, 0.98, 0.8, 0x3a3f48, x < 0.5 ? 0.025 / n : 1 - 0.025 / n, 0.5)), box(0.1 / n, 0.12, 1.2, 0x23262c, 1 - 0.12 / n, 0.5)]);
  if (style === "iron") return merged([box(1, 0.98, 0.8, 0x4d5964, 0.5, 0.5),
    ...[0.08, 0.5, 0.92].flatMap((y) => [box(1, 0.07, 1.2, 0x2a2f37, 0.5, y), ...row(8 * n, (x) => box(0.03 / n, 0.028, 1.5, 0x9aa2aa, x, y))]),
    ...Array.from({ length: Math.round(2 * n) + 1 }, (_, i) => box(0.045 / n, 0.98, 1.1, 0x353c45, clamp(i / Math.round(2 * n), 0.025 / n, 1 - 0.025 / n), 0.5)),
    box(0.26 / n, 0.15, 1.15, 0x0d0e12, 0.5, 0.72), ...[-0.07, 0, 0.07].map((x) => box(0.018 / n, 0.15, 1.4, 0x9aa2aa, 0.5 + x / n, 0.72)), ...rings()]);
  if (style !== "wood") { const base = new THREE.Color(WALL_COL[style]), shade = (k) => base.clone().multiplyScalar(k).getHex(); // a slab of the chosen material
    return merged([box(1, 0.98, 1, shade(1), 0.5, 0.5), ...row(n, (x, i, count) => box(0.7 / count, 0.7, 1.35, shade(0.75), x, 0.5)), ...rings()]); }
  return merged([...row(4 * n, (x, i, count) => box(0.94 / count, 0.98, 1, [0x3d2a1c, 0x32231a, 0x45301f, 0x37261a][i % 4], x, 0.5)),
    ...[0.2, 0.76].flatMap((y) => [box(0.96, 0.08, 1.4, 0x1d1f25, 0.5, y), ...row(4 * n, (x) => box(0.035 / n, 0.035, 1.8, 0x6b6258, x, y))]), ...rings()]);
}
function buildDoors(H) {
  const real = data.doors.filter((d) => !d.window && !["arch", "secret"].includes(d.kind));
  for (const d of data.doors) if (!swings.has(d.id)) swings.set(d.id, doorOpen(d.id) ? 1 : 0);
  leaves = [];
  const groups = new Map(); // one draw per look and leaf width
  for (const d of real) {
    const sides = d.kind === "double" ? [0, 1] : [0], n = Math.max(0.5, Math.round(Math.hypot(d.seg[2] - d.seg[0], d.seg[3] - d.seg[1]) / sides.length * 2) / 2), style = doorStyle(d), key = `${style} ${n}`;
    if (!groups.has(key)) groups.set(key, { style, n, list: [] });
    for (const side of sides) groups.get(key).list.push({ d, side });
  }
  for (const { style, n, list } of groups.values()) {
    for (const [geo, m] of glb && style === "wood" ? glb.leaf : [[doorLeaf(style, n), lit(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }))]]) {
      const mesh = instances(geo, m, list.map(({ d, side }) => ({ m: doorMatrix(d, H, side) })));
      mesh.frustumCulled = false; list.forEach(({ d, side }, i) => leaves.push({ d, side, mesh, i }));
    }
  }
  const panes = [];
  for (const d of data.doors.filter((d) => d.window && !doorOpen(d.id))) {
    const len = Math.hypot(d.seg[2] - d.seg[0], d.seg[3] - d.seg[1]);
    panes.push({ m: onSeg(d.draw, H * 0.6, H * 0.48, 0.04, 0.96) }, { m: onSeg(d.draw, H * 0.6, H * 0.04, 0.1, 0.96) });
    for (let i = 1; i < Math.round(len); i++) panes.push({ m: onSeg(part(d.draw, i / len - 0.025 / len, i / len + 0.025 / len), H * 0.6, H * 0.48, 0.1) });
  }
  instances(boxGeo(1, 1, 1), lit(new THREE.MeshLambertMaterial({ color: 0x2a3648, emissive: 0x40200a, transparent: true, opacity: 0.75, depthWrite: false })), panes, { shadows: false });
}

function fire(hex) { // warm and white lights burn like fire; blue and green ones are magic and keep their colour
  const c = new THREE.Color(hex);
  if (c.r >= c.b && c.r >= c.g * 0.92) c.lerp(c.clone().multiply(new THREE.Color(0xff9a4a)), 0.8);
  return c;
}
let glowTex = null;
function halos(pos, col, size, opacity) {
  glowTex ||= canvasTexture(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, "rgba(255,255,255,0.9)"); r.addColorStop(0.3, "rgba(255,255,255,0.3)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  world.add(new THREE.Points(g, fogged(new THREE.PointsMaterial({ map: glowTex, size, vertexColors: true, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }))));
}
// Effects the GM puts on a prop (p.fx): glow, ablaze, fairy particles. A few shared draws for the whole floor.
let fxLive = false; // something is animating
function buildPropFx(list) {
  const flames = [], glow = { pos: [], col: [] }, fire = { pos: [], col: [] }, embers = [], fairies = [], rnd = random(11);
  const halo = (into, x, y, z, hex) => { const c = new THREE.Color(hex); into.pos.push(x, y, z); into.col.push(c.r, c.g, c.b); };
  for (const p of list) {
    const x = p.x / U, z = p.y / U, y = p.elevation || 0, s = p.s || 1;
    if (p.fx.glow) halo(glow, x, y + 0.9 * s, z, 0x7fc8ff);
    if (p.fx.ablaze) {
      for (let i = 0; i < 7; i++) { const a = i * 1.26, top = i > 4, r = (top ? 0.14 : 0.46) * s, size = s * (1.5 + rnd()); flames.push({ m: matrix(x + Math.cos(a) * r, y + (top ? 0.85 : 0.15 + rnd() * 0.25) * s, z + Math.sin(a) * r, a, size, size, size), c: new THREE.Color(i % 2 ? 0xffc040 : 0xff6a1a) }); }
      halo(fire, x, y + 0.8 * s, z, 0xff7a20);
      for (let i = 0; i < 12; i++) embers.push(x + (rnd() - 0.5) * 0.7 * s, y + 0.8 * s, z + (rnd() - 0.5) * 0.7 * s);
    }
    if (p.fx.fairy) for (let i = 0; i < 22; i++) fairies.push(x + (rnd() - 0.5) * 1.1 * s, y + rnd() * 0.8 * s, z + (rnd() - 0.5) * 1.1 * s);
  }
  instances(new THREE.OctahedronGeometry(0.09).scale(1, 1.8, 1), fogged(new THREE.MeshBasicMaterial(), Q.flicker), flames, { shadows: false });
  if (glow.pos.length) halos(glow.pos, glow.col, 3.2, 1);
  if (fire.pos.length) halos(fire.pos, fire.col, 2.6, 0.9);
  for (const [pos, material] of [[embers, () => emberMaterial()], [fairies, () => emberMaterial("0.6 + 0.4 * vLife, 1.0, 0.75", "0.45", "0.1", "11.0")]]) {
    if (!pos.length) continue;
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("seed", new THREE.Float32BufferAttribute(Array.from({ length: pos.length / 3 }, () => rnd()), 1));
    const points = new THREE.Points(g, material()); points.frustumCulled = false; world.add(points);
  }
  fxLive = !!(flames.length || fairies.length);
}
function buildFixtures(elevation) { // halos and embers over burning props; the props themselves are the models
  const glowPos = [], glowCol = [];
  for (const { flame, color } of data.lights) {
    if (!flame) continue;
    const c = fire(color);
    glowPos.push(flame.x / U, flame.h + elevation(flame.x, flame.y), flame.y / U); glowCol.push(c.r, c.g, c.b);
  }
  if (!glowPos.length) return;
  if (Q.glow) {
    halos(glowPos, glowCol, 1.5, 0.5);
  }
  if (Q.flicker) {
    const rnd = random(3), from = [], seed = [];
    for (let i = 0; i < glowPos.length; i += 3) for (let k = 0; k < 5; k++) { from.push(glowPos[i], glowPos[i + 1], glowPos[i + 2]); seed.push(rnd()); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(from, 3)); g.setAttribute("seed", new THREE.Float32BufferAttribute(seed, 1));
    const embers = new THREE.Points(g, emberMaterial()); embers.frustumCulled = false; world.add(embers);
  }
}

/* Traps and triggers: real pieces that show their state. The GM sees hidden ones faded. */
// A mini explosion at the muzzle when a cannon or ballista goes armed -> fired (not when the map first loads).
const lastShot = new Map(), MUZZLE = { fire_cannon: 0.7, ballista: 0.75 };
function blast(piece, kind) {
  const g = new THREE.Group(), mats = [0xffd060, 0xff7a20, 0x55504a].map((color) => new THREE.MeshBasicMaterial({ color, transparent: true }));
  const puffs = mats.map((m, i) => { const p = new THREE.Mesh(new THREE.IcosahedronGeometry(0.1, 0), m); p.userData.dir = new THREE.Vector3((i - 1) * 0.08, 0.05 * i, 0.12 + 0.1 * i); g.add(p); return p; });
  g.position.copy(piece.localToWorld(new THREE.Vector3(0, 0.45, MUZZLE[kind]))); g.renderOrder = 12; fxRoot.add(g);
  const t0 = performance.now(), a = () => {
    const k = (performance.now() - t0) / 500;
    if (k >= 1) { fxRoot.remove(g); disposeTree(g); anims.delete(a); dirty = true; return; }
    puffs.forEach((p, i) => { p.scale.setScalar(1 + k * (2.2 + i)); p.position.copy(p.userData.dir).applyQuaternion(piece.quaternion).multiplyScalar(k * 3); p.material.opacity = 1 - k; });
  };
  anims.add(a);
}
function trap(id, o) {
  const g = new THREE.Group(), piece = new THREE.Group(); g.userData.pick = { type: "object", id };
  piece.position.set(o.x / U, 0, o.y / U); piece.rotation.y = o.kind === "tripwire" ? (o.dir === "v" ? -Math.PI / 2 : 0) : -(o.rot || 0) * Math.PI / 180; g.add(piece);
  if (MUZZLE[o.kind]) { piece.updateMatrixWorld(true); if (lastShot.get(id) === "armed" && o.state === "fired") blast(piece, o.kind); lastShot.set(id, o.state); }
  for (const [geo, m] of kit(modelName(o))) { const mesh = new THREE.Mesh(geo, o.hidden ? ghost3() : m); mesh.castShadow = mesh.receiveShadow = m === solidMat && !o.hidden; piece.add(mesh); }
  if (S.isGM) { const name = sprite(`${o.label || o.kind}: ${o.state}${o.hidden ? " (hidden)" : ""}`, { size: 0.24 }); name.position.set(o.x / U, 1.35, o.y / U); g.add(name); }
  world.add(g);
}

function disposeTree(t) {
  t.traverse((o) => {
    if (!o.geometry?.userData.shared) o.geometry?.dispose?.();
    for (const m of [].concat(o.material || [])) if (!m.userData.shared) { if (m.map && m.map !== glowTex && !m.map.userData.shared) m.map.dispose(); m.userData.anim?.dispose(); m.dispose(); }
    if (o.isInstancedMesh) o.dispose();
    if (o.isSkinnedMesh) o.skeleton.dispose();
  });
}

// The doors, walls and secret doors of one floor, in cells.
function plan(lv) {
  const doors = Object.entries(S.objects).filter(([, o]) => o.kind === "door" && lvOf(o) === lv && Number.isFinite(o.x)).map(([id, o]) => ({
    id, o, kind: doorKind(o), window: !!(o.win || o.doorKind === "window"), seg: doorSeg(o).map((v) => v / U)
  }));
  for (const d of doors) d.draw = brick ? brick.onRow(d.seg, mapSize()) : d.seg;   // where the leaf is drawn
  const cutters = doors.map((d) => d.o), walls = [], gone = [];   // hidden walls block nothing; only the GM sees them
  for (const [id, w] of Object.entries(S.map.walls || {})) if (lvOf(w) === lv) for (const p of wallPieces(w, cutters)) (w.hidden ? gone : walls).push({ id, mat: w.mat, seg: p.map((v) => v / U) });
  for (const d of doors) if (d.kind === "secret" && !isOpenDoor(d.o)) walls.push({ id: null, door: d.id, mat: d.o.mat, seg: d.seg }); // a secret door looks like wall
  return { doors, walls, gone };
}

/* ---------------- the other floors: cheap copies, no lights, no shadows ---------------- */
const masks = new Map(); // floor -> what has been seen there
const allSeen = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); allSeen.needsUpdate = true;
// First person: the floor above seen from underneath. Only its shape is used, so players don't get its picture early;
// where it has no floor (or a cut in its picture) the sky and higher floors show.
function ceiling(into, lv) {
  const c = floorCanvas(lv, Math.min(Q.other, renderer.capabilities.maxTextureSize), false, false, true), g = c.getContext("2d"), { cols, rows } = mapSize();
  g.setTransform(c.width / cols, 0, 0, c.height / rows, 0, 0);
  g.globalCompositeOperation = "source-in"; g.fillStyle = "#4a3c30"; g.fillRect(0, 0, cols, rows);
  g.globalCompositeOperation = "source-atop"; g.fillStyle = "#0006";
  for (let x = 0; x < cols; x++) g.fillRect(x, 0, 0.05, rows);
  for (let y = 0; y < rows; y++) g.fillRect(0, y, cols, 0.05);
  ground(into, new THREE.MeshBasicMaterial({ map: floorTexture(c), alphaTest: 0.5, side: THREE.DoubleSide }), -0.15);   // down onto the wall tops, no slit of sky between
}
function maskFor(lv) {
  const { cols, rows } = mapSize();
  let tex = masks.get(lv);
  if (!tex || tex.image.width !== cols || tex.image.height !== rows) {
    tex?.dispose(); tex = new THREE.DataTexture(new Uint8Array(cols * rows * 4).fill(255), cols, rows, THREE.RGBAFormat);
    tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true; masks.set(lv, tex);
  }
  return tex;
}
function buildOtherFloor(lv, bottom) {
  const above = lv > nowLv(), mask = maskFor(lv), shell = new THREE.Group(), H = WALL_H;
  // floors sit a little further apart than a wall is tall: walls reach across that seam, down from a floor above, up from one below
  const seam = floorGap() - H, wall = (seg) => onSeg(seg, H / 2 + (above ? -seam : seam) / 2, floorGap() - 0.005, THICK);
  shell.position.y = (lv - nowLv()) * floorGap(); others.add(shell);
  const town = !!S.map.showBuildings, faded = (m, solid) => { if (above && !fp && !town && !solid) Object.assign(m, { transparent: true, opacity: 0.2, depthWrite: false }); return dimmed(m, solid || town || (above && fp) ? allSeen : mask); }; // floors overhead are see-through, except under a roof, in first person and Show buildings
  const roofed = ([x1, y1, x2, y2]) => above && Object.values(S.map.shells || {}).some((a) => { const x = (x1 + x2) / 2 * U, y = (y1 + y2) / 2 * U; return !a.open && x >= a.x && x <= a.x + a.w && y >= a.y && y <= a.y + a.h; });
  if (above && fp) ceiling(shell, lv);
  if (!above) ground(shell, moving(dimmed(new THREE.MeshLambertMaterial({ map: floorTexture(floorCanvas(lv, Math.min(Q.other, renderer.capabilities.maxTextureSize), bottom)), alphaTest: bottom ? 0 : 0.5 }), mask), lv));
  if (bottom && !above) slab(shell);
  if (!above) buildVehicles(shell, lv, (look) => dimmed(new THREE.MeshLambertMaterial(look), mask));
  if (!above) buildShips(shell, lv, (look) => dimmed(new THREE.MeshLambertMaterial(look), mask), false);
  const p = plan(lv), rnd = random(lv * 13 + 5), flat = { shadows: false, into: shell };
  for (const solid of [false, true]) {
    const walls = p.walls.filter((w) => roofed(w.seg) === solid), doors = p.doors.filter((d) => roofed(d.seg) === solid), blocks = [];
    if (glb) for (const name of new Set(walls.map((w) => w.mat || BARE_WALL))) instances(boxGeo(1, 1, 1), glb.skin(faded(new THREE.MeshLambertMaterial(), solid), "wall", name), walls.filter((w) => (w.mat || BARE_WALL) === name).map((w) => ({ m: wall(w.seg) })), flat);
    else for (const w of walls) blocks.push({ m: wall(w.seg), c: new THREE.Color(WALL_COL[w.mat] ?? 0x6d6a76).multiplyScalar(0.85 + rnd() * 0.3) });
    for (const d of doors) blocks.push({ m: onSeg(d.seg, above ? -seam / 2 : H + seam / 2 - 0.005, seam, THICK), c: new THREE.Color(0x6d6a76) }); // the seam over or under a doorway
    for (const d of doors) if (d.window) blocks.push({ m: onSeg(d.seg, H * 0.18, H * 0.36, THICK), c: new THREE.Color(0x6d6a76) });
      else if (!isOpenDoor(d.o) && d.kind !== "secret") blocks.push({ m: onSeg(d.seg, H * 0.47, H * 0.94, 0.12), c: new THREE.Color({ iron: 0x4d5964, bars: 0x3a3f48, portcullis: 0x2b2f38, curtain: 0x6e2746 }[doorStyle(d)] ?? WALL_COL[doorStyle(d)] ?? 0x5a3a22) });
    instances(boxGeo(1, 1, 1), faded(new THREE.MeshLambertMaterial({ flatShading: true }), solid), blocks, flat);
  }
  if (above) return;
  root = shell;
  if (occupied().includes(lv)) for (const [id, prp] of Object.entries(S.map.props || {})) if (lvOf(prp) === lv && canExist(prp)) buildProp({ ...prp, id }, id);
  root = world;
  const dims = new Map(); // one dim copy of each material, so identical props can still draw together
  shell.traverse((o) => {
    if (!o.isMesh || !o.material.userData.shared) return;
    const m = o.material; if (!dims.has(m)) dims.set(m, dimmed(new THREE.MeshLambertMaterial({ color: m.color, vertexColors: m.vertexColors, flatShading: true }), mask));
    o.material = dims.get(m); o.castShadow = o.receiveShadow = false;
  });
}

// What blasts have left, on this floor and the ones under it. A fresh one flies; the page loading later sees it landed.
const blasts = new Map(); // debris id -> when this screen first saw it go off
function buildRubble() {
  for (const [id, d] of Object.entries(S.map.debris || {})) {
    if (!d || lvOf(d) > nowLv()) continue;
    if (!blasts.has(id)) {
      const fresh = dbNow() - d.t < 8000;   // the database's clock: PCs may disagree
      blasts.set(id, fresh ? performance.now() : -1e9);
      if (fresh) quakeUntil = performance.now() + QUAKE_MS * (d.fell ? 4 : 1.5);
    }
    const made = buildDebris(d, { bricks: !!brick, gap: floorGap(), material: (color) => lit(new THREE.MeshLambertMaterial({ flatShading: true, ...(color && { color }) })) });
    made.group.position.y = (lvOf(d) - nowLv()) * floorGap(); world.add(made.group);
    const step = () => { if (!made.group.parent?.parent || !made.pose((performance.now() - blasts.get(id)) / 1000)) anims.delete(step); renderer.shadowMap.needsUpdate = true; dirty = true; };
    if (made.pose((performance.now() - blasts.get(id)) / 1000)) anims.add(step);
  }
}

const shellCache = new Map();
let hitMesh = null, hitIds = [], staticSig = "", roofs = [], gridLines = null, gridOn = true;
function signature() {
  const { cols, rows, x, y } = mapSize(), lv = nowLv();
  const props = Object.entries(S.map.props || {}).map(([id, { open, ...rest }]) => [id, rest]); // opening a lid redraws nothing else
  const objects = Object.entries(S.objects).map(([id, o]) => { if (o.kind !== "door" || lvOf(o) !== lv) return [id, o]; const { state, locked, ...rest } = o; return [id, { ...rest, shut: o.doorKind === "secret" || o.win ? state : null }]; });
  const pictures = levels().map((l) => { const p = pictureOf(l); return p && [l, p.url.length, p.url.slice(-32), !!cachedImage(p.url)]; });
  const images = Object.values(S.map.images || {}).map((a) => [a, !!(a?.url && cachedImage(a.url))]);
  const vehicles = Object.values(S.map.vehicles || {}).map((a) => [a, !!vehicleImage(a)]);
  return JSON.stringify([!!fp, occupied(), cols, rows, x, y, lv, level, WALL_H, S.map.floors, S.map.walls, props, S.map.roofs, S.map.shells, S.map.labels, S.map.holes, S.map.anims, S.map.blank, !!S.map.showBuildings, S.map.debris, images, vehicles, pictures, objects]);
}
function buildStatic() {
  const { cols, rows, x: x0, y: y0 } = mapSize(), sig = signature();
  data = plan(nowLv());
  data.lights = mapLights(S.map).filter(here).map((l) => ({ x: l.x / U, z: l.y / U, range: l.radius / U, power: clamp(0.35 + l.intensity * 0.55, 0.4, 1.2), color: l.color, flame: l.flame }));
  if (sig === staticSig) return false;
  staticSig = sig; animated = false;
  for (const { group } of shellCache.values()) group.removeFromParent(); // Keep cached geometry alive across unrelated rebuilds.
  disposeTree(world); world.clear(); disposeTree(others); others.clear(); root = world; lids = [];
  dropVehicleTextures(new Set(Object.values(S.map.vehicles || {}).map(pictureKey)));   // forget deleted ships
  const all = levels(), H = WALL_H;
  buildFloor(all[0] === nowLv());
  buildVehicles(world, nowLv(), (look) => lit(new THREE.MeshLambertMaterial({ color: 0xe8e2d8, ...look })));
  buildShips(world, nowLv(), (look) => lit(new THREE.MeshLambertMaterial({ color: 0xe8e2d8, ...look })), blocksOn());
  for (const lv of all) if (lv !== nowLv()) buildOtherFloor(lv, lv === all[0]);
  buildWalls(H); buildDoors(H);
  buildRubble();
  const elevation = (x, y) => Object.values(S.map.floors || {}).find((a) => here(a) && x >= a.x && x <= a.x + a.w && y >= a.y && y <= a.y + a.h)?.elev / U || 0;
  buildFixtures(elevation);
  for (const [id, p] of Object.entries(S.map.props || {})) if (here(p) && canExist(p)) buildProp({ ...p, id, elevation: elevation(p.x, p.y) }, id);
  for (const [id, p] of Object.entries(S.map.props || {})) if (!here(p) && canExist(p) && ["stairs", "ladder"].includes(p.kind) && Number(p.to) === nowLv() && p.to !== "") buildProp({ ...p, id, lv: nowLv(), to: lvOf(p) }, id);
  buildPropFx(Object.values(S.map.props || {}).filter((p) => here(p) && canExist(p) && Object.values(p.fx || {}).some(Boolean)).map((p) => ({ ...p, elevation: elevation(p.x, p.y) })));
  roofs = [];
  const town = !!S.map.showBuildings; U3.uTown.value = town ? 0.42 : 0;
  for (const a of Object.values(S.map.roofs || {})) {
    if ((!here(a) && !town) || a.open) continue;
    const m = roofMesh(a); m.position.y += (lvOf(a) - nowLv()) * floorGap();
    if (S.isGM && !town) m.material = lit(new THREE.MeshLambertMaterial({ color: m.material.color, transparent: true, opacity: 0.3, depthWrite: false, flatShading: true }));
    else m.castShadow = true;
    if (fp) m.material = lit(new THREE.MeshLambertMaterial({ color: m.material.color, side: THREE.DoubleSide, flatShading: true }));   // seen from inside
    if (brick) {
      const old = m.material;
      m.material = glb.skin(lit(new THREE.MeshLambertMaterial({ color: old.color, transparent: old.transparent, opacity: old.opacity, depthWrite: old.depthWrite })), "roof", a.mat, true);
      const plates = brick.roof([m]);
      m.geometry.dispose(); roofs.push({ a, m: plates }); world.add(plates);
      continue;
    }
    if (glb) { if (m.material.userData.shared) m.material = lit(new THREE.MeshLambertMaterial({ color: m.material.color, flatShading: true })); glb.roof(m.material, a.mat); }
    roofs.push({ a, m }); world.add(m);
  }
  const shells = new Set();
  for (const [id, a] of Object.entries(S.map.shells || {})) {
    shells.add(id);
    const map = { ...S.map, objects: S.objects }, flat = a.style === "keep", loops = flat ? shellLoops(map, a) : null, { lv0, floors } = shellLevels(map, a);
    const parts = !flat ? (() => { const { mask, cols, rows } = shellMask(map, a), cut = splitRects(mask); return cut.length ? cut : [{ x: 0, y: 0, w: cols, h: rows }]; })() : null;   // a pitched roof is built from rectangles: the main block and its wings
    const sig = JSON.stringify([a, loops, parts, floors, floorGap(), S.isGM]);
    let cached = shellCache.get(id);
    if (cached?.sig !== sig) {
      if (cached) disposeTree(cached.group);
      const group = buildRoof(THREE, { ...a, parts: parts || [], loops: loops || [], floors }, { deep: floorGap() });
      if (!flat) group.position.set(a.x / U, 0, a.y / U);
      const tops = [], strips = [], stacks = [];   // roofs, their shingle strips and chimneys, for the brick look
      group.traverse(o => {
        if (!o.material) return;
        const old = o.material;
        o.material = lit(new THREE.MeshLambertMaterial({ color: old.color, side: old.side, flatShading: true, emissive: old.emissive }));   // solid for everyone: the GM lifts the roof with Open top
        if (glb && old.userData.skin) glb.skin(o.material, ...old.userData.skin, true);
        if (brick && old.userData.skin?.[0] === "roof") tops.push(o);
        if (brick && o.name === "batten") strips.push(o);
        if (brick && o.name === "chimney") stacks.push(o);
        old.dispose(); o.castShadow = o.receiveShadow = true;
      });
      if (tops.length) {
        group.updateMatrixWorld(true);
        const plates = brick.roof(tops);
        plates.position.copy(group.position).negate();   // built in table coordinates, then hung on the building
        for (const o of stacks) plates.add(brick.chimney(o));
        for (const o of [...tops, ...strips, ...stacks]) o.removeFromParent();   // geometry is shared with the walls
        group.add(plates);
      }
      cached = { sig, group }; shellCache.set(id, cached);
    }
    cached.group.position.y = (lv0 - nowLv()) * floorGap(); world.add(cached.group);
  }
  for (const [id, cached] of shellCache) if (!shells.has(id)) { disposeTree(cached.group); shellCache.delete(id); }
  for (const [id, o] of Object.entries(S.objects)) if (here(o) && canExist(o) && o.kind !== "door") trap(id, o);
  for (const a of Object.values(S.map.labels || {})) if (here(a) && seenByRules(a)) { const s = sprite(a.text || "", { color: a.color && a.color !== "#3d2632" ? a.color : "#e6ebf1", size: 0.45 * (a.size || 1) }); s.position.set(a.x / U, H + 0.3, a.y / U); world.add(s); }
  // invisible boxes that make walls, doors and traps easy to click
  const hits = []; hitIds = [];
  const hit = (type, id, m) => { hits.push({ m }); hitIds.push({ type, id }); };
  if (S.isGM) {
    instances(boxGeo(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0x9a90b0, transparent: true, opacity: 0.18, depthWrite: false }), data.gone.map((w) => ({ m: onSeg(w.seg, H / 2, H, THICK) })), { shadows: false });
    for (const w of data.gone) hit("wall", w.id, onSeg(w.seg, H / 2, H, 0.3));
  }
  for (const w of data.walls) hit(w.door ? "object" : "wall", w.door || w.id, onSeg(w.seg, H / 2, H, 0.3));
  for (const d of data.doors) if (canExist(d.o) && d.kind !== "secret") hit("object", d.id, onSeg(d.seg, H / 2 + 0.05, H + 0.1, 0.5, 0.98));
  for (const [id, o] of Object.entries(S.objects)) if (here(o) && canExist(o) && o.kind !== "door") {   // small pieces get a roomier click box
    const n = o.kind === "tripwire" ? o.len || 3 : 1, v = o.dir === "v", wide = o.kind === "switch" || o.kind === "button" || o.kind === "tripwire" ? 0.5 : 0.85, tall = o.kind === "plate" || o.kind === "tripwire" ? 0.3 : 0.75;
    hit("object", id, matrix(o.x / U + (v ? 0 : (n - 1) / 2), tall / 2, o.y / U + (v ? (n - 1) / 2 : 0), 0, n > 1 && !v ? n : wide, tall, n > 1 && v ? n : wide));
  }
  hitMesh = instances(boxGeo(1, 1, 1), new THREE.MeshBasicMaterial(), hits, { shadows: false });
  if (hitMesh) hitMesh.visible = false;
  const pts = []; for (let c = x0; c <= x0 + cols; c++) pts.push(c, 0, y0, c, 0, y0 + rows); for (let r = y0; r <= y0 + rows; r++) pts.push(x0, 0, r, x0 + cols, 0, r);
  gridLines = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(pts, 3)), new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: S.map.blank ? 0.6 : 0.28 }));
  gridLines.position.y = 0.032; gridLines.visible = gridOn; world.add(gridLines);
  const size = Math.hypot(cols, rows) / 2, cx = x0 + cols / 2, cz = y0 + rows / 2;
  sun.target.position.set(cx, 0, cz); sun.position.set(cx - size * 0.7, size * 1.1, cz + size * 0.5); sun.castShadow = Q.shadow > 0;
  if (sun.castShadow) { sun.shadow.mapSize.set(Q.shadow, Q.shadow); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; Object.assign(sun.shadow.camera, { left: -size - 2, right: size + 2, top: size + 2, bottom: -size - 2, near: 0.5, far: size * 4 }); sun.shadow.camera.updateProjectionMatrix(); }
  U3.uSize.value.set(cols, rows); U3.uOrigin.value.set(x0, y0); renderer.shadowMap.needsUpdate = true;
  return true;
}

/* ---------------- light and fog textures ---------------- */
const lightCanvas = document.createElement("canvas"), polys = new Map();
let lightSig = "", wallKeyNow = "";
function bakeLights() {
  const { cols, rows, x: x0, y: y0 } = mapSize();
  const closed = data.doors.filter((d) => !d.window && !doorOpen(d.id) && !seeThrough(d)).map((d) => d.seg);
  const walls = data.walls.filter((w) => !w.door).map((w) => w.seg).concat(closed);
  const lights = data.lights;
  const wallKey = JSON.stringify(walls), sig = wallKey + JSON.stringify(lights) + [cols, rows, x0, y0] + level;
  if (sig === lightSig && U3.uLM.value) return;
  lightSig = sig;
  if (wallKeyNow !== wallKey || polys.size > 600) { polys.clear(); wallKeyNow = wallKey; }
  const ppc = Math.min(Q.ppc, Math.min(Q.light, renderer.capabilities.maxTextureSize) / Math.max(cols, rows)), w = Math.max(1, Math.round(cols * ppc)), h = Math.max(1, Math.round(rows * ppc));
  if (lightCanvas.width !== w || lightCanvas.height !== h || !U3.uLM.value) {
    lightCanvas.width = w; lightCanvas.height = h; U3.uLM.value?.dispose(); U3.uLM.value = new THREE.CanvasTexture(lightCanvas);
    Object.assign(U3.uLM.value, { flipY: false, colorSpace: THREE.SRGBColorSpace, generateMipmaps: false, minFilter: THREE.LinearFilter });
  }
  const g = lightCanvas.getContext("2d");
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "source-over"; g.fillStyle = "#000"; g.fillRect(0, 0, w, h);
  g.setTransform(w / cols, 0, 0, h / rows, -x0 * w / cols, -y0 * h / rows); g.globalCompositeOperation = "lighter";
  for (const l of lights) {
    const r = l.range * 1.25, k = `${l.x.toFixed(2)},${l.z.toFixed(2)},${r}`;
    let poly = polys.get(k); if (!poly) polys.set(k, poly = visibility(l.x, l.z, r, walls));
    g.save(); g.beginPath(); poly.forEach(([x, z], i) => g[i ? "lineTo" : "moveTo"](x, z)); g.closePath(); g.clip();
    const hex = "#" + fire(l.color).getHexString(), grad = g.createRadialGradient(l.x, l.z, 0, l.x, l.z, r), a = (v) => hex + Math.round(clamp(v * l.power, 0, 1) * 255).toString(16).padStart(2, "0");
    grad.addColorStop(0, a(0.8)); grad.addColorStop(0.45, a(0.34)); grad.addColorStop(1, a(0));
    g.fillStyle = grad; g.fillRect(l.x - r, l.z - r, r * 2, r * 2); g.restore();
  }
  U3.uLM.value.needsUpdate = true; dirty = true;
}
function paintMask(tex, value) { // value(x, y) -> 0..255 for each cell
  const { cols, rows, x: x0, y: y0 } = mapSize(), px = tex.image.data;
  let changed = false;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const v = value(x0 + x, y0 + y), i = (y * cols + x) * 4;
    if (px[i] !== v) { px[i] = px[i + 1] = px[i + 2] = v; changed = true; }
  }
  if (changed || !tex.version) { tex.needsUpdate = true; dirty = true; }
}
const REMEMBERED = 165; // of 255: seen before, not in sight now
let fogTarget = null, fogLevel = null;
function easeFog(dt) { // move each cell toward its target; full fade takes under a second
  if (!fogTarget || !U3.uFog.value) return false;
  const px = U3.uFog.value.image.data, step = Math.max(1, Math.round(dt * 320));
  let changed = false;
  for (let i = 0; i < fogTarget.length; i++) {
    const at = px[i * 4], gap = fogTarget[i] - at;
    if (!gap) continue;
    px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = at + Math.sign(gap) * Math.min(step, Math.abs(gap)); changed = true;
  }
  if (changed) U3.uFog.value.needsUpdate = true;
  return changed;
}
// Fog of war, one texel per cell (smoothed by the GPU). Players: unseen is black, remembered is dim, in sight is clear.
function updateFog() {
  const { cols, rows, x: x0, y: y0 } = mapSize();
  if (!U3.uFog.value || U3.uFog.value.image.width !== cols || U3.uFog.value.image.height !== rows) {
    U3.uFog.value?.dispose(); U3.uFog.value = new THREE.DataTexture(new Uint8Array(cols * rows * 4).fill(255), cols, rows, THREE.RGBAFormat);
    U3.uFog.value.magFilter = U3.uFog.value.minFilter = THREE.LinearFilter;
  }
  const memory = !S.isGM && S.map.exploredEnabled !== false;
  const coveredOn = (lv) => { const shut = Object.values(S.map.fog || {}).filter((f) => lvOf(f) === lv && !f.open); return (x, y) => { const cx = x * U + U / 2, cy = y * U + U / 2; return shut.some((f) => cx >= f.x && cx <= f.x + f.w && cy >= f.y && cy <= f.y + f.h); }; };
  const covered = coveredOn(nowLv());
  const fresh = !fogTarget || fogTarget.length !== cols * rows || fogLevel !== nowLv(); // a new floor appears at once
  if (fresh) { fogTarget = new Uint8Array(cols * rows); fogLevel = nowLv(); }
  const value = (x, y) => {
    const cell = `${x},${y}`, hidden = covered(x, y);
    if (S.isGM) return hidden ? 140 : 255;
    if (S.currentVisible?.has(cell) || !(memory || hidden)) return 255;
    return memory && S.exploredCells?.has(cell) ? REMEMBERED : 0;
  };
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) fogTarget[y * cols + x] = value(x0 + x, y0 + y);
  if (fresh) paintMask(U3.uFog.value, value);
  for (const lv of levels()) if (lv !== nowLv()) {
    const shut = coveredOn(lv), seen = S.exploredByLevel?.[lv];
    paintMask(maskFor(lv), (x, y) => (S.isGM ? 255 : memory ? (seen?.has(`${x},${y}`) ? 255 : 0) : shut(x, y) ? 0 : 255));
  }
  if (!S.isGM) cullProps(value);
}

// Players: a prop is drawn only near a party token and where it can be made out. Shown and hidden without rebuilding.
function cullProps(value) {
  const near = party(); let changed = false;
  for (const g of [...world.children, ...others.children.flatMap((shell) => shell.children)]) {
    const p = g.userData.prop; if (!p) continue;
    const lv = lvOf(p), seen = lv === nowLv() ? (x, y) => value(x, y) > 0 : () => true;   // the floor's mask hides the rest
    const show = propInSight(p, Math.max(...(PROP_CATALOG[p.kind]?.size || [1])), near.filter((t) => lvOf(t) === lv), seen);
    if (g.visible !== show) { g.visible = show; changed = true; }
  }
  if (changed) batchStale = true;
}

/* ---------------- tokens ---------------- */
const tokens = new Map(); // id -> { group, card, sig, drag, base }
const RINGS = ["#a94c3d", "#466c83", "#66774b", "#7a5a8a"];
function tokenArt(t, id, i, entry) {
  const ring = t.color || (t.hp != null && !t.pc ? "#7a2a22" : RINGS[i % RINGS.length]);
  const draw = (g, size, img) => {
    g.clearRect(0, 0, size, size); g.save(); g.beginPath(); g.arc(size / 2, size / 2, size / 2 - 4, 0, 7); g.fillStyle = "#17130f"; g.fill(); g.clip();
    if (img) { const k = Math.max(size / img.naturalWidth, size / img.naturalHeight), iw = img.naturalWidth * k, ih = img.naturalHeight * k; g.drawImage(img, (size - iw) / 2, (size - ih) / 2, iw, ih); }
    else { g.fillStyle = ring; g.fillRect(0, 0, size, size); g.fillStyle = "#f0e2c0"; g.font = `700 ${size * 0.42}px system-ui`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText((t.label || id).slice(0, 2), size / 2, size / 2); }
    g.restore(); g.lineWidth = 7; g.strokeStyle = ring; g.stroke(); g.lineWidth = 2; g.strokeStyle = "#e8cf8a"; g.stroke();
  };
  const art = canvasTexture(192, 192, (g, size) => draw(g, size));
  if (t.img) {
    const img = new Image(); img.crossOrigin = "anonymous";
    img.onload = () => { if (tokens.get(id) !== entry) return; draw(art.image.getContext("2d"), art.image.width, img); art.needsUpdate = true; dirty = true; };
    img.src = t.img;
  }
  return { ring, art };
}
function hpOf(id, t) { const s = S.pcLive?.[S.tokPc?.[id]]; return s?.hp_max ? { hp: s.hp_current ?? s.hp_max, max: s.hp_max } : t.hp != null && S.isGM ? { hp: t.hp, max: t.max || t.hp } : null; }
// An active ability's energy around a token: a pool of light, a dark band, a coloured rim and wisps that orbit and bob.
function auraRing(color, faint) {
  const ring = new THREE.Group(), glow = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: faint ? opacity * 0.4 : opacity, depthWrite: false });
  const band = (r, tube, color, opacity) => { const m = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 6, 32).rotateX(Math.PI / 2), glow(color, opacity)); m.position.y = 0.07; ring.add(m); };
  band(0.5, 0.05, 0x07090c, 0.85); band(0.5, 0.018, color, 0.95); band(0.58, 0.008, color, 0.7);
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2, wisp = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.2 + (i % 3) * 0.08, 5), glow(i % 3 ? color : 0xffffff, 0.75));
    wisp.position.set(Math.cos(a) * 0.5, 0.18 + (i % 3) * 0.04, Math.sin(a) * 0.5); ring.add(wisp);
  }
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: faint ? 0.35 : 0.9, depthWrite: false, blending: THREE.AdditiveBlending,
    map: canvasTexture(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 4, 32, 32, 32); g.addColorStop(0, color); g.addColorStop(0.45, color + "99"); g.addColorStop(1, color + "00"); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }) }));
  pool.position.y = 0.05; ring.add(pool);   // added after the wisps, which are found by their place in the group
  ring.traverse((o) => { o.raycast = () => {}; });
  return ring;
}
// Roots creeping round a token's base, with a few thorns and leaves.
function rootRing(faint) {
  const ring = new THREE.Group(), rnd = random(23);
  const paint = (color) => new THREE.MeshLambertMaterial({ color, flatShading: true, transparent: faint, opacity: faint ? 0.4 : 1 });
  const wood = [paint(0x6a4628), paint(0x4a2f18)], leaf = paint(0x6a9a3a);
  for (let i = 0; i < 9; i++) {
    const from = i / 9 * Math.PI * 2, points = [0, 1, 2, 3, 4].map((k) => { const a = from + k * 0.3, r = 0.46 + (rnd() - 0.5) * 0.1 + (k === 4 ? 0.1 : 0); return new THREE.Vector3(Math.cos(a) * r, k === 0 || k === 4 ? 0.02 : 0.05 + rnd() * 0.06, Math.sin(a) * r); });
    ring.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 12, 0.016 + rnd() * 0.012, 5), wood[i % 2]));
    const thorn = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.13, 4), wood[(i + 1) % 2]); thorn.position.copy(points[2]).y += 0.06; thorn.rotation.set(rnd() - 0.5, 0, rnd() - 0.5); ring.add(thorn);
    if (i % 3 === 0) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 4).scale(1, 0.25, 0.6), leaf); l.position.copy(points[3]).y += 0.05; l.rotation.y = from; ring.add(l); }
  }
  ring.traverse((o) => { o.raycast = () => {}; });
  return ring;
}
// A white tornado round a figure's legs: arcs widening from the ground to the waist. The table spins whatever it keeps as a token's aura.
function windRing(faint) {
  const ring = new THREE.Group(), rnd = random(31);
  for (let i = 0; i < 20; i++) {
    const up = i / 19, gust = new THREE.Mesh(new THREE.TorusGeometry(0.14 + up * 0.28 + rnd() * 0.04, 0.008 + rnd() * 0.016, 4, 20, 2.5 + rnd() * 2).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: i % 3 ? 0xeefaff : 0xa8dcff, transparent: true, opacity: (faint ? 0.35 : 1) * (0.5 + rnd() * 0.4), depthWrite: false }));
    gust.position.y = 0.09 + up * 0.46; gust.rotation.y = i * 2.4; ring.add(gust);
  }
  ring.traverse((o) => { o.raycast = () => {}; });
  return ring;
}
// Black flames rimmed in green round a figure's feet. The table flickers an aura's children from the fourth on.
function flameRing(faint) {
  const ring = new THREE.Group(), rnd = random(53);
  const paint = (color, opacity, side) => new THREE.MeshBasicMaterial({ color, side, transparent: true, opacity: faint ? opacity * 0.4 : opacity });
  const dark = paint(0x050806, 0.96, THREE.FrontSide), rim = paint(0x3dff7a, 0.9, THREE.BackSide);
  for (let i = 0; i < 22; i++) {
    const a = i * 2.4, r = i % 2 ? 0.26 : 0.43, tall = (i % 2 ? 0.4 : 0.22) + rnd() * 0.18, wide = 0.06 + rnd() * 0.03;
    const tongue = (w, h) => new THREE.LatheGeometry([[0, 0], [1, 0.18], [0.75, 0.38], [0.3, 0.62], [0.34, 0.76], [0, 1]].map(([x, y]) => new THREE.Vector2(x * w, y * h)), 6);
    const flame = new THREE.Mesh(tongue(wide, tall), dark);
    flame.add(new THREE.Mesh(tongue(wide + 0.014, tall + 0.035), rim));
    flame.rotation.set((rnd() - 0.5) * 0.7, 0, (rnd() - 0.5) * 0.7);
    flame.position.set(Math.cos(a) * r, 0.08, Math.sin(a) * r); ring.add(flame);
  }
  ring.traverse((o) => { o.raycast = () => {}; });
  return ring;
}
// Zersayth in bricks, as big as the modelled dragon: the wings cover nine token widths.
function brickDragon(ghost) {
  const made = brickCreature(THREE, cleanCreature({ ...MONSTERS["Illithid dragon"], creature: "monster", size: 1 }), ghost);
  const box = new THREE.Box3().setFromObject(made.group), grow = 9 / (box.max.x - box.min.x), at = new THREE.Vector3();
  made.group.scale.setScalar(grow);
  made.group.updateMatrixWorld(true);
  // wings and tail spread over other tokens, so clicks go through everything outside its own base
  made.group.traverse((o) => { if (o.isMesh && Math.hypot(...box.setFromObject(o).getCenter(at).toArray().filter((_, axis) => axis !== 1)) > 1) o.raycast = () => {}; });
  bake(made.group, ghost);
  return { ...made, height: made.height * grow };
}
function buildToken(id, t, i) {
  const entry = { group: new THREE.Group(), picture: null, disc: null, tags: [], drag: null, base: 0 };
  tokens.set(id, entry);
  const g = entry.group, { ring, art } = tokenArt(t, id, i, entry), faint = t.hidden || !here(t), ghost = faint ? { transparent: true, opacity: 0.45 } : {};
  g.userData.pick = { type: "token", id };
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.4, 0.09, 20), new THREE.MeshLambertMaterial({ color: ring, emissive: ring, emissiveIntensity: 0.25, flatShading: true, ...ghost })); base.position.y = 0.045; base.castShadow = !faint;
  entry.disc = new THREE.Mesh(new THREE.CircleGeometry(0.34, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: art, transparent: true, ...ghost })); entry.disc.position.y = 0.095; entry.disc.rotation.y = -(t.rot || 0) * Math.PI / 180;
  // Sprites face the camera. On this floor they draw over the scene, so a wall never slices a picture; on other floors they stay hidden behind floors.
  const flat = (map, w, h) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, opacity: faint ? 0.45 : 1, depthTest: !!fp || !here(t), depthWrite: false, fog: false })); s.scale.set(w, h, 1); s.renderOrder = 11; g.add(s); return s; };
  entry.picture = flat(art, 0.82, 0.82);
  g.add(base, entry.disc);
  if (t.ring > 0) { // an aura reaching t.ring feet out from the token's space; it moves with the token
    const size = Number(t.size) || 1, r = (t.ring / 5 + size / 2) / size, look = { color: 0x8fd0ff, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...(faint ? { visible: S.isGM } : {}) };
    const fill = new THREE.Mesh(new THREE.CircleGeometry(r, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ ...look, opacity: 0.16 }));
    const edge = new THREE.Mesh(new THREE.RingGeometry(r - 0.05, r, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ ...look, opacity: 0.85 }));
    for (const m of [fill, edge]) { m.position.y = 0.07 / size; m.raycast = () => {}; g.add(m); } // clicks go through to what is under it
  }
  const aura = S.glow?.[S.tokPc?.[id]], { roots, wind, flames, ...changed } = S.look?.[S.tokPc?.[id]] || {};
  if (roots) { const r = rootRing(faint); if (changed.barkSkin) r.scale.setScalar(1.8); g.add(r); }
  else if (wind) g.add(entry.aura = windRing(faint));
  else if (flames) g.add(entry.aura = flameRing(faint));
  else if (aura) g.add(entry.aura = auraRing(aura, faint));
  let held; if (t.held) try { held = cleanItem(t.held); } catch (err) { console.warn("held item", id, err.message); }
  if (t.model === "illithid_dragon") {
    const { group, height, pose, hover } = brick ? brickDragon(ghost) : makeDragon(ghost);
    Object.assign(entry, { mini: group, miniHeight: height, pose, hover }); group.position.y = 0.09; g.add(group);
  } else if (brickHero && t.mini && !t.mini.creature) try {
    const { group, height, pose, hover } = brickHero(t.mini, { ...changed, held }, ghost);
    bake(group, ghost);
    Object.assign(entry, { mini: group, miniHeight: height, pose, hover }); group.position.y = 0.09; g.add(group);
  } catch (err) { console.warn("token mini", id, err.message); }
  else if (brick && t.mini?.creature) try { // monsters are translated into bricks
    const { group, height, pose, hover } = (brickMonster ? brickMonster({ ...cleanHero(t.mini), held }, ghost) : brickCreature(THREE, cleanHero(t.mini), ghost));
    bake(group, ghost);
    Object.assign(entry, { mini: group, miniHeight: height, pose, hover }); group.position.y = 0.09; g.add(group);
  } catch (err) { console.warn("token mini", id, err.message); }
  else if (t.mini) try { // an optional Blockfolk figure stands on the base instead of the floating picture
    const body = { vertexColors: true, side: THREE.DoubleSide, ...ghost };
    const looks = [new THREE.MeshLambertMaterial({ ...body, flatShading: true }), new THREE.MeshBasicMaterial({ vertexColors: true, ...ghost })];
    const { group, height, pose, hover } = makeMini({ ...cleanHero(t.mini), ...changed, ...(held && { held }) }, looks);
    Object.assign(entry, { mini: group, miniHeight: height, pose, hover }); group.position.y = 0.09; g.add(group);
  } catch (err) { console.warn("token mini", id, err.message); } // a bad code keeps the picture
  const grow = Math.max(1, 1 / (Number(t.size) || 1)); // a small token keeps a readable name and HP bar
  const tag = (s, lift) => { s.scale.multiplyScalar(grow); s.userData.lift = lift * grow; s.raycast = () => {}; entry.tags.push(s); };
  const hp = hpOf(id, t);
  if (hp) {
    const part = clamp(hp.hp / (hp.max || 1), 0, 1);
    tag(flat(canvasTexture(128, 28, (c) => { c.fillStyle = "#000c"; c.fillRect(0, 0, 128, 28); c.fillStyle = part <= 0.25 ? "#c02a22" : part <= 0.5 ? "#c8780a" : "#2a9440"; c.fillRect(2, 2, 124 * part, 24); c.fillStyle = "#fff"; c.font = "700 20px system-ui"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(`${hp.hp}/${hp.max}`, 64, 15); }), 0.62, 0.136), 0.02);
  }
  const words = [t.label || "", ...conditionsOf(t).map((c) => CONDITIONS[c]?.[0]).filter(Boolean)].filter(Boolean).join(" · ");
  if (words) { const label = sprite(words, { size: 0.22 }); label.material.depthTest = !!fp || !here(t); label.renderOrder = 12; g.add(label); tag(label, hp ? 0.18 : 0.02); }
  g.scale.setScalar(Number(t.size) || 1);
  g.position.set(t.x / U, 0, t.y / U);
  placeToken(entry);
  tokenRoot.add(g);
  return entry;
}
// Tilted: the picture floats where the character stands, above the base. Top-down: the picture is on the base.
function placeToken(e) {
  e.picture.visible = !topDown && !e.mini; e.disc.visible = topDown; if (e.mini) e.mini.visible = !topDown;
  e.picture.center.set(0.5, 0); e.picture.position.y = 0.28;
  const top = topDown ? 0.4 : e.mini ? e.miniHeight - 0.19 : e.picture.scale.y; // name and HP sit above whichever is showing
  for (const s of e.tags) { s.position.y = topDown ? 0.12 : 0.28; s.center.set(0.5, -(top + s.userData.lift) / s.scale.y); }
}
let walkingId = null;
const followed = new THREE.Vector3(NaN, 0, 0); // where the walker was when the view last centred on it
function syncTokens() {
  const seen = new Set();
  Object.entries(S.tokens).forEach(([id, t], i) => {
    if (!Number.isFinite(t.x)) return;
    const own = id === walkingId;
    if (!here(t) && !S.isGM) return; // other floors: only the GM sees who is there
    if (!S.isGM && !own && (!seenByRules(t) || (S.map.exploredEnabled !== false && !isCurrentlyVisible(t.x, t.y)))) return;
    seen.add(id);
    const sig = JSON.stringify([t.img, t.label, t.color, t.hidden, t.size, here(t), conditionsOf(t), S.turn === id, hpOf(id, t), t.pc, !!fp, t.mini, t.held, t.model, t.rot, t.ring, S.glow?.[S.tokPc?.[id]], S.look?.[S.tokPc?.[id]]]);
    let e = tokens.get(id);
    if (!e || e.sig !== sig) { const old = e?.group.position.clone(); if (e) { tokenRoot.remove(e.group); disposeTree(e.group); } e = buildToken(id, t, i); e.sig = sig; if (old) e.group.position.copy(old); dirty = true; }
    const base = (lvOf(t) - nowLv()) * floorGap();
    if (e.base !== base) { e.base = base; e.group.position.set(t.x / U, base, t.y / U); dirty = true; }
    e.group.position.y = base;
    flinch(id, t);
  });
  for (const [id, e] of tokens) if (!seen.has(id)) { tokenRoot.remove(e.group); disposeTree(e.group); tokens.delete(id); health.delete(id); dirty = true; }
  for (const { a, m } of roofs) { const inside = Object.values(S.tokens).some((t) => isPcToken(t) && !t.hidden && lvOf(t) === lvOf(a) && t.x >= a.x && t.x <= a.x + a.w && t.y >= a.y && t.y <= a.y + a.h); const show = !!fp || !inside; if (m.visible !== show) { m.visible = show; dirty = true; renderer.shadowMap.needsUpdate = true; } }
}

/* ---------------- minis move, and attacks flash ---------------- */
const ACTS = { attack: 770, wave: 2200, cheer: 2000, dance: 3200, hurt: 500, cry: 3000, fart: 1400, bow: 1600, point: 1800, yes: 1400, no: 1400, laugh: 2200, shrug: 1600, facepalm: 2200, jump: 900, flex: 2200, mind_blast: 2400 }; // ms
const health = new Map(); // token id -> what its HP was, to flinch when it drops
function flinch(id, t) {
  const sheet = S.pcLive?.[S.tokPc?.[id]], from = sheet?.hp_max ? "sheet" : "token", hp = sheet?.hp_max ? Number(sheet.hp_current ?? sheet.hp_max) + Number(sheet.temp_hp || 0) : t.hp;
  const was = health.get(id); health.set(id, { from, hp });
  if (was?.from === from && hp < was.hp) playAct(id, { act: "hurt" });
}
const motion = new Map(); // token id -> { heading, until, act, since }; kept across rebuilds
// Walking wins over anything else; otherwise the figure stands still, facing the way it last walked.
function moveMini(id, e, t, now) {
  const m = motion.get(id) || {}, walking = now < m.until;
  if (m.act && (walking || now - m.since >= ACTS[m.act])) m.act = null;
  const record = S.acts?.[id], rest = restOf(record, t);
  if (!rest && RESTS.includes(record?.act)) { delete S.acts[id]; if (S.isGM) put(`acts/${id}`, null); } // moved off: up for good
  const c = conditionPose(conditionsOf(t)), acting = !c?.hold && (walking || m.act), held = !!c && !acting; // a condition's pose
  const name = held ? c.pose : walking ? "walk" : m.act || rest, loops = held && !c.still && Q.flicker && !calm.matches, turn = !walking && t.face != null ? Math.PI / 2 - t.face * Math.PI / 180 : m.heading || 0;
  if (!loops && (held || !name || name === rest) && e.posed === name && e.mini.rotation.y === turn) return false; // still, or resting
  e.frozen = held && !name; // turned to stone, or paralyzed
  e.mini.rotation.y = turn; e.posed = name; e.pose(name, held ? (loops ? now / 1000 : 0.8) : walking ? now / 1000 : (now - (m.since || 0)) / 1000);
  if (e.zzz) { e.group.remove(e.zzz); e.zzz.material.map.dispose(); e.zzz.material.dispose(); e.zzz = null; }
  if (name === "sleep" && !held) { e.zzz = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTexture(128, 128, emoji("💤")), transparent: true, depthWrite: false, fog: false })); e.zzz.position.set(0.2, 0.7, 0); e.zzz.scale.setScalar(0.4); e.zzz.raycast = () => {}; e.group.add(e.zzz); }
  return true;
}
// A one-off on a token this screen can see: an animation for its mini and/or a light effect where it stands.
export function playAct(id, { act, fx, say } = {}) {
  if (!isOpen() || !tokens.has(id)) return;
  if (SAYS.includes(say)) bubble(id, say);
  if (act === "stand" || RESTS.includes(act)) motion.set(id, { ...motion.get(id), act: null }); // moveMini shows the rest itself
  if (Object.hasOwn(ACTS, act)) motion.set(id, { ...motion.get(id), act, since: performance.now() });
  const flashes = fx === "slash" || fx === "magic";
  if (act === "cry") tears(id);
  if (act === "mind_blast") setTimeout(() => { // goes off as the tentacles flare
    const e = tokens.get(id); if (!e) return;
    const burst = mindBlast(fxRoot, e.group.position, e.group.scale.x, calm.matches), step = () => { if (!burst()) anims.delete(step); dirty = true; };
    anims.add(step); quakeUntil = performance.now() + QUAKE_MS * 3; dirty = true; // a longer, harder shake than a hit
  }, 700);
  if (act === "fart") setTimeout(() => stink(id), 400);
  if (flashes || act === "attack") setTimeout(() => { // lands with the swing
    const e = tokens.get(id); if (!e) return;
    if (flashes) flash(e.group.position, fx);
    quakeUntil = performance.now() + QUAKE_MS; dirty = true;
  }, act === "attack" ? 420 : 0);
  dirty = true;
}
// A trap's shot: a ball flies (or rolls) from the trap to where it lands, then bursts.
export function playShot({ kind, x, y, to, lv }) {
  if (!isOpen() || lv !== nowLv()) return;
  const arc = kind === "catapult" ? 2.2 : 0, h = kind === "stone" ? 0.35 : 0.6, from = { x: x / U, z: y / U }, end = { x: to.x / U, z: to.y / U };
  const color = { fire_cannon: "#2a2a2e", ballista: "#c9a46a", stone: "#8a8a86" }[kind] || "#7a6a55";
  showFx((g) => { g.fillStyle = color; g.beginPath(); g.arc(64, 64, 40, 0, 7); g.fill(); }, 700, (k, s, material) => {
    s.position.set(from.x + (end.x - from.x) * k, h + arc * Math.sin(Math.PI * k), from.z + (end.z - from.z) * k); s.scale.setScalar(kind === "stone" ? 1 : 0.45); material.opacity = 1; dirty = true;
  });
  setTimeout(() => {
    showFx((g) => glowSpot(g, 64, 64, 62, "rgba(255,225,150,0.95)", "rgba(255,110,30,0.5)"), 500, (k, s, material) => { s.position.set(end.x, 0.6, end.z); s.scale.setScalar(1 + k * (kind === "ballista" ? 0.8 : 2.6)); material.opacity = 1 - k; dirty = true; });
    quakeUntil = performance.now() + QUAKE_MS; dirty = true;
  }, 700);
}
const QUAKE_MS = 260, calm = matchMedia("(prefers-reduced-motion: reduce)"); // no shake for people who turn motion off
let quakeUntil = 0;
// A short-lived picture in the scene; `frame` moves it as k runs from 0 to 1.
function showFx(draw, ms, frame, blending = THREE.NormalBlending) {
  const map = canvasTexture(128, 128, draw);
  const material = new THREE.SpriteMaterial({ map, transparent: true, opacity: 0, depthTest: false, depthWrite: false, blending, fog: false }), s = new THREE.Sprite(material);
  s.renderOrder = 13; s.raycast = () => {}; fxRoot.add(s);
  const t0 = performance.now(), step = () => {
    const k = (performance.now() - t0) / ms;
    if (k >= 1) { fxRoot.remove(s); material.dispose(); map.dispose(); anims.delete(step); dirty = true; return; }
    frame(k, s, material);
  };
  step(); anims.add(step);
}
const glowSpot = (g, x, y, r, inner, mid) => { const c = g.createRadialGradient(x, y, 0, x, y, r); c.addColorStop(0, inner); c.addColorStop(0.5, mid); c.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = c; g.fillRect(x - r, y - r, r * 2, r * 2); };
function flash(at, kind) {
  const slash = kind === "slash", { x, y, z } = at;
  showFx((g) => {
    if (slash) { g.shadowColor = "#bfe0ff"; g.shadowBlur = 10; g.fillStyle = "#f4f9ff"; g.beginPath(); g.arc(64, 70, 54, Math.PI * 1.08, Math.PI * 1.92); g.arc(64, 90, 56, Math.PI * 1.82, Math.PI * 1.18, true); g.fill(); return; }
    glowSpot(g, 64, 64, 62, "rgba(230,215,255,0.9)", "rgba(140,100,255,0.35)");
    g.fillStyle = "#fff"; for (let i = 0; i < 9; i++) { const a = i * 2.4, d = 22 + (i % 3) * 13; g.beginPath(); g.arc(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 2.5, 0, 7); g.fill(); }
  }, slash ? 350 : 600, (k, s, material) => {
    s.position.set(x, y + 0.75, z); material.opacity = (slash ? 0.55 : 0.75) * Math.sin(Math.PI * (0.15 + 0.85 * k));
    if (slash) { material.rotation = 1.1 - 2.2 * k; s.scale.setScalar(1.25); } else s.scale.setScalar(0.7 + k);
  }, THREE.AdditiveBlending);
}
const emoji = (text) => (g) => { g.font = "84px system-ui, 'Segoe UI Emoji'"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, 64, 70); };
// A speech bubble that pops up over any token and fades.
function bubble(id, text) {
  showFx((g) => { g.fillStyle = "#fffaf0"; g.beginPath(); g.arc(64, 60, 54, 0, 7); g.moveTo(46, 108); g.lineTo(64, 127); g.lineTo(78, 108); g.fill(); g.save(); g.translate(13, 8); g.scale(0.8, 0.8); emoji(text)(g); g.restore(); }, 2600, (k, s, material) => {
    const e = tokens.get(id); material.opacity = e ? Math.min(1, (1 - k) * 4) : 0; if (!e) return;
    const p = e.group.position; s.position.set(p.x, p.y + (e.mini ? e.miniHeight : 1.05) + 0.65, p.z); s.scale.setScalar(0.55 * Math.min(1, 0.4 + k * 8));
  });
}
// A tear falling from each eye, a few times over.
function tears(id) {
  const e = tokens.get(id); if (!e?.mini) return;
  showFx((g) => { g.fillStyle = "#8fd0ff"; for (const x of [44, 84]) { g.beginPath(); g.moveTo(x, 44); g.quadraticCurveTo(x + 11, 66, x, 72); g.quadraticCurveTo(x - 11, 66, x, 44); g.fill(); } }, ACTS.cry, (k, s, material) => {
    const drop = (k * 4) % 1, p = e.group.position;
    s.position.set(p.x, p.y + e.miniHeight * 0.82 - drop * 0.35, p.z); s.scale.setScalar(0.5); material.opacity = 0.95 * (1 - drop);
  });
}
// A small green cloud drifting out behind.
function stink(id) {
  const e = tokens.get(id); if (!e?.mini) return;
  const p = e.group.position.clone(), back = e.mini.rotation.y + Math.PI;
  showFx((g) => { for (const [x, y, r] of [[48, 70, 34], [80, 62, 30], [66, 46, 24]]) glowSpot(g, x, y, r, "rgba(170,210,60,0.85)", "rgba(120,160,40,0.45)"); }, 1300, (k, s, material) => {
    const d = 0.25 + k * 0.45;
    s.position.set(p.x + Math.sin(back) * d, p.y + 0.5 + k * 0.3, p.z + Math.cos(back) * d); s.scale.setScalar(0.35 + k * 0.7); material.opacity = 0.9 * (1 - k);
  });
}

/* ---------------- camera ---------------- */
// whose token this screen walks (players): the view centres on it, and again whenever it moves
export function setWalker(id) { if (walkingId !== id) { walkingId = id; framedFor = ""; pending = true; } }
function frameMap() {
  const { cols, rows, x: x0, y: y0 } = mapSize(), lead = !S.isGM && walkingId && S.tokens[walkingId];
  const aspect = Math.max(0.4, camera.aspect), dist = lead ? 14 : Math.max(rows, cols / aspect) * (topDown ? 1.32 : 1.15) + (topDown ? 1 : 3);
  const cx = lead ? lead.x / U : x0 + cols / 2, cz = lead ? lead.y / U : y0 + rows * (topDown ? 0.5 : 0.56), tilt = topDown ? 1e-4 : 0.75;
  controls.target.set(cx, 0, cz); camera.position.set(cx, Math.cos(tilt) * dist, cz + Math.sin(tilt) * dist); controls.update(); dirty = true;
}
export function heading() { // the way "forward" points on the map for the current camera
  if (fp) return facing();
  const v = new THREE.Vector3(); camera.getWorldDirection(v);
  if (Math.hypot(v.x, v.z) < 0.05) v.set(0, 1, 0).applyQuaternion(camera.quaternion);
  const len = Math.hypot(v.x, v.z) || 1; return { x: v.x / len, y: v.z / len };
}

/* ---------------- tools: zoom, fit, picking, ruler, ping ---------------- */
const anims = new Set(), ray = new THREE.Raycaster(), floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
ray.layers.enable(1); // props drawn in a batch keep their own meshes there
const aim = (clientX, clientY) => { const r = renderer.domElement.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1), camera); };
export const isOpen = () => !!host && !host.hidden;
export function zoom(f, clientX, clientY) { // above 1 moves away; with a screen point, what is under it stays put
  const k = clamp(f, 0.3, 3), o = camera.position.clone().sub(controls.target).multiplyScalar(k);
  if (clientX != null) { aim(clientX, clientY); const p = ray.ray.intersectPlane(floorPlane, new THREE.Vector3()); if (p) controls.target.add(p.sub(controls.target).multiplyScalar(1 - k)); }
  camera.position.copy(controls.target).add(o); controls.update(); dirty = true;
}
export function fit() { frameMap(); }
let toolBlock = false;
const applyControls = () => { if (controls) controls.enabled = !toolBlock && !fp; };
export const controlsBlocked = () => toolBlock;
export function setControls(on) { toolBlock = !on; applyControls(); }
export function setGrid(on) { gridOn = on; if (gridLines) gridLines.visible = on; dirty = true; }
function firstPick(targets) {
  for (const h of ray.intersectObjects(targets, true)) {
    if (h.object === hitMesh) return { pick: hitIds[h.instanceId], object: null, point: h.point };
    let o = h.object; while (o && !o.userData.pick) o = o.parent;
    if (o && o.visible) return { pick: o.userData.pick, object: o, point: h.point };
  }
  return null;
}
// Where a blast would land: on the wall under the pointer, else the tree, else the floor. { x, y, wall } in map px.
export function spotAt(clientX, clientY) {
  aim(clientX, clientY);
  const found = firstPick([world]);
  if (found?.pick.type === "wall" || S.objects[found?.pick.id]?.kind === "door") return { x: found.point.x * U, y: found.point.z * U, wall: true };
  const tree = found?.pick.type === "prop" && S.map.props?.[found.pick.id];
  if (tree) return { x: tree.x, y: tree.y, wall: true };
  const p = groundAt(clientX, clientY);
  return p && { ...p, wall: false };
}
export function pickToken(clientX, clientY) { aim(clientX, clientY); return firstPick([tokenRoot])?.pick.id ?? null; }
export function dragToken(id, p) { const e = tokens.get(id); if (e) { e.drag = p; dirty = true; setTimeout(() => { if (e.drag === p) e.drag = null; }, 4000); } }
export function groundAt(clientX, clientY) { aim(clientX, clientY); const hit = ray.ray.intersectPlane(floorPlane, new THREE.Vector3()); return hit ? { x: hit.x * U, y: hit.z * U } : null; }
let selRing = null;
export function peekAt(clientX, clientY) { aim(clientX, clientY); return (firstPick([tokenRoot]) || firstPick([world]))?.pick ?? null; } // what is there, without ringing it
export function pickAt(clientX, clientY) {
  aim(clientX, clientY);
  const found = firstPick([tokenRoot]) || firstPick([world]);
  clearSelection();
  if (!found) return null;
  const c = !found.object ? found.point : found.pick.type === "token" ? found.object.position : new THREE.Box3().setFromObject(found.object.children[0] || found.object).getCenter(new THREE.Vector3());
  selRing = new THREE.Mesh(new THREE.RingGeometry(0.46, 0.55, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: BRASS, depthTest: false, side: THREE.DoubleSide }));
  selRing.position.set(c.x, 0.07, c.z); selRing.renderOrder = 10; fxRoot.add(selRing); dirty = true;
  return found.pick;
}
export function dragPiece(type, id, to, from) {   // show a prop under the pointer while it is dragged
  for (const group of [world, others]) group.traverse((o) => {   // others: a ship's floors below the one you are on
    if (o.userData.pick?.type !== type || o.userData.pick.id !== id) return;
    o.userData.home ||= o.position.clone();
    o.position.set(o.userData.home.x + (to.x - from.x) / U, o.userData.home.y, o.userData.home.z + (to.y - from.y) / U);
    for (const mesh of o.children) {   // its copy in the batch goes along
      const slot = mesh.userData.slot; if (!slot) continue;
      slot.inst.setMatrixAt(slot.i, slotMatrix(o, mesh)); slot.inst.instanceMatrix.needsUpdate = true; slot.inst.boundingSphere = null;
    }
  });
  dirty = true;
}
export function clearSelection() { if (selRing) { fxRoot.remove(selRing); selRing = null; dirty = true; } }
export function screenAt(mx, my) { const r = renderer.domElement.getBoundingClientRect(), v = new THREE.Vector3(mx / U, 0.1, my / U).project(camera); return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height }; }
let ghost = null;
// What a build tool is about to draw, as outlines on the floor: segments [x1, y1, x2, y2] in map pixels.
export function preview(segs) {
  if (ghost) { fxRoot.remove(ghost); disposeTree(ghost); ghost = null; dirty = true; }
  if (!segs.length) return;
  const points = segs.flatMap(([x1, y1, x2, y2]) => [new THREE.Vector3(x1 / U, 0.08, y1 / U), new THREE.Vector3(x2 / U, 0.08, y2 / U)]);
  ghost = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(points), new THREE.LineBasicMaterial({ color: 0xffd56a, depthTest: false }));
  ghost.renderOrder = 10; fxRoot.add(ghost); dirty = true;
}
let rulerObj = null;
export function ruler(a, b) {
  if (rulerObj) { fxRoot.remove(rulerObj); disposeTree(rulerObj); rulerObj = null; }
  if (a && b) {
    rulerObj = new THREE.Group();
    const A = new THREE.Vector3(a.x / U, 0.08, a.y / U), B = new THREE.Vector3(b.x / U, 0.08, b.y / U);
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([A, B]), new THREE.LineBasicMaterial({ color: 0xffd56a, depthTest: false })); line.renderOrder = 10; rulerObj.add(line);
    for (const p of [A, B]) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffd56a, depthTest: false })); d.position.copy(p); d.renderOrder = 10; rulerObj.add(d); }
    fxRoot.add(rulerObj);
  }
  dirty = true;
}
export function area(pts) { // a filled outline on the floor, in map pixels; returns its own remover
  const g = new THREE.Group(), v = pts.map(([x, y]) => new THREE.Vector2(x / U, y / U)); g.position.y = 0.08;
  const fill = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(v)).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd56a, transparent: true, opacity: 0.28, depthTest: false, side: THREE.DoubleSide }));
  const edge = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(v.map((p) => new THREE.Vector3(p.x, 0, p.y))), new THREE.LineBasicMaterial({ color: 0xffd56a, depthTest: false }));
  fill.renderOrder = edge.renderOrder = 10; g.add(fill, edge); fxRoot.add(g); dirty = true;
  return () => { fxRoot.remove(g); disposeTree(g); dirty = true; };
}
export function ping(p) {
  if (!isOpen()) return;
  const g = new THREE.Group(); g.position.set(p.x / U, 0.06, p.y / U);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffd56a, transparent: true, depthTest: false, side: THREE.DoubleSide }), ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 40).rotateX(-Math.PI / 2), ringMat); ring.renderOrder = 10;
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.2, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthTest: false })); beam.position.y = 1.1; beam.renderOrder = 10;
  g.add(ring, beam); fxRoot.add(g);
  const t0 = performance.now(), a = () => { const k = (performance.now() - t0) / 1500; if (k >= 1) { fxRoot.remove(g); disposeTree(g); anims.delete(a); dirty = true; return; } ring.scale.setScalar(0.15 + k * 1.1); ringMat.opacity = 0.95 * (1 - k); beam.material.opacity = k < 0.65 ? 1 : 1 - (k - 0.65) / 0.35; };
  anims.add(a);
}

/* ---------------- top-down: the flat view ---------------- */
// Looking straight down, the table's own build, drawing and aiming tools work on an invisible layer laid exactly over
// the floor (the layer shows only previews, rulers and drawings; the picture underneath is always the 3D one).
let topDown = false, tilted = null, flat = null, busyWas = false;
export const isTopDown = () => topDown;
function lockView() { Object.assign(controls, topDown ? { maxPolarAngle: 0, minAzimuthAngle: 0, maxAzimuthAngle: 0 } : { maxPolarAngle: 1.35, minAzimuthAngle: -Infinity, maxAzimuthAngle: Infinity }); }
export function setTopDown(on) {
  if (!renderer || on === topDown) return;
  if (on && fp) setFirstPerson(null);
  const dist = camera.position.distanceTo(controls.target);
  if (on) tilted = camera.position.clone().sub(controls.target);
  topDown = on; clearSelection(); lockView();
  const offset = on ? new THREE.Vector3(0, dist, dist * 1e-4) : tilted ? tilted.setLength(dist) : new THREE.Vector3(0, Math.cos(0.75) * dist, Math.sin(0.75) * dist);
  camera.position.copy(controls.target).add(offset); controls.update(); dirty = true;
  document.body.classList.toggle("topdown", on);
  tokens.forEach(placeToken);
  document.dispatchEvent(new Event("topdownchange"));
}
export function pan(dx, dy) { // drag the top-down view by screen pixels
  const perPixel = 2 * camera.position.distanceTo(controls.target) * Math.tan(camera.fov * Math.PI / 360) / (renderer.domElement.clientHeight || 1);
  const move = new THREE.Vector3(-dx * perPixel, 0, -dy * perPixel);
  controls.target.add(move); camera.position.add(move); controls.update(); dirty = true;
}
function syncFlat() { // keep the input layer's coordinates matching the floor on screen
  const building = !!(S.isGM && (S.tool || S.placing));   // the left button draws instead of panning
  controls.mouseButtons.LEFT = building ? -1 : THREE.MOUSE.PAN; controls.touches.ONE = building ? -1 : THREE.TOUCH.PAN;
  const busy = !!flat?.matches(".aiming"); // attack aiming still needs the flat layer
  if (busy && !busyWas) setTopDown(true);
  busyWas = busy;
  if (!topDown || !flat) return;
  camera.updateMatrixWorld();
  const r = renderer.domElement.getBoundingClientRect(), a = groundAt(r.left, r.top), b = groundAt(r.right, r.bottom);
  if (!a || !b) return;
  const box = `${a.x.toFixed(2)} ${a.y.toFixed(2)} ${(b.x - a.x).toFixed(2)} ${(b.y - a.y).toFixed(2)}`;
  if (flat.getAttribute("viewBox") !== box) flat.setAttribute("viewBox", box);
  const place = { left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px" };
  for (const [k, v] of Object.entries(place)) if (flat.style[k] !== v) flat.style[k] = v;
}

/* ---------------- first person ---------------- */
let fp = null, fpSaved = null;
export const isFirstPerson = () => !!fp;
export const facing = () => fp ? { x: -Math.sin(fp.yaw), y: -Math.cos(fp.yaw) } : null;
export function turn(rad) { if (fp) { fp.yaw += rad; dirty = true; } }
export function setFirstPerson(id) {
  if (!renderer) return;
  if (id && S.tokens[id]) { setTopDown(false); if (!fp) fpSaved = { pos: camera.position.clone(), target: controls.target.clone() }; fp = { id, yaw: Math.PI, pitch: -0.05 }; camera.fov = 75; }
  else if (fp) { fp = null; followed.x = NaN; camera.fov = 45; if (fpSaved) { camera.position.copy(fpSaved.pos); controls.target.copy(fpSaved.target); controls.update(); } }
  camera.updateProjectionMatrix(); applyControls(); hourNow = null; pending = true; dirty = true;   // sky and ceilings change with the view
}
function fpLook(el) {
  let down = null;
  el.addEventListener("pointerdown", (e) => { if (fp && e.button === 0) { down = { x: e.clientX, y: e.clientY }; el.setPointerCapture(e.pointerId); } });
  el.addEventListener("pointermove", (e) => { if (!fp || !down) return; fp.yaw -= (e.clientX - down.x) * 0.005; fp.pitch = clamp(fp.pitch - (e.clientY - down.y) * 0.004, -1.5, 1.5); down = { x: e.clientX, y: e.clientY }; dirty = true; });
  const up = () => { down = null; }; el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
}

/* ---------------- loop: draw only when something moved ---------------- */
let last = 0, drawn = 0, slow = 0, builtAt = 0;
function refresh() {
  pending = false;
  if (buildStatic()) { builtAt = performance.now(); batchStale = true; }
  bakeLights(); updateFog(); syncTokens();
  if (batchStale) batchProps();
  const size = S.map.size, key = size ? `${size.cols}x${size.rows}` : "default";
  if (framedFor !== key) { const grew = size?.grown && framedFor && framedFor !== "default"; framedFor = key; if (!grew) frameMap(); }   // a new map re-frames; one grown by drawing does not
  dirty = true;
}
function loop(now) {
  raf = requestAnimationFrame(loop);
  const gap = now - last, dt = Math.min(0.05, gap / 1000); last = now;
  applyTime();
  if (pending) refresh();
  for (const a of anims) a();
  let moving = false;
  const stepped = new Map(); // both leaves of a double door share one swing
  for (const { d, side, mesh, i } of leaves) {
    const to = doorOpen(d.id) ? 1 : 0, at = swings.get(d.id) || 0;
    if (at === to && !stepped.has(d.id)) continue;
    if (!stepped.has(d.id)) { stepped.set(d.id, true); swings.set(d.id, Math.abs(to - at) < 0.01 ? to : at + (to - at) * Math.min(1, dt * 9)); }
    mesh.setMatrixAt(i, doorMatrix(d, WALL_H, side)); mesh.instanceMatrix.needsUpdate = true; moving = true;
  }
  for (const { id, pivot, axis, open } of lids) {
    const to = S.map.props?.[id]?.open ? 1 : 0, at = lidSwings.get(id);
    if (at === to) continue;
    const next = Math.abs(to - at) < 0.01 ? to : at + (to - at) * Math.min(1, dt * 7);
    lidSwings.set(id, next); pivot.quaternion.setFromAxisAngle(axis, open * next); moving = true;
  }
  if (moving) renderer.shadowMap.needsUpdate = true;
  if (easeFog(dt)) moving = true;
  let carried = 0, hovering = false;
  for (const [id, e] of tokens) {
    const t = S.tokens[id];
    if (!t?.torch || !here(t) || t.hidden || carried >= 12) continue;
    U3.uCarry.value[carried++].set(e.group.position.x, e.group.position.z, 5.5, 3);
  }
  for (; carried < 12; carried++) U3.uCarry.value[carried].w = 0;
  for (const [id, e] of tokens) {
    const t = S.tokens[id]; if (!t) continue;
    const p = e.drag || t, tx = p.x / U, tz = p.y / U, pos = e.group.position, far = Math.hypot(tx - pos.x, tz - pos.z);
    if (far > 0.002) {
      const k = id === walkingId || e.drag || far > 4 ? 1 : Math.min(1, dt * 12); // others glide between network updates
      if (e.mini && far <= 4) motion.set(id, { ...motion.get(id), heading: Math.atan2(tx - pos.x, tz - pos.z), until: now + 350 }); // not for a jump across the map
      pos.x += (tx - pos.x) * k; pos.z += (tz - pos.z) * k; pos.y = e.base + (!e.mini && far > 0.01 && k < 1 ? Math.abs(Math.sin(now / 70)) * 0.04 : 0); moving = true;
    } else if (pos.y !== e.base) { pos.y = e.base; moving = true; }
    e.group.visible = !(fp?.id === id);
    if (e.mini && moveMini(id, e, t, now)) moving = true;
    if (e.aura && Q.flicker && !calm.matches) { e.aura.rotation.y = now / 900; e.aura.children.forEach((w, i) => { if (i > 2) w.scale.y = 0.8 + 0.35 * Math.sin(now / 170 + i * 2); }); hovering = true; }
    if (e.hover) { const floats = Q.flicker && !calm.matches && !e.frozen && e.posed !== "sit" && e.posed !== "sleep"; e.hover(floats ? now / 1000 : 0); hovering ||= floats; }
  }
  if (fp) { const t = S.tokens[fp.id]; if (!t) setFirstPerson(null); else { camera.position.lerp(new THREE.Vector3(t.x / U, 0.85, t.y / U), 0.35); camera.rotation.set(fp.pitch, fp.yaw, 0, "YXZ"); moving = true; } }
  const own = !S.isGM && !fp && tokens.get(walkingId)?.group.position;
  if (own && (own.x !== followed.x || own.z !== followed.z)) {   // slide the view, keeping the zoom and angle you chose
    followed.copy(own);
    const move = new THREE.Vector3(own.x - controls.target.x, 0, own.z - controls.target.z);
    controls.target.add(move); camera.position.add(move); dirty = true;
  }
  const changed = !fp && controls.update();
  syncFlat();
  const flame = Q.flicker && (data?.lights.some((l) => l.flame) || fxLive || hovering) && now - drawn >= 32;
  const quake = calm.matches ? 0 : Math.max(0, quakeUntil - now) / QUAKE_MS;
  if (quake) moving = true;
  const flowing = animated && !calm.matches && now - drawn >= (level === "low" ? 50 : 32);   // still for people who turn motion off
  if (!(dirty || moving || changed || anims.size || flame || flowing)) return;
  if (choice === "auto" && level !== "low" && document.hasFocus() && now - builtAt > 2500 && gap < 1000) {
    slow = Math.max(0, slow + (gap > 100 ? 8 : gap > 36 ? 1 : -1));
    if (slow > 45) { slow = 0; setLevel(level === "high" ? "medium" : "low"); return; }
  }
  U3.uTime.value = now / 1000; U3.uAnimTime.value = calm.matches ? 0 : now / 1000;
  const reach = fp ? 14 : camera.position.distanceTo(controls.target);
  scene.fog.near = reach; scene.fog.far = reach * 2.8; U3.uPx.value = renderer.domElement.height;
  // a small shake after an attack or spell: moved only for this picture, so your view stays where you put it
  const jolt = quake ? new THREE.Vector3(Math.sin(now / 17), Math.sin(now / 13 + 2), 0).multiplyScalar(0.005 * reach * quake).applyQuaternion(camera.quaternion) : null;
  if (jolt) camera.position.add(jolt);
  renderer.render(scene, camera);
  if (jolt) camera.position.sub(jolt);
  dirty = !!jolt; drawn = now; // one more frame to settle
  host.dataset.stats = `${level} ${renderer.info.render.calls} draws ${Math.round(renderer.info.render.triangles / 1000)}k tris`;
}

export function open() {
  if (!renderer) init();
  host.hidden = false; resize(); pending = true; builtAt = performance.now();
  if (flat) { document.body.append(flat); flat.setAttribute("preserveAspectRatio", "none"); }   // the input layer over the scene
  document.body.classList.toggle("topdown", topDown);
  S.refresh3d = () => { pending = true; };
  if (!raf) raf = requestAnimationFrame(loop);
}
