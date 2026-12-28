// Blockcreature monsters (blockcreature.html): the choices, presets, and the check every saved or pasted code goes through.
export const MONSTER_PARTS = { // the first choice is the default
  body: ["blob", "orb", "squid", "beast", "brute", "serpent", "bug", "lion", "ooze", "figure", "bird", "fish", "swarm"],
  head: ["auto", "beast", "dragon", "skull", "bird", "pharaoh", "cat", "bear", "horse", "boar", "croc", "bull", "zombie"],
  heads: ["one", "two"], // for bodies with a head of their own
  mouth: ["none", "smile", "fangs", "beak", "maw", "tentacles"],
  limbs: ["none", "legs", "spider", "tentacles", "paws", "hooves"],
  arms: ["none", "claws", "pincers", "tentacles"],
  horns: ["none", "horns", "antlers", "spikes", "crown"],
  back: ["none", "spines", "fins", "batwings", "featherwings", "eaglewings"],
  tail: ["none", "tail", "spiked", "stinger", "fish", "lion", "horse"],
  markings: ["none", "spots", "stripes", "runes"],
  float: ["no", "yes"],
  aura: ["no", "yes"],
  material: ["flesh", "stone", "metal", "wood", "fire", "water", "ghost", "gel"],
  main: ["none", "sword", "greatsword", "dagger", "axe", "mace", "spear", "staff", "bow", "club", "hammer", "trident"], // held by upright monsters
  off: ["none", "shield", "towershield", "buckler", "dagger"],
  // an upright monster can be one of the hero races, dressed ("none": a bare monster shape)
  folk: ["none", "Human", "Elf", "Dwarf", "Goblin", "Half-Orc", "Goliath", "Demon", "Werewolf", "Lizardfolk", "Kobold"],
  wear: ["bare", "cloth", "leather", "studded", "hide", "chain", "scale", "plate", "robe", "coat"],
  hat: ["none", "hood", "wizard", "helm", "horned", "crown", "cap", "bandana"],
  beard: ["race", "none", "short", "long"],
};
// [lowest, highest, start, step]
export const MONSTER_SLIDERS = {
  size: [0.5, 2.5, 1, 0.05], bulk: [0.6, 1.6, 1, 0.05], headSize: [0.6, 1.7, 1, 0.05], eyes: [0, 8, 2, 1], eyeSize: [0.6, 1.8, 1, 0.05],
  count: [2, 10, 4, 1], limbLen: [0.5, 1.7, 1, 0.05],
};
export const MONSTER_COLORS = { skin: "#5a8a4a", accent: "#c9b46a", glow: "#ffd23f", hair: "#3a2a1e" };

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
  Skeleton: { body: "figure", head: "skull", main: "sword", off: "shield", skin: "#b9ab86", accent: "#5a3428", glow: "#ff8a3a" },
  Zombie: { body: "figure", head: "zombie", skin: "#8a9a72", accent: "#5a5044", glow: "#eaffb0" },
  Demon: { body: "figure", horns: "horns", back: "batwings", tail: "tail", arms: "claws", size: 1.3, bulk: 1.3, skin: "#a8342a", accent: "#2a1a1a", glow: "#ffb347" },
  "Stone giant": { body: "figure", material: "stone", size: 2.2, bulk: 1.3, skin: "#8a8a8a", accent: "#4a4a4a", glow: "#ffd23f" },
  Ghost: { body: "figure", material: "ghost", skin: "#c8e0e8", accent: "#8aa8b8", glow: "#e8ffff" },
  Treant: { body: "figure", material: "wood", horns: "antlers", size: 2, bulk: 1.4, skin: "#8a5a30", accent: "#5a7a34", glow: "#c6ff4a" },
  "Fire elemental": { body: "ooze", material: "fire", limbs: "none", arms: "claws", headSize: 0.75, size: 1.3, aura: "yes", skin: "#ff7a1a", accent: "#ffd23f", glow: "#ffffff" },
  Bear: { body: "beast", head: "bear", mouth: "fangs", limbs: "legs", count: 4, bulk: 1.45, limbLen: 0.85, size: 1.2, skin: "#6b4a2e", accent: "#a8845a", glow: "#ffb347" },
  Horse: { body: "beast", head: "horse", mouth: "none", limbs: "hooves", count: 4, tail: "horse", limbLen: 1.3, bulk: 0.9, size: 1.2, skin: "#8a5a36", accent: "#2a1a14", glow: "#3a2418" },
  Boar: { body: "beast", head: "boar", limbs: "hooves", count: 4, back: "spines", limbLen: 0.7, bulk: 1.3, skin: "#5a4438", accent: "#2a1e18", glow: "#ff5a3a" },
  "Big cat": { body: "beast", head: "cat", mouth: "fangs", limbs: "legs", count: 4, tail: "tail", markings: "stripes", bulk: 0.95, skin: "#d98a2a", accent: "#2a1a12", glow: "#d8ff5a" },
  Crocodile: { body: "beast", head: "croc", mouth: "fangs", limbs: "legs", count: 4, tail: "tail", back: "spines", limbLen: 0.5, skin: "#4a6a3a", accent: "#2e4428", glow: "#e8d23f" },
  Bull: { body: "beast", head: "bull", mouth: "none", limbs: "hooves", count: 4, tail: "tail", bulk: 1.5, size: 1.2, skin: "#4a2e26", accent: "#c9ab8a", glow: "#ff3a3a" },
  Sphinx: { body: "lion", head: "pharaoh", limbs: "paws", count: 4, back: "eaglewings", tail: "lion", size: 1.4, skin: "#c8984f", accent: "#2f5f9e", glow: "#ffd23f" },
  Bird: { body: "bird", head: "bird", limbs: "legs", count: 2, limbLen: 0.6, headSize: 0.75, back: "featherwings", skin: "#6b4a2e", accent: "#d8c8a8", glow: "#ffd23f" },
  Fish: { body: "fish", mouth: "maw", float: "yes", skin: "#5a6a78", accent: "#3a4652", glow: "#e8f0ff" },
  Swarm: { body: "swarm", limbs: "legs", skin: "#5a5048", accent: "#c98a8a", glow: "#ff5a3a" }, // legs: rats; spider legs: insects; wings: fliers; none: fish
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
  if (["legs", "spider", "paws", "hooves"].includes(out.limbs)) out.count += out.count % 2; // legs come in pairs
  for (const [k, d] of Object.entries(MONSTER_COLORS)) out[k] = HEX.test(c[k]) ? c[k] : d;
  return out;
}

// Putting a monster on a token: the token takes the nearest D&D size and the figure keeps only the difference,
// so it stands as big as it looked in the creator.
export function fitToToken(monster) {
  const size = [0.5, 0.75, 1, 2, 3].reduce((a, b) => (Math.abs(b - monster.size) < Math.abs(a - monster.size) ? b : a));
  return { size, mini: { ...monster, size: monster.size / size } };
}

// A random monster.
export function randomCreature(random = Math.random) {
  const pick = (a) => a[Math.floor(random() * a.length)], hex = (s, l) => { const h = random() * 12, a = s * Math.min(l, 1 - l), f = (n) => { const k = (n + h) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, "0"); }; return "#" + f(0) + f(8) + f(4); };
  const c = { creature: "monster", name: pick(["Grub", "Maw", "Skit", "Gloom", "Fang", "Murk", "Bog", "Zil"]) + pick(["ling", "jaw", "tooth", "back", "eye", "spawn"]), skin: hex(0.35 + random() * 0.4, 0.28 + random() * 0.3), accent: hex(0.35 + random() * 0.4, 0.28 + random() * 0.3), glow: hex(0.9, 0.6) };
  for (const [k, list] of Object.entries(MONSTER_PARTS)) c[k] = pick(list);
  if (random() < 0.8) c.heads = "one";
  for (const [k, [lo, hi, start, step]] of Object.entries(MONSTER_SLIDERS)) c[k] = step === 1 ? lo + Math.floor(random() * (hi - lo + 1)) : start * (0.8 + random() * 0.4);
  if (c.limbs === "spider") c.count = 8;
  return cleanCreature(c);
}
