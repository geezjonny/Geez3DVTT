// Blockitem (blockitem.html): the choices, presets, the roll, and the check every saved or opened item goes through.
import { CARDS } from "./cards.js";

export const FORMS = { mirror: "Flat, both sides", side: "Flat, free outline", round: "Round (turned)", ring: "Hoop (turned, open)" };
export const GUARDS = ["none", "bar", "wings", "crescent", "disc"];
export const POMMELS = ["none", "ball", "gem", "ring", "spike"];
export const MATERIALS = ["metal", "matte", "crystal"];
export const FX = ["glow", "flame", "frost", "lightning", "poison", "sparkle", "shadow", "runes", "water"];
// [lowest, highest]
export const SLIDERS = { thick: [0.1, 3], grip: [0, 24] };
export const COLORS = { metal: "#c4cad3", wrap: "#6b4a2e", accent: "#e0b84a", glow: "#6ad8ff" };
export const MAX_POINTS = 24;

// outline: [x, y] from the base of the head to its tip, y = 0 where it meets the grip
const P = (form, outline, thick, grip, guard, pommel, more) => ({ form, outline, thick, grip, guard, pommel, ...more });
export const PRESETS = {
  Sword: P("mirror", [[1, 0], [1.1, 9], [0.9, 13], [0, 16]], 0.4, 5, "bar", "ball"),
  Greatsword: P("mirror", [[0.9, 0], [1, 2], [2, 3], [1.4, 4], [1.6, 16], [0, 21]], 0.5, 8, "wings", "gem"),
  Dagger: P("mirror", [[0.9, 0], [1, 3], [0, 8]], 0.35, 3.5, "bar", "ball"),
  Scimitar: P("side", [[-0.7, 0], [0.8, 0], [1.5, 6], [3.5, 10], [4.5, 15], [1.5, 12.5], [-0.3, 7]], 0.35, 4.5, "crescent", "ring"),
  Axe: P("side", [[-0.6, 0], [0.6, 0], [0.6, 4], [4, 2], [5.5, 6], [4, 10], [0.6, 8], [0, 11], [-0.6, 8]], 0.6, 12, "none", "spike"),
  "Battle axe": P("mirror", [[0.6, 0], [0.6, 3], [4.5, 1], [6, 5.5], [4.5, 10], [0.6, 8], [0, 12]], 0.6, 13, "none", "spike"),
  Hammer: P("mirror", [[0.8, 0], [0.8, 3], [4.5, 3], [4.5, 8], [0.8, 8], [0, 9]], 2.6, 12, "none", "ball"),
  Mace: P("round", [[0.6, 0], [0.6, 2], [2.6, 3.5], [3, 5.5], [2, 7.5], [0, 9.5]], 1, 8, "disc", "ball"),
  Spear: P("mirror", [[0.5, 0], [0.5, 1], [1.8, 3], [0, 9]], 0.5, 22, "disc", "spike"),
  Trident: P("mirror", [[0.5, 0], [0.5, 2], [3.5, 3], [4, 10], [2.4, 6], [2, 4.5], [0.6, 4.5], [0.7, 9], [0, 12]], 0.4, 18, "none", "spike"),
  Staff: P("round", [[0.6, 0], [1.2, 1], [0.5, 2], [1.8, 4], [1.2, 6], [0, 7.5]], 1, 22, "none", "spike", { material: "crystal" }),
  Wand: P("round", [[0.45, 0], [0.25, 5], [0.7, 5.8], [0, 7]], 1, 2.5, "none", "gem"),
  Shield: P("mirror", [[0, 0], [4, 3], [6, 8], [6, 13], [0, 14]], 0.8, 0, "none", "none"),
  Potion: P("round", [[2, 0], [3.2, 2], [2.8, 4.5], [0.9, 6], [0.9, 8], [1.3, 8.4], [0, 8.6]], 1, 0, "none", "none", { material: "crystal", metal: "#d9363e" }),
  Ring: P("ring", [[3, 0], [3.8, 0.3], [3.8, 1.5], [3, 1.8]], 1, 0, "none", "gem", { metal: "#e0b84a" }),
  Bracelet: P("ring", [[3.2, 0], [3.9, 1], [3.6, 2.5], [3.9, 4], [3.2, 5]], 1, 0, "none", "none"),
  Crown: P("ring", [[3.4, 0], [4, 0], [4.3, 3.2], [3.7, 3.2]], 1, 0, "none", "spike", { metal: "#e0b84a" }),
  Amulet: P("mirror", [[0, 0], [2.4, 2], [2.9, 4.5], [1.2, 6.6], [0.5, 8], [0, 8.4]], 0.7, 0, "none", "none", { metal: "#e0b84a" }),
  Helmet: P("round", [[4, 0], [4.3, 1], [4.1, 4], [3, 6.6], [1, 8], [0.7, 9.4], [0, 10]], 1, 0, "none", "none"),
  Breastplate: P("mirror", [[3, 0], [3.6, 1.5], [4.6, 6], [5.4, 9], [4.2, 11.5], [2.4, 12], [1.5, 10.6], [0, 10]], 3, 0, "none", "none"),
  Gauntlet: P("side", [[-1.6, 0], [1.8, 0], [1.5, 4], [2, 5.5], [3.2, 6.6], [2.6, 7.8], [1.7, 7.4], [1.5, 10.4], [-1.5, 10.2], [-1.7, 6]], 1.8, 0, "none", "none"),
  Boot: P("side", [[-1.6, 0], [4.4, 0], [4.6, 1.4], [1.9, 3], [1.7, 8.6], [-1.9, 8.6], [-1.6, 4]], 2.2, 0, "none", "none", { material: "matte", metal: "#6b4a2e" }),
  Orb: P("round", [[1.6, 0], [2, 0.8], [1.2, 1.4], [3, 3], [3.6, 5], [3, 7], [1.4, 8.3], [0, 8.6]], 1, 0, "none", "none", { material: "crystal", metal: "#6f5ad0" }),
  Goblet: P("round", [[2.2, 0], [1.8, 0.5], [0.5, 1], [0.5, 4], [2.2, 5.4], [2.6, 9], [2.2, 9], [1.8, 6.2], [0, 5.8]], 1, 0, "none", "none", { metal: "#e0b84a" }),
  Scroll: P("round", [[0.5, 0], [0.8, 0.5], [0.4, 1], [1.3, 1], [1.3, 9], [0.4, 9], [0.8, 9.5], [0, 10]], 1, 0, "none", "none", { material: "matte", metal: "#dccba0" }),
  Book: P("side", [[-3.2, 0], [3.2, 0], [3.4, 0.4], [3.4, 8.6], [3.2, 9], [-3.2, 9]], 1.8, 0, "none", "none", { material: "matte", metal: "#6e2f33" }),
  Key: P("side", [[-0.4, 0], [1.8, 0], [1.8, 0.8], [0.9, 0.8], [0.9, 1.6], [1.8, 1.6], [1.8, 2.4], [0.4, 2.4], [0.4, 6], [1.9, 7], [1.9, 9.4], [0, 10.4], [-1.9, 9.4], [-1.9, 7], [-0.4, 6]], 0.6, 0, "none", "none", { metal: "#c9a03a" }),
};

const HEX = /^#[0-9a-f]{6}$/i;
const clamp = (v, lo, hi, d) => (Number.isFinite(+v) && v !== null ? Math.min(hi, Math.max(lo, +v)) : d);
export function cleanItem(code) {
  if (code?.format !== "blockitem") throw new Error("That is not a Blockitem file.");
  const form = Object.hasOwn(FORMS, code.form) ? code.form : "mirror";
  const points = (Array.isArray(code.outline) ? code.outline : []).filter(Array.isArray).slice(0, MAX_POINTS)
    .map(([x, y]) => [clamp(x, form === "side" ? -10 : 0, 10, 0), clamp(y, -4, 22, 0)]);
  const out = { format: "blockitem", name: String(code.name || "").slice(0, 60), noun: Object.hasOwn(PRESETS, code.noun) ? code.noun : "Sword", form,
    outline: points.length >= 3 ? points : PRESETS.Sword.outline.map((p) => [...p]) };
  for (const [k, [lo, hi]] of Object.entries(SLIDERS)) out[k] = clamp(code[k], lo, hi, PRESETS.Sword[k]);
  for (const [k, list] of [["guard", GUARDS], ["pommel", POMMELS], ["material", MATERIALS]]) out[k] = list.includes(code[k]) ? code[k] : list[0];
  for (const [k, d] of Object.entries(COLORS)) out[k] = HEX.test(code[k]) ? code[k] : d;
  // shortcut: the story is an index into CARDS, so reordering that list changes saved items; store the text if it gets edited often
  out.card = Number.isInteger(code.card) && CARDS[code.card] ? code.card : -1;
  // effects are never chosen by hand: they are what the item does
  out.fx = CARDS[out.card]?.fx.split(" ").filter((f) => FX.includes(f)) ?? [];
  return out;
}
export const fromPreset = (name) => cleanItem({ format: "blockitem", name, noun: name, ...structuredClone(PRESETS[name]) });
export const cardOf = (item) => CARDS[item.card] ?? null;
export const nameFor = (card, noun) => CARDS[card].title.replace("{}", noun);
// Give an item a power (card -1 = none): its name, effects and glow colour follow.
export const empower = (item, card) => cleanItem({ ...item, card, ...(CARDS[card] && { name: nameFor(card, item.noun), glow: CARDS[card].glow ?? item.glow }) });
// The same power on another preset shape; a name the power gave follows the new shape, one you typed stays.
export function reshape(item, noun) {
  const given = item.card >= 0 && item.name === nameFor(item.card, item.noun);
  return cleanItem({ ...fromPreset(noun), card: item.card, glow: item.glow, name: given ? nameFor(item.card, noun) : item.name });
}

function hsl(h, s, l) {
  const f = (n) => { const k = (n + h * 12) % 12; return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, "0"); };
  return "#" + f(0) + f(8) + f(4);
}
// A random item: a preset's shape pulled about, new parts, colours, effects and a story.
export function rollItem(random = Math.random) {
  const pick = (a) => a[Math.floor(random() * a.length)], range = (lo, hi) => lo + random() * (hi - lo);
  const noun = pick(Object.keys(PRESETS)), base = fromPreset(noun);
  const wide = range(0.75, 1.35), tall = range(0.8, 1.2), card = Math.floor(random() * CARDS.length);
  const outline = base.outline.map(([x, y]) => [x ? x * wide * range(0.85, 1.15) : 0, y ? y * tall * range(0.93, 1.07) : 0].map((v) => Math.round(v * 10) / 10));
  const bottle = noun === "Potion", held = base.grip > 0, set = { Potion: "crystal", Orb: "crystal", Boot: "matte", Scroll: "matte", Book: "matte" }[noun]; // what it is always made of
  return empower({ ...base, outline,
    grip: base.grip * range(0.8, 1.2),
    guard: held && !["Axe", "Battle axe", "Hammer"].includes(noun) ? pick(GUARDS) : base.guard,
    pommel: held ? pick(POMMELS) : "none",
    material: set ? set : pick(["metal", "metal", "metal", "matte", "crystal"]),
    metal: hsl(random(), bottle ? 0.7 : range(0.05, 0.45), range(0.35, 0.75)),
    wrap: hsl(random(), range(0.2, 0.5), range(0.15, 0.35)),
    accent: hsl(range(0.05, 0.15), range(0.4, 0.75), range(0.4, 0.65)),
  }, card);
}
