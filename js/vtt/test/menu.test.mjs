import assert from "node:assert/strict";
import { test } from "node:test";
import { isExtra } from "../menu.js";

test("only the occasional menu buttons fold away", () => {
  for (const l of ["Replace all like this...", "Add glow", "Remove fire", "Disable movement", "Light: hold torch", "Tag as guard", "Picture…", "Turn right 15°", "Disconnect all", "3D mini…", "Snapshot to picture ship (replaces it)"]) assert.ok(isExtra(l), l);
  for (const l of ["Open", "Lock", "Logic", "Connect", "Delete", "Delete token", "Duplicate", "Hide from players", "Add to initiative", "Inventory", "⚔ Attack…", "Add", "Turn light off"]) assert.ok(!isExtra(l), l);
});
