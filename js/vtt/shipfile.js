// Export a ship to a .geezship and add one from a file. The pure part is geezship.js.
import { read, put, patch } from "../store.js";
import { S, mapSize, cellOf } from "./state.js";
import { buildShip, placeShip } from "./geezship.js";
import { imageIds } from "./scenefile.js";
import { toast } from "./dd2vtt.js";

export async function exportShip(id) {
  const images = {};
  for (const k of imageIds(S.map.vehicles)) images[k] = await read(`mapimgs/${k}`);
  const file = buildShip(S, id, images), name = `${file.name.replace(/[\\/:*?"<>|]+/g, "_")}.geezship`;
  const a = Object.assign(document.createElement("a"), { download: name, href: URL.createObjectURL(new Blob([JSON.stringify(file)], { type: "application/json" })) });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast(`Saved ${name}`);
}

// Added on the floor you are viewing, centred on the screen. Drag it to move it.
export async function importShip(json) {
  const m = mapSize(), at = cellOf(S.v3d?.groundAt(innerWidth / 2, innerHeight / 2) || { x: (m.x + m.cols / 2) * 40, y: (m.y + m.rows / 2) * 40 });
  const probe = placeShip(json, { x: 0, y: 0, lv: 0 }, "");
  const x = Math.round(at.x - probe.size.w / 80) * 40, y = Math.round(at.y - probe.size.h / 80) * 40, tag = `-${Date.now().toString(36)}`;
  const { changes, images } = placeShip(json, { x, y, lv: S.level ?? S.map.level ?? 0 }, tag);
  for (const [k, chunks] of Object.entries(images)) await put(`mapimgs/${k}`, chunks);
  await patch(changes);
  toast(`${json.name || "Ship"} added. Drag it to move it; right-click it to turn or delete.`);
}
