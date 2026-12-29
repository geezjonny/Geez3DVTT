// js/core holds copies: the originals are in GeezCreateAPI/kit (python kit/publish.py writes them here).
import assert from "node:assert/strict";
import { test } from "node:test";
import { existsSync, readdirSync, readFileSync } from "node:fs";

const kit = new URL("../../../../GeezCreateAPI/kit/", import.meta.url), core = new URL("../../core/", import.meta.url), own = new URL("../", import.meta.url);
const text = (f) => readFileSync(f, "utf8").replace(/\r\n/g, "\n");
test("js/core is what GeezCreateAPI/kit has", { skip: !existsSync(kit) && "GeezCreateAPI is not next to this folder" }, () => {
  for (const f of readdirSync(core).filter((f) => f.endsWith(".js") && f !== "library.js")) assert.ok(existsSync(new URL(f, kit)) && text(new URL(f, core)) === text(new URL(f, kit)), `${f} differs: change it in GeezCreateAPI/kit, then run publish.py`);
});
test("everything loaded from js/core is there, and the core loads nothing of the table", () => {
  for (const f of readdirSync(own).filter((f) => f.endsWith(".js"))) for (const [, n] of text(new URL(f, own)).matchAll(/["']\.\.\/core\/([\w-]+\.js)/g)) assert.ok(existsSync(new URL(n, core)), `${f} loads ${n}`);
  for (const f of readdirSync(core)) for (const [, from] of text(new URL(f, core)).matchAll(/(?:from|import)\s*\(?\s*["'](\.[^"']+)["']/g)) assert.ok(existsSync(new URL(from, core)) && !from.startsWith(".."), `${f} loads ${from}`);
});
