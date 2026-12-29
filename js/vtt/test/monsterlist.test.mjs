import assert from "node:assert/strict";
import { test } from "node:test";
import { MONSTER_LIST } from "../../core/monsterlist-data.js";
import { cleanCreature, MONSTER_PARTS, PRESETS } from "../../core/blockcreature-data.js";
import { folkHero, cleanHero } from "../../core/blockfolk-data.js";

test("every listed monster uses only choices the maker has", () => {
  const names = Object.values(MONSTER_LIST).flatMap(Object.keys);
  assert.equal(new Set(names).size, names.length, "a name is listed twice");
  for (const [name, code] of Object.values(MONSTER_LIST).flatMap(Object.entries)) {
    assert.ok(Object.keys(PRESETS).some((p) => Object.entries(PRESETS[p]).some(([k, v]) => code[k] === v)), name);
    const clean = cleanCreature(code);
    for (const k of Object.keys(MONSTER_PARTS)) if (code[k] !== undefined) assert.equal(clean[k], code[k], `${name}: ${k}`);
  }
});

test("people among the monsters are drawn as their race, dressed, and no two humanoids alike", () => {
  const seen = new Set();
  for (const [name, code] of Object.entries(MONSTER_LIST.Humanoids)) {
    const hero = folkHero(cleanCreature(code)), clean = cleanHero(hero);
    assert.equal(hero.race, code.folk, name);
    for (const k of ["style", "hat", "main", "off", "skin", "hairC", "top", "bot", "trim"]) assert.equal(clean[k], hero[k], `${name}: ${k}`);
    seen.add([hero.race, hero.style, hero.hat, hero.main].join());
  }
  assert.equal(seen.size, Object.keys(MONSTER_LIST.Humanoids).length);
});

test("the ettin has two heads, the cyclops one eye, and codes from before that choice keep one head", () => {
  const all = Object.assign({}, ...Object.values(MONSTER_LIST));
  assert.equal(cleanCreature(all.Ettin).heads, "two");
  assert.equal(cleanCreature(all.Cyclops).eyes, 1);
  assert.equal(cleanCreature({ creature: "monster", body: "brute" }).heads, "one");
});
