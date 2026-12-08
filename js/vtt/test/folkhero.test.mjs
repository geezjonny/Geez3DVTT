import test from "node:test";
import assert from "node:assert/strict";
import { clean, fromHero, partNames } from "../folk.js";

test("a humanoid Blockfolk hero becomes a recipe the creator accepts unchanged", () => {
  const out = fromHero({ race: "Tiefling", cls: "Fighter", sex: "female", hair: "long", beard: "long", style: "plate", skin: "#c94a4a", hairC: "#2a1d14", top: "#8a2f2f", hat: "none" });
  assert.deepEqual(clean(out.recipe), { ...out.recipe, weapon: "yes", trinkets: "yes" });
  assert.equal(out.recipe.beard, "no");
  assert.equal(out.horns, true);
  assert.ok(partNames(out.recipe).includes("female_ranger_body"));
});

test("beast races, monsters and empty tokens keep what they had", () => {
  for (const mini of [{ race: "Dragonborn" }, { creature: "octopus" }, { race: "constructor" }, undefined]) assert.equal(fromHero(mini), null);
});
