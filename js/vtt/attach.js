// Attaching, as in Owlbear Rodeo: a token attached to a token, prop or mount is carried when that one moves, turns or
// changes floor, and can still be moved on its own. token.on = { at: its path, x, y, lv, rot: where it was last seen }.
// Pure: no DOM, no Firebase.
import { turnOf } from "./vehicles.js";

// Where the thing at `path` is now; null when it is gone, or is a drawn ship (which already carries whatever stands on it).
export function anchor({ tokens, map }, path) {
  const [part, id] = path.startsWith("tokens/") ? ["tokens", path.slice(7)] : [path.split("/")[1], path.split("/")[2]];
  const o = part === "tokens" ? tokens?.[id] : map?.[part]?.[id];
  if (!o || o.drawn) return null;
  const ship = part === "vehicles";
  return { x: ship ? o.x + o.w / 2 : o.x, y: ship ? o.y + o.h / 2 : o.y, lv: o.lv ?? 0, rot: ship ? turnOf(map.vehicles, id) : Number(o.rot) || 0 };
}

// What to store on token `id` to attach it to `path`; null if it cannot be (itself, or something it already carries).
export function attachment(state, id, path) {
  for (let p = path; p?.startsWith("tokens/"); p = state.tokens[p.slice(7)]?.on?.at) if (p === `tokens/${id}`) return null;
  const a = anchor(state, path);
  return a && { at: path, ...a };
}

// Database changes that bring attached tokens along with whatever moved. {} when everything is in place.
// A chain moves one link per call: writing the changes brings the next.
export function follow(state) {
  const changes = {}, round = (v) => Math.round(v * 100) / 100;
  for (const [id, t] of Object.entries(state.tokens || {})) {
    const was = t.on, now = was && anchor(state, was.at);
    if (!now || ["x", "y", "lv", "rot"].every((k) => now[k] === was[k])) continue;   // a missing carrier is left alone: undo may bring it back
    const turn = now.rot - was.rot, r = turn * Math.PI / 180, dx = t.x - was.x, dy = t.y - was.y;
    const at = `tokens/${id}`;
    changes[`${at}/x`] = round(now.x + dx * Math.cos(r) - dy * Math.sin(r));
    changes[`${at}/y`] = round(now.y + dx * Math.sin(r) + dy * Math.cos(r));
    if (now.lv !== was.lv) changes[`${at}/lv`] = (t.lv ?? 0) + now.lv - was.lv;
    if (turn) changes[`${at}/rot`] = (((Number(t.rot) || 0) + turn) % 360 + 360) % 360;
    changes[`${at}/on`] = { at: was.at, ...now };
  }
  return changes;
}

// Moving a ship also moves whoever stands on it; those whose carrier moves in the same write are left to follow().
export function leaveToFollow(tokens, changes) {
  const keys = Object.keys(changes);
  for (const [id, t] of Object.entries(tokens || {})) if (t.on && keys.some((k) => k.startsWith(`${t.on.at}/`))) for (const k of ["x", "y"]) delete changes[`tokens/${id}/${k}`];
  return changes;
}
