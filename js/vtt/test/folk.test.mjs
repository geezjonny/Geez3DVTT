import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CHOICES, TINTS, BUILDS, clean, partNames, shiftFor } from "../folk.js";

test("every choice has its piece in folk_parts.glb and its tint", () => {
  const glb = readFileSync(new URL("../../../art/folk_parts.glb", import.meta.url));
  const names = new Set(JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12))).nodes.map((n) => n.name));
  const keys = (k) => Object.keys(CHOICES[k][1]);
  for (const race of keys("race"))
    for (const k of ["sex", "top", "arms", "legs", "feet", "hair", "beard", "hood", "pauldron", "weapon", "trinkets"])
      for (const sex of keys("sex"))
        for (const value of keys(k))
          for (const name of partNames({ race, sex, [k]: value })) assert.ok(names.has(name), name);
  for (const [k, table] of Object.entries(TINTS)) assert.deepEqual(Object.keys(table), keys(k));
  assert.deepEqual(Object.keys(BUILDS), keys("build"));
});

test("hair moves down onto the lower female head and up onto the male one", () => {
  assert.ok(shiftFor("hair_parted", "female")[1] < 0);
  assert.ok(shiftFor("hair_long", "male")[1] > 0);
  assert.equal(shiftFor("hair_long", "female"), null);
  assert.equal(shiftFor("female_hood", "female"), null);
});

test("a bad link falls back to the first choice, and a hood replaces the hair", () => {
  assert.equal(clean({ sex: "toString", hair: "<b>" }).sex, "male");
  assert.equal(clean({ hair: "<b>" }).hair, "parted");
  assert.ok(!partNames({ hood: "yes", hair: "long" }).includes("hair_long"));
});
