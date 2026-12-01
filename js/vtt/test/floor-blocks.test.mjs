import assert from "node:assert/strict";
import { test } from "node:test";
import { BLOCKS, SCATTER, layFloor, scatterFloor } from "../floor-blocks.js";

const row = (mat, from, to, y = 0, elev = 0) => Array.from({ length: to - from }, (_, i) => [`${from + i},${y}`, { mat, elev }]);

test("blocks fill each run of one floor and stay inside it", () => {
  for (const mat of Object.keys(BLOCKS)) {
    const blocks = layFloor(new Map([...row(mat, -3, 4), ...row(mat, 6, 7)])), { rows, gap } = BLOCKS[mat];
    for (let r = 0; r < rows; r++) {
      const line = blocks.filter((b) => Math.abs(b.z - (r + 0.5) / rows) < 1e-9);
      for (const [from, to] of [[-3, 4], [6, 7]]) {
        const inRun = line.filter((b) => b.x > from && b.x < to);
        assert.ok(Math.abs(inRun.reduce((s, b) => s + b.w + gap, 0) - (to - from)) < 1e-6, `${mat} fills ${from}..${to}`);
        for (const b of inRun) assert.ok(b.w > 0 && b.x - b.w / 2 >= from && b.x + b.w / 2 <= to, `${mat} stays in ${from}..${to}`);
      }
    }
  }
});

test("painted floors get no blocks, different floors do not share a board, and the layout repeats", () => {
  assert.deepEqual(layFloor(new Map(row("grass", 0, 3))), []);
  const cells = new Map([...row("wood", 0, 2), ...row("wood", 2, 4, 0, 40)]);
  for (const b of layFloor(cells)) assert.ok(b.elev ? b.x - b.w / 2 >= 2 : b.x + b.w / 2 <= 2);
  assert.deepEqual(layFloor(cells), layFloor(cells));
});

test("loose ground is strewn with bits that stay on their own squares", () => {
  for (const mat of Object.keys(SCATTER)) {
    const bits = scatterFloor(new Map(row(mat, -2, 3)));
    assert.equal(bits.length, 5 * SCATTER[mat].n);
    for (const b of bits) { const half = b.size * b.long / 2; assert.ok(b.x - half >= Math.floor(b.x) - 1e-9 && b.x + half <= Math.floor(b.x) + 1 + 1e-9 && b.z > 0 && b.z < 1, mat); }
    assert.ok(!BLOCKS[mat], `${mat} is not also laid in blocks`);
  }
  assert.deepEqual(scatterFloor(new Map(row("wood", 0, 3))), []);
});
