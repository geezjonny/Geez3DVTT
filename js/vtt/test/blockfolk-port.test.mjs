import assert from "node:assert/strict";
import { test } from "node:test";
import { portHero } from "../blockfolk-port.js";
import { RACES, CLASSES, HAIRS, BEARDS, STYLES } from "../blockfolk-data.js";

test("every race, class, hair, beard and outfit gets a value", () => {
  for (const race of Object.keys(RACES)) for (const cls of Object.keys(CLASSES)) {
    const { design } = portHero({ race, cls });
    for (const [key, value] of Object.entries(design)) assert.ok(value !== undefined, `${race} ${cls} ${key}`);
  }
  for (const hair of HAIRS) assert.ok(portHero({ race:"Human", cls:"Bard", hair }).design.hair);
  for (const beard of BEARDS) assert.ok(portHero({ race:"Human", cls:"Bard", beard }).design.beard);
  for (const style of STYLES) assert.ok(portHero({ race:"Human", cls:"Bard", style }).design.armor);
});

test("choices carry over, and what cannot is listed", () => {
  const { design, lost } = portHero({ race:"Dwarf", cls:"Fighter", name:"Brannoc", hairC:"#c94a2a", off:"torch" });
  assert.equal(design.name, "Brannoc");
  assert.equal(design.hairC, "#c94a2a");
  assert.equal(design.beard, "full");
  assert.equal(design.hand, "sword");
  assert.deepEqual(lost, ["torch in the off hand"]);
});

test("junk is refused", () => assert.throws(() => portHero({ name:"x" })));

test("the table's PCs keep their gear", () => {
  const { design, lost } = portHero({ race: "Halfling", cls: "Bard", hat: "cap", main: "mace", off: "lute" });
  assert.deepEqual([design.hat, design.hand, design.off], ["cap", "mace", "lute"]);
  assert.deepEqual(lost, []);
});
