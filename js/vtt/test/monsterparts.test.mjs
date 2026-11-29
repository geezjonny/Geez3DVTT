import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { MONSTER_PARTS } from "../monsterparts-data.js";

const root = new URL("../../../", import.meta.url);

test("the editable dragon has finite, nondegenerate triangles and named colour slots", () => {
  const source = JSON.parse(readFileSync(new URL("art/monster_heads.bbmodel", root)));
  assert.equal(source.name, "monster_heads");
  assert.equal(source.elements.length, Object.keys(MONSTER_PARTS).length);
  let triangles = 0;
  for (const { v, f } of Object.values(MONSTER_PARTS)) {
    assert.ok(v.every(Number.isFinite));
    for (const [slot, ids] of Object.entries(f)) {
      assert.ok(["skin", "accent", "dark", "glow", "bone"].includes(slot));
      assert.equal(ids.length % 3, 0);
      triangles += ids.length / 3;
      for (let i = 0; i < ids.length; i += 3) {
        const [a, b, c] = ids.slice(i, i + 3).map((id) => {
          assert.ok(Number.isInteger(id) && id >= 0 && id * 3 + 2 < v.length);
          return v.slice(id * 3, id * 3 + 3);
        });
        const u = b.map((n, j) => n - a[j]), w = c.map((n, j) => n - a[j]);
        assert.ok(Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) > 0);
      }
    }
  }
  assert.equal(triangles, 140);
});

test("the shared converter reproduces both data files byte for byte", () => {
  const dir = mkdtempSync(join(tmpdir(), "geez-heads-"));
  try {
    for (const [source, data, args] of [["race_heads", "raceparts", []], ["monster_heads", "monsterparts", ["--monster"]]]) {
      const out = join(dir, data + ".js");
      execFileSync(process.execPath, ["tools/blockbench-parts.cjs", `art/${source}.bbmodel`, out, ...args], { cwd: fileURLToPath(root) });
      // Git on Windows may check the data file out with CRLF
      const text = (file) => readFileSync(file, "utf8").replaceAll("\r\n", "\n");
      assert.equal(text(out), text(new URL(`js/vtt/${data}-data.js`, root)));
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
