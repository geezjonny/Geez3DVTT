import test from "node:test";
import assert from "node:assert/strict";
import { planClear } from "../clear.js";

const state = () => ({
  tokens: { t: { x: 20, y: 20 } },
  objects: { d: { kind: "door", x: 60, y: 0, dir: "h" }, l: { kind: "light", x: 20, y: 20 }, s: { kind: "switch", x: 220, y: 20, lv: 1 } },
  groups: { g: {} },
  map: {
    floors: { f: { x: 0, y: 0, w: 120, h: 120, mat: "wood" } },
    walls: { w: { x1: 0, y1: 0, x2: 200, y2: 0 }, side: { x1: 40, y1: -40, x2: 40, y2: 0 } },
    props: { p: { x: 100, y: 100 } }, anims: { "0_0_0": "e:2" }, images: { i: {} },
    vehicles: { ship: { drawn: true }, cart: { lv: 1 } },
  },
});

test("clearing by type, floor and everything", () => {
  assert.deepEqual(Object.keys(planClear(state(), { kind: "walls" })).sort(), ["map/walls/side", "map/walls/w", "objects/d"]);
  assert.deepEqual(planClear(state(), { kind: "props", level: 1 }), { "objects/s": null });
  assert.deepEqual(Object.keys(planClear(state(), { level: 1 })).sort(), ["map/vehicles/cart", "objects/s"]);
  const all = planClear(state(), {});
  assert.equal(Object.keys(all).length, 13);
  assert.ok(Object.values(all).every((v) => v === null));
});

test("an area cuts walls and floors at its edge and keeps what is outside", () => {
  const c = planClear(state(), { level: 0, rect: { x: 0, y: 0, w: 40, h: 40 } });
  assert.equal(c["tokens/t"], null);
  assert.equal(c["objects/l"], null);
  assert.equal(c["map/anims/0_0_0"], null);
  assert.deepEqual(c["map/walls/w"], { x1: 40, y1: 0, x2: 200, y2: 0 });
  assert.ok(!("map/walls/side" in c) && !("objects/d" in c) && !("map/props/p" in c), "only touching or outside");
  const floors = Object.entries(c).filter(([k]) => k.startsWith("map/floors/")).map(([, f]) => f);
  assert.equal(floors.reduce((n, f) => n + f.w * f.h, 0), 120 * 120 - 40 * 40);
  assert.ok(floors.every((f) => f.mat === "wood"));
});

test("a single click takes the topmost thing of the chosen type", () => {
  const at = { x: 20, y: 20 };
  assert.deepEqual(planClear(state(), { level: 0, point: at }), { "tokens/t": null });
  assert.deepEqual(planClear(state(), { kind: "floors", level: 0, point: at }), { "map/floors/f": null, "map/anims/0_0_0": null });
  assert.deepEqual(planClear(state(), { kind: "walls", level: 0, point: { x: 60, y: 2 } }), { "objects/d": null });
  assert.deepEqual(planClear(state(), { level: 0, point: at, pick: { type: "wall", id: "side" } }), { "map/walls/side": null });
  assert.deepEqual(planClear(state(), { kind: "lights", level: 0, point: { x: 300, y: 300 } }), {});
});
