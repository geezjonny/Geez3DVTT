import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { propParts } from "../../core/propmodels.js"; import { modelName } from "../propstate.js";

const source = readFileSync(new URL("../draw.js", import.meta.url), "utf8");
const kinds = [...new Set(source.match(/const PROP_NAMES = `([^`]+)`/)[1].split(" "))];
const byView = ["stairs", "ladder", "portal"];

test("every catalog prop has a model with sane, light geometry", () => {
  for (const kind of kinds.filter((k) => !byView.includes(k))) {
    const parts = propParts(kind);
    assert.ok(parts?.length, `${kind} has no model`);
    assert.ok(parts.length <= 60, `${kind} has ${parts.length} shapes`);
    for (const p of parts) assert.ok([...p.a, ...p.at, ...(p.rot || [])].every(Number.isFinite), `${kind} has a bad number`);
  }
});

test("every trap and trigger has a model for each state it can show", async () => {
  const { KINDS, statesOf } = await import("../../puzzle/objects.js");
  for (const kind of Object.keys(KINDS).filter((k) => !["door", "light", "switch", "button", "plate", "tripwire"].includes(k))) for (const n of statesOf({ kind }).keys()) {
    const parts = propParts(`trap_${kind}:${n}`);
    assert.ok(parts?.length && parts.length <= 60, `trap_${kind}:${n}`);
    for (const p of parts) assert.ok([...p.a, ...p.at, ...(p.rot || [])].every(Number.isFinite), `trap_${kind}:${n} has a bad number`);
  }
});

test("a trap or trigger picks the model for its state", () => {
  assert.equal(modelName({ kind: "switch", state: "on" }), "lever_on");
  assert.equal(modelName({ kind: "plate", state: "down" }), "plate_down");
  assert.equal(modelName({ kind: "tripwire", state: "clear", len: 5 }), "tripwire:5");
});

test("unknown kinds have no model", () => {
  assert.equal(propParts("toString"), null);
  assert.equal(propParts("decal_nope"), null);
});
