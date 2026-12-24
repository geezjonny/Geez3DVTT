// Firebase wrapper. Everything lives under /test so campaigns stay safe.
import { getDatabase, ref, onValue, set, update, get, runTransaction } from "https://www.gstatic.com/firebasejs/11.1.0/firebase-database.js";

import { login } from "./login.js";
import { S } from "./vtt/state.js";
import { stampMoves } from "./vtt/movement.js";

// Config comes from js/firebase-config.js (loaded by index.html before this module) so there is one place to change it.
const db = getDatabase(await login());   // the whole table waits here until this device is logged in
// This app's own data; characters are still read from GeezSheets (Gaia). ?root=geez3d-name gives a separate table.
const asked = new URLSearchParams(location.search).get("root");
const ROOT = (/^geez3d[\w-]*$/.test(asked || "") ? asked : "geez3d") + "/";

export const watch = (path, cb) => onValue(ref(db, ROOT + path), (s) => cb(s.val()));
// Read-only look at the main app data (outside /test), e.g. "characters/npcs".
// Characters live in Gaia (/v2); the companion and sheet write there. The old /characters tree is no longer what they edit,
// so character paths go through the Gaia projection, which keeps the old shape (characters/pcs/<id>/combat ...) for the VTT.
let gaiaP = null;
const isChar = (path) => /^characters\//.test(path);
const gaiaDb = () => gaiaP ||= import("./gaia-db.js").then(() => {
  let pc = null; try { pc = JSON.parse(localStorage.getItem("vtt-me"))?.id || null; } catch { /* none */ }
  return window.GeezGaiaDb("firebase", { gm: document.documentElement.dataset.role === "gm", pc });
});
// A live ref in the character database, for the paths companion.html listens on (geezvtt/live/<campaign>/...).
export const gaiaRef = async (path) => (await gaiaDb()).ref(path);
export const readAt = async (path) => isChar(path) ? (await (await gaiaDb()).ref(path).once("value")).val() : (await get(ref(db, path))).val();
export const read = async (path) => (await get(ref(db, ROOT + path))).val();
export const put = (path, value) => set(ref(db, ROOT + path), value);
// Multi-path update: keys are paths under /test, written atomically.
export const patch = (changes) => update(ref(db, ROOT), S.isGM ? stampMoves(changes, S.tokens, now()) : changes);

// ---- GeezSheets write-back (outside /test) -----------------------------------
// Same shape the sheet itself writes: characters/pcs/<id>/combat. Callers must be GM-only.
export const watchAt = (path, cb) => {
  if (!isChar(path)) return onValue(ref(db, path), (s) => cb(s.val()));
  let off = null, dead = false;
  gaiaDb().then((g) => { if (dead) return; const r = g.ref(path), fn = (s) => cb(s.val()); r.on("value", fn); off = () => r.off("value", fn); });
  return () => { dead = true; off?.(); };
};

// Transaction under /test: fn(current) returns the new value, or undefined to abort. Resolves true if committed.
export const txn = async (path, fn) => (await runTransaction(ref(db, ROOT + path), fn)).committed;
export const txnAt = (path, fn) => isChar(path) ? gaiaDb().then((g) => g.ref(path).transaction(fn)) : runTransaction(ref(db, path), fn);
// Damage to a character, by the rules in gaia-core (temp HP first, death saves, concentration check).
export const damagePc = async (id, amount) => (await gaiaDb()).damage(id, amount);
// The database's clock, so "how old is this?" is right even when two PCs' clocks differ.
let clockOffset = 0; onValue(ref(db, ".info/serverTimeOffset"), (s) => { clockOffset = Number(s.val()) || 0; });
export const now = () => Date.now() + clockOffset;
