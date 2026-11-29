import { cleanHero } from "./blockfolk-data.js";
import { cleanCreature } from "./blockcreature-data.js";

const MAX_DESIGN_BYTES = 64 * 1024;
const normaliseDesign = (format, design) => {
  if (!design || typeof design !== "object" || Array.isArray(design)) throw new Error("Missing design object.");
  if (format === "blockcreature") return cleanCreature(design);
  if (format !== "blockfolk" || design.creature) throw new Error("Wrong design type.");
  return cleanHero(design);
};

export function designJSON(format, design) {
  return JSON.stringify({ format, version: 1, design: normaliseDesign(format, design) }, null, 2);
}

export function parseDesignJSON(text, format) {
  if (new TextEncoder().encode(text).length > MAX_DESIGN_BYTES) throw new Error("Design files must be 64 KB or smaller.");
  let file;
  try { file = JSON.parse(text); } catch { throw new Error("That is not valid JSON."); }
  if (!file || file.format !== format || !["blockfolk", "blockcreature"].includes(format)) throw new Error("Wrong design type for this creator.");
  if (file.version !== 1) throw new Error("Unsupported design version.");
  return normaliseDesign(format, file.design);
}

// Native buttons open a picker; no state changes until the entire file passes validation.
export function designFiles(format, current, load) {
  const picker = document.createElement("input");
  picker.type = "file"; picker.accept = ".json,application/json"; picker.hidden = true;
  document.body.append(picker);
  document.getElementById("import-json").onclick = () => { picker.value = ""; picker.click(); };
  picker.onchange = async () => {
    const file = picker.files[0];
    if (!file) return;
    try {
      if (file.size > MAX_DESIGN_BYTES) throw new Error("Design files must be 64 KB or smaller.");
      const design = parseDesignJSON(await file.text(), format);
      load(design); say("Imported design. Use Undo to go back.");
    } catch (e) { say("Could not import: " + e.message); }
  };
  document.getElementById("export-json").onclick = () => {
    try {
      const design = current(), json = designJSON(format, design);
      const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
      const link = document.createElement("a");
      link.href = url; link.download = (design.name || format).replace(/[^\w-]+/g, "_") + ".json";
      document.body.append(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) { say("Could not export: " + e.message); }
  };
}

// What both creator pages share: the saved list, the draft that survives a reload, undo, and short messages.
export function creatorStore(key, storage) {
  let unsaved = null; // the list as it should be, while the browser refuses to keep it
  const get = (k) => { try { return (storage || localStorage).getItem(k); } catch { return null; } };
  const set = (k, v) => { try { (storage || localStorage).setItem(k, v); return true; } catch { return false; } };
  const list = () => { // read every time, so another tab's saves are not overwritten
    if (unsaved) return [...unsaved];
    const raw = get(key);
    try {
      const saved = JSON.parse(raw || "[]");
      if (Array.isArray(saved)) return saved.filter((c) => c && typeof c === "object");
    } catch { /* unreadable: kept aside below */ }
    set(key + "-broken", raw);
    return [];
  };
  const write = (next) => { const ok = set(key, JSON.stringify(next)); unsaved = ok ? null : next; return ok; };
  return {
    list,
    // "saved", "noname", "kept" (would not replace the same name) or "failed"
    save(item, replace) {
      if (!item.name.trim()) return "noname";
      const next = list(), i = next.findIndex((c) => c.name === item.name);
      if (i < 0) next.push({ ...item });
      else if (JSON.stringify(next[i]) !== JSON.stringify(item) && !replace(item.name)) return "kept";
      else next[i] = { ...item };
      return write(next) ? "saved" : "failed";
    },
    // returns what puts it back where it was
    remove(item) {
      const next = list(), i = next.findIndex((c) => JSON.stringify(c) === JSON.stringify(item));
      if (i < 0) return null;
      next.splice(i, 1); write(next);
      return () => { const now = list(); now.splice(i, 0, item); return write(now); };
    },
    draft() { try { return JSON.parse(get(key + "-draft")); } catch { return null; } },
    // commit after each finished change; undo returns the state before the last one
    history(first) {
      let last = JSON.stringify(first);
      const past = [], keep = () => set(key + "-draft", last);
      return {
        get length() { return past.length; },
        commit(state) {
          const now = JSON.stringify(state);
          if (now === last) return true;
          past.push(last); if (past.length > 100) past.shift();
          last = now; return keep();
        },
        undo(state) {
          this.commit(state);
          if (!past.length) return null;
          last = past.pop(); keep(); return JSON.parse(last);
        },
      };
    },
  };
}

export const NO_ROOM = "Could not save: browser storage is full or blocked. Use Copy code to keep it.";
// A message at the bottom of the page, with an optional button.
export function say(text, label, action) {
  let box = document.getElementById("says");
  if (!box) {
    box = document.createElement("div"); box.id = "says"; box.setAttribute("role", "status");
    box.style.cssText = "position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:10;display:grid;gap:8px;width:max-content;max-width:calc(100% - 32px)";
    document.body.append(box);
  }
  if ([...box.children].some((m) => m.firstChild.textContent === text)) return;
  const note = document.createElement("div"), words = document.createElement("span");
  note.style.cssText = "display:flex;align-items:center;gap:12px;padding:10px 14px;border-radius:12px;background:#23161d;color:#fff;font:500 14px Inter,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.35)";
  words.textContent = text; note.append(words);
  if (label) {
    const button = document.createElement("button"); button.textContent = label;
    button.style.cssText = "min-height:40px;padding:0 14px;border:0;border-radius:8px;background:#d6334a;color:#fff;font:600 14px Inter,sans-serif;cursor:pointer";
    button.onclick = () => { note.remove(); action(); };
    note.append(button);
  }
  box.append(note); setTimeout(() => note.remove(), label ? 10000 : 5000);
}
// Ctrl+Z, except while typing, where the browser's own undo applies.
export function onUndoKey(undo) {
  addEventListener("keydown", (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.key.toLowerCase() !== "z" || e.target.matches?.("input[type=text],textarea")) return;
    e.preventDefault(); undo();
  });
}
