import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { paintTile } from "../floor-textures.js";

// A stand-in 2D context that writes down what was drawn.
function record(name) {
  const calls = [], g = new Proxy({}, { get: (t, k) => (k in t ? t[k] : (...a) => { calls.push([k, ...a]); }), set: (t, k, v) => { calls.push([k, v]); t[k] = v; return true; } });
  paintTile(g, name, "#6b4a2a"); return calls;
}

test("every floor material has its own pattern, the same each time", () => {
  const list = /FLOOR_MATS = (\[[^\]]+\])/.exec(readFileSync(new URL("../tools.js", import.meta.url), "utf8"))[1], mats = JSON.parse(list);
  const drawn = mats.map(record), grit = record("nothing-by-this-name").length;
  assert.equal(new Set(drawn.map((d) => JSON.stringify(d))).size, mats.length);
  mats.forEach((m, i) => assert.ok(drawn[i].length > grit + 20, `${m} is only grit`));
  assert.deepEqual(record("wood"), drawn[mats.indexOf("wood")]);
  assert.ok(drawn.flat(3).every((v) => typeof v !== "number" || Number.isFinite(v)), "no broken coordinates");
});
