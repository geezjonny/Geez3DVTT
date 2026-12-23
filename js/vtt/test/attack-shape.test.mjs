import test from "node:test";
import assert from "node:assert/strict";
import { targetsOf } from "../attack-shape.js";

const a = { x: 20, y: 20 }, c = { x: 100, y: 20 }, ball = { area: { type: "sphere", size: 2 } };

test("a single attack finds a token that stands off-centre, not its neighbour", () => {
  const tokens = { me: { x: 20, y: 20 }, orc: { x: 112, y: 9 }, rat: { x: 140, y: 20 } };
  assert.deepEqual(targetsOf({}, a, c, tokens, "me"), ["orc"]);
  assert.deepEqual(targetsOf({}, a, a, tokens, "me"), []);   // never yourself...
  assert.deepEqual(targetsOf({ heal: true }, a, a, tokens, "me"), ["me"]);   // ...unless it heals
});
test("only the floor being looked at is hit", () => {
  const tokens = { down: { x: 100, y: 20 }, up: { x: 100, y: 20, lv: 1 } };
  assert.deepEqual(targetsOf(ball, a, c, tokens, "me"), ["down"]);
  assert.deepEqual(targetsOf(ball, a, c, tokens, "me", 1), ["up"]);
  assert.deepEqual(targetsOf({}, a, c, tokens, "me", 1), ["up"]);
});
test("a big creature is hit on any square it fills", () => {
  const tokens = { giant: { x: 220, y: 20, size: 3 } };
  assert.deepEqual(targetsOf({}, a, { x: 180, y: 20 }, tokens, "me"), ["giant"]);
  assert.deepEqual(targetsOf(ball, a, c, tokens, "me"), ["giant"]);
  assert.deepEqual(targetsOf(ball, a, c, { man: { x: 220, y: 20 } }, "me"), []);
});
