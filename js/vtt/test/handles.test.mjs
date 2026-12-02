import assert from "node:assert/strict";
import { test } from "node:test";
import { scaled, turned } from "../handles.js";

test("the corner sizes tokens in steps, props smoothly and pictures about their middle", () => {
  assert.equal(scaled("token", 1, 2.1), 2);
  assert.equal(scaled("token", 1, 0.1), 0.5);
  assert.equal(scaled("prop", 1, 1.52), 1.5);
  assert.equal(scaled("prop", 1, 100), 12);
  assert.deepEqual(scaled("picture", { x: 0, y: 0, w: 100, h: 50 }, 2), { x: -50, y: -25, w: 200, h: 100 });
});
test("the knob turns in 15 degree steps unless free", () => {
  assert.equal(turned(0, -10), 0);
  assert.equal(turned(10, 0), 90);
  assert.equal(turned(-10, 0), 270);
  assert.equal(turned(10, -9.7, true), 46);
});
