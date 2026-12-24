// Players walk their own token smoothly: hold WASD or the arrow keys. Walls, closed doors and windows stop you
// and stairs, ladders and portals take you to another floor (rules in movement.js).
// The token moves on this screen at once; the position is shared about ten times a second.
import { patch, put, now as dbNow } from "../store.js";
import { S, mapSize } from "./state.js";
import { solidSegments } from "./reach.js";
import { moveCircle, exitAt, leadsTo, onlySpot, freshMove } from "./movement.js";

export const SPEED = 4 * 40, RADIUS = 12;   // px: 4 squares a second, a token 0.6 of a square wide
const SEND_EVERY = 90;
const KEYS = { KeyW: [1, 0], ArrowUp: [1, 0], KeyS: [-1, 0], ArrowDown: [-1, 0], KeyA: [0, -1], ArrowLeft: [0, -1], KeyD: [0, 1], ArrowRight: [0, 1] };   // [forward, right]

export function initWalk({ myToken, onStart, onStop }) {
  const held = new Set(), dropped = new Set();   // dropped: keys still down after the GM moved us; they count again once released
  const seen = {};   // token id -> the last GM move acted on
  let raf = 0, last = 0, sentAt = 0, me = null;   // me: { id, x, y, lv, mine: positions we sent, exit }
  const blocked = () => S.isGM || S.paused || S.combat;
  const round = (v) => Math.round(v * 10) / 10;
  function send() {
    if (!me || !S.tokens[me.id] || S.tokens[me.id].frozen || onlySpot(S.tokens[me.id]) !== me.bare) return;
    me.mine.push(`${round(me.x)},${round(me.y)}`); if (me.mine.length > 40) me.mine.shift();
    sentAt = performance.now();
    share(me.id, me, me.bare);
  }
  function share(id, at, bare) {
    patch({ [`tokens/${id}/x`]: round(at.x), [`tokens/${id}/y`]: round(at.y), ...(at.lv !== (S.tokens[id].lv ?? 0) ? { [`tokens/${id}/lv`]: at.lv } : {}) })
      .then(() => { if (!bare && onlySpot(S.tokens[id])) return put(`tokens/${id}`, null); })   // the GM removed it (or changed scene) as we stepped: leave no nameless token behind
      .catch((e) => console.warn("move not saved", e));
  }
  function direction() {
    let forward = 0, right = 0;
    const first = S.firstPerson && S.v3d?.isFirstPerson();
    for (const code of held) {
      if (first && (code === "ArrowLeft" || code === "ArrowRight")) continue;   // first person: these turn
      forward += KEYS[code][0]; right += KEYS[code][1];
    }
    const f = S.v3d?.heading() || { x: 0, y: -1 };   // "up" is away from the camera
    const x = f.x * forward - f.y * right, y = f.y * forward + f.x * right, len = Math.hypot(x, y);
    return len > 0.01 ? { x: x / len, y: y / len } : null;
  }
  function frame(now) {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const id = blocked() ? null : myToken(), t = id && S.tokens[id];
    if (!t || t.frozen) { held.clear(); me = null; return; }   // frozen: the GM disabled movement
    if (!me || me.id !== id) {
      me = { id, x: t.x, y: t.y, lv: t.lv ?? 0, mine: [], bare: onlySpot(t) };
      me.exit = exitAt(S.map.props, me, me.lv);   // standing on stairs already: step off before they work again
      onStart?.(id);
    } else if ((t.lv ?? 0) !== me.lv || (Math.hypot(t.x - me.x, t.y - me.y) > 1 && !me.mine.includes(`${t.x},${t.y}`))) {
      me.x = t.x; me.y = t.y; me.lv = t.lv ?? 0; me.exit = exitAt(S.map.props, me, me.lv);   // someone else moved us (GM, a trap)
    }
    if (S.firstPerson && S.v3d?.isFirstPerson()) S.v3d.turn(((held.has("ArrowLeft") ? 1 : 0) - (held.has("ArrowRight") ? 1 : 0)) * 2.4 * dt);
    const dir = direction();
    let jumped = false;
    if (dir) {
      const { cols, rows, x, y } = mapSize();
      moveCircle(me, dir.x * SPEED * dt, dir.y * SPEED * dt, RADIUS, solidSegments(me.lv), (x + cols) * 40, (y + rows) * 40, x * 40, y * 40);
      const exit = exitAt(S.map.props, me, me.lv);
      if (exit !== me.exit) {
        me.exit = exit;
        const to = exit && leadsTo(S.map.props, exit, me, me.lv);
        if (to) { Object.assign(me, to); me.exit = exitAt(S.map.props, me, me.lv); jumped = true; }
      }
      t.x = round(me.x); t.y = round(me.y);   // show it now, don't wait for the database
      me.mine.push(`${t.x},${t.y}`); if (me.mine.length > 40) me.mine.shift();   // the 3D loop reads this every frame
    }
    if (jumped || (dir && now - sentAt >= SEND_EVERY)) send();
    if (held.size) raf = requestAnimationFrame(frame);
  }
  function stop() { if (me) { send(); onStop?.(); } me = null; }
  document.addEventListener("keydown", (e) => {
    if (dropped.has(e.code)) return e.preventDefault();
    if (!KEYS[e.code] || blocked() || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.("input, textarea, select, [contenteditable]") || !myToken()) return;
    e.preventDefault();
    held.add(e.code);
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
  });
  const release = () => { if (!held.size) { cancelAnimationFrame(raf); raf = 0; stop(); } };
  document.addEventListener("keyup", (e) => { dropped.delete(e.code); if (held.delete(e.code)) release(); });
  addEventListener("blur", () => { dropped.clear(); if (held.size) { held.clear(); release(); } });
  // The GM moved our token: stop, and if a step of ours was still on its way, put the token back where the GM left it.
  function yieldTo(id, t) {
    const n = t.moved?.n || 0, fresh = id in seen && freshMove(t.moved, seen[id], dbNow());
    seen[id] = Math.max(seen[id] || 0, n);
    if (!fresh) return;
    const { x, y, lv } = t.moved, walking = me?.id === id;
    if (walking) { held.forEach((k) => dropped.add(k)); held.clear(); cancelAnimationFrame(raf); raf = 0; me = null; onStop?.(); }
    if (t.x !== x || t.y !== y || (t.lv ?? 0) !== lv) { share(id, t.moved, onlySpot(t)); Object.assign(t, { x, y, lv }); }
  }
  // Anyone else moving reloads every token, ours at the spot last sent: keep it where we have walked to, or it jerks back.
  document.addEventListener("tokenschanged", () => {
    const own = !S.isGM && myToken();
    if (own && S.tokens[own]) yieldTo(own, S.tokens[own]);
    const t = me && S.tokens[me.id];
    if (t && (t.lv ?? 0) === me.lv && me.mine.includes(`${t.x},${t.y}`)) { t.x = round(me.x); t.y = round(me.y); }
  });
}
