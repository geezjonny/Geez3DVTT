import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { paintAnim, animPixels, animate, moves, FOG_LINE } from "../anim.js";

const size = { x: 0, y: 0, cols: 4, rows: 3 };

test("painting writes one entry per cell and erasing only touches painted ones", () => {
  const painted = paintAnim({}, { x: 40, y: 0, w: 80, h: 40 }, 0, "e:2");
  assert.deepEqual(painted, { "map/anims/0_1_0": "e:2", "map/anims/0_2_0": "e:2" });
  assert.deepEqual(paintAnim({ "0_1_0": "still:1" }, { x: 0, y: 0, w: 160, h: 120 }, 0, null), { "map/anims/0_1_0": null });
});

const texel = (px, x, y) => [...px.slice((y * size.cols + x) * 4, (y * size.cols + x) * 4 + 4)];

test("the floor underneath decides how a cell moves", () => {
  const floors = { a: { x: 0, y: 0, w: 160, h: 40, mat: "water" }, b: { x: 40, y: 0, w: 40, h: 40, mat: "lava" }, c: { x: 80, y: 0, w: 40, h: 40, mat: "marble" }, up: { x: 0, y: 0, w: 160, h: 120, mat: "lava", lv: 1 } };
  const cells = { "0_0_0": "w:3", "0_1_0": "e:2", "0_2_0": "s:1", "0_0_1": "n:2" };
  const px = animPixels(cells, floors, 0, size);
  assert.deepEqual(texel(px, 0, 0), [1, 64, 128, 255]);   // water
  assert.equal(texel(px, 1, 0)[0], 2);                    // lava painted over water wins
  assert.deepEqual(texel(px, 2, 0), [5, 128, 136, 255]);  // marble's own texture scrolls
  assert.equal(texel(px, 0, 1)[0], 3);                    // bare ground slides
  assert.equal(texel(animPixels(cells, floors, 0, size, true), 0, 1)[0], 4);   // map art ripples instead
});

test("only this level's cells inside the map count, and still solid ground stays still", () => {
  assert.equal(animPixels({ "1_0_0": "e:2", "0_9_9": "e:2", "0_0_0": "still:2" }, {}, 0, size), null);
  assert.deepEqual([moves("still:2", "dirt"), moves("e:2", "dirt"), moves("still:2", "lava"), moves(undefined, "lava")], [false, true, true, false]);
  const water = { a: { x: 0, y: 0, w: 40, h: 40, mat: "water" } };
  assert.deepEqual(texel(animPixels({ "0_0_0": "still:2" }, water, 0, size), 0, 0), [1, 128, 128, 255]);
});

test("cells keep their place on a map whose corner is not 0,0, and the first saved format still reads", () => {
  const px = animPixels({ "0_-2_-1": "water:e:1" }, {}, 0, { x: -2, y: -1, cols: 2, rows: 2 });
  assert.deepEqual([...px.slice(0, 4)], [3, 136, 128, 255]);
});

test("the shader hook runs after the material's own and finds both places to patch", () => {
  const material = { onBeforeCompile: (s) => { s.fragmentShader = "varying vec3 vWp;\n" + s.fragmentShader; }, customProgramCacheKey: () => "geez-lit" };
  const shader = { uniforms: {}, fragmentShader: "#include <map_fragment>\n#include <emissivemap_fragment>" };
  animate(material, { uAnim: {} }).onBeforeCompile(shader);
  assert.equal(material.customProgramCacheKey(), "geez-lit-anim");
  assert.match(shader.fragmentShader, /varying vec3 vWp[\s\S]*diffuseColor \*= aTex[\s\S]*totalEmissiveRadiance \+= aGlow/);
});

test("on a lit floor the lava glow goes in before fog of war, once", () => {
  assert.ok(readFileSync(new URL("../view3d.js", import.meta.url), "utf8").includes(FOG_LINE), "view3d still has the line");
  const material = { onBeforeCompile: () => {}, customProgramCacheKey: () => "geez-lit" };
  const shader = { uniforms: {}, fragmentShader: `#include <map_fragment>\n#include <emissivemap_fragment>\n${FOG_LINE}` };
  animate(material, {}).onBeforeCompile(shader);
  assert.match(shader.fragmentShader, /outgoingLight \+= aGlow[^\n]*\n\s+vec2 inMap/);
  assert.doesNotMatch(shader.fragmentShader, /totalEmissiveRadiance/);
});
