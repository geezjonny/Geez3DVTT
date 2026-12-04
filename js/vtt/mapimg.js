// The map picture: the base64 image inside a .dd2vtt is the map. Saved at /mapimg and shown to everyone.
//   /mapimg            { file?, src?, id?, cols, rows, ppg, mime, chunks? }
//   - file: a dropped picture in the GM's pictures folder (pictures.js).
//   - src: a library file ("battlemap/camp.dd2vtt"); every client fetches it itself, nothing big goes through Firebase.
//   - id/chunks: an uploaded picture, stored in 400 KB pieces at /mapimgs/<id>/<n>.
import { watch, put, read } from "../store.js";
import { S } from "./state.js";
import { setRefImage, clearRefImage, setRefOpacity } from "./refimage.js";
import { parseDD2VTT, HOSTED } from "./dd2vtt.js";
import { vehicleAt } from "./vehicles.js";
import { picUrl } from "./pictures.js";

const CHUNK = 400 * 1024, MAX_B64 = 6 * 1024 * 1024;
let token = 0;

export const splitChunks = (s, n = CHUNK) => { const out = []; for (let i = 0; i < s.length; i += n) out.push(s.slice(i, i + n)); return out; };

async function shrink(dataUrl) {   // re-encode a huge picture as WebP, longest side <= 4096
  const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = dataUrl; });
  const k = Math.min(1, 4096 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement("canvas");
  c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  return { dataUrl: c.toDataURL("image/webp", 0.85), k };
}

// data: parsed dd2vtt ({ imageDataUrl, cols, rows, ppg }); src: library path when it came from battlemap/.
// The picture is per floor: /mapimg is { "<level>": record }. (An older single record counts as level 0.)
const byLevel = (v) => (!v ? {} : v.src || v.id || v.file ? { 0: v } : v);
const levelNow = () => S.level ?? S.map.level ?? 0;
const setLevelRec = async (lv, rec, replaceAll) => put("mapimg", { ...(replaceAll ? {} : byLevel(await read("mapimg"))), [lv]: rec });
export async function saveMapImage(data, src = null, { replaceAll = false } = {}) {
  if (!data?.imageDataUrl && !data?.file) return;
  const lv = levelNow();
  for (const [id, a] of Object.entries((await read("map/holes")) || {})) if ((a.lv ?? 0) === lv) await put(`map/holes/${id}`, null);   // cuts belonged to the old picture
  await setLevelRec(lv, await storeImage(data, src), replaceAll);
}
// Keeps a picture and returns its record: a library path, or the pieces just uploaded.
export async function storeImage(data, src = null) {
  const meta = { cols: data.cols, rows: data.rows, ppg: data.ppg || 70 };
  if (src) return { ...meta, src };
  if (data.file) return { ...meta, file: data.file };
  let url = data.imageDataUrl;
  if (url.length > MAX_B64) { const r = await shrink(url); url = r.dataUrl; meta.ppg = Math.max(1, Math.round(meta.ppg * r.k)); }
  const mime = /^data:([^;,]+)/.exec(url)?.[1] || "image/png", chunks = splitChunks(url.split(",")[1] || ""), id = Date.now().toString(36);
  await put(`mapimgs/${id}`, Object.fromEntries(chunks.map((c, i) => [`c${i}`, c])));
  return { ...meta, id, mime, chunks: chunks.length };
}

async function resolve(rec) {
  if (rec.file) {   // fetched whole, so the canvases may read it
    const url = picUrl("pic:" + rec.file); if (!url) return null;
    const res = await fetch(url); if (!res.ok) throw new Error(`picture ${res.status}`);
    return URL.createObjectURL(await res.blob());
  }
  if (rec.src) { const j = await (await fetch(new URL(rec.src, HOSTED))).json(); return parseDD2VTT(j).imageDataUrl; }
  const parts = await read(`mapimgs/${rec.id}`); if (!parts) return null;
  return `data:${rec.mime || "image/png"};base64,` + Array.from({ length: rec.chunks }, (_, i) => parts[`c${i}`] || "").join("");
}

const loaded = new Map();   // vehicle picture id or library path -> its <img>, null while on the way
export function vehicleImage(rec) {
  const key = rec?.src || rec?.id || rec?.file; if (!key) return null;
  if (!loaded.has(key)) {
    loaded.set(key, null);
    resolve(rec).then(async (url) => { if (!url) return; const img = new Image(); img.src = url; await img.decode(); loaded.set(key, img); S.refresh3d?.(); document.dispatchEvent(new Event("vttpicture")); }).catch((e) => console.warn("vehicle picture failed", e));
  }
  return loaded.get(key);
}
let probe = null;
export function vehicleSolid(a, p) {   // false where the picture is see-through; a vehicle without a picture is all solid
  const img = vehicleImage(a); if (!img) return true;
  probe ||= Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true });
  probe.clearRect(0, 0, 1, 1); probe.drawImage(img, (p.x - a.x) / a.w * img.naturalWidth, (p.y - a.y) / a.h * img.naturalHeight, 1, 1, 0, 0, 1, 1);
  return probe.getImageData(0, 0, 1, 1).data[3] > 8;
}
// The vehicle the GM would drag by pressing here (locked ones stay put).
export function movableAt(p) {
  const id = S.isGM ? vehicleAt(S.map, p, levelNow(), vehicleSolid) : null;
  return id && !S.map.vehicles[id].locked ? id : null;
}

let all = {};
const resolved = new Map();   // picture id or library path -> data URL
async function show() {   // every floor's picture (S.pictures), and the one you are on as the reference picture
  const mine = ++token, pictures = {};
  await Promise.all(Object.entries(all).map(async ([lv, rec]) => {
    if (!rec) return;
    const id = rec.src || rec.id || rec.file;
    try {
      if (!resolved.get(id)) resolved.set(id, await resolve(rec));
      if (resolved.get(id)) pictures[lv] = { url: resolved.get(id), cols: rec.cols, rows: rec.rows, rec };
    } catch (e) { console.warn("map picture failed", e); }
  }));
  if (mine !== token) return;
  S.pictures = pictures;
  const here = pictures[levelNow()];
  if (here) { setRefImage(here.url, here.rec); setRefOpacity(1); } else clearRefImage();
  S.refresh3d?.();
}
export function initMapImage() {
  watch("mapimg", (v) => { all = byLevel(v); show(); });
  document.addEventListener("levelchange", show);
  document.addEventListener("pictureschange", () => { for (const [k, img] of loaded) if (!img) loaded.delete(k); show(); });   // try again what did not arrive
}

export async function libraryMaps() { try { return await (await fetch(HOSTED + "battlemap/index.json")).json(); } catch { return []; } }
