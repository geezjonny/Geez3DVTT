import test from "node:test";
import assert from "node:assert/strict";
import { DRAGON } from "../dragon-data.js";
import { sample } from "../keyframes.js";

const bones = []; (function walk(list) { for (const b of list) { bones.push(b); walk(b.k); } })(DRAGON.bones);

test("the baked dragon has unique bones and only uses its palette", () => {
  assert.equal(new Set(bones.map((b) => b.n)).size, bones.length);
  for (const { e } of bones) for (const p of e) for (const c of p.c || p.t.filter((_, i) => i % 4 === 3)) assert.ok(c === -1 || (c >= 0 && c < DRAGON.palette.length));
  for (const p of bones.flatMap((b) => b.e).filter((p) => p.v)) for (let i = 0; i < p.t.length; i += 4) for (let k = 0; k < 3; k++) assert.ok(p.t[i + k] * 3 < p.v.length);
});

test("the dragon's animations move bones that exist, and sampling gives numbers", () => {
  const names = new Set(bones.map((b) => b.n));
  assert.deepEqual(Object.keys(DRAGON.animations).sort(), ["flight", "mind_blast"]);
  for (const a of Object.values(DRAGON.animations)) {
    assert.ok(a.tracks.length > 0);
    for (const [bone, channel, keys] of a.tracks) {
      assert.ok(names.has(bone) && ["rotation", "position", "scale"].includes(channel));
      const list = keys.map(([time, smooth, ...v]) => ({ time, smooth: !!smooth, v }));
      for (const t of [0, a.len / 2, a.len]) assert.ok(sample(list, t).every(Number.isFinite));
    }
  }
});
