// The painted look for the real table: walls, floors, doors, window frames and roofs, all drawn in code (codetex.js).
// view3d.js still does everything; this only hands it geometry and materials. Everything here is shared, never disposed.
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { paintSurface } from "./codetex.js";

export function loadArt(THREE, lit) {
  const share = (x) => { x.userData.shared = true; return x; };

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
  // lift(x, y): the heights of a square's corners (nw, ne, se, sw), or nothing for a flat floor
  function floors(cells, lift) {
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
        const high = lift?.(x, y);
        if (high) { // a fan round the middle, so a slope is the same shape from every side
          const at = position.length / 3 - 4, turned = [high[0], high[3], high[2], high[1]];
          turned.forEach((h, k) => { position[(at + k) * 3 + 1] += h; }); position.push(x + 0.5, up + turned.reduce((a, h) => a + h / 4, 0), y + 0.5); normal.push(0, 1, 0); uvs.push(0.5, 0.5);
          for (let k = 0; k < 4; k++) index.push(at + k, at + (k + 1) % 4, at + 4);
          return;
        }
        index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
      });
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(position, 3)).setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3)).setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2)).setIndex(index);
      if (lift) geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, paint("floor", mat));
      mesh.receiveShadow = true;
      return mesh;
    });
  }

  return {
    floors, wall, skin, roof, tile,
    get leaf() { return [[leafGeo, paint("door")]]; },
    get frame() { return [[frameGeo, paint("frame")]]; },
  };
}
