import assert from "node:assert/strict";
import { test } from "node:test";
import { planBlast } from "../destroy-rules.js";

// a 5x5 square house on two floors, each with a wooden floor
const house = () => {
  const walls = {}, floors = {};
  for (const lv of [0, 1]) {
    [[0, 0, 200, 0], [200, 0, 200, 200], [200, 200, 0, 200], [0, 200, 0, 0]].forEach(([x1, y1, x2, y2], i) => { walls[`w${lv}${i}`] = { x1, y1, x2, y2, lv }; });
    floors[`f${lv}`] = { x: 0, y: 0, w: 200, h: 200, lv, mat: "wood" };
  }
  return { map: { walls, floors, props: { t: { kind: "tree", x: 420, y: 100 } } }, objects: {} };
};
const apply = (state, changes) => {
  for (const [path, v] of Object.entries(changes)) {
    const keys = path.split("/"), last = keys.pop();
    const at = keys.reduce((o, k) => (o[k] ||= {}), state);
    if (v === null) delete at[last]; else at[last] = v;
  }
};
const on = (state, lv) => Object.values(state.map.walls).filter((w) => w.lv === lv).length;

test("a small blast makes a hole and leaves the building up", () => {
  const state = house(), got = planBlast(state, { at: { x: 100, y: 0 }, id: "a" });
  assert.equal(got.fallen, 0);   // 80 of 800 px of ground wall
  apply(state, got.changes);
  assert.equal(on(state, 0), 5);   // one wall is now two pieces
});

test("a blast upstairs leaves the floor below alone", () => {
  const state = house();
  apply(state, planBlast(state, { at: { x: 100, y: 0 }, level: 1, id: "a" }).changes);
  assert.equal(on(state, 0), 4);
  assert.equal(on(state, 1), 5);
  assert.ok(state.map.floors.f1);   // a wall was hit, so the floor underfoot holds
});

test("once 30% of the ground walls are gone, over several blasts, the whole building falls", () => {
  const state = house(), hit = (x, y, id) => { const got = planBlast(state, { at: { x, y }, id }); apply(state, got.changes); return got.fallen; };
  assert.equal(hit(100, 0, "a"), 0);   // 10%
  assert.equal(hit(200, 100, "b"), 0); // 20%
  assert.equal(hit(100, 200, "c"), 1); // 30%
  assert.deepEqual(state.map.walls, {});
  assert.deepEqual(Object.keys(state.map.floors), ["f0"]);   // the ground stays
  assert.ok(state.map.debris.c.fell);
});

test("trees fall, and a blast on open ground does nothing", () => {
  const state = house(), got = planBlast(state, { at: { x: 420, y: 100 }, id: "a" });
  assert.equal(got.changes["map/props/t"], null);
  assert.equal(got.changes["map/debris/a"].logs.length, 1);
  assert.equal(planBlast(state, { at: { x: 900, y: 900 } }), null);
});
