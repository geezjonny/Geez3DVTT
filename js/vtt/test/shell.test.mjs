import { splitRects } from "../../core/shell.js";
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { footprint, wallMask, growLoops, pictureShape, pictureUV, moveFloor, shellLevels, shellLoops } from '../../core/shell.js';
import { buildRoof, ROOF_STYLES } from '../../core/roofs.js';
import { planClear } from '../clear.js';
import { buildFile, restorePlan } from '../scenefile.js';
import { exportGeezMap } from '../geezmap-export.js';

test('shell levels include intersecting floors, walls and props, with empty levels between', () => {
  const box = { x: -80, y: 40, w: 160, h: 160, lv: 9 };
  const map = {
    floors: { a: { x: -120, y: 80, w: 80, h: 40, lv: -2 }, outside: { x: 80, y: 40, w: 40, h: 40, lv: 20 } },
    walls: { a: { x1: -200, y1: 100, x2: 200, y2: 100, lv: 2 }, outside: { x1: -100, y1: 30, x2: -70, y2: 0, lv: 30 } },
    props: { a: { x: 90, y: 100, s: 2, lv: 4 }, outside: { x: 400, y: 400, lv: 40 } },
  };
  assert.deepEqual(shellLevels(map, box), { lv0: -2, top: 4, floors: 7 });
  assert.deepEqual(shellLevels({}, box), { lv0: 9, top: 9, floors: 1 });
  assert.deepEqual(shellLevels({}, { ...box, lv: undefined }), { lv0: 0, top: 0, floors: 1 });
});

test('shell loops fall back to the box and keep negative map origins', () => {
  const box = { x: -80, y: 120, w: 80, h: 40 };
  assert.deepEqual(shellLoops({}, box), [[[-2.5, 2.5], [.5, 2.5], [.5, 4.5], [-2.5, 4.5], [-2.5, 2.5]]]);
  assert.deepEqual(shellLoops({}, { ...box, w: 0 }), []);
});

test('shell floor fallback clips partial cells and unions stacked footprints', () => {
  const box = { x: 400, y: -80, w: 120, h: 120 };
  const map = { floors: {
    a: { x: 390, y: -70, w: 50, h: 20, lv: -1 },
    b: { x: 400, y: -40, w: 120, h: 40, lv: 2 },
    outside: { x: 1000, y: 1000, w: 80, h: 80, lv: 20 },
  } };
  const before = structuredClone(map);
  assert.deepEqual(shellLoops(map, box), [[[9.5, -2.5], [11.5, -2.5], [11.5, -1.5], [13.5, -1.5], [13.5, .5], [9.5, .5], [9.5, -2.5]]]);
  assert.deepEqual(map, before);
});

test('shell walls take precedence over floors and imported door segments close openings', () => {
  const box = { x: -400, y: 200, w: 320, h: 320 };
  const local = pairs => pairs.map(([x, y]) => ({ x: box.x + x * 40, y: box.y + y * 40 }));
  const line = local([[2.5, 1.5], [1.5, 1.5], [1.5, 5.5], [5.5, 5.5], [5.5, 1.5], [4.5, 1.5]]);
  const walls = Object.fromEntries(line.slice(1).map((b, i) => [i, { x1: line[i].x, y1: line[i].y, x2: b.x, y2: b.y, lv: 2 }]));
  const floor = { x: box.x, y: box.y, w: 320, h: 320, lv: 0 };
  const seg = local([[2.5, 1.5], [4.5, 1.5]]).flatMap(p => [p.x, p.y]);
  const map = { walls, floors: { a: floor }, objects: { door: { kind: 'door', seg, lv: 2, state: 'open' } } };
  const expected = growLoops(footprint([wallMask([line.map(p => ({ x: (p.x - box.x) / 40, y: (p.y - box.y) / 40 }))], [{ bounds: [{ x: 2.5, y: 1.5 }, { x: 4.5, y: 1.5 }] }], 8, 8)]), .5).map(l => l.map(([x, y]) => [x - 10, y + 5]));
  assert.deepEqual(shellLoops(map, box), expected);
  assert.notDeepEqual(shellLoops({ ...map, objects: {} }, box), expected);
  map.objects.door = { kind: 'door', x: box.x + 3.5 * 40, y: box.y + 1.5 * 40, len: 2, dir: 'h', lv: 2 };
  assert.deepEqual(shellLoops(map, box), expected);
});

test('shells clear singly or by area and round-trip through map and scene files', () => {
  const shell = { x: 40, y: 80, w: 120, h: 160, lv: 3, style: 'keep', open: true };
  const state = { map: { shells: { s: shell } }, objects: {}, tokens: {} };
  assert.deepEqual(planClear(state, { level: 3, point: { x: 60, y: 100 } }), { 'map/shells/s': null });
  assert.deepEqual(planClear(state, { level: 3, rect: shell }), { 'map/shells/s': null });
  assert.deepEqual(planClear(state, { level: 0, rect: shell }), {});
  for (const kind of ['map', 'scene']) {
    const file = buildFile(kind, 'Shell', state, {}, exportGeezMap(state));
    assert.deepEqual(restorePlan(JSON.parse(JSON.stringify(file))).changes.map.shells, { s: shell });
  }
  assert.deepEqual(exportGeezMap(state).floors[3].shells.s, { x: 1, y: 2, w: 3, h: 4, lv: 3, style: 'keep', open: true });
  assert.deepEqual(restorePlan(buildFile('scene', 'Old', { map: {} })).changes.map, {});
});

test('moving floors shifts the stack both ways and leaves the input intact', () => {
  const a = { map: { x: 4, y: -2 } }, b = { map: {} }, c = { map: {} }, list = [a, b, c];
  assert.deepEqual(moveFloor(list, 0, 2), [b, c, a]);
  assert.deepEqual(moveFloor(list, 2, 0), [c, a, b]);
  assert.deepEqual(list, [a, b, c]);
  assert.equal(moveFloor(list, 0, 2)[2], a);
  assert.deepEqual(a.map, { x: 4, y: -2 });
});

test('moving floors preserves empty floor slots and their identities', () => {
  const a = { map: {} }, empty = { map: null }, b = { map: {} }, list = [a, empty, b];
  assert.deepEqual(moveFloor(list, 0, 2), [empty, b, a]);
  assert.deepEqual(moveFloor(list, 2, 1), [a, b, empty]);
  assert.deepEqual(moveFloor(list, 1, 0), [empty, a, b]);
  for (const [from, to] of [[1, 1], [-1, 0], [0, 3], [0, .5]]) assert.deepEqual(moveFloor(list, from, to), list);
  assert.deepEqual(moveFloor([], 0, 0), []);
});

const grid = rows => rows.map(row => [...row].map(c => c === '#'));
const signedArea = loop => loop.slice(0, -1).reduce((a, p, i) => a + p[0] * loop[i + 1][1] - loop[i + 1][0] * p[1], 0) / 2;
const points = pairs => pairs.map(([x, y]) => ({ x, y }));
const square = points([[1.5, 1.5], [5.5, 1.5], [5.5, 5.5], [1.5, 5.5], [1.5, 1.5]]);
const gapped = points([[2.5, 1.5], [1.5, 1.5], [1.5, 5.5], [5.5, 5.5], [5.5, 1.5], [4.5, 1.5]]);
test('closed walls fill exactly the cells whose centres they enclose', () => {
  const onGrid = points([[2, 1], [6, 1], [6, 5], [2, 5], [2, 1]]);
  assert.deepEqual(wallMask([onGrid], [], 8, 8), grid([
    '........', '..####..', '..####..', '..####..', '..####..', '........', '........', '........',
  ]));
  assert.deepEqual(wallMask([onGrid.map(p => ({ x: p.x - 2, y: p.y - 1 }))], [], 4, 4), grid(['####', '####', '####', '####']));
});
test('a gap leaves no enclosed cells', () => {
  assert.equal(wallMask([gapped], [], 8, 8), null);
  assert.equal(wallMask([], [], 8, 8), null);
});
test('portal bounds close a gap regardless of door state', () => {
  for (const closed of [true, false]) assert.deepEqual(
    wallMask([gapped], [{ bounds: points([[2.5, 1.5], [4.5, 1.5]]), closed }], 8, 8),
    wallMask([square], [], 8, 8),
  );
});
test('two separate rooms are both inside, and wall direction does not matter', () => {
  assert.deepEqual(wallMask([square, square.map(p => ({ x: p.x + 8, y: p.y }))], [], 16, 8), grid([
    '................', '.####....####...', '.####....####...', '.####....####...',
    '.####....####...', '................', '................', '................',
  ]));
  assert.deepEqual(wallMask([square.slice().reverse()], [], 8, 8), wallMask([square], [], 8, 8));
});
function check(loops, sizes, area) {
  assert.deepEqual(loops.map(l => l.length - 1).sort((a, b) => a - b), sizes);
  for (const loop of loops) assert.deepEqual(loop[0], loop.at(-1));
  assert.equal(loops.reduce((a, l) => a + signedArea(l), 0), area);
}
test('rectangle has four corners', () => check(footprint([grid(['###', '###'])]), [4], 6));
test('L shape has six corners', () => check(footprint([grid(['#..', '###'])]), [6], 4));
test('ring has an outer loop and a courtyard hole', () => {
  const loops = footprint([grid(['###', '#.#', '###'])]);
  check(loops, [4, 4], 8);
  assert.deepEqual(loops.map(signedArea).sort((a, b) => a - b), [-1, 9]);
});
test('stacked masks produce their union', () => check(footprint([grid(['##', '..']), grid(['.#', '.#'])]), [6], 3));
test('crop limits the footprint in world cell coordinates', () => {
  const loops = footprint([grid(['####', '####', '####'])], { x: 1, y: 1, w: 2, h: 2 });
  check(loops, [4], 4);
  assert.ok(loops.flat().every(([x, y]) => x >= 1 && x <= 3 && y >= 1 && y <= 3));
});
test('empty masks and crops return no loops', () => {
  assert.deepEqual(footprint([]), []);
  assert.deepEqual(footprint([grid(['#'])], { x: 2, y: 2, w: 1, h: 1 }), []);
});
test('diagonally touching cells remain separate loops', () => check(footprint([grid(['#.', '.#'])]), [4, 4], 2));
test('moved grids retain negative world coordinates', () => {
  const mask = []; mask[-2] = []; mask[-2][-3] = true;
  const loops = footprint([mask]); check(loops, [4], 1);
  assert.deepEqual(loops[0][0], [-3, -2]);
});

test('growing a rectangle adds one cell to both dimensions without changing the input', () => {
  const loops = footprint([grid(['###', '###'])]), original = structuredClone(loops);
  const grown = growLoops(loops, .5);
  assert.deepEqual(grown, [[[-.5, -.5], [3.5, -.5], [3.5, 2.5], [-.5, 2.5], [-.5, -.5]]]);
  check(grown, [4], 12);
  assert.deepEqual(loops, original);
  assert.deepEqual(growLoops(loops, 0), loops);
  assert.deepEqual(growLoops([], .5), []);
});

test('growing an L rejoins the concave corner and keeps one six-corner loop', () => {
  const loops = growLoops(footprint([grid(['#..', '###'])]), .5);
  assert.deepEqual(loops, [[[-.5, -.5], [1.5, -.5], [1.5, .5], [3.5, .5], [3.5, 2.5], [-.5, 2.5], [-.5, -.5]]]);
  check(loops, [6], 10);
});

test('growing filled space shrinks holes and drops a closed hole', () => {
  const loops = growLoops(footprint([grid(['#####', '#...#', '#...#', '#...#', '#####'])]), .5);
  assert.deepEqual(loops.map(signedArea), [36, -4]);
  assert.deepEqual(loops[1], [[1.5, 1.5], [1.5, 3.5], [3.5, 3.5], [3.5, 1.5], [1.5, 1.5]]);
  check(growLoops(footprint([grid(['###', '#.#', '###'])]), .5), [4], 16);
});

test('picture shape uses map-local coordinates and keeps actual footprint holes', () => {
  const loops = footprint([grid(['###', '#.#', '###'])]);
  const { shapes, box } = pictureShape(loops, { x: -10, y: 7 });
  assert.deepEqual(box, { x: 10, y: -7, w: 3, h: 3 });
  assert.equal(shapes.length, 1);
  assert.deepEqual(shapes[0].outer[0], [10, -7]);
  assert.equal(shapes[0].holes.length, 1);
  assert.deepEqual(shapes[0].holes[0], loops.find(l => signedArea(l) < 0).map(([x, y]) => [x + 10, y - 7]));
  assert.equal(pictureShape(footprint([grid(['###', '###', '###'])]), { x: 0, y: 0 }).shapes[0].holes.length, 0);
  assert.deepEqual(pictureShape([], { x: 0, y: 0 }), { shapes: [], box: null });
});

test('separate buildings own their holes and islands inside holes remain filled', () => {
  const loops = footprint([grid(['#####.###', '#...#.#.#', '#.#.#.###', '#...#....', '#####....'])]);
  const { shapes } = pictureShape(loops, { x: 0, y: 0 });
  assert.equal(shapes.length, 3);
  assert.deepEqual(shapes.map(s => s.holes.length), [1, 1, 0]);
});

test('picture UVs preserve cell positions for full maps and cropped bounds', () => {
  assert.deepEqual(pictureUV(15.25, 45.75, { w: 61, h: 61 }), [.25, .25]);
  const box = { x: -2, y: 8, w: 10, h: 20 };
  assert.deepEqual(pictureUV(-2, 8, box), [0, 1]);
  assert.deepEqual(pictureUV(8, 28, box), [1, 0]);
  assert.deepEqual(pictureUV(.5, 23, box), [.25, .25]);
});
test('every 3 by 3 mask preserves area and boundary edges', () => {
  for (let bits = 0; bits < 512; bits++) {
    const mask = Array.from({ length: 3 }, (_, y) => Array.from({ length: 3 }, (_, x) => !!(bits & (1 << (y * 3 + x)))));
    const loops = footprint([mask]), count = mask.flat().filter(Boolean).length;
    assert.equal(loops.reduce((a, l) => a + signedArea(l), 0), count, `mask ${bits}`);
    let perimeter = 0;
    mask.forEach((row, y) => row.forEach((v, x) => { if (v) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!mask[y + dy]?.[x + dx]) perimeter++; }));
    assert.equal(loops.reduce((total, l) => total + l.slice(0, -1).reduce((n, p, i) => n + Math.abs(p[0] - l[i + 1][0]) + Math.abs(p[1] - l[i + 1][1]), 0), 0), perimeter, `mask ${bits}`);
  }
});

test('every roof style builds finite shapes above the walls, and Open top removes the roof', () => {
  class Vector { constructor(x = 0, y = 0) { this.x = x; this.y = y; } set(...v) { this.values = v; } }
  class Object3D {
    constructor() { this.children = []; this.position = new Vector(); this.scale = new Vector(); this.rotation = new Vector(); }
    add(child) { this.children.push(child); }
    updateMatrix() { const m = [...this.position.values, ...this.scale.values]; this.matrix = { clone: () => m }; }
  }
  class Mesh extends Object3D { constructor(geometry, material) { super(); this.geometry = geometry; this.material = material; } }
  class Geometry {}
  const THREE = {
    Group: Object3D, Object3D, Vector2: Vector, Mesh, DoubleSide: 2,
    MeshLambertMaterial: class { constructor(options) { Object.assign(this, options); } },
    Color: class { multiplyScalar() { return this; } },
    BoxGeometry: Geometry, ConeGeometry: Geometry, CylinderGeometry: Geometry, SphereGeometry: Geometry, ShapeGeometry: Geometry,
    Shape: class { constructor() { this.holes = []; } }, Path: class {},
    ShapeUtils: { isClockWise: points => signedArea(points.map(p => [p.x, p.y])) < 0 },
    InstancedMesh: class extends Mesh {
      constructor(g, m, count) { super(g, m); this.count = count; this.matrices = []; }
      setMatrixAt(i, matrix) { this.matrices[i] = matrix; }
      setColorAt() {}
    },
  };
  const all = o => [o, ...o.children.flatMap(all)];
  const parts = [{ x: 0, y: 0, w: 6, h: 4 }, { x: 0, y: 4, w: 3, h: 5 }], loops = footprint([grid(['###', '#.#', '###'])]);
  for (const [style] of ROOF_STYLES) {
    const built = all(buildRoof(THREE, { style, parts, loops, floors: 2 }, { deep: 3 }));
    const boxes = built.flatMap(o => o.matrices || []);
    assert.ok(boxes.length, style);
    assert.ok(boxes.every(m => m.every(Number.isFinite) && m[1] >= 5.8), style);
    if (style !== 'mausoleum') assert.ok(built.some(o => o.material?.userData?.skin?.[0] === 'roof'), style); // that one is stone all over
    const open = all(buildRoof(THREE, { style, parts, loops, floors: 2, open: true }, { deep: 3 }));
    assert.ok(!open.some(o => o.material?.userData?.skin?.[0] === 'roof'), style);
  }
});

test("splitRects cuts an L into its main block and a wing, and drops nubs", () => {
  const grid = (rows) => rows.map(r => [...r].map(ch => ch === "#"));
  const rects = splitRects(grid(["######", "######", "######", "###...", "###..."]));
  assert.deepEqual(rects[0], { x: 0, y: 0, w: 6, h: 3 });
  assert.deepEqual(rects[1], { x: 0, y: 3, w: 3, h: 2 });
  assert.equal(splitRects(grid(["#.", ".."])).length, 0);
});
