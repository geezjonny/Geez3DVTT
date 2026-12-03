import assert from "node:assert/strict";
import { test } from "node:test";
import { existsSync, readFileSync } from "node:fs";
import { PIXEL_ART, setArt, artFile, artSheet, doorLeaves, flowPattern, propArt, FLOOR_ART, WALL_ART } from "../paint.js";

const list = (name) => JSON.parse(new RegExp(`${name} = (\\[[^\\]]+\\])`).exec(readFileSync(new URL("../tools.js", import.meta.url), "utf8"))[1]);
const there = (file) => assert.ok(existsSync(new URL(`../../../${file}`, import.meta.url)), file);

test("every floor and wall material and painted prop has its picture", () => {
  assert.deepEqual([...FLOOR_ART].sort(), list("FLOOR_MATS").sort());
  assert.deepEqual([...WALL_ART].sort(), list("WALL_MATS").sort());
  FLOOR_ART.forEach((m) => there(artFile("floor", m)));
  WALL_ART.forEach((m) => { there(artFile("wall", m)); there(artFile("door", m)); });
  ["barrel", "torch_sconce", "table"].forEach((k) => there(propArt(k)));
  assert.equal(propArt("no_such_prop"), null);
  assert.ok(artSheet().css.includes(".floorrect.f-wood { fill: url(#art-floor-wood); }"));
  assert.ok(artSheet().defs.includes('fill="#9a5a24"'));
});

test("doors swing and water flows", () => {
  const seg = [0, 40, 40, 40];
  assert.equal(doorLeaves("wood", "wood", false, seg)[0].transform, "rotate(0 0 40)");
  assert.equal(doorLeaves("wood", "wood", true, seg)[0].transform, "rotate(-90 0 40)");
  assert.equal(doorLeaves("double", "", false, seg).length, 2);
  assert.ok(flowPattern("water", "e:1").markup.includes('to="160 0" dur="8s"'));
  assert.equal(flowPattern("water", "still:1"), null);
});

test("pixel art covers every painted picture", () => {
  setArt("pixel");
  FLOOR_ART.forEach((m) => there(artFile("floor", m)));
  WALL_ART.forEach((m) => { there(artFile("wall", m)); there(artFile("door", m)); });
  ["barrel", "tree"].forEach((k) => there(propArt(k)));
  assert.equal(propArt("table"), null, "no shrunken paintings: the 3D model is drawn instead");
  assert.equal(artFile("floor", "wood"), `pixel/out/${PIXEL_ART[0]}`);
  assert.equal(artFile("floor", "stone"), "pixel/conv/texture/floor/stone.png");
  setArt("painted");
  assert.equal(artFile("floor", "wood"), "texture/floor/wood.png");
});
