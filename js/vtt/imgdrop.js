// GM: drop a picture (a file, or an image from a web page) on the table, then pick what it is.
import { $, S, mapSize, cellOf } from "./state.js";
import { patch } from "./undo.js";
import { dropMenu } from "./ui.js";
import { toast } from "./dd2vtt.js";
import { storeImage, saveMapImage } from "./mapimg.js";
import { upload } from "./pictures.js";
import { grown } from "./bounds.js";
import { pictureCells, nameFrom } from "./dropsize.js";

const uid = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const levelNow = () => S.level ?? S.map.level ?? 0;

// Redrawn to WebP (keeps see-through parts, bounds the size, only real pictures get through) and saved on the GM's PC.
function keep(img, max, name) {
  const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  return new Promise((done) => c.toBlob(done, "image/webp", 0.85)).then((blob) => upload(blob, name));
}

const grow = (x1, y1, x2, y2) => { const box = grown(mapSize(), x1, y1, x2, y2); return box ? { "map/size": box } : {}; };
// A w x h px box centred on p, with its top-left corner on a grid corner.
const placed = (p, w, h) => ({ x: Math.round((p.x - w / 2) / 40) * 40, y: Math.round((p.y - h / 2) / 40) * 40, w, h, lv: levelNow() });

const AS = {
  Token: async (img, name, p) => {   // hidden like any new non-player token
    const c = cellOf(p), lv = levelNow(), picture = await keep(img, 256, name);
    return patch({ [`tokens/${uid("t")}`]: { x: c.x, y: c.y, lv, label: name, hidden: true, img: picture } });
  },
  Prop: async (img, name, p) => {
    const { cols, rows } = pictureCells(img, name, 20), at = placed(p, cols * 40, rows * 40);
    return patch({ [`map/images/${uid("img")}`]: { ...at, url: await keep(img, 1024, name), op: 1 }, ...grow(at.x, at.y, at.x + at.w, at.y + at.h) });
  },
  Mount: async (img, name, p) => {
    const { cols, rows, ppg } = pictureCells(img, name, 30), at = placed(p, cols * 40, rows * 40);
    const picture = await storeImage({ file: (await keep(img, 4096, name)).slice(4), cols, rows, ppg });
    return patch({ [`map/vehicles/${uid("v")}`]: { ...picture, ...at, name }, ...grow(at.x, at.y, at.x + at.w, at.y + at.h) });
  },
  Map: async (img, name) => {   // the floor's own picture: it starts at the map's origin, under everything
    const { cols, rows, ppg } = pictureCells(img, name, 200);
    await saveMapImage({ file: (await keep(img, 4096, name)).slice(4), cols: Math.round(cols), rows: Math.round(rows), ppg });
    const box = grow(0, 0, cols * 40, rows * 40);
    if (box["map/size"]) await patch(box);
  },
};

// The dragged picture: a file, or else the address of an image dragged off a web page.
async function dragged(data) {
  const file = [...data.files].find((f) => f.type.startsWith("image/"));
  const html = data.getData("text/html");
  const url = (html && new DOMParser().parseFromString(html, "text/html").querySelector("img")?.getAttribute("src")) || data.getData("text/uri-list").split(/\r?\n/).find((l) => l && l[0] !== "#");
  if (file) return { blob: file, name: nameFrom(file.name) };
  if (!/^(https?|data|blob):/i.test(url || "")) throw new Error("That is not a picture.");
  try {
    const res = await fetch(url); if (!res.ok) throw new Error(res.status);
    return { blob: await res.blob(), name: url.startsWith("http") ? nameFrom(new URL(url).pathname.split("/").pop()) : "Picture" };
  } catch { throw new Error("That site will not let the picture be copied. Save it, then drop the file."); }
}

const carries = (e) => e.target.closest?.("#map, #view3d") && ["Files", "text/uri-list"].some((t) => e.dataTransfer?.types.includes(t));

export function initImageDrop() {
  if (!S.isGM) return;
  document.addEventListener("dragover", (e) => { if (carries(e)) { e.preventDefault(); e.dataTransfer.dropEffect = "copy"; } });
  document.addEventListener("drop", async (e) => {
    if (!carries(e)) return;
    e.preventDefault();
    const x = e.clientX, y = e.clientY, svg = $("#map");
    let p = S.v3d?.groundAt(x, y);
    if (!p && !S.v3d) { const q = svg.createSVGPoint(); q.x = x; q.y = y; p = q.matrixTransform(svg.getScreenCTM().inverse()); }
    if (!p) return toast("Drop it on the ground.");
    try {
      const { blob, name } = await dragged(e.dataTransfer);
      const img = await createImageBitmap(blob).catch(() => { throw new Error("That file is not a picture this browser can read."); });
      dropMenu({ getBoundingClientRect: () => new DOMRect(x, y, 0, 0) }, [[`Drop "${name}" as…`, null], ...Object.entries(AS).map(([kind, make]) => [
        kind === "Map" ? "Map (replaces this floor's picture)" : kind,
        async () => { try { await make(img, name, p); } catch (err) { console.warn("picture not added", err); toast("Picture not added: " + err.message); } },
      ])]);
    } catch (err) { toast(err.message); }
  });
}
