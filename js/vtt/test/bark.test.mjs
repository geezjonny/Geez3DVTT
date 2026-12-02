import test from "node:test";
import assert from "node:assert";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../bark.js", import.meta.url), "utf8");
const abilityActive = new Function(`return ${src.slice(src.indexOf("function abilityActive"), src.indexOf("const GROW_MS"))}`)();
const barkActive = (pc) => abilityActive(pc, /bark/i);

test("bark shows only while a bark ability is running", () => {
  const pc = (left, label = "Bark Arm") => ({ effects: { x: { label } }, activeEffects: { "effects:x": { remainingMinutes: left } } });
  assert.equal(barkActive(pc(60)), true);
  assert.equal(barkActive(pc(-1)), true);
  assert.equal(barkActive(pc(0)), false);
  assert.equal(barkActive(pc(60, "Rage")), false);
  assert.equal(barkActive({ effects: { x: { label: "Bark Arm" } } }), false);
  assert.equal(barkActive(null), false);
  assert.equal(abilityActive(pc(60, "Bloodthirst"), /bloodthirst/i), true);
  assert.equal(abilityActive(pc(-1, "Queen of the Dead"), /queen of the dead/i), true);
});
