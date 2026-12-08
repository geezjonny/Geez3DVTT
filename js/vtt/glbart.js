// The new look for the real table (?classic for the old one): model files for figures and props; walls, floors and doors painted in code.
// view3d.js still does everything; this only hands it geometry and materials. Everything here is shared, never disposed.
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { folkMaker } from "./folkfigure.js";
import { paintSurface } from "./codetex.js";

// where each lid turns, in the pack's own measure, and how far (from the pack's "Chest_Open" animation)
const HINGES = { chest: { at: [0, 0.4286, -0.3143], open: -2.136 } };

export async function loadArt(THREE, lit, fogged) {
  const loader = new GLTFLoader();
  const [set, props, folk] = await Promise.all(["bg3_set", "props_kit", "folk_parts"].map((n) => loader.loadAsync(`art/${n}.glb`)));
  const share = (x) => { x.userData.shared = true; return x; };

  const models = new Map(), ready = new Map(); // name -> [[geometry, material]]
  const glowMat = share(fogged(new THREE.MeshBasicMaterial({ vertexColors: true })));
  const surface = (m, glow) => {
    if (!ready.has(m)) {
      if (!glow) m.userData.solid = true;
      ready.set(m, share(!glow ? lit(m) : m.emissive?.getHex() ? fogged(m) : glowMat));
    }
    return ready.get(m);
  };
  for (const gltf of [set, props]) for (const node of gltf.scene.children) {
    if (gltf === props && ["table", "bench"].includes(node.name)) continue; // the pack's are long: shrunk to fit they stand knee high
    const glow = node.name.endsWith("_glow"), parts = [];
    node.updateMatrixWorld(true);
    const inverse = new THREE.Matrix4().makeTranslation(-node.position.x, -node.position.y, -node.position.z);
    node.traverse((o) => {
      if (!o.isMesh) return;
      const geo = share(o.geometry.clone().applyMatrix4(inverse.clone().multiply(o.matrixWorld)));
      // the table's see-through "hidden" material reads vertex colours
      if (!geo.attributes.color) geo.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count * 3).fill(1), 3));
      parts.push([geo, surface(o.material, glow)]);
    });
    models.set(node.name, parts);
  }
  const bounds = (geos) => geos.reduce((b, g) => { g.computeBoundingBox(); return b.union(g.boundingBox); }, new THREE.Box3());

  // A pack prop takes the place of the table's own shape: same footprint, same spot (many sit back against a wall), same floor.
  const fitted = new Map();
  function prop(kind, old) { // old: the table's own [[geometry, material, flame]]
    if (!models.has(kind)) return null;
    if (!fitted.has(kind)) {
      const mine = [...models.get(kind), ...(models.get(kind + "_glow") || []).map(([g, m]) => [g, m, true])];
      const lid = models.get(kind + "_lid") || [];
      const want = bounds(old.map(([g]) => g)), have = bounds([...models.get(kind), ...lid].map(([g]) => g));
      const w = want.getSize(new THREE.Vector3()), h = have.getSize(new THREE.Vector3());
      const turn = (w.x - w.z) * (h.x - h.z) < 0 && Math.max(h.x, h.z) > 1.3 * Math.min(h.x, h.z) ? Math.PI / 2 : 0; // long side the same way
      const k = Math.min(1.3, Math.max(w.x, w.z) / Math.max(h.x, h.z), 1.25 * w.y / h.y);
      const place = new THREE.Matrix4().makeRotationY(turn).scale(new THREE.Vector3(k, k, k));
      const moved = have.clone().applyMatrix4(place), a = want.getCenter(new THREE.Vector3()), b = moved.getCenter(new THREE.Vector3());
      place.premultiply(new THREE.Matrix4().makeTranslation(a.x - b.x, want.min.y - moved.min.y, a.z - b.z));
      for (const [g] of [...mine, ...lid]) g.applyMatrix4(place);
      if (lid.length) mine.lid = { parts: lid, hinge: new THREE.Vector3(...HINGES[kind].at).applyMatrix4(place), axis: new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), turn), open: HINGES[kind].open };
      fitted.set(kind, mine);
    }
    return fitted.get(kind);
  }

  // Painted surfaces, each made the first time a map uses it.
  const painted = new Map();
  function paint(kind, name = "") {
    const key = `${kind} ${name}`;
    if (!painted.has(key)) {
      const { color, normal } = paintSurface(kind, name);
      const texture = (canvas, colorSpace) => share(Object.assign(new THREE.CanvasTexture(canvas), { colorSpace, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 4 }));
      painted.set(key, share(lit(new THREE.MeshStandardMaterial({ map: texture(color, THREE.SRGBColorSpace), normalMap: texture(normal, THREE.NoColorSpace), roughness: 0.88 }))));
    }
    return painted.get(key);
  }
  // Puts a painted picture on a lit or dimmed table material, laid by where it is in the world, so boxes of any size are
  // not stretched. `detail` keeps the material's own colour and takes only the light and dark of the picture.
  const details = new Map();
  function grain(kind, name) {
    const key = `${kind} ${name}`;
    if (!details.has(key)) {
      const source = paint(kind, name).map.image;
      const grey = Object.assign(document.createElement("canvas"), { width: source.width, height: source.height }), g = grey.getContext("2d");
      g.filter = "grayscale(1)"; g.drawImage(source, 0, 0);
      // true average in linear light, from every 37th pixel
      const data = g.getImageData(0, 0, grey.width, grey.height).data, light = new THREE.Color();
      let sum = 0, n = 0;
      for (let i = 0; i < data.length; i += 148) { sum += light.setScalar(data[i] / 255).convertSRGBToLinear().r; n++; }
      const average = sum / n;
      const map = share(Object.assign(new THREE.CanvasTexture(grey), { colorSpace: THREE.SRGBColorSpace, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 4 }));
      details.set(key, { map, gain: 1 / Math.max(0.05, average) });
    }
    return details.get(key);
  }
  function skin(material, kind, name, detail = false) {
    if (detail) { const d = grain(kind, name); material.map = d.map; material.color.multiplyScalar(d.gain); }
    else material.map = paint(kind, name).map;
    const before = material.onBeforeCompile, was = material.customProgramCacheKey(), tall = kind === "wall" ? "1.5" : "1.0";
    material.onBeforeCompile = (s, r) => {
      before.call(material, s, r);
      s.fragmentShader = s.fragmentShader.replace("#include <map_fragment>", `
        vec3 side = abs(normalize(cross(dFdx(vWp), dFdy(vWp))));
        vec2 laid = side.y > 0.4 ? (side.x > side.z ? vWp.zx : vWp.xz) : vec2(side.x > side.z ? vWp.z : vWp.x, vWp.y / ${tall});
        diffuseColor *= texture2D(map, laid);`);
    };
    material.customProgramCacheKey = () => `${was}-world${tall}`;
    return material;
  }
  // a pitched roof keeps its own UVs (rows along the ridge), one picture to a square
  function roof(material, name) {
    const d = grain("roof", name);
    d.map.repeat.set(0.5, 0.5); material.map = d.map; material.color.multiplyScalar(d.gain);
    return material;
  }
  // a small copy of a floor, for the flat pictures of other storeys
  const tiles = new Map();
  function tile(mat) {
    if (!tiles.has(mat)) {
      const c = Object.assign(document.createElement("canvas"), { width: 128, height: 128 });
      c.getContext("2d").drawImage(paint("floor", mat).map.image, 0, 0, 128, 128);
      tiles.set(mat, c);
    }
    return tiles.get(mat);
  }

  // a wall piece: 1 long, 1.5 high; its thin ends and top show a slice of the picture, not a squeezed one
  const wallGeo = share(new THREE.BoxGeometry(1, 1.5, 0.18).translate(0, 0.75, 0));
  const uv = wallGeo.attributes.uv;
  for (let i = 0; i < 8; i++) uv.setX(i, uv.getX(i) * 0.18);                       // ends (faces 0, 1)
  for (let i = 8; i < 16; i++) uv.setY(i, uv.getY(i) * 0.12);                      // top and bottom (faces 2, 3)
  const walls = new Map();
  const wall = (mat) => { if (!walls.has(mat)) walls.set(mat, [[wallGeo, paint("wall", mat)]]); return walls.get(mat); };
  // the stones round a doorway, for an opening 1 long and 1.5 high
  const block = (w, h, x, y) => new THREE.BoxGeometry(w, h, 0.2).translate(x, y, 0);
  const frameGeo = share(mergeGeometries([...[-0.44, 0.44].flatMap((x) => [0, 1, 2, 3, 4].map((j) => block(0.12, 0.23, x, (j + 0.5) * 0.24))), ...[0, 1, 2, 3, 4].map((i) => block(0.194, 0.28, -0.4 + i * 0.2, 1.36))]));
  // The door leaf in the table's own measure (1 long, 1 high, 0.12 thick once scaled), so doors swing as before.
  const leafGeo = share(new THREE.BoxGeometry(1, 1, 0.6).translate(0.5, 0.5, 0));

  // Takes every square out of `cells` ("x,y" -> { mat, elev }) and returns one mesh per floor kind.
  function floors(cells) {
    const paved = new Map();
    for (const [key, { mat, elev }] of cells) {
      if (!paved.has(mat)) paved.set(mat, []);
      paved.get(mat).push([...key.split(",").map(Number), Math.max(0, elev / 40) + 0.006]);
    }
    cells.clear();
    const corners = [[0, 0], [0, 1], [1, 1], [1, 0]], tex = [[0, 1], [0, 0], [1, 0], [1, 1]];
    return [...paved].map(([mat, squares]) => {
      const position = [], uvs = [], normal = [], index = [];
      squares.forEach(([x, y, up], i) => {
        const turn = (Math.abs(x * 7 + y * 13) % 4) & (mat === "wood" ? 2 : 3); // no rows; boards only turn end for end
        corners.forEach(([dx, dz], k) => { position.push(x + dx, up, y + dz); normal.push(0, 1, 0); uvs.push(...tex[(k + turn) % 4]); });
        index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
      });
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(position, 3)).setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3)).setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2)).setIndex(index);
      const mesh = new THREE.Mesh(geo, paint("floor", mat));
      mesh.receiveShadow = true;
      return mesh;
    });
  }

  // figures stay readable in the dark
  const lifted = (m) => share(lit(new THREE.MeshStandardMaterial({ map: m.map, normalMap: m.normalMap, color: m.color.clone().multiplyScalar(1.4), alphaTest: m.alphaTest, side: m.side, roughness: 0.8, emissive: m.map ? m.color.clone().multiplyScalar(0.45) : 0, emissiveMap: m.map })));
  const ghosts = new Map();
  const make = folkMaker(THREE, folk.scene, lifted);
  const ghost = (m) => {
    if (!ghosts.has(m)) { const c = share(m.clone()); c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; c.transparent = true; c.opacity = 0.45; ghosts.set(m, c); }
    return ghosts.get(m);
  };
  // A townsfolk figure someone picked for a token. recipe: the part of a creator link after "#".
  // shortcut: folk_parts shapes are cached for the page, a few MB at most with this many choices
  function figure(recipe, faint) {
    const body = make(Object.fromEntries(new URLSearchParams(recipe)));
    body.scale.multiplyScalar(1.1 / 1.8); body.position.y *= 1.1 / 1.8; // 1.8 m stands 1.1 squares tall
    const group = new THREE.Group(); group.add(body); // the table turns the group; the body keeps its own height
    group.traverse((o) => { if (!o.isMesh) return; share(o.geometry); if (faint) o.material = ghost(o.material); o.castShadow = !faint; o.receiveShadow = true; });
    return { group, height: new THREE.Box3().setFromObject(group).max.y };
  }

  return {
    prop, floors, figure, wall, skin, roof, tile,
    get leaf() { return [[leafGeo, paint("door")]]; },
    get frame() { return [[frameGeo, paint("frame")]]; },
  };
}
