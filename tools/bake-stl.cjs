// node tools/bake-stl.cjs -> js/vtt/minifig-data.js: the minifig and hair STLs with shared corners stored once, 16-bit.
const fs = require("fs"), path = require("path"), assert = require("assert");
const root = path.join(__dirname, "..");
const FILES = ["minifig_front_v10", "hair_long", "hair_bald", "hair_62711", "hair_quiff"];

const out = FILES.map((name) => {
  const buf = fs.readFileSync(path.join(root, name + ".stl")), n = buf.readUInt32LE(80);
  assert.strictEqual(buf.length, 84 + n * 50, name + " is not a binary STL");
  const pos = [];
  for (let t = 0; t < n; t++) for (let i = 0; i < 9; i++) pos.push(buf.readFloatLE(84 + t * 50 + 12 + i * 4));
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  pos.forEach((v, i) => { min[i % 3] = Math.min(min[i % 3], v); max[i % 3] = Math.max(max[i % 3], v); });
  const step = Math.max(...max.map((v, k) => v - min[k])) / 65535;
  const ids = new Map(), verts = [], index = [];
  for (let i = 0; i < pos.length; i += 3) {
    const q = [0, 1, 2].map((k) => Math.round((pos[i + k] - min[k]) / step)), key = q.join();
    if (!ids.has(key)) { ids.set(key, ids.size); verts.push(...q); }
    index.push(ids.get(key));
  }
  assert(ids.size <= 65536, name + " has too many corners for 16-bit indices");
  index.forEach((v, i) => { for (let k = 0; k < 3; k++) assert(Math.abs(min[k] + verts[v * 3 + k] * step - pos[i * 3 + k]) <= step); });
  const b64 = (a) => Buffer.from(Uint16Array.from(a).buffer).toString("base64");
  console.log(name, n, "triangles,", ids.size, "corners, within", step.toFixed(5), "units");
  return `  ${name}: { min:${JSON.stringify(min)}, step:${step}, v:"${b64(verts)}", i:"${b64(index)}" },\n`;
});

const dest = path.join(root, "js/vtt/minifig-data.js");
fs.writeFileSync(dest, `// Generated from the minifig and hair .stl files by tools/bake-stl.cjs. Do not edit.
// Hair other than long and hp: "LEGO Hair Collection" by mpallison64 (CC BY, thingiverse.com/thing:6496645).
export const MESHES = {
${out.join("")}};
`);
console.log(Math.round(fs.statSync(dest).size / 1024), "KB");
