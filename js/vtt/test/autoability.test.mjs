import test from "node:test";
import assert from "node:assert";
import { autoActivate } from "../autoability.js";

const pc = (hp, over = {}) => ({ combat: { hp_current: hp, hp_max: 50 }, feats: { b: { label: "Bloodthirst", max: 1, current: 1, duration_minutes: 0, auto_hp_percent: 30, ...over } } });

test("turns on at 30% HP, spending the day's use", () => {
  const out = autoActivate(pc(15));
  assert.deepEqual(out.activeEffects, { "feats:b": { remainingMinutes: -1 } });
  assert.equal(out.feats.b.current, 0);
});

test("stays off above 30%, when down, spent, already on, or not automatic", () => {
  for (const p of [pc(16), pc(0), pc(10, { current: 0 }), pc(10, { auto_hp_percent: undefined }), { ...pc(10), activeEffects: { "feats:b": { remainingMinutes: -1 } } }, null])
    assert.equal(autoActivate(p), undefined);
});
