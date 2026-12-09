// "20 / 30 ft": how far the creature whose turn it is has moved. The GM's page counts; every page shows it.
import { watch, put } from "../store.js";
import { S } from "./state.js";
import { sheetOf } from "./attack.js";
import { feet, track } from "./movecount-rules.js";

export function initMoveCount() {
  let init = null, run = 0;
  const pill = Object.assign(document.createElement("div"), { id: "movecount", hidden: true });
  pill.setAttribute("role", "status");
  pill.style.cssText = "position:fixed;z-index:59;left:50%;top:56px;transform:translateX(-50%);padding:.25rem .8rem;border-radius:999px;background:#000c;color:#fff;font:600 15px system-ui,sans-serif;pointer-events:none";
  document.body.append(pill);
  async function show(preview) {
    const mine = ++run, id = init?.turn, t = id && S.tokens[id], moved = init?.moved;
    if (!t || moved?.id !== id || (t.hidden && !S.isGM)) return void (pill.hidden = true);
    const sheet = await sheetOf(t, S.tokPc?.[id]).catch(() => null);
    if (mine !== run) return;   // something newer is being shown
    const speed = parseInt(sheet?.combat?.speed, 10) || 30;
    const ft = moved.ft + (preview?.id === id ? feet(moved, preview.cell) : 0);
    pill.textContent = `${t.label || "This turn"} · ${ft} / ${speed} ft`;
    pill.style.background = ft > speed ? "#a02c14" : "#000c";
    pill.hidden = false;
  }
  function update() {
    const t = init?.turn && S.tokens[init.turn];
    if (S.isGM && t) {
      const next = track(init.moved, init.turn, init.round || 1, t);
      if (next !== init.moved) { init = { ...init, moved: next }; put("initiative/moved", next); }
    }
    show();
  }
  watch("initiative", (v) => { init = v; update(); });
  document.addEventListener("tokenschanged", update);
  document.addEventListener("vtt-tokendrag", (e) => show(e.detail));
  document.addEventListener("pointerup", () => show());
}
