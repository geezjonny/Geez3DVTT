import test from "node:test";
import assert from "node:assert";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../bark.js", import.meta.url), "utf8");
const abilityActive = new Function(`return ${src.slice(src.indexOf("function abilityActive"), src.indexOf("const GROW_MS"))}`)();
const barkActive = (pc) => abilityActive(pc, /bark/i);

test("bark shows only while a bark ability is running", () => {
  const pc = (left, label = "Bark Arm") => ({ effects: { x: { label } }, activeEffects: { "effects:x": { remainingMinutes: left } } });
  assert.equal(barkActive(pc(60)), true);
  assert.equal(barkActive(pc(-1)), true);
  assert.equal(barkActive(pc(0)), false);
  assert.equal(barkActive(pc(60, "Rage")), false);
  assert.equal(barkActive({ effects: { x: { label: "Bark Arm" } } }), false);
  assert.equal(barkActive(null), false);
  assert.equal(abilityActive(pc(60, "Bloodthirst"), /bloodthirst/i), true);
  assert.equal(abilityActive(pc(-1, "Queen of the Dead"), /queen of the dead/i), true);
});

test("a token glows in the colour of whichever ability is on", () => {
  const block = src.slice(src.indexOf("function abilityActive"), src.indexOf("const GROW_MS")) + src.slice(src.indexOf("const TOKEN_GLOWS"), src.indexOf("function aura("));
  const part = block.replaceAll("export ", "");
  const tokenGlow = new Function(`${part}; return tokenGlow`)();
  const pc = (label) => ({ feats: { x: { label } }, activeEffects: { "feats:x": { remainingMinutes: -1 } } });
  const colours = ["Bark Arm", "Bloodthirst", "Queen of the Dead", "Crystal Cannon", "Wind Form"].map((n) => tokenGlow(pc(n)));
  assert.equal(new Set(colours.filter(Boolean)).size, 5);
  assert.equal(tokenGlow(pc("Rage")), null);
  assert.equal(tokenGlow({ feats: { x: { label: "Wind Form" } } }), null);
});
