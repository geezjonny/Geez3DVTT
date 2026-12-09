import assert from "node:assert/strict";
import { test } from "node:test";
import { brickCourse, layWalls, onRow, rowOf , thin } from "../brickart.js";

const bounds = { x: 0, y: 0, cols: 20, rows: 20 };
const connected = (studs) => {
  const seen = new Set([studs.keys().next().value]);
  for (const k of seen) {
    const [x, z] = k.split(",").map(Number);
    for (const n of [`${x + 1},${z}`, `${x - 1},${z}`, `${x},${z + 1}`, `${x},${z - 1}`]) if (studs.has(n)) seen.add(n);
  }
  return seen.size === studs.size;
};

test("walls sit on a stud beside their grid line, inward at the map's edge", () => {
  for (let line = 1; line < 20; line++) assert.ok([line * 3, line * 3 - 1].includes(rowOf(false, line, bounds)));
  assert.equal(rowOf(true, 0, bounds), 0);
  assert.equal(rowOf(true, 20, bounds), 59);
});

test("moving a segment onto its row twice changes nothing", () => {
  const once = onRow([2, 7, 5, 7], bounds);
  assert.deepEqual(onRow(once, bounds), once);
});

test("corners and T junctions connect on every line", () => {
  for (let at = 1; at < 19; at++) {
    const corner = layWalls([{ seg: [at, at, at + 1, at], mat: "stone" }, { seg: [at, at, at, at + 1], mat: "stone" }], [], bounds);
    assert.ok(connected(corner.studs), `corner ${at}`);
    const tee = layWalls([{ seg: [at - 1, at, at + 1, at], mat: "stone" }, { seg: [at, at - 1, at, at], mat: "brick" }], [], bounds);
    assert.ok(connected(tee.studs), `tee ${at}`);
  }
});

test("every course covers each wall stud exactly once", () => {
  const { studs, slanted } = layWalls([{ seg: [1, 1, 6, 1], mat: "stone" }, { seg: [6, 1, 6, 5], mat: "wood" }, { seg: [1, 1, 3, 4], mat: "wood" }], [], bounds);
  assert.equal(slanted.length, 1);
  for (const course of [0, 1, 2]) assert.equal(brickCourse(studs, course).reduce((n, b) => n + b.len, 0), studs.size);
});

test("thinning drops triangles smaller than the grid and keeps the rest", () => {
  const big = [0, 0, 0, 1, 0, 0, 0, 1, 0], speck = [0, 0, 0, 0.001, 0, 0, 0, 0.001, 0];
  assert.deepEqual(thin([...big, ...speck], 0.1), big);
});
