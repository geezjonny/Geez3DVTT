import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { LOOT_TIERS, generateLoot, addToBag, addCoins, takeFromChest } from "../lootroll.js";

const read = (f) => JSON.parse(readFileSync(new URL(`../../../sheets/data/${f}`, import.meta.url), "utf8"));
const reference = [...read("equipment.json"), ...read("magic_items.json")];

test("every tier rolls coins in range, gear and one magic item of its rarity", () => {
  for (const random of [() => 0, () => 0.5, () => 0.999999]) LOOT_TIERS.forEach((rules, i) => {
    const { coins, items } = generateLoot(i + 1, reference, random);
    assert.deepEqual(Object.keys(coins), Object.keys(rules.coins));
    for (const [k, n] of Object.entries(coins)) assert.ok(n >= rules.coins[k][0] && n <= rules.coins[k][1]);
    assert.ok(items.length >= 3 && items.length <= 5);
    for (const item of items) assert.ok(item.name && item.qty >= 1 && item.qty <= 3);
    assert.ok(rules.rarity.includes(reference.find((r) => r.name === items.at(-1).name).rarity.name));
  });
  assert.throws(() => generateLoot(5, reference));
});

test("giving adds to what is carried and leaves the original alone", () => {
  const bag = { a: { name: "Rope", qty: 1 } };
  const out = addToBag(bag, [{ name: "rope", qty: 2 }, { name: "Torch", qty: 3 }], () => "b");
  assert.equal(out.a.qty, 3); assert.equal(out.b.name, "Torch"); assert.equal(out.b.qty, 3); assert.equal(bag.a.qty, 1);
  assert.deepEqual(addCoins({ gp: 5, sp: 1 }, { gp: 10, pp: 2 }), { gp: 15, sp: 1, pp: 2 });
  assert.deepEqual(addCoins(null, { cp: 4 }), { cp: 4 });
});

test("taking from a chest moves it once, and puts it back if the sheet does not save", async () => {
  const data = { "c/inventory/a": { name: "Rope", qty: 2 }, "c/coin_purse": { gp: 5 }, "characters/pcs/p/coin_purse": { gp: 1 } };
  const txn = async (path, fn) => { const next = fn(data[path] ?? null); if (next === undefined) return false; data[path] = next; return true; };
  const store = { txn, txnAt: async (path, fn) => { await txn(path, fn); return { committed: true }; } };
  assert.equal(await takeFromChest(store, "c", "p", { key: "a" }), "You took Rope.");
  assert.equal(data["c/inventory/a"], null);
  assert.deepEqual(Object.values(data["characters/pcs/p/inventory"]).map((i) => [i.name, i.qty]), [["Rope", 2]]);
  assert.equal(await takeFromChest(store, "c", "p", { key: "a" }), "Someone else took that.");
  const broken = { txn, txnAt: async () => { throw new Error("offline"); } };
  assert.match(await takeFromChest(broken, "c", "p", null), /still in the chest/);
  assert.deepEqual(data["c/coin_purse"], { gp: 5 });
  await takeFromChest(store, "c", "p", null);
  assert.deepEqual(data["characters/pcs/p/coin_purse"], { gp: 6 });
});
