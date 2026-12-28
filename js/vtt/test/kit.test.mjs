// These files are copies: the originals are in GeezViewer/kit (python kit/publish.py writes them here).
import assert from "node:assert/strict";
import { test } from "node:test";
import { existsSync, readdirSync, readFileSync } from "node:fs";

const kit = new URL("../../../../GeezViewer/kit/", import.meta.url), text = (f) => readFileSync(f, "utf8").replace(/\r\n/g, "\n");
test("the figures, items and props are the ones in GeezViewer/kit", { skip: !existsSync(kit) && "GeezViewer is not next to this folder" }, () => {
  for (const f of readdirSync(kit).filter((f) => f.endsWith(".js"))) assert.ok(text(new URL("../" + f, import.meta.url)) === text(new URL(f, kit)), `${f} differs: change it in GeezViewer/kit, then run publish.py`);
});
