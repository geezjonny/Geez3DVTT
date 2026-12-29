import assert from "node:assert/strict";
import { test } from "node:test";
import { savedItems, bagEntry } from "../blockitem-use.js";
import { fromPreset, empower, cleanItem } from "../../core/blockitem-data.js";
import { addToBag } from "../lootroll.js";

test("saved items are checked, and land in a bag with their story and design", () => {
  const axe = empower(fromPreset("Axe"), 0), store = (v) => ({ getItem: () => v });
  assert.deepEqual(savedItems(store(JSON.stringify([axe, { format: "other" }, null]))), [axe]);
  assert.deepEqual(savedItems(store("not json")), []);
  const [it] = Object.values(addToBag(null, [bagEntry(axe)]));
  assert.equal(it.name, axe.name);
  assert.match(it.desc, /gap in armour/);
  const { fx, ...stored } = it.block; // the database drops empty lists, so fx may be missing
  assert.deepEqual(cleanItem(stored), axe);
  assert.equal(bagEntry(fromPreset("Sword")).desc, undefined);
});
