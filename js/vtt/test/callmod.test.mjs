import test from "node:test";
import assert from "node:assert/strict";
import { callMod } from "../callmod.js";
import { effectBonuses } from "../effects.js";

const sheet = { stats: { wis: 14 }, combat: { proficiency_bonus: 3, initiative_bonus: 1 }, saves: { proficient: ["wis"] } };
const effects = { e1: { name: "Ward", save: 2 } };

test("a save bonus from effects counts for saves only", () => {
  assert.equal(effectBonuses(effects).save, 2);
  assert.equal(callMod(sheet, { kind: "save", key: "wis" }, effects).mod, 7);
  assert.equal(callMod(sheet, { kind: "save", key: "wis" }).mod, 5);
  for (const [kind, mod] of [["init", 1], ["ability", 2], ["skill", 2]]) assert.equal(callMod(sheet, { kind, key: kind === "skill" ? "insight" : "wis" }, effects).mod, mod);
});
