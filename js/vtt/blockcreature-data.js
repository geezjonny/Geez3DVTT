// Blockcreature monsters (blockcreature.html): the choices, presets, and the check every saved or pasted code goes through.
export const MONSTER_PARTS = { // the first choice is the default
  body: ["blob", "orb", "squid", "beast", "brute", "serpent", "bug", "lion", "ooze"],
  head: ["auto", "beast", "dragon", "skull", "bird", "pharaoh"],
  mouth: ["none", "smile", "fangs", "beak", "maw", "tentacles"],
  limbs: ["none", "legs", "spider", "tentacles", "paws"],
  arms: ["none", "claws", "pincers", "tentacles"],
  horns: ["none", "horns", "antlers", "spikes", "crown"],
  back: ["none", "spines", "fins", "batwings", "featherwings", "eaglewings"],
  tail: ["none", "tail", "spiked", "stinger", "fish", "lion"],
  markings: ["none", "spots", "stripes", "runes"],
  float: ["no", "yes"],
  aura: ["no", "yes"],
};
// [lowest, highest, start, step]
export const MONSTER_SLIDERS = {
  size: [0.5, 2.5, 1, 0.05], bulk: [0.6, 1.6, 1, 0.05], headSize: [0.6, 1.7, 1, 0.05], eyes: [0, 8, 2, 1], eyeSize: [0.6, 1.8, 1, 0.05],
  count: [2, 10, 4, 1], limbLen: [0.5, 1.7, 1, 0.05],
};
export const MONSTER_COLORS = { skin: "#5a8a4a", accent: "#c9b46a", glow: "#ffd23f" };

export const PRESETS = {
  Squishy: { body: "squid", mouth: "beak", limbs: "tentacles", count: 8, eyes: 6, back: "fins", markings: "runes", float: "yes", aura: "yes", skin: "#6a35b0", accent: "#9a6ad0", glow: "#9dff4a" },
  Slime: { body: "ooze", mouth: "none", arms: "claws", headSize: 0.75, eyeSize: 1.2, aura: "yes", size: 1.2, skin: "#22a05c", accent: "#7ae8b0", glow: "#d8ff8a" },
  "Floating eye": { body: "orb", mouth: "maw", arms: "none", limbs: "tentacles", count: 6, limbLen: 0.7, eyes: 1, eyeSize: 1.4, horns: "spikes", float: "yes", skin: "#8a3a4a", accent: "#c97a6a", glow: "#ffe14a" },
  "Dire wolf": { body: "beast", head: "beast", mouth: "fangs", limbs: "legs", count: 4, back: "spines", tail: "tail", skin: "#4a4650", accent: "#8a8490", glow: "#ff5a3a" },
  "Giant spider": { body: "bug", mouth: "fangs", limbs: "spider", count: 8, eyes: 8, markings: "stripes", skin: "#2a2430", accent: "#b8343a", glow: "#ff3a3a" },
  Wyrmling: { body: "beast", head: "dragon", mouth: "fangs", limbs: "legs", count: 4, horns: "horns", back: "batwings", tail: "spiked", skin: "#a8342a", accent: "#e8b04a", glow: "#ffd23f" },
  "Great dragon": { body: "beast", head: "dragon", mouth: "fangs", limbs: "legs", count: 4, horns: "horns", back: "batwings", tail: "spiked", size: 1.4, skin: "#1f9a3a", accent: "#a81c22", glow: "#ff7a14" },
  "Illithid dragon": { body: "beast", head: "dragon", mouth: "tentacles", limbs: "legs", count: 4, arms: "none", horns: "horns", back: "batwings", tail: "spiked", markings: "runes", aura: "yes", bulk: 1.4, limbLen: 1.1, size: 1.6, skin: "#2c2438", accent: "#7a3a96", glow: "#00ffd5" },
  Serpent: { body: "serpent", head: "dragon", mouth: "fangs", back: "spines", markings: "stripes", size: 1.2, skin: "#2e7d6f", accent: "#d9c86a", glow: "#e8ff5a" },
  Ogre: { body: "brute", mouth: "fangs", limbs: "legs", count: 2, arms: "claws", horns: "horns", size: 1.4, bulk: 1.2, skin: "#7a8a5a", accent: "#5a4630", glow: "#ffb347" },
  Sphinx: { body: "lion", head: "pharaoh", limbs: "paws", count: 4, back: "eaglewings", tail: "lion", size: 1.4, skin: "#c8984f", accent: "#2f5f9e", glow: "#ffd23f" },
};

const HEX = /^#[0-9a-f]{6}$/i;
export const startCount = (limbs) => (limbs === "spider" ? 8 : MONSTER_SLIDERS.count[2]);
// New limbs bring their usual number, unless a different number was chosen.
export const switchLimbs = (monster, limbs) => cleanCreature({ ...monster, limbs, count: monster.count === startCount(monster.limbs) ? startCount(limbs) : monster.count });
// A monster code with every value checked. "octopus" is the first Squishy mini, saved before there was a creator.
export function cleanCreature(code) {
  const c = code?.creature === "octopus" ? { ...PRESETS.Squishy, creature: "monster", name: "Squishy" } : code;
  if (c?.creature !== "monster") throw new Error("That is not a monster code.");
  const out = { creature: "monster", name: String(c.name || "").slice(0, 40) };
  for (const [k, list] of Object.entries(MONSTER_PARTS)) out[k] = list.includes(c[k]) ? c[k] : list[0];
  for (const [k, [lo, hi, start, step]] of Object.entries(MONSTER_SLIDERS)) {
    const v = Number(c[k] ?? start);
    out[k] = Number.isFinite(v) ? Math.min(hi, Math.max(lo, step === 1 ? Math.round(v) : v)) : start;
  }
  if (c.count == null) out.count = startCount(out.limbs);
  if (["legs", "spider", "paws"].includes(out.limbs)) out.count += out.count % 2; // legs come in pairs
  for (const [k, d] of Object.entries(MONSTER_COLORS)) out[k] = HEX.test(c[k]) ? c[k] : d;
  return out;
}

// Putting a monster on a token: the token takes the nearest D&D size and the figure keeps only the difference,
// so it stands as big as it looked in the creator.
export function fitToToken(monster) {
  const size = [0.5, 0.75, 1, 2, 3].reduce((a, b) => (Math.abs(b - monster.size) < Math.abs(a - monster.size) ? b : a));
  return { size, mini: { ...monster, size: monster.size / size } };
}
