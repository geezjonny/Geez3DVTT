import assert from "node:assert/strict";
import { test } from "node:test";
import { roomProps } from "../room.js";

const rect = { x: 40, y: 80, w: 160, h: 120 };   // 4 x 3 squares
test("room props line the walls, facing in, one to a square", () => {
  const four = roomProps(rect, ["a", "b", "c", "d"]);
  assert.deepEqual(four[0], { kind: "a", x: 140, y: 100, rot: 0 });
  const all = roomProps(rect, Array(20).fill("a"));
  assert.equal(all.length, 12);
  assert.equal(new Set(all.map((p) => `${p.x},${p.y}`)).size, 12);
  assert.ok(all.every((p) => p.x > 40 && p.x < 200 && p.y > 80 && p.y < 200));
  assert.deepEqual(roomProps({ x: 0, y: 0, w: 40, h: 40 }, ["a", "b"]), [{ kind: "a", x: 20, y: 20, rot: 0 }]);
});
