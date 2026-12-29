import assert from "node:assert/strict";
import { test } from "node:test";
import { brickDesign } from "../../core/blockfolk-port.js";
import { RACES, CLASSES, HAIRS, BEARDS, STYLES } from "../../core/blockfolk-data.js";

test("every race, class, hair, beard and outfit gets a value", () => {
  const whole = (hero) => { for (const [key, value] of Object.entries(brickDesign(hero))) assert.ok(value !== undefined && !Number.isNaN(value), `${JSON.stringify(hero)} ${key}`); };
  for (const race of Object.keys(RACES)) for (const cls of Object.keys(CLASSES)) whole({ race, cls });
  for (const hair of HAIRS) whole({ race:"Human", cls:"Bard", hair });
  for (const beard of BEARDS) whole({ race:"Human", cls:"Bard", beard });
  for (const style of STYLES) whole({ race:"Human", cls:"Bard", style });
});

test("choices carry over, and what has no brick version is left off", () => {
  const d = brickDesign({ race:"Dwarf", cls:"Fighter", hairC:"#c94a2a", off:"potion" });
  assert.equal(d.hairC, "#c94a2a");
  assert.equal(d.beard, "full");
  assert.equal(d.hand, "sword");
  assert.equal(d.off, "none");
  assert.ok(d.legLen < 1);
});

test("junk and monsters are refused", () => {
  assert.throws(() => brickDesign({ name:"x" }));
  assert.throws(() => brickDesign({ creature:"monster" }));
});

test("the table's PCs keep their gear", () => {
  const d = brickDesign({ race: "Halfling", cls: "Bard", hat: "cap", main: "mace", off: "lute" });
  assert.deepEqual([d.hat, d.hand, d.off], ["cap", "mace", "lute"]);
});

test("weapons, torch, hood, crown and the thrall look have brick versions", () => {
  const d = (more) => brickDesign({ race: "Human", cls: "Monk", ...more });
  for (const main of ["axe", "spear", "hammer", "torch"]) assert.equal(d({ main }).hand, main);
  assert.equal(d({ off: "torch" }).off, "offtorch");
  assert.equal(d({ hat: "hood" }).hat, "hood");
  assert.equal(d({ hat: "crown" }).hat, "crown");
  const thrall = d({ alt: "thrall", skin: "#ffffff" });
  assert.ok(thrall.thrall && !d({}).thrall);
  assert.equal(thrall.skin, "#cbc9d8");
});
