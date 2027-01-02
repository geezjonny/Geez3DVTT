// js/core: figures, items, props and surfaces, shared by the table and the creator pages.
import assert from "node:assert/strict";
import { test } from "node:test";
import { existsSync, readdirSync, readFileSync } from "node:fs";

const core = new URL("../../core/", import.meta.url), own = new URL("../", import.meta.url);
const text = (f) => readFileSync(f, "utf8").replace(/\r\n/g, "\n");
test("everything loaded from js/core is there, and the core loads nothing of the table", () => {
  for (const f of readdirSync(own).filter((f) => f.endsWith(".js"))) for (const [, n] of text(new URL(f, own)).matchAll(/["']\.\.\/core\/([\w-]+\.js)/g)) assert.ok(existsSync(new URL(n, core)), `${f} loads ${n}`);
  for (const f of readdirSync(core)) for (const [, from] of text(new URL(f, core)).matchAll(/(?:from|import)\s*\(?\s*["'](\.[^"']+)["']/g)) assert.ok(existsSync(new URL(from, core)) && !from.startsWith(".."), `${f} loads ${from}`);
});
