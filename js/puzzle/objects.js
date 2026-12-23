// objects.js: what things on the map ARE. Kinds, their states, how a state is derived, and what an
// event object does when it fires. Pure data and functions: no Firebase, no DOM.
//
// object: { kind, label, x, y, sx, sy, state, start, hidden, ...kind props }
//   x,y = pixel centre of its cell (cells are 40px), sx,sy = start position.
// tokens: { id: { x, y, hp?, max? } }

export const KINDS = {
  plate:    { label: "Plate",    role: "sensor", states: ["down", "up"],            start: "up" },
  tripwire: { label: "Tripwire", role: "sensor", states: ["tripped", "clear"],      start: "clear" },
  sight:    { label: "Sight",    role: "sensor", states: ["sees", "clear"],         start: "clear" },
  gauge:    { label: "HP gauge", role: "sensor", states: ["alive", "bloodied", "dead"], start: "alive" },
  switch:   { label: "Lever",    role: "input",  states: ["on", "off"],             start: "off" },
  button:   { label: "Button",   role: "input",  states: ["in", "out"],             start: "out" },
  dial:     { label: "Dial",     role: "input",  states: (o) => o.values || ["N", "E", "S", "W"], start: "N" },
  door:     { label: "Door",     role: "output", states: ["open", "closed"],        start: "closed" },
  floor:    { label: "Floor",    role: "output", states: ["solid", "open"],         start: "solid" },
  spawn:    { label: "Spawn",    role: "event",  states: ["armed", "fired"],        start: "armed" },
  stone:    { label: "Rolling stone", role: "event", states: ["armed", "fired"],   start: "armed" },
  catapult: { label: "Catapult", role: "event",  states: ["armed", "fired"],        start: "armed" },
  fire_cannon: { label: "Firing cannon",   role: "event",  states: ["armed", "fired"],        start: "armed" },
  ballista: { label: "Ballista", role: "event",  states: ["armed", "fired"],        start: "armed" },
  initiative: { label: "Start initiative", role: "event", states: ["armed", "fired"], start: "armed" },
};
export const statesOf = (o) => { const s = KINDS[o?.kind]?.states; return typeof s === "function" ? s(o) : s || []; };
export const startOf = (o) => (o.kind === "dial" ? statesOf(o)[0] : KINDS[o.kind].start);
export const isSensor = (o) => KINDS[o.kind]?.role === "sensor";
export const SOURCES = ["switch", "button", "plate", "tripwire"];   // what can be connected to other things
// What a connection can do to a target: an "object" (door, light, trap...), a "prop" (glows: it can be switched off) or a "wall".
export function behaviorsFor(type, target, glows) {
  if (type !== "object") return type === "prop" && glows ? ["light", "vis"] : ["vis"];
  const own = { door: ["open", "lock"], floor: ["open"] }[target.kind] || (isSensor(target) ? [] : ["activate"]);
  return [...own, "vis"];
}

// Actions a "then" chip can cycle through for this object.
export function actionsOf(o) {
  const k = KINDS[o.kind]; if (!k || k.role === "sensor") return [];
  if (k.role === "event") return ["fire", "move"];
  const s = statesOf(o);
  return [...s, ...(s.length === 2 ? ["toggle"] : []), "move"];
}
// Options a "when" chip can cycle through.
export const conditionsOf = (o) => [...statesOf(o), "at"];

export const cellsOf = (o) => {
  const n = o.kind === "tripwire" ? o.len || 3 : 1;
  return Array.from({ length: n }, (_, i) => (o.dir === "v" ? [o.x, o.y + 40 * i] : [o.x + 40 * i, o.y]));
};
const tokenOn = (cells, tokens, lv) => Object.values(tokens || {}).some((t) => (t.lv ?? 0) === lv && cells.some(([x, y]) => inCell(t, x, y)));
export const inCell = (t, x, y) => Math.floor(t.x / 40) === Math.floor(x / 40) && Math.floor(t.y / 40) === Math.floor(y / 40);

// Sight: can this object see a token? `blockers` are wall segments [x1,y1,x2,y2,floor] (closed doors included, windows not; no floor = 0).
const isPlayerToken = (t) => !!t.pc || (!t.npc && t.hp == null);
const cross = (ax, ay, bx, by, cx, cy) => (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
const segsCross = (a, b) => { const d1 = cross(...b, a[0], a[1]), d2 = cross(...b, a[2], a[3]), d3 = cross(...a, b[0], b[1]), d4 = cross(...a, b[2], b[3]); return d1 * d2 < 0 && d3 * d4 < 0; };
export function sees(o, tokens, blockers = []) {
  const want = o.sees || "player", range = (o.range || 6) * 40, lv = o.lv ?? 0;
  const walls = blockers.filter((b) => (b[4] ?? 0) === lv).map((b) => b.slice(0, 4));
  return Object.values(tokens || {}).some((t) => {
    if ((t.lv ?? 0) !== lv) return false;
    if (want === "player" ? !isPlayerToken(t) : want === "npc" ? isPlayerToken(t) : false) return false;
    if (Math.hypot(t.x - o.x, t.y - o.y) > range) return false;
    const ray = [o.x, o.y, t.x, t.y];
    return !walls.some((b) => segsCross(ray, b));
  });
}

export function derive(o, tokens, blockers) {
  if (o.kind === "sight") return sees(o, tokens, blockers) || (o.latch && o.state === "sees") ? "sees" : "clear";
  if (o.kind === "plate" || o.kind === "tripwire") {
    const [on, off] = statesOf(o);
    return tokenOn(cellsOf(o), tokens, o.lv ?? 0) || (o.latch && o.state === on) ? on : off;
  }
  if (o.kind === "gauge") {
    const t = tokens?.[o.token]; if (!t || t.hp == null) return o.state;
    return t.hp <= 0 ? "dead" : t.hp <= (t.max || t.hp) / 2 ? "bloodied" : "alive";
  }
  return o.state;
}

// Traps that hurt: damage dice, damage type, and how many cells ahead they hit when no target has been picked.
export const SHOTS = {
  catapult:    { damage: "3d10", type: "bludgeoning", reach: 4 },
  fire_cannon: { damage: "4d10", type: "fire", reach: 4 },
  ballista:    { damage: "3d10", type: "piercing", reach: 6 },
  stone:       { damage: "4d10", type: "bludgeoning", reach: 4 },
};
export function aimOf(o) {
  if (o.to) return o.to;
  const r = ((o.rot || 0) * Math.PI) / 180, d = SHOTS[o.kind].reach * 40;   // rot 0 faces down the map, as the model does
  const cell = (v) => Math.floor(v / 40) * 40 + 20;
  return { x: cell(o.x - Math.sin(r) * d), y: cell(o.y + Math.cos(r) * d) };
}
// Who a shot hits: catapults and cannons the 3x3 around the target, a stone everyone on its path, a ballista the first in line.
// shortcut: walls do not stop a shot, add the blockers `sees` uses if that matters at the table.
export function hitBy(o, tokens = {}) {
  const to = aimOf(o), dx = to.x - o.x, dy = to.y - o.y, len2 = dx * dx + dy * dy || 1;
  const there = Object.entries(tokens).filter(([, t]) => (t.lv ?? 0) === (o.lv ?? 0) && !t.hidden);
  const half = (t) => 20 * Math.max(1, Number(t.size) || 1);
  if (o.kind === "catapult" || o.kind === "fire_cannon") return there.filter(([, t]) => Math.max(Math.abs(t.x - to.x), Math.abs(t.y - to.y)) < 40 + half(t)).map(([id]) => id);
  const along = (t) => Math.max(0, Math.min(1, ((t.x - o.x) * dx + (t.y - o.y) * dy) / len2));
  const line = there.filter(([, t]) => Math.hypot(t.x - o.x - dx * along(t), t.y - o.y - dy * along(t)) < half(t));
  if (o.kind === "stone") return line.map(([id]) => id);
  return line.filter(([, t]) => along(t) > 0).sort(([, a], [, b]) => along(a) - along(b)).slice(0, 1).map(([id]) => id);   // not whoever stands on the ballista
}

// What an event output does when it fires. Returns { changes, text }.
export function onFired(id, o) {
  const text = { spawn: `${o.label} summons enemies!`, stone: `${o.label} rolls!`, catapult: `${o.label} fires!`, fire_cannon: `${o.label} fires!`, ballista: `${o.label} fires!`, initiative: "Initiative begins!" }[o.kind] || `${o.label} fires`;
  const changes = {};
  if (o.kind === "spawn") changes[`tokens/${id}-${Date.now().toString(36)}`] = { x: o.x, y: o.y, lv: o.lv ?? 0, hp: o.hp || 5, max: o.hp || 5 };
  if (o.kind === "stone" && o.to) { changes[`objects/${id}/x`] = o.to.x; changes[`objects/${id}/y`] = o.to.y; }
  if (o.hidden) changes[`objects/${id}/hidden`] = false;   // once it goes off, everyone sees it
  changes["events/last"] = { text, t: Date.now(), ...(SHOTS[o.kind] ? { shot: { kind: o.kind, x: o.x, y: o.y, to: aimOf(o), lv: o.lv ?? 0 } } : {}) };
  return { changes, text };
}

// Traps start hidden when placed. `hidden` is only about who can see it: rules ignore it.
export const HIDDEN_AT_START = ["tripwire", "spawn", "stone", "catapult", "fire_cannon", "ballista", "floor", "sight", "initiative"];
const obj = (kind, label, x, y, extra = {}) => ({ kind, label, x, y, sx: x, sy: y, state: KINDS[kind].start, start: KINDS[kind].start, hidden: false, ...extra });
export const newObject = (kind, x, y, n = 1, extra = {}) => obj(kind, `${KINDS[kind].label} ${n}`, x, y, { hidden: HIDDEN_AT_START.includes(kind), ...extra });

export const demo = () => ({
  objects: {
    plate1: obj("plate", "Plate 1", 100, 300), plate2: obj("plate", "Plate 2", 180, 300), plate3: obj("plate", "Plate 3", 260, 300),
    door1: obj("door", "Vault door", 540, 360, { dir: "h" }),
  },
  tokens: { A: { x: 140, y: 220 }, B: { x: 180, y: 220 }, C: { x: 220, y: 220 }, G: { x: 300, y: 180, hp: 10, max: 10 } },
});

// Starting map: the original demo dungeon as floors, walls, props and two doors.
export const demoMap = () => {
  const walls = [[80,80,320,80],[320,80,320,240],[320,240,400,240],[400,240,400,160],[400,160,680,160],[680,160,680,360],[680,360,520,360],[520,360,520,440],[520,440,280,440],[280,440,280,320],[280,320,80,320],[80,320,80,80]];
  const w = {}; walls.forEach(([x1, y1, x2, y2], i) => (w[`w${i}`] = { x1, y1, x2, y2 }));
  return {
    floors: { f1: { x: 80, y: 80, w: 240, h: 160 }, f2: { x: 80, y: 240, w: 200, h: 80 }, f3: { x: 280, y: 240, w: 240, h: 200 }, f4: { x: 400, y: 160, w: 280, h: 200 } },
    walls: w, roofs: {},
    props: { p1: { kind: "table", x: 140, y: 120 }, p2: { kind: "chest", x: 600, y: 240 }, p3: { kind: "crate", x: 360, y: 380 }, p4: { kind: "pillar", x: 160, y: 140 } },
  };
};
