// node js/vtt/test/blockitem.test.mjs
import assert from "node:assert/strict";
import { CARDS } from "../../core/cards.js";
import { PRESETS, cleanItem, fromPreset, rollItem, empower, reshape } from "../../core/blockitem-data.js";

for (const name of Object.keys(PRESETS)) assert.deepEqual(cleanItem(fromPreset(name)), fromPreset(name));
let seed = 1;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
for (let i = 0; i < 500; i++) {
  const item = rollItem(random);
  assert.ok(item.name && item.card >= 0);
  assert.deepEqual(cleanItem(JSON.parse(JSON.stringify(item))), item);
}
const bad = cleanItem({ format: "blockitem", form: "toString", outline: [[null, "x"]], thick: 99, guard: "no", fx: ["flame", "no"], card: 1e9, metal: "red" });
assert.equal(bad.form, "mirror");
assert.ok(bad.outline.length >= 3 && bad.thick === 3 && bad.guard === "none" && bad.card === -1 && bad.metal === "#c4cad3");
assert.deepEqual(bad.fx, []);
// the effect decides the FX
for (const [i, card] of CARDS.entries()) assert.equal(empower(fromPreset("Sword"), i).fx.length, card.fx.split(" ").length, card.title);
const ice = empower(fromPreset("Axe"), CARDS.findIndex((c) => c.title.startsWith("Winterbite")));
assert.deepEqual(ice.fx, ["frost"]);
assert.equal(reshape(ice, "Spear").name, "Winterbite Spear");
assert.equal(reshape({ ...ice, name: "Bob" }, "Spear").name, "Bob");
assert.throws(() => cleanItem({ format: "other" }));
console.log("blockitem ok");
