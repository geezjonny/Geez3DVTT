import { EMOTES, SAYS, restOf } from "./acts.js";

const FX = { glow: "#f5d878", ablaze: "#ff843f", fairy: "#d392ff" };
const visible = (S, item) => !!item && (item.lv ?? 0) === (S.level ?? S.map?.level ?? 0) && (S.isGM || !item.hidden);
export function propEffects(S) {
  return Object.entries(S.map?.props || {}).flatMap(([id, p]) => visible(S, p)
    ? Object.keys(FX).filter(key => p.fx?.[key]).map(key => ({ id, key, x: p.x, y: p.y })) : []);
}
export function detectChanges(S, previous = {}) {
  const snapshot = { tokens: {}, objects: {} }, events = [];
  for (const [id, t] of Object.entries(S.tokens || {})) {
    snapshot.tokens[id] = t.hp;
    if (visible(S, t) && Number.isFinite(t.hp) && Number.isFinite(previous.tokens?.[id]) && t.hp < previous.tokens[id]) events.push({ type: "hurt", id });
  }
  for (const [id, o] of Object.entries(S.objects || {})) {
    snapshot.objects[id] = o.state;
    if (visible(S, o) && ["catapult", "fire_cannon", "ballista"].includes(o.kind) && previous.objects?.[id] === "armed" && o.state === "fired") events.push({ type: "puff", id });
  }
  return { snapshot, events };
}

let state, layer, persistent, transient, previous;
const rests = new Map(), active = new Map();
function el(name, attrs, parent) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", name);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  parent.appendChild(node); return node;
}
function bubble(parent, text) {
  el("rect", { x: -27, y: -48, width: 54, height: 23, rx: 8, fill: "#222735", stroke: "#8993aa" }, parent);
  el("text", { x: 0, y: -32, fill: "#fff", "font-size": 11, "text-anchor": "middle" }, parent).textContent = text;
}
function burst(id, type, text, objects = false) {
  const item = (objects ? state.objects : state.tokens)?.[id];
  if (!visible(state, item)) return;
  const g = el("g", { transform: `translate(${item.x} ${item.y})`, class: `flatfx-${type}` }, transient);
  if (type === "bubble") bubble(g, text);
  else if (type === "slash") el("path", { d: "M-20 18 Q-3 -20 22 -17", fill: "none", stroke: "#fff3cc", "stroke-width": 5 }, g);
  else el("circle", { r: type === "puff" ? 13 : 21, fill: ["hurt", "puff"].includes(type) ? "currentColor" : "none", stroke: "currentColor", "stroke-width": 3 }, g);
  active.set(g, { id, objects });
  setTimeout(() => { active.delete(g); g.remove(); }, type === "bubble" ? 2500 : 500);
}
export function playAct(tokenId, { act, fx, say } = {}) {
  if (!state || !visible(state, state.tokens?.[tokenId])) return;
  const token = state.tokens[tokenId];
  if (act === "stand") rests.delete(tokenId);
  else if (act === "sit" || act === "sleep") rests.set(tokenId, { act, x: token.x, y: token.y });
  else if (EMOTES.some(([, value]) => value === act)) bubbleAct();
  if (act === "attack" || act === "hurt") burst(tokenId, act);
  if (fx === "slash" || fx === "magic") burst(tokenId, fx);
  if (SAYS.includes(say)) burst(tokenId, "bubble", say);
  drawPersistent();
  function bubbleAct() { burst(tokenId, "bubble", EMOTES.find(([, value]) => value === act)[0]); }
}
function drawPersistent() {
  persistent.replaceChildren();
  for (const p of propEffects(state)) {
    const g = el("g", { transform: `translate(${p.x} ${p.y})`, "data-prop": p.id, "data-fx": p.key }, persistent);
    el("circle", { r: 23, fill: FX[p.key], opacity: .18, class: "flatfx-aura", style: `color:${FX[p.key]}` }, g);
    if (p.key === "fairy") for (const [cx, cy] of [[-17, -12], [18, -7], [6, 18]]) el("circle", { cx, cy, r: 2, fill: FX.fairy, class: "flatfx-aura" }, g);
    if (p.key === "ablaze") el("path", { d: "M-10 8 Q-16 -4 -5 -13 L0 -27 Q16 -8 10 8Z", fill: FX.ablaze, opacity: .55, class: "flatfx-aura" }, g);
  }
  for (const [id, record] of rests) {
    const t = state.tokens?.[id];
    if (!t || !restOf(record, t)) { rests.delete(id); continue; }
    if (visible(state, t)) bubble(el("g", { transform: `translate(${t.x} ${t.y})` }, persistent), record.act);
  }
}
function redraw() {
  const changes = detectChanges(state, previous); previous = changes.snapshot;
  for (const [g, a] of active) {
    const item = (a.objects ? state.objects : state.tokens)?.[a.id];
    if (!visible(state, item)) { g.remove(); active.delete(g); }
    else g.setAttribute("transform", `translate(${item.x} ${item.y})`);
  }
  drawPersistent();
  for (const e of changes.events) burst(e.id, e.type, null, e.type === "puff");
}
export function initFlatFx(S) {
  const map = document.getElementById("map");
  if (!map) return;
  const events = ["tokenschanged", "vttvisibilitychange", "levelchange", "vttobjectschanged"];
  for (const name of events) document.removeEventListener(name, redraw);
  layer?.remove(); rests.clear(); active.clear(); state = S;
  layer = el("g", { id: "flatfx", "pointer-events": "none", "aria-hidden": "true" }, map);
  persistent = el("g", {}, layer); transient = el("g", {}, layer);
  previous = detectChanges(S).snapshot;
  for (const [id, record] of Object.entries(S.acts || {})) if (S.tokens?.[id] && restOf(record, S.tokens[id])) rests.set(id, { ...record });
  if (!document.getElementById("flatfx-style")) {
    const style = document.createElement("style"); style.id = "flatfx-style";
    style.textContent = `
      #flatfx .flatfx-aura { animation:flatfx-pulse 1.6s ease-in-out infinite alternate; filter:drop-shadow(0 0 5px currentColor) }
      #flatfx .flatfx-hurt { color:#ff4949 } #flatfx .flatfx-magic { color:#bb8cff }
      #flatfx .flatfx-attack { color:#ffd68b } #flatfx .flatfx-puff { color:#bcc4ce }
      #flatfx .flatfx-hurt circle { opacity:.55 }
      #flatfx .flatfx-attack circle { animation:flatfx-lunge .5s ease-out }
      #flatfx .flatfx-puff circle, #flatfx .flatfx-magic circle, #flatfx .flatfx-slash path { animation:flatfx-burst .5s ease-out }
      @keyframes flatfx-pulse { to { opacity:.4 } }
      @keyframes flatfx-burst { to { transform:scale(1.7); opacity:0 } }
      @keyframes flatfx-lunge { 50% { transform:translateX(10px) scale(1.15) } to { opacity:0 } }
      @media(prefers-reduced-motion:reduce) { #flatfx * { animation:none!important } }
    `;
    document.head.appendChild(style);
  }
  for (const name of events) document.addEventListener(name, redraw);
  drawPersistent();
}
