import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// bark.js imports the live database, so the two pure parts are read out of its source.
const source = readFileSync(new URL("../bark.js", import.meta.url), "utf8");
const take = (start, end) => source.slice(source.indexOf(start), source.indexOf(end, source.indexOf(start)));
const { tokenLook } = new Function(`${take("export function abilityActive", "const GROW_MS")}${take("const TOKEN_LOOKS", "// The colour a character's token")}`.replaceAll("export ", "") + "return { tokenLook };")();

const pc = (...names) => ({ features: Object.fromEntries(names.map((label, i) => [i, { label }])), activeEffects: Object.fromEntries(names.map((_, i) => [`features:${i}`, { remainingMinutes: -1 }])) });

test("active abilities change the figure, and nothing else does", () => {
  assert.deepEqual(tokenLook(pc("Bark Arm")), { barkArm: true, roots: true, main: "none" }); // the swollen hand holds no weapon
  assert.deepEqual(tokenLook(pc("Bloodthirst", "Queen of the Dead")), { eyeGlow: "#000000", eyeDark: "#000000", hairGlow: "#3dff7a", hairFloat: true, flames: true, bladeGlow: "#ff1020" });
  assert.equal(tokenLook(pc("Bark Arm", "Bark Form")).barkSkin, true);
  assert.equal(tokenLook(pc("Bark Arm")).barkSkin, undefined);
  assert.equal(tokenLook(pc("Crystal Cannon")).crystal, true);
  assert.equal(tokenLook(pc("Wind Form")).wind, true);
  assert.equal(tokenLook(pc("Second Wind")), null);
  assert.equal(tokenLook({ ...pc("Bark Arm"), activeEffects: {} }), null);
});
