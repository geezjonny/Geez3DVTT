import test from "node:test";
import assert from "node:assert/strict";
import { attachment, follow } from "../attach.js";
import { moveVehicle, turnVehicle } from "../vehicles.js";

const apply = (state, changes) => {
  for (const [path, v] of Object.entries(changes)) { const keys = path.split("/"), last = keys.pop(); keys.reduce((o, k) => (o[k] ||= {}), state)[last] = v; }
};
const settle = (state) => { for (let i = 0; i < 5; i++) apply(state, follow(state)); };
const table = () => ({ tokens: { a: { x: 60, y: 20 }, b: { x: 20, y: 20 } }, objects: {}, map: { props: { p: { x: 100, y: 100 } }, vehicles: { v: { x: 0, y: 0, w: 80, h: 80 } } } });

test("an attached token is carried, turned and taken between floors, and still moves on its own", () => {
  const s = table(); s.tokens.a.on = attachment(s, "a", "tokens/b");
  assert.deepEqual(follow(s), {});
  Object.assign(s.tokens.b, { x: 100, lv: 1 }); settle(s);
  assert.deepEqual([s.tokens.a.x, s.tokens.a.y, s.tokens.a.lv], [140, 20, 1]);
  s.tokens.b.rot = 90; settle(s);
  assert.deepEqual([s.tokens.a.x, s.tokens.a.y, s.tokens.a.rot], [100, 60, 90]);
  s.tokens.a.x = 300; assert.deepEqual(follow(s), {});
});

test("no loops, and chains follow", () => {
  const s = table(); s.tokens.b.on = attachment(s, "b", "map/props/p"); s.tokens.a.on = attachment(s, "a", "tokens/b");
  assert.equal(attachment(s, "b", "tokens/a"), null);
  assert.equal(attachment(s, "a", "tokens/a"), null);
  s.map.props.p.x = 140; settle(s);
  assert.deepEqual([s.tokens.b.x, s.tokens.a.x], [60, 100]);
});

test("a rider standing on its mount moves once when the mount is dragged or turned", () => {
  const s = table(); s.tokens.a.on = attachment(s, "a", "map/vehicles/v");
  apply(s, moveVehicle(s, { x: 0, y: 0, cols: 20, rows: 20 }, "v", 40, 0)); settle(s);
  assert.deepEqual([s.tokens.a.x, s.tokens.a.y], [100, 20]);
  apply(s, turnVehicle(s, "v", 90)); settle(s);
  assert.deepEqual([s.tokens.a.x, s.tokens.a.y], [100, 60]);
});
