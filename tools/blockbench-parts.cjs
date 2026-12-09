// node tools/blockbench-parts.cjs art/race_heads.bbmodel ../models/code/raceparts-data.js
// node tools/blockbench-parts.cjs art/monster_heads.bbmodel ../models/code/monsterparts-data.js --monster
// node tools/blockbench-parts.cjs art/sphinx.bbmodel ../models/code/sphinxparts-data.js --creature
// --creature: one whole creature in game units, +z forward. Each part:<name> mesh's origin is its joint; ref: meshes are only for viewing.
const fs = require("fs");
const [, , src, out, mode] = process.argv;
const monster = mode === "--monster", creature = mode === "--creature", model = JSON.parse(fs.readFileSync(src, "utf8"));
const SLOTS = ["skin", "shade", "dark", "lip", "bone", "horn", "hair", "inner", "eye", "white"];
const FACE = {"Human":[0.9,0.868,0.947,0.911],"Elf":[0.9,0.809,0.935,0.911],"Dwarf":[0.9,0.895,0.955,0.911],"Halfling":[0.9,0.844,0.913,0.911],"Gnome":[0.9,0.834,0.925,0.911],"Half-Orc":[0.9,0.956,1.073,0.911],"Tiefling":[0.9,0.838,0.981,0.911],"Dragonborn":[0.986,1.482,1.895,0.914],"Tabaxi":[0.855,1.021,1.203,0.88],"Goliath":[0.9,0.913,0.976,0.911],"Aasimar":[0.9,0.844,0.946,0.911],"Goblin":[0.9,0.85,1.037,0.911],"Human.f":[0.9,0.851,0.945,0.911],"Elf.f":[0.9,0.792,0.933,0.911],"Dwarf.f":[0.9,0.881,0.953,0.911],"Halfling.f":[0.9,0.83,0.911,0.911],"Gnome.f":[0.9,0.82,0.923,0.911],"Half-Orc.f":[0.9,0.939,1.072,0.911],"Tiefling.f":[0.9,0.82,0.979,0.911],"Dragonborn.f":[0.986,1.438,1.902,0.914],"Tabaxi.f":[0.855,0.996,1.201,0.88],"Goliath.f":[0.9,0.896,1.008,0.911],"Aasimar.f":[0.9,0.827,0.945,0.911],"Goblin.f":[0.9,0.832,1.035,0.911],"Fairy":[0.9,0.809,0.935,0.911],"Dhampir":[0.9,0.838,0.981,0.911],"Satyr":[0.9,0.868,0.947,0.911],"Centaur":[0.9,0.868,0.947,0.911],"Werewolf":[0.9,0.868,1.703,0.911],"Minotaur":[0.9,1.209,0.976,0.911],"Firbolg":[0.9,0.913,0.976,0.911],"Lizardfolk":[0.986,1.482,1.895,0.914],"Aarakocra":[0.9,0.868,0.947,0.911],"Harengon":[0.9,0.868,1.22,0.911],"Fairy.f":[0.9,0.792,0.933,0.911],"Dhampir.f":[0.9,0.82,0.979,0.911],"Satyr.f":[0.9,0.851,0.945,0.911],"Centaur.f":[0.9,0.851,0.945,0.911],"Werewolf.f":[0.9,0.851,1.537,0.911],"Minotaur.f":[0.9,0.896,0.974,0.911],"Firbolg.f":[0.9,0.896,0.974,0.911],"Lizardfolk.f":[0.986,1.438,1.902,0.914],"Aarakocra.f":[0.9,0.851,0.945,0.911],"Harengon.f":[0.9,0.851,1.22,0.911]};
const lines = [];
for (const m of model.elements.filter((e) => e.name.startsWith("part:"))) {
  if (monster && (m.type !== "mesh" || [...m.origin, ...m.rotation].some((v) => v !== 0))) throw new Error(m.name + ": bake transforms before converting");
  if (creature && (m.type !== "mesh" || m.rotation?.some((v) => v !== 0))) throw new Error(m.name + ": bake rotation before converting");
  const verts = [], index = new Map(), faces = {};
  for (const f of Object.values(m.faces)) {
    const slot = monster || creature ? model.textures[f.texture]?.name : SLOTS[Math.floor(Math.min(...Object.values(f.uv).map((p) => p[0])) / 16)];
    if (f.vertices.length !== 3 || !slot) throw new Error(m.name + ": unexpected face");
    const known = monster ? ["skin", "accent", "dark", "glow", "bone"] : creature && ["skin", "accent", "dark", "pale", "glow", "bone", "gold"];
    if (known && !known.includes(slot)) throw new Error(m.name + ": unknown colour slot " + slot);
    for (const k of f.vertices) {
      if (!index.has(k)) { index.set(k, verts.length / 3); verts.push(...m.vertices[k].map((v) => Math.round(v * (creature ? 100 : 25)))); } // hundredths; head files are modelled x4
      (faces[slot] ||= []).push(index.get(k));
    }
  }
  const at = creature ? `at:${JSON.stringify(m.origin.map((v) => Math.round(v * 100)))},` : "";
  lines.push(`${JSON.stringify(m.name.slice(5))}:{${at}v:${JSON.stringify(verts)},f:${JSON.stringify(faces)}}`);
}
fs.writeFileSync(out, creature ? `// Generated from art/${model.name}.bbmodel by tools/blockbench-parts.cjs --creature.
// at: the part's joint in the assembled creature. v: x,y,z in hundredths of a game unit, from that joint.
// f: triangles by colour slot.
export const PARTS={
${lines.join(",\n")}
};
` : monster ? `// Generated from art/monster_heads.bbmodel by tools/blockbench-parts.cjs --monster.
// Complete meshes. v: x,y,z in hundredths of the head radius; f: triangles by colour slot.
export const MONSTER_PARTS={
${lines.join(",\n")}
};
` : `// Race heads, ears, horns and tusks for Blockfolk's "heroic" head, modelled in Blockbench.
// v: vertex x,y,z in hundredths of a head unit. f: triangles by colour slot. Heads and parts are the right half; mirror for the left.
export const RACE_PARTS={
${lines.join(",\n")}
};
// per head: how far forward its surface is at the eyes, blush, mouth and brows, where the drawn face sits
export const RACE_FACE=${JSON.stringify(FACE)};
`);
console.log(lines.length, "parts,", fs.statSync(out).size, "bytes");
