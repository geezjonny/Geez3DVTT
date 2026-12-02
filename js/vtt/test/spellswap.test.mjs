import test from "node:test";
import assert from "node:assert";
import { swapSpells } from "../spellswap.js";

test("healing leaves and necromancy joins only while the effect is on", () => {
  const pc = { spellcasting: { spells: [{ name: "Cure Wounds" }, { name: "Bless" }] }, feats: { q: { spell_swap: { remove: ["Cure Wounds"], add: [{ name: "Inflict Wounds" }] } } } };
  const names = () => swapSpells(pc).map((s) => s.name);
  assert.deepEqual(names(), ["Cure Wounds", "Bless"]);
  pc.activeEffects = { "feats:q": { remainingMinutes: -1 } };
  assert.deepEqual(names(), ["Bless", "Inflict Wounds"]);
});
