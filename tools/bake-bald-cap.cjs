// Writes hair_bald.stl: a smooth skin-colour skull cap that covers the STL head's top stud. Units are mm, y up, like minifig_front_v10.stl.
// Run: node tools/bake-bald-cap.cjs
const fs = require("fs");
const R = 10.8, H = 5.2, SKIRT = 2, N = 48, RINGS = 10; // base radius, dome height (clears the 3.6 mm stud), skirt that overlaps the head's rim
const rings = [[R, -SKIRT], [R, 0]];
for (let i = 1; i < RINGS; i++) { const t = (i / RINGS) * (Math.PI / 2); rings.push([R * Math.cos(t), H * Math.sin(t)]); }
const P = (r, y, j) => [r * Math.cos((j / N) * Math.PI * 2), y, r * Math.sin((j / N) * Math.PI * 2)], tris = [];
for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < N; j++) {
  const a0 = P(...rings[i], j), a1 = P(...rings[i], j + 1), b0 = P(...rings[i + 1], j), b1 = P(...rings[i + 1], j + 1);
  tris.push([a0, b1, a1], [a0, b0, b1]);
}
const top = [0, H, 0], last = rings[rings.length - 1];
for (let j = 0; j < N; j++) tris.push([P(...last, j), top, P(...last, j + 1)]);
const out = Buffer.alloc(84 + 50 * tris.length); out.write("bald cap", 0); out.writeUInt32LE(tris.length, 80);
tris.forEach((t, i) => t.forEach((v, k) => v.forEach((x, c) => out.writeFloatLE(x, 84 + i * 50 + 12 + k * 12 + c * 4))));
fs.writeFileSync(__dirname + "/../hair_bald.stl", out); console.log("hair_bald.stl", tris.length, "triangles");
