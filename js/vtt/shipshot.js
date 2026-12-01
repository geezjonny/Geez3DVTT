// Snapshot to picture ship: a drawn ship is painted flat, one picture per floor, and replaces itself, so it can turn.
import { S } from "./state.js";
import { patch } from "./undo.js";
import { storeImage } from "./mapimg.js";
import { shipFrame, pictureShip } from "./vehicles.js";

export async function snapshotShip(id) {
  const frame = shipFrame(S.map, id); if (!frame || !S.v3d) return;
  const ppc = Math.min(32, 1600 * 40 / Math.max(frame.w, frame.h)), records = {};   // pixels to a square, fewer on a huge ship
  for (const lv of frame.levels) {
    const url = S.v3d.shipPicture(id, lv, frame, ppc).toDataURL("image/png");
    records[lv] = await storeImage({ imageDataUrl: url, cols: Math.round(frame.w / 40), rows: Math.round(frame.h / 40), ppg: Math.round(ppc) });
  }
  patch(pictureShip(S, id, frame, records));
}
