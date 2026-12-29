import test from "node:test";
import assert from "node:assert/strict";
import { FLAT_COLOR, WALLS, FLOORS, ROOFS, paintSurface } from "../../core/codetex.js";

// Node has no canvas: a context that takes every call and hands back blank pixels.
const pixels = (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) });
const context = () => new Proxy({ getImageData: (x, y, w, h) => pixels(w, h), createImageData: pixels }, { get: (o, k) => o[k] ?? (() => {}), set: () => true });
globalThis.document = { createElement: () => ({ getContext: context }) };

const walls = Object.keys(WALLS), floors = Object.keys(FLOORS); // the editor's lists come from here

test("maps made before the lists came from the kit still find their surfaces", () => {
  for (const k of "stone ashlar marble brick fieldstone plaster timber wood palisade cave hedge earth cobble iron".split(" ")) assert.ok(WALLS[k], k);
  for (const k of "stone slab cobble marble tile wood carpet dirt cave sand grass snow water mud shallow ice lava swamp bone void gravel moss iron".split(" ")) assert.ok(FLOORS[k], k);
  for (const k of "flat slate stone thatch tile wood".split(" ")) assert.ok(ROOFS[k], k);
});

test("every newer surface has a flat colour, and only those", () => {
  for (const [kind, set] of Object.entries({ floor: FLOORS, wall: WALLS, roof: ROOFS })) for (const [k, c] of Object.entries(FLAT_COLOR[kind])) { assert.ok(set[k], `${kind} ${k}`); assert.match(c, /^#[0-9a-f]{6}$/); }
});

test("every surface paints at its size, and an unknown name does not throw", () => {
  const all = [...walls.map((n) => ["wall", n, 512, 768]), ...floors.map((n) => ["floor", n, 512, 512]), ...Object.keys(ROOFS).map((n) => ["roof", n, 512, 512]), ["door", "", 512, 832], ["frame", "", 256, 256], ["wall", "nonsense", 512, 768], ["floor", "constructor", 512, 512]];
  for (const [kind, name, w, h] of all) {
    const { color, normal } = paintSurface(kind, name);
    assert.deepEqual([color.width, color.height, normal.width, normal.height], [w, h, w, h], `${kind} ${name}`);
  }
});
