// node tools/bake-dragon.cjs [art/model.bbmodel EXPORT_NAME js/vtt/out-data.js]
// With no arguments: art/illithid_dragon.bbmodel -> DRAGON in js/vtt/dragon-data.js. Any one-texture model bakes the same way.
// Turns the dragon into plain data: no texture, no fetch. Every face keeps the average colour of the picture under it
// (the model's texture is a handful of colour swatches), so the table draws it with vertex colours.
// Cubes stay cubes (from/to/origin/rotation + one colour per side); meshes become triangles. Animations are keyed by bone name.
const fs = require("fs"), zlib = require("zlib"), path = require("path");
const root = path.join(__dirname, ".."), [src = "art/illithid_dragon.bbmodel", NAME = "DRAGON", dest = "js/vtt/dragon-data.js"] = process.argv.slice(2);
const model = JSON.parse(fs.readFileSync(path.join(root, src), "utf8"));
if (model.textures.length !== 1) throw new Error("needs exactly one texture");

// minimal PNG reader: 8-bit RGB or RGBA, not interlaced (what Blockbench saves)
function png(buf) {
  let w, h, depth, type, data = [];
  for (let at = 8; at < buf.length;) {
    const len = buf.readUInt32BE(at), kind = buf.toString("latin1", at + 4, at + 8), body = buf.subarray(at + 8, at + 8 + len);
    if (kind === "IHDR") { w = body.readUInt32BE(0); h = body.readUInt32BE(4); depth = body[8]; type = body[9]; if (body[12]) throw new Error("interlaced"); }
    if (kind === "IDAT") data.push(body);
    at += 12 + len;
  }
  if (depth !== 8 || ![2, 6].includes(type)) throw new Error("need 8-bit RGB or RGBA");
  const px = type === 6 ? 4 : 3, stride = w * px, raw = zlib.inflateSync(Buffer.concat(data)), out = Buffer.alloc(h * stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], row = y * stride;
    for (let x = 0; x < stride; x++) {
      const v = raw[y * (stride + 1) + 1 + x], a = x >= px ? out[row + x - px] : 0, b = y ? out[row - stride + x] : 0, c = x >= px && y ? out[row - stride + x - px] : 0;
      const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
      out[row + x] = (v + [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][f]) & 255;
    }
  }
  return { w, h, px, out };
}
const img = png(Buffer.from(model.textures[0].source.split(",")[1], "base64"));
const palette = [], hex = (r, g, b) => "#" + [r, g, b].map((n) => n.toString(16).padStart(2, "0")).join("");
function colourOf(rect) { // average of the pixels under a face's uv box, as a palette index
  const [u1, v1, u2, v2] = rect.map((n, i) => (i % 2 ? Math.max(0, Math.min(img.h, n)) : Math.max(0, Math.min(img.w, n))));
  let r = 0, g = 0, b = 0, n = 0;
  for (let y = Math.floor(v1); y < Math.max(Math.floor(v1) + 1, Math.ceil(v2)); y++) for (let x = Math.floor(u1); x < Math.max(Math.floor(u1) + 1, Math.ceil(u2)); x++) {
    const i = (y * img.w + x) * img.px; r += img.out[i]; g += img.out[i + 1]; b += img.out[i + 2]; n++;
  }
  const c = hex(Math.round(r / n), Math.round(g / n), Math.round(b / n));
  if (!palette.includes(c)) palette.push(c);
  return palette.indexOf(c);
}

const elements = new Map(model.elements.map((e) => [e.uuid, e]));
const SIDES = ["east", "west", "up", "down", "south", "north"]; // BoxGeometry's face order
const flip = parseFloat(model.meta.format_version) < 5 ? -1 : 1; // 4.x keyframes have x and y mirrored
const r3 = (a) => a.map((n) => Math.round(n * 1000) / 1000);

// Blockbench does not store a quad's corners in drawing order: go round the centre.
function ring(ids, vertices) {
  const p = ids.map((id) => vertices[id]), c = [0, 1, 2].map((k) => p.reduce((s, v) => s + v[k], 0) / p.length);
  const sub = (a, b) => a.map((n, k) => n - b[k]), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], norm = (a) => { const l = Math.hypot(...a); return a.map((n) => n / l); };
  const x = sub(p[0], c), y = norm(cross(cross(x, sub(p[1], c)), x)), xn = norm(x);
  return ids.map((id, i) => [id, Math.atan2(dot(sub(p[i], c), y), dot(sub(p[i], c), xn))]).sort((a, b) => a[1] - b[1]).map((a) => a[0]);
}
const uvBox = (face) => { // the picture rectangle a face covers
  const us = Object.values(face.uv).map((p) => p[0]), vs = Object.values(face.uv).map((p) => p[1]);
  return [Math.min(...us), Math.min(...vs), Math.max(...us), Math.max(...vs)];
};
function element(e) {
  const at = r3(e.origin || [0, 0, 0]), rot = e.rotation && e.rotation.some(Boolean) ? r3(e.rotation) : 0;
  if (e.type !== "mesh") return { at, rot, from: r3(e.from), to: r3(e.to), c: SIDES.map((s) => (e.faces[s] && e.faces[s].texture != null ? colourOf(e.faces[s].uv) : -1)) };
  const used = new Map(), v = [], t = []; // v: x,y,z per vertex; t: a,b,c,colour per triangle
  for (const face of Object.values(e.faces)) {
    if (face.vertices.length < 3 || face.texture == null) continue;
    const ids = face.vertices.length > 3 ? ring(face.vertices, e.vertices) : face.vertices, col = colourOf(uvBox(face));
    for (let i = 2; i < ids.length; i++) {
      for (const id of [ids[0], ids[i - 1], ids[i]]) { if (!used.has(id)) { used.set(id, v.length / 3); v.push(...r3(e.vertices[id])); } t.push(used.get(id)); }
      t.push(col);
    }
  }
  return { at, rot, v, t };
}

function bone(g) {
  const parts = g.children.filter((c) => typeof c === "string").map((id) => elements.get(id)).filter((e) => e && e.visibility !== false);
  return { n: g.name, o: r3(g.origin || [0, 0, 0]), r: g.rotation && g.rotation.some(Boolean) ? r3(g.rotation) : 0, e: parts.map(element), k: g.children.filter((c) => typeof c !== "string").map(bone) };
}
const bones = model.outliner.map(bone);
const names = []; (function walk(list) { for (const b of list) { names.push(b.n); walk(b.k); } })(bones);
if (new Set(names).size !== names.length) throw new Error("bone names must be unique");

const uuidName = new Map(); (function walk(list) { for (const g of list) if (typeof g !== "string") { uuidName.set(g.uuid, g.name); walk(g.children); } })(model.outliner);
const animations = {};
for (const a of model.animations) {
  const tracks = [];
  for (const [uuid, animator] of Object.entries(a.animators)) {
    const name = uuidName.get(uuid);
    for (const channel of ["rotation", "position", "scale"]) {
      const keys = (animator.keyframes || []).filter((k) => k.channel === channel).sort((x, y) => x.time - y.time).map((k) => {
        const [x, y, z] = ["x", "y", "z"].map((c) => parseFloat(k.data_points[0][c]) || 0); // a Molang expression counts as 0
        const f = channel === "scale" ? 1 : flip; // 4.x mirrors x and y on rotation and position
        return [k.time, k.interpolation === "catmullrom" ? 1 : 0, ...r3([f * x, f * y, z])];
      });
      if (keys.length && name) tracks.push([name, channel, keys]);
    }
  }
  animations[a.name] = { len: a.length, loop: a.loop === "loop", tracks };
}

const out = `// Generated from ${src} by tools/bake-dragon.cjs. Do not edit.
// palette: the colours the faces use. bones: n name, o joint, r rotation, e parts, k child bones.
// A cube part has from/to/at/rot and c: a palette index per side (east, west, up, down, south, north; -1 not drawn).
// A mesh part has v (x,y,z per vertex) and t (a,b,c,palette index per triangle). Animation keys are [time, smooth, x, y, z].
export const ${NAME} = ${JSON.stringify({ palette, bones, animations })};
`;
fs.writeFileSync(path.join(root, dest), out);
console.log(`${dest}: ${(out.length / 1024).toFixed(1)} KB, ${palette.length} colours, ${names.length} bones`);
