import assert from "node:assert/strict";
import { test } from "node:test";
import { pictureCells, nameFrom } from "../dropsize.js";

test("a dropped picture is sized by its name or its pixels, keeping its shape", () => {
  assert.deepEqual(pictureCells({ width: 700, height: 350 }, "boat", 30), { cols: 10, rows: 5, ppg: 70 });
  assert.deepEqual(pictureCells({ width: 1200, height: 3000 }, "ship 12x30", 40), { cols: 12, rows: 30, ppg: 100 });
  assert.deepEqual(pictureCells({ width: 700, height: 7000 }, "mast", 30), { cols: 3, rows: 30, ppg: 233 });
  assert.equal(pictureCells({ width: 10, height: 10 }, "dot", 30).cols, 1);
  assert.equal(nameFrom("Sloop.final.png"), "Sloop.final");
  assert.equal(nameFrom(""), "Picture");
});
