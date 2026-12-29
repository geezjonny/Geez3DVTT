import assert from "node:assert/strict";
import { test } from "node:test";
import { PROP_LIGHTS, mapLights, torchProps } from "../light-types.js";
import { propParts } from "../../core/propmodels.js";

test("every prop that shines has a model", () => {
  for (const kind of Object.keys(PROP_LIGHTS)) assert.ok(propParts(kind), kind);
});

test("lit props and lava shine; switched off, hidden and plain ones do not", () => {
  const lights = mapLights({
    props: { a: { kind: "torch_sconce", x: 20, y: 20, rot: 90 }, b: { kind: "brazier", x: 60, y: 20, off: true }, c: { kind: "campfire", x: 100, y: 20, hidden: true }, d: { kind: "crate", x: 140, y: 20 } },
    floors: { l: { x: 0, y: 80, w: 160, h: 80, mat: "lava", lv: 1 }, s: { x: 80, y: 80, w: 80, h: 80, mat: "stone", lv: 1 } },
  });
  assert.deepEqual(lights.map((l) => [l.id, l.lv]), [["a", 0], ["lava1,0,1", 1]]);
  assert.equal(lights[0].radius, 120);
  assert.ok(lights[0].flame.x > 20 && Math.abs(lights[0].flame.y - 20) < 1e-9, "turned to face west, the flame is on the east side");
  assert.deepEqual([lights[1].x, lights[1].y], [40, 120]);
});

test("a converted torch keeps its light colour; a colour set on the prop wins", () => {
  const [[, torch]] = torchProps([{ id: "a", x: 60, y: 60, color: "#ffe5bf" }]);
  assert.equal(torch.color, undefined, "the model is not repainted");
  assert.equal(mapLights({ props: { a: torch } })[0].color, "#ffe5bf");
  assert.equal(mapLights({ props: { a: { ...torch, color: "#3366ff" } } })[0].color, "#3366ff");
});

test("an old or imported light becomes a torch, once", () => {
  const walls = [{ x1: 0, y1: 0, x2: 200, y2: 0 }, { x1: 400, y1: 0, x2: 400, y2: 200 }];
  const made = torchProps([
    { id: "north", x: 60, y: 10 }, { id: "west", x: 390, y: 100, state: "off", vehicle: "v" },
    { id: "open", x: 200, y: 200, hidden: true }, { id: "again", x: 205, y: 205 }, { id: "taken", x: 300, y: 300 },
  ], walls, [{ kind: "brazier", x: 300, y: 300 }]);
  assert.deepEqual(made, [
    ["north", { kind: "torch_sconce", x: 60, y: 19, rot: 0, lv: 0 }],
    ["west", { kind: "torch_sconce", x: 381, y: 100, rot: 90, lv: 0, vehicle: "v", off: true }],
    ["open", { kind: "standing_torch", x: 200, y: 200, lv: 0, hidden: true }],
  ]);
});
