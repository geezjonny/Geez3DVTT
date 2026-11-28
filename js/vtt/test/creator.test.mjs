import assert from "node:assert/strict";
import { test } from "node:test";
import { creatorStore } from "../creator.js";
import { cleanHero, switchHero, RACES, CLASSES } from "../blockfolk-data.js";
import { cleanCreature, fitToToken, switchLimbs, MONSTER_SLIDERS } from "../blockcreature-data.js";

const memory = () => {
  const kept = new Map(), storage = { full: false, kept, getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => { if (storage.full) throw new Error("full"); kept.set(k, String(v)); } };
  return storage;
};
const names = (store) => store.list().map((c) => c.name);

test("saving needs a name and asks before replacing a different creature of that name", () => {
  const store = creatorStore("k", memory()), no = () => false;
  assert.equal(store.save({ name: " " }, no), "noname");
  assert.equal(store.save({ name: "Bo", hat: "cap" }, no), "saved");
  assert.equal(store.save({ name: "Bo", hat: "cap" }, no), "saved"); // unchanged: nothing to ask
  assert.equal(store.save({ name: "Bo", hat: "helm" }, no), "kept");
  assert.equal(store.list()[0].hat, "cap");
  assert.equal(store.save({ name: "Bo", hat: "helm" }, () => true), "saved");
  assert.deepEqual([names(store), store.list()[0].hat], [["Bo"], "helm"]);
});

test("a removed creature goes back where it was", () => {
  const store = creatorStore("k", memory());
  for (const name of ["a", "b", "c"]) store.save({ name }, () => true);
  const back = store.remove({ name: "b" });
  assert.deepEqual(names(store), ["a", "c"]);
  back();
  assert.deepEqual(names(store), ["a", "b", "c"]);
  assert.equal(store.remove({ name: "nobody" }), null);
});

test("a refused write is reported and nothing already saved is lost", () => {
  const storage = memory(), store = creatorStore("k", storage);
  store.save({ name: "a" }, () => true);
  storage.full = true;
  assert.equal(store.save({ name: "b" }, () => true), "failed");
  assert.deepEqual(names(store), ["a", "b"]);
  storage.full = false;
  assert.equal(store.save({ name: "c" }, () => true), "saved");
  assert.deepEqual(names(creatorStore("k", storage)), ["a", "b", "c"]);
});

test("an unreadable saved list is set aside, not overwritten", () => {
  const storage = memory();
  storage.setItem("k", "not json");
  const store = creatorStore("k", storage);
  assert.deepEqual(store.list(), []);
  store.save({ name: "a" }, () => true);
  assert.equal(storage.getItem("k-broken"), "not json");
});

test("each finished change can be undone, and the latest one is the draft", () => {
  const store = creatorStore("k", memory()), past = store.history({ n: 0 });
  past.commit({ n: 1 }); past.commit({ n: 1 }); past.commit({ n: 2 });
  assert.deepEqual([past.length, store.draft()], [2, { n: 2 }]);
  assert.deepEqual(past.undo({ n: 3 }), { n: 2 }); // an uncommitted edit counts as a step
  assert.deepEqual(past.undo({ n: 2 }), { n: 1 });
  assert.deepEqual([past.undo({ n: 1 }), past.undo({ n: 0 }), store.draft()], [{ n: 0 }, null, { n: 0 }]);
});

test("a new class or race changes only what was left at its starting value", () => {
  let h = cleanHero({ race: "Human", cls: "Fighter" });
  h = { ...h, top: "#123456", hat: "crown", legs: "peg" };
  const wizard = switchHero(h, "cls", "Wizard");
  assert.deepEqual([wizard.top, wizard.hat, wizard.style, wizard.main], ["#123456", "crown", CLASSES.Wizard.style, CLASSES.Wizard.main]);
  const centaur = switchHero(wizard, "race", "Centaur");
  assert.deepEqual([centaur.legs, centaur.head, centaur.top], ["peg", "heroic", "#123456"]);
  assert.equal(switchHero(switchHero(h, "race", "Fairy"), "race", "Human").cape, CLASSES.Fighter.cape);
});

test("a swatch skin follows the race, a custom or shared one stays", () => {
  const h = cleanHero({ race: "Human", cls: "Bard", skin: RACES.Human.skins[2] });
  assert.equal(switchHero(h, "race", "Halfling").skin, h.skin);
  assert.equal(switchHero(h, "race", "Dragonborn").skin, RACES.Dragonborn.skins[0]);
  assert.equal(switchHero({ ...h, skin: "#00ff00" }, "race", "Dragonborn").skin, "#00ff00");
});

test("the body choice only drops or adds the race's own beard", () => {
  const dwarf = cleanHero({ race: "Dwarf", cls: "Cleric" }), woman = switchHero(dwarf, "sex", "female");
  assert.deepEqual([woman.beard, switchHero(woman, "sex", "male").beard], ["none", "long"]);
  assert.equal(switchHero({ ...dwarf, beard: "short" }, "sex", "female").beard, "short");
});

test("a monster put on a token keeps its creator size without stacking", () => {
  const [lo, hi, , step] = MONSTER_SLIDERS.size;
  for (let size = lo; size <= hi + 1e-9; size += step) {
    const fit = fitToToken(cleanCreature({ creature: "monster", size }));
    assert.ok(Math.abs(fit.size * fit.mini.size - size) < 1e-9, `${size}`);
    assert.equal(cleanCreature(fit.mini).size, fit.mini.size);
  }
  assert.equal(fitToToken({ size: 1.6 }).size, 2);
});

test("spider legs start at eight, a chosen number stays, and legs come in pairs", () => {
  const plain = cleanCreature({ creature: "monster" }), spider = switchLimbs(plain, "spider");
  assert.deepEqual([plain.count, spider.count, switchLimbs(spider, "legs").count], [4, 8, 4]);
  assert.equal(switchLimbs({ ...spider, count: 6 }, "legs").count, 6);
  assert.equal(cleanCreature({ creature: "monster", limbs: "spider" }).count, 8);
  assert.deepEqual(["legs", "tentacles"].map((limbs) => cleanCreature({ creature: "monster", limbs, count: 3 }).count), [4, 3]);
});
