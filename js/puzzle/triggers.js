// triggers.js: the if/then rules. Evaluates groups against object and token state and returns the
// Firebase changes to make. Pure: no Firebase, no DOM.
//
// groups: { id: { when: [cond], then: [act], met: bool } }
//   cond: { id, state }  object is in that state (a Sight object is "sees" while it has a player/NPC in view)      |  { id, at: {x,y} }  object/token is at that spot
//   act:  { id, action: "<state name>" }   level-based: while met -> that state, else back to start
//         { id, action: "toggle" }         edge-based: flips each time `when` becomes met
//         { id, action: "move", to:{x,y} } level-based for objects (back to start when unmet), once for tokens
//         { id, action: "fire" }           edge-based, latches "fired" until a GM reset (event kinds)

import { statesOf, startOf, derive, inCell, isSensor, HIDDEN_AT_START } from "./objects.js";

// Returns { "objects/door1/state": "open", ... } paths relative to /test. Empty when nothing changes.
export function evaluate({ objects = {}, groups = {}, tokens = {}, blockers = [], props = {}, walls = {} }) {
  const changes = {}, states = {};
  for (const [id, o] of Object.entries(objects)) {
    states[id] = derive(o, tokens, blockers);
    if (states[id] !== o.state) changes[`objects/${id}/state`] = states[id];
    // Setting off a hidden plate or tripwire shows it. Only at that moment, so the GM can hide it again.
    if (o.hidden && ["plate", "tripwire"].includes(o.kind) && states[id] !== o.state && states[id] === statesOf(o)[0]) changes[`objects/${id}/hidden`] = false;
  }
  const spot = (id) => objects[id] || tokens[id];
  for (const [gid, g] of Object.entries(groups)) {
    const when = g.when || [];
    const met = when.length > 0 && when.every((c) => {
      if (c.at) { const p = spot(c.id); return !!p && inCell(p, c.at.x, c.at.y); }
      return states[c.id] === c.state;
    });
    const rising = met && !g.met;
    for (const a of g.then || []) {
      const t = objects[a.id], tok = tokens[a.id];
      if (a.action === "move" && a.to) {
        if (t) { const w = met ? a.to : { x: t.sx ?? t.x, y: t.sy ?? t.y }; if (t.x !== w.x || t.y !== w.y) { changes[`objects/${a.id}/x`] = w.x; changes[`objects/${a.id}/y`] = w.y; } }
        else if (tok && rising) { changes[`tokens/${a.id}/x`] = a.to.x; changes[`tokens/${a.id}/y`] = a.to.y; }
        continue;
      }
      const lamp = !t && props[a.id];   // a rule on a torch or other prop: on, off or toggle its light
      if (lamp && ["on", "off", "toggle"].includes(a.action) && (a.action !== "toggle" || rising)) {
        const off = a.action === "toggle" ? !lamp.off : met === (a.action === "off");
        if (off !== !!lamp.off) changes[`map/props/${a.id}/off`] = off;
      }
      if (!t) continue;
      let want;
      if (a.action === "toggle") { if (!rising) continue; const [s0, s1] = statesOf(t); want = states[a.id] === s0 ? s1 : s0; }
      else if (a.action === "fire") { if (!rising) continue; want = "fired"; }
      else want = met ? a.action : t.start;
      if (want !== states[a.id]) { states[a.id] = want; changes[`objects/${a.id}/state`] = want; }
    }
    if (met !== !!g.met) changes[`groups/${gid}/met`] = met;
  }
  // Connections: objects/<source>/links/<target> = { open, light, activate, lock, vis }. Each use of a lever or button, and each time a
  // plate or tripwire goes off, flips the ticked things. `was` is the source's last handled state.
  const now = (path, before) => (path in changes ? changes[path] : before);
  for (const [id, o] of Object.entries(objects)) {
    if (!o.links || states[id] === now(`objects/${id}/was`, o.was)) continue;
    changes[`objects/${id}/was`] = states[id];
    if (isSensor(o) && states[id] !== statesOf(o)[0]) continue;   // released, not set off
    for (const [tid, does] of Object.entries(o.links)) {
      const t = objects[tid], target = t || props[tid] || walls[tid]; if (!target) continue;
      const path = t ? `objects/${tid}` : props[tid] ? `map/props/${tid}` : `map/walls/${tid}`;
      const flip = (field) => { changes[`${path}/${field}`] = !now(`${path}/${field}`, !!target[field]); };
      if (does.vis) flip("hidden");
      if (does.light && props[tid] && !t) flip("off");
      if (!t) continue;
      if (does.lock && t.kind === "door") flip("locked");
      const s = statesOf(t);
      if ((does.open || does.activate) && !isSensor(t) && s.length) {   // open, light and activate all step the target's state
        states[tid] = s[(s.indexOf(states[tid]) + 1) % s.length]; changes[`${path}/state`] = states[tid];
        if (t.links) changes[`${path}/was`] = states[tid];   // a flipped lever does not set off its own links: no loops
      }
    }
  }
  return changes;
}

// Put everything back to its start state and start position, and hide the traps again.
export function resetAll(objects = {}, groups = {}) {
  const c = {};
  for (const [id, o] of Object.entries(objects)) {
    c[`objects/${id}/state`] = o.start ?? startOf(o);
    if (o.links) c[`objects/${id}/was`] = o.start ?? startOf(o);
    if (HIDDEN_AT_START.includes(o.kind)) c[`objects/${id}/hidden`] = true;
    if (o.sx != null) { c[`objects/${id}/x`] = o.sx; c[`objects/${id}/y`] = o.sy; }
  }
  for (const id of Object.keys(groups)) c[`groups/${id}/met`] = false;
  return c;
}
