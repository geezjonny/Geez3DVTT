import assert from "node:assert/strict";
import { test } from "node:test";
import { brickCreature } from "../brickmini.js";
import { cleanCreature, MONSTER_PARTS, PRESETS } from "../blockcreature-data.js";

// just enough of three.js to build a figure
const Vec = () => ({ x: 0, y: 0, z: 0, set(x, y, z) { Object.assign(this, { x, y, z }); }, setScalar(v) { this.set(v, v, v); } });
class Node { constructor(geometry, material) { Object.assign(this, { geometry, material, position: Vec(), rotation: Vec(), scale: Vec(), children: [] }); } add(...c) { this.children.push(...c); } }
class Geo { constructor() { this.userData = {}; } translate() { return this; } rotateY() { return this; } }
class Extrude extends Geo {}
class Tube extends Geo { attributes = { position: { count: 0 } }; }
const THREE = { Group: Node, Mesh: Node, MeshLambertMaterial: class {}, BoxGeometry: Geo, CylinderGeometry: Geo, ConeGeometry: Geo, SphereGeometry: Geo, TubeGeometry: Tube, CatmullRomCurve3: class {}, Vector3: class {}, Vector2: class {}, Shape: class {}, ExtrudeGeometry: Extrude };

const sound = (code) => {
  const made = brickCreature(THREE, cleanCreature(code));
  assert.ok(Number.isFinite(made.height) && made.height > 0, JSON.stringify(code));
  for (const name of [null, "walk", "attack", "dance", "sleep"]) made.pose(name, 0.4);
  made.hover(1.5);
  const walk = (n) => { for (const v of [n.position, n.rotation]) assert.ok([v.x, v.y, v.z].every(Number.isFinite), JSON.stringify(code)); n.children.forEach(walk); };
  walk(made.group);
};

test("every preset and every choice builds", () => {
  for (const preset of Object.values(PRESETS)) sound({ ...preset, creature: "monster" });
  for (const [key, list] of Object.entries(MONSTER_PARTS)) for (const value of list) sound({ ...PRESETS.Wyrmling, creature: "monster", [key]: value }); // the winged dragon
  for (const [key, list] of Object.entries(MONSTER_PARTS)) for (const value of list) sound({ creature: "monster", [key]: value, eyes: 0, count: 2 });
});
