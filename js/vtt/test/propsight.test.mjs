import assert from "node:assert/strict";
import { test } from "node:test";
import { propInSight } from "../propsight.js";

const party = [{ x: 20, y: 20 }], all = () => true;
const at = (x, s) => ({ x: x * 40 + 20, y: 20, ...(s ? { s } : {}) });
test("a prop is drawn within 10 squares of the party, in a square they have seen", () => {
  assert.equal(propInSight(at(10), 1, party, all), true);
  assert.equal(propInSight(at(11), 1, party, all), false);
  assert.equal(propInSight(at(3), 1, party, () => false), false);
  assert.equal(propInSight(at(3), 1, [], all), false);
});
test("longer vision reaches further, and a big prop counts from its edge", () => {
  assert.equal(propInSight(at(15), 1, [{ x: 20, y: 20, vision: 16 }], all), true);
  assert.equal(propInSight(at(12, 5), 1, party, all), true);
  assert.equal(propInSight(at(5, 5), 1, party, (x) => x === 3), true, "one seen square of it is enough");
});
