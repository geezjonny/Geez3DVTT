import assert from "node:assert/strict";
import { test } from "node:test";
import { modelName, topShapes, bounds } from "../topview.js";
import { propParts } from "../propmodels.js";
import { KINDS, statesOf } from "../../puzzle/objects.js";

test("every modelled trap and trigger has a top view in each of its states", () => {
  let seen = 0;
  for (const kind of Object.keys(KINDS)) for (const state of statesOf({ kind })) {
    const parts = propParts(modelName({ kind, state })); if (!parts) continue;
    const shapes = topShapes(parts), box = bounds(shapes);
    assert.ok(shapes.every((s) => s.pts.length > 2 && s.pts.flat().every(Number.isFinite)), `${kind} ${state}`);
    assert.ok(box.w > 0.05 && box.w < 8 && box.h > 0.05 && box.h < 8, `${kind} ${state}: ${box.w} x ${box.h}`);
    seen++;
  }
  assert.ok(seen > 10);
});

test("a plate is a square seen from above, and a tripwire is as long as it says", () => {
  const plate = bounds(topShapes(propParts("plate")));
  assert.ok(Math.abs(plate.w - 0.96) < 0.01 && Math.abs(plate.h - 0.96) < 0.01);
  assert.ok(bounds(topShapes(propParts(modelName({ kind: "tripwire", state: "clear", len: 5 })))).w > 4.8);
});
