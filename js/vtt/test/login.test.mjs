import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { GM, PLAYERS, accountsFor, maySee, reason, dbFetch } from "../../login.js";

test("a GM page takes only the GM account; player pages take both", () => {
  assert.deepEqual(accountsFor(true), [GM]);
  assert.equal(maySee({ email: PLAYERS }, true), false);
  assert.equal(maySee({ email: PLAYERS }, false), true);
  assert.equal(maySee({ email: GM }, false), true);
  assert.equal(maySee(null, false), false);
  assert.equal(maySee({ email: "someone@else.example" }, false), false);
  assert.match(reason("auth/invalid-credential"), /not the password/);
});
test("without a login dbFetch leaves the address alone", async () => {
  const real = globalThis.fetch; globalThis.fetch = async (url) => url;
  try { assert.equal(await dbFetch("https://x/y.json"), "https://x/y.json"); } finally { globalThis.fetch = real; }
});
test("the rules name exactly these two accounts, and open nothing to strangers", () => {
  const text = readFileSync(new URL("../../../database.rules.json", import.meta.url), "utf8"), rules = [];
  JSON.parse(text, (k, v) => { if (k === ".read" || k === ".write") rules.push(v); return v; });
  assert.ok(rules.length > 10 && rules.every((r) => typeof r === "string" && r.startsWith("auth != null && ")));
  assert.deepEqual([...new Set(text.match(/[\w.]+@[\w.]+/g))].sort(), [GM, PLAYERS].sort());
});
