import assert from "node:assert/strict";
import { test } from "node:test";
import { silhouette, HULL_STYLES } from "../hullmodel.js";

const rect = (cols, rows, x0, y0, x1, y1) => Array.from({ length: rows * 2 }, (_, y) => Array.from({ length: cols * 2 }, (_, x) => x >= x0 * 2 && x < x1 * 2 && y >= y0 * 2 && y < y1 * 2));

test("overlapping floor masks give one closed, smoothed ring with pointed ends", () => {
  const a = rect(14, 8, 1, 2, 9, 5), b = rect(14, 8, 6, 1, 13, 7), ring = silhouette([a, b], 14, 8);
  assert.deepEqual(ring[0], ring.at(-1));
  assert.equal(Math.min(...ring.map((p) => p.x)), 1);
  assert.equal(Math.max(...ring.map((p) => p.x)), 13);
  const open = ring.slice(0, -1);
  for (const x of [1, 13]) assert.equal(open.filter((p) => p.x === x).length, 1);
  assert.ok(ring.every((p) => Number.isFinite(p.x) && p.y >= 1 && p.y <= 7));
  assert.ok(ring.some((p) => p.y < 2)); assert.ok(ring.some((p) => p.y > 5));
  assert.deepEqual(ring, silhouette([b, a], 14, 8));
  const top = open.filter((p) => p.x > 1 && p.x < 13).slice(0, 24);
  assert.ok(top.every((p, i) => !i || Math.abs(p.y - top[i - 1].y) < 1));
});

test("empty, single-sample, disjoint and differently sized masks stay finite", () => {
  assert.deepEqual(silhouette([], 4, 4), []);
  for (const masks of [[[[true]]], [rect(2, 2, 0, 0, 1, 1), rect(8, 4, 6, 2, 8, 4)]]) {
    const ring = silhouette(masks, 8, 4); assert.deepEqual(ring[0], ring.at(-1));
    assert.ok(ring.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)));
  }
});

test("four hull styles specify inexpensive distinct fittings", () => {
  assert.deepEqual(Object.keys(HULL_STYLES), ["galleon", "brig", "longship", "barge"]);
  for (const s of Object.values(HULL_STYLES)) {
    assert.match(s.plank, /^#[a-f0-9]{6}$/); assert.equal(typeof s.posts, "boolean");
    for (const k of ["bulwark", "bow", "stern", "castle", "masts"]) assert.ok(Number.isFinite(s[k]) && s[k] >= 0);
    assert.ok(["square", "triangle", "none"].includes(s.sail)); assert.ok(s.masts <= 3);
  }
  assert.equal(HULL_STYLES.barge.masts, 0); assert.equal(HULL_STYLES.barge.sail, "none"); assert.ok(HULL_STYLES.galleon.castle > 0);
});
