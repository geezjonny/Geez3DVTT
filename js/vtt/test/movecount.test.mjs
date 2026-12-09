import assert from "node:assert/strict";
import { test } from "node:test";
import { track } from "../movecount-rules.js";

test("moves add up along the path, diagonals counting 5 ft", () => {
  let m = track(null, "a", 1, { x: 20, y: 20 });
  assert.equal(m.ft, 0);
  m = track(m, "a", 1, { x: 140, y: 60 });
  assert.equal(m.ft, 15);
  m = track(m, "a", 1, { x: 140, y: 140 });
  assert.equal(m.ft, 25);
  assert.equal(track(m, "a", 1, { x: 140, y: 140 }), m);
});

test("a new turn or round starts again, and so does going back to the start", () => {
  const moved = track(track(null, "a", 1, { x: 20, y: 20 }), "a", 1, { x: 100, y: 20 });
  assert.equal(track(moved, "b", 1, { x: 20, y: 20 }).ft, 0);
  assert.equal(track(moved, "a", 2, { x: 100, y: 20 }).ft, 0);
  assert.equal(track(moved, "a", 1, { x: 20, y: 20 }).ft, 0);
});
