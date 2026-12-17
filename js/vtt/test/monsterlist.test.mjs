import assert from "node:assert/strict";
import { test } from "node:test";
import { MONSTER_LIST } from "../monsterlist-data.js";
import { cleanCreature, MONSTER_PARTS, PRESETS } from "../blockcreature-data.js";

test("every listed monster uses only choices the maker has", () => {
  const names = Object.values(MONSTER_LIST).flatMap(Object.keys);
  assert.equal(new Set(names).size, names.length, "a name is listed twice");
  for (const [name, code] of Object.values(MONSTER_LIST).flatMap(Object.entries)) {
    assert.ok(Object.keys(PRESETS).some((p) => Object.entries(PRESETS[p]).some(([k, v]) => code[k] === v)), name);
    const clean = cleanCreature(code);
    for (const k of Object.keys(MONSTER_PARTS)) if (code[k] !== undefined) assert.equal(clean[k], code[k], `${name}: ${k}`);
  }
});
