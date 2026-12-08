import test from "node:test";
import assert from "node:assert/strict";
import { WALLS, FLOORS, ROOFS, paintSurface } from "../codetex.js";

// Node has no canvas: a context that takes every call and hands back blank pixels.
const pixels = (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) });
const context = () => new Proxy({ getImageData: (x, y, w, h) => pixels(w, h), createImageData: pixels }, { get: (o, k) => o[k] ?? (() => {}), set: () => true });
globalThis.document = { createElement: () => ({ getContext: context }) };

const walls = "stone ashlar marble brick fieldstone plaster timber wood palisade cave hedge earth cobble iron".split(" "); // WALL_MATS in tools.js
const floors = "stone slab cobble marble tile wood carpet dirt cave sand grass snow water mud shallow ice lava swamp bone void gravel moss iron".split(" "); // FLOOR_MATS

test("every wall and floor the editor offers has its own painter", () => {
  assert.deepEqual(Object.keys(WALLS).sort(), [...walls].sort());
  assert.deepEqual(Object.keys(FLOORS).sort(), [...floors].sort());
  assert.deepEqual(Object.keys(ROOFS).sort(), "flat slate stone thatch tile wood".split(" ")); // ROOF_MATS
});

test("every surface paints at its size, and an unknown name does not throw", () => {
  const all = [...walls.map((n) => ["wall", n, 512, 768]), ...floors.map((n) => ["floor", n, 512, 512]), ...Object.keys(ROOFS).map((n) => ["roof", n, 512, 512]), ["door", "", 512, 832], ["frame", "", 256, 256], ["wall", "nonsense", 512, 768], ["floor", "constructor", 512, 512]];
  for (const [kind, name, w, h] of all) {
    const { color, normal } = paintSurface(kind, name);
    assert.deepEqual([color.width, color.height, normal.width, normal.height], [w, h, w, h], `${kind} ${name}`);
  }
});
