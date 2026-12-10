// The brick look from brick.html for the table: studded baseplates, tiled floors, walls of real bricks
// sitting on a row of studs, and brick door frames. Units are the table's: 1 = one 5 ft square = 3×3 studs.
const S = 3, whole = (v) => Math.abs(v - Math.round(v)) < 0.2;

// Floors somebody built are 3×3 plates with raised studs, one to a square, as is the map picture; every other
// material is ground, with painted studs.
export const SMOOTH = new Set("wood stone slab cobble marble tile carpet iron cave".split(" "));
// two shades to a material, laid like a chequerboard so each plate reads on its own
const PLATES = { wood:["#7a5230", "#6b4a2a"], stone:["#8d8993", "#7d7984"], slab:["#7c786f", "#6e6a62"], cobble:["#7a7284", "#6b6476"], marble:["#c4c4bc", "#b2b2aa"], tile:["#9a5c48", "#874f3e"], carpet:["#7a3448", "#6a2c3e"], iron:["#5a6c7a", "#4d5d6a"], cave:["#544c52", "#484146"] };
const SUNK = { water: -0.067, shallow: -0.04, swamp: -0.067, lava: -0.117 };

// The stud row a wall on `line` sits on. A wall on a grid line goes to one side of it, picked at random per line so a
// straight run never jogs; on the map's edge it goes inward. v: the wall runs north-south.
export function rowOf(v, line, bounds) {
  if (!whole(line)) return Math.floor(line * S + 1e-6);
  const at = Math.round(line), from = v ? bounds.x : bounds.y, to = from + (v ? bounds.cols : bounds.rows);
  const n = Math.sin(at * 127.1 + (v ? 311.7 : 74.7)) * 43758.5453;
  const after = at === from || (at !== to && n - Math.floor(n) >= 0.5);
  return at * S + (after ? 0 : -1);
}
// A segment [x1, z1, x2, z2] moved sideways onto its stud row. Diagonals stay put.
export function onRow(seg, bounds) {
  const [x1, z1, x2, z2] = seg;
  if (Math.abs(z1 - z2) < 0.01) { const z = (rowOf(false, z1, bounds) + 0.5) / S; return [x1, z, x2, z]; }
  if (Math.abs(x1 - x2) < 0.01) { const x = (rowOf(true, x1, bounds) + 0.5) / S; return [x, z1, x, z2]; }
  return seg;
}

// The studs the walls cover ("x,z" -> material) and the diagonal walls, which cannot sit on studs. Where a north-south
// and an east-west piece (wall or door) touch, the stud where their rows cross is filled so they connect.
export function layWalls(walls, doors, bounds) {
  const studs = new Map(), slanted = [], across = [], upright = [];
  for (const piece of [...walls, ...doors.map((d) => ({ seg: d.seg, door: true }))]) {
    const [x1, z1, x2, z2] = piece.seg, v = Math.abs(x1 - x2) < 0.01;
    if (!v && Math.abs(z1 - z2) >= 0.01) { if (!piece.door) slanted.push(piece); continue; }
    const line = v ? x1 : z1, from = Math.min(v ? z1 : x1, v ? z2 : x2), to = Math.max(v ? z1 : x1, v ? z2 : x2);
    const run = { line: whole(line) ? Math.round(line) : line, from, to, row: rowOf(v, line, bounds), mat: piece.door ? null : piece.mat };
    (v ? upright : across).push(run);
    if (run.mat === null) continue;
    for (let a = Math.round(from * S); a < Math.round(to * S); a++) studs.set(v ? `${run.row},${a}` : `${a},${run.row}`, run.mat);
  }
  const touches = (run, at) => at > run.from - 0.05 && at < run.to + 0.05;
  for (const v of upright) for (const h of across) {
    const mat = v.mat ?? h.mat, key = `${v.row},${h.row}`;
    if (mat !== null && touches(v, h.line) && touches(h, v.line) && !studs.has(key)) studs.set(key, mat);
  }
  return { studs, slanted };
}

// One course of wall studs as bricks { x, z, len, dx, mat }, up to 4 long. The direction that goes first alternates,
// so corners interlock.
export function brickCourse(studs, course) {
  const free = new Map(studs), out = [];
  const order = [...studs.keys()].map((k) => k.split(",").map(Number)).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  for (const [dx, min] of course % 2 ? [[0, 2], [1, 1]] : [[1, 2], [0, 1]]) {
    for (const [x, z] of order) {
      if (!free.has(`${x},${z}`)) continue;
      const mat = free.get(`${x},${z}`), at = (n) => (dx ? `${x + n},${z}` : `${x},${z + n}`);
      // the odd course starts each run with a short brick, so joints do not line up
      const max = course % 2 && !studs.has(at(-1)) ? 2 : 4;
      let len = 1;
      while (len < max && free.has(at(len)) && free.get(at(len)) === mat) len++;
      if (len < min) continue;
      for (let n = 0; n < len; n++) free.delete(at(n));
      out.push({ x, z, len, dx, mat });
    }
  }
  return out;
}

// The same surface with every vertex snapped to a grid of `cell`, minus the triangles that collapse.
export function thin(position, cell) {
  const seen = new Map(), out = [], at = [0, 0, 0];
  for (let i = 0; i < position.length; i += 9) {
    for (let c = 0; c < 3; c++) {
      const v = i + c * 3;
      // one number per grid point (good for ±4000 cells): strings here made hundreds of MB of garbage
      const key = (Math.round(position[v] / cell) * 8192 + Math.round(position[v + 1] / cell)) * 8192 + Math.round(position[v + 2] / cell);
      let first = seen.get(key);
      if (first === undefined) seen.set(key, (first = v));
      at[c] = first;
    }
    if (at[0] !== at[1] && at[1] !== at[2] && at[0] !== at[2]) for (const v of at) out.push(position[v], position[v + 1], position[v + 2]);
  }
  return out;
}

export function brickArt(THREE, { lit, glb }) {
  const share = (x) => { x.userData.shared = true; return x; };
  // Studs are shaded in their own colours (light cap, dark side), or they vanish into the plate at night.
  const shaded = (geo, shade) => {
    const n = geo.attributes.normal, colors = [];
    for (let i = 0; i < n.count; i++) { const k = shade(n.getY(i)); colors.push(k, k, k); }
    return share(geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3)));
  };
  const box = shaded(new THREE.BoxGeometry(1, 1, 1), () => 1);
  // a box with only some of its faces (+x -x +y -y +z -z), for places where the rest are never seen
  const faces = (keep) => { const g = box.clone(); g.setIndex(keep.flatMap((f) => Array.from(box.index.array.slice(f * 6, f * 6 + 6)))); g.clearGroups(); return share(g); };
  const brickBox = faces([0, 1, 2, 4, 5]), tile = faces([2]);
  const round = new THREE.CylinderGeometry(0.31 / S, 0.31 / S, 0.07, 8).translate(0, 0.035, 0);
  round.setIndex(Array.from(round.index.array.slice(0, round.groups[2].start))); round.clearGroups(); // no underside: never seen
  const stud = shaded(round, (y) => (y > 0.5 ? 1.45 : 0.45));
  const tinted = (m) => { m.vertexColors = true; return m; };
  const materials = new Map();
  function material(key, bumpy) {   // "floor:grass", "wall:stone" or "#rrggbb"; bumpy paints studs on it
    const id = bumpy ? `${key}|studs` : key;
    if (!materials.has(id)) {
      const [kind, name] = key.split(":");
      const m = share(tinted(name ? glb.skin(lit(new THREE.MeshLambertMaterial()), kind, name) : lit(new THREE.MeshLambertMaterial({ color: key }))));
      materials.set(id, bumpy ? studded(m) : m);
    }
    return materials.get(id);
  }
  // Floor studs are painted on, not built: thousands of cylinders cost more than everything else on the table. Each
  // gets a lit cap, a bright upper edge and a shadow down and to the right.
  function studded(m) {
    const before = m.onBeforeCompile, key = m.customProgramCacheKey();
    m.onBeforeCompile = (s, r) => {
      before.call(m, s, r);
      s.fragmentShader = s.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
        {
          vec2 p = fract(vWp.xz * ${S}.0) - 0.5;
          float d = length(p), soft = max(fwidth(d), 0.01);
          float cap = 1.0 - smoothstep(0.31 - soft, 0.31 + soft, d);
          float shade = (1.0 - smoothstep(0.3, 0.38, length(p - vec2(0.09, 0.11)))) * (1.0 - cap);
          float rim = cap * smoothstep(0.2, 0.3, d) * dot(p / max(d, 0.001), vec2(-0.6, -0.8));
          diffuseColor.rgb *= 1.0 + cap * 0.22 + rim * 0.4 - shade * 0.5;
        }`);
    };
    m.customProgramCacheKey = () => key + "-studs";
    return m;
  }

  // collects pieces, then draws one instanced mesh per shape and material
  function batch() {
    const lists = new Map(), o = new THREE.Object3D();
    const put = (geo, mat, x, y, z, sx = 1, sy = 1, sz = 1, turn = 0) => {
      o.position.set(x, y, z); o.rotation.set(0, turn, 0); o.scale.set(sx, sy, sz); o.updateMatrix();
      if (!lists.has(mat)) lists.set(mat, new Map());
      const shapes = lists.get(mat);
      if (!shapes.has(geo)) shapes.set(geo, []);
      shapes.get(geo).push(o.matrix.clone());
    };
    const into = (group) => {
      for (const [mat, shapes] of lists) for (const [geo, list] of shapes) {
        const mesh = new THREE.InstancedMesh(geo, mat, list.length);
        list.forEach((m, i) => mesh.setMatrixAt(i, m));
        mesh.castShadow = mesh.receiveShadow = true;
        group.add(mesh);
      }
    };
    return { put, into };
  }

  // A material that prints one picture of the whole map across the bricks, studs included. Not shared: it is thrown
  // away with the floor. Upper floors are see-through where the picture is.
  function picture(texture, bounds, solid) {
    const m = tinted(lit(new THREE.MeshLambertMaterial({ color: 0xe8e2d8, map: texture, alphaTest: solid ? 0 : 0.5 })));
    const before = m.onBeforeCompile;
    m.onBeforeCompile = (s, r) => {
      before.call(m, s, r);
      s.uniforms.uBounds = { value: new THREE.Vector4(bounds.x, bounds.y, bounds.cols, bounds.rows) };
      s.fragmentShader = "uniform vec4 uBounds;\n" + s.fragmentShader.replace("#include <map_fragment>", `
        diffuseColor *= texture2D(map, vec2((vWp.x - uBounds.x) / uBounds.z, 1.0 - (vWp.z - uBounds.y) / uBounds.w));`);
    };
    m.customProgramCacheKey = () => "brick-picture";
    return m;
  }

  // cells: Map "x,y" -> { mat, elev }; mat null takes `bare`, a colour or a picture material. studs: off on the low
  // quality setting.
  function floors(group, cells, { bare, studs }) {
    const b = batch(), pegs = batch();
    if (studs && typeof bare !== "string") studded(bare);
    // on a level floor only the tops show; steps and pools need sides too
    const plate = [...cells.values()].some((c) => c.elev > 0 || SUNK[c.mat]) ? box : tile;
    for (const [key, { mat, elev }] of cells) {
      const [x, y] = key.split(",").map(Number), smooth = SMOOTH.has(mat), bumpy = studs && !smooth;
      const top = Math.max(0, elev / 40) + (smooth ? 0.012 : 0.004 + (SUNK[mat] || 0));
      const name = mat ? `floor:${mat}` : typeof bare === "string" ? bare : null;
      const raised = studs && (smooth || !mat);   // off on the low quality setting, which keeps the flat painted tile
      const look = raised && smooth ? material(PLATES[mat][Math.abs(x + y) % 2]) : name ? material(name, bumpy) : bare;
      b.put(plate, look, x + 0.5, top - 0.075, y + 0.5, 0.97, 0.15, 0.97);
      if (raised) for (let i = 0; i < S; i++) for (let k = 0; k < S; k++) pegs.put(stud, look, x + (i + 0.5) / S, top, y + (k + 0.5) / S, 1, 0.7, 1);
    }
    b.into(group);
    const first = group.children.length;
    pegs.into(group);
    for (const mesh of group.children.slice(first)) mesh.castShadow = false;   // tens of thousands on a big map
  }

  // walls: [{ seg, mat }], doors: [{ seg, kind, window }], H: wall height, bareMat: for walls with no material
  function walls(group, list, doors, H, bounds, bareMat) {
    const b = batch(), courses = Math.max(1, Math.round(H / 0.4)), tall = H / courses;
    const { studs, slanted } = layWalls(list.map((w) => ({ seg: w.seg, mat: w.mat || bareMat })), doors, bounds);
    for (let c = 0; c < courses; c++) for (const k of brickCourse(studs, c)) {
      const w = (k.dx ? k.len : 1) / S, d = (k.dx ? 1 : k.len) / S;
      b.put(brickBox, material(`wall:${k.mat}`), k.x / S + w / 2, (c + 0.5) * tall, k.z / S + d / 2, w - 0.013, tall - 0.012, d - 0.013);
    }
    for (const [key, mat] of studs) { const [x, z] = key.split(",").map(Number); b.put(stud, material(`wall:${mat}`), (x + 0.5) / S, H - 0.006, (z + 0.5) / S); }
    for (const { seg: [x1, z1, x2, z2], mat } of slanted) {
      const len = Math.hypot(x2 - x1, z2 - z1), turn = Math.atan2(z1 - z2, x2 - x1), look = material(`wall:${mat}`);
      const at = (a) => [x1 + (x2 - x1) * a / len, z1 + (z2 - z1) * a / len];
      for (let c = 0; c < courses; c++) for (let from = c % 2 ? -0.5 : 0; from < len; from++) {
        const a = Math.max(0, from), end = Math.min(len, from + 1), [x, z] = at((a + end) / 2);
        if (end - a > 0.02) b.put(brickBox, look, x, (c + 0.5) * tall, z, end - a - 0.013, tall - 0.012, 1 / S - 0.013, turn);
      }
      for (let a = 0.5 / S; a < len; a += 1 / S) { const [x, z] = at(a); b.put(stud, look, x, H - 0.006, z); }
    }
    // door frames: two jambs and a lintel, on the same stud row as the wall
    const stone = material("wall:ashlar");
    for (const door of doors) {
      if (door.kind === "secret" || door.window) continue;
      const [x1, z1, x2, z2] = onRow(door.seg, bounds), len = Math.hypot(x2 - x1, z2 - z1), turn = Math.atan2(z1 - z2, x2 - x1);
      const part = (a, y, w, h) => b.put(box, stone, x1 + (x2 - x1) * a / len, y, z1 + (z2 - z1) * a / len, w, h, 0.34, turn);
      part(0.06, H / 2, 0.12, H);
      part(len - 0.06, H / 2, 0.12, H);
      part(len / 2, H * 0.98, len, H * 0.07);
      for (let a = 0.5 / S; a < len; a += 1 / S) b.put(stud, stone, x1 + (x2 - x1) * a / len, H * 1.01, z1 + (z2 - z1) * a / len);
    }
    b.into(group);
  }

  // Rebuilds roof meshes as stepped 3×3 studded plates, one to a square, at the height of the roof under the middle of
  // that square. Each plate wears the material of the roof it replaces.
  function roof(meshes) {
    const b = batch(), area = new THREE.Box3(), ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0), both = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    const probes = meshes.flatMap((mesh) => {
      mesh.updateWorldMatrix(true, false);
      mesh.geometry.computeBoundingBox();
      // a tavern's roof is instanced: probe every copy, and take the colour those copies carry
      const places = mesh.isInstancedMesh ? Array.from({ length: mesh.count }, (_, i) => { const m = new THREE.Matrix4(); mesh.getMatrixAt(i, m); return m.premultiply(mesh.matrixWorld); }) : [mesh.matrixWorld];
      if (mesh.instanceColor) { const c = new THREE.Color(); mesh.getColorAt(0, c); mesh.material.color.multiply(c); }
      const look = tinted(mesh.material);
      return places.map((place) => {
        area.union(mesh.geometry.boundingBox.clone().applyMatrix4(place));
        const p = new THREE.Mesh(mesh.geometry, both);
        p.matrixWorld.copy(place);
        p.userData.look = look;
        return p;
      });
    });
    for (let x = Math.floor(area.min.x); x < area.max.x; x++) for (let z = Math.floor(area.min.z); z < area.max.z; z++) {
      ray.set(new THREE.Vector3(x + 0.5, area.max.y + 1, z + 0.5), down);
      const hit = ray.intersectObjects(probes, false)[0];
      if (!hit) continue;
      const up = Math.abs(hit.face.normal.clone().transformDirection(hit.object.matrixWorld).y);
      const deep = Math.min(0.8, Math.sqrt(1 - Math.min(1, up * up)) / Math.max(up, 0.3)) + 0.15;   // reaches the next step down
      const look = hit.object.userData.look, top = hit.point.y;
      b.put(box, look, x + 0.5, top - deep / 2, z + 0.5, 0.988, deep, 0.988);
      for (let i = 0; i < S; i++) for (let k = 0; k < S; k++) b.put(stud, look, x + (i + 0.5) / S, top, z + (k + 0.5) / S);
    }
    const group = new THREE.Group();
    b.into(group);
    return group;
  }

  // A tavern chimney as a stack of 2×2 stud bricks on the stud grid. mesh: its instanced boxes, the column first.
  function chimney(mesh) {
    mesh.updateWorldMatrix(true, false);
    const column = new THREE.Matrix4(), at = new THREE.Vector3(), size = new THREE.Vector3();
    mesh.getMatrixAt(0, column);
    column.premultiply(mesh.matrixWorld).decompose(at, new THREE.Quaternion(), size);
    const b = batch(), x = Math.round(at.x * S) / S, z = Math.round(at.z * S) / S, wide = 2 / S, half = 1 / S;
    const bottom = at.y - size.y / 2, courses = Math.max(1, Math.round(size.y / 0.25)), tall = size.y / courses;
    for (let c = 0; c < courses; c++) for (const side of [-0.5, 0.5]) {   // two 2×1 bricks, turned every course
      const turned = c % 2;
      b.put(box, material("wall:brick"), x + (turned ? side * half : 0), bottom + (c + 0.5) * tall, z + (turned ? 0 : side * half), (turned ? half : wide) - 0.013, tall - 0.012, (turned ? wide : half) - 0.013);
    }
    const top = bottom + size.y;
    b.put(box, material("wall:stone"), x, top + 0.06, z, wide + 0.12, 0.12, wide + 0.12);
    for (const dx of [-0.5, 0.5]) for (const dz of [-0.5, 0.5]) b.put(stud, material("wall:stone"), x + dx * half, top + 0.12, z + dz * half);
    const group = new THREE.Group();
    b.into(group);
    return group;
  }

  return { floors, walls, picture, roof, chimney, onRow };
}
