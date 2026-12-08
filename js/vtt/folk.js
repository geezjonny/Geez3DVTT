// The character creator's choices and which pieces of art/folk_parts.glb they put together.
const SEXES = { male: "Male", female: "Female" }, OUTFITS = { ranger: "Ranger", peasant: "Peasant" }, YESNO = { no: "No", yes: "Yes" };
export const CHOICES = {
  race: ["Race", { human: "Human", elf: "Elf", orc: "Orc", imp: "Imp", puglin: "Puglin" }],
  sex: ["Body", SEXES],
  build: ["Build", { average: "Average", short: "Short", broad: "Broad", dwarf: "Dwarf" }],
  skin: ["Skin", { fair: "Fair", tan: "Tan", brown: "Brown", deep: "Deep", ashen: "Ashen", green: "Green" }],
  hair: ["Hair", { parted: "Parted", own: "Elf or orc style", buzzed: "Buzzed", cropped: "Cropped", long: "Long", buns: "Buns", none: "Bald" }],
  beard: ["Beard", YESNO],
  hairColor: ["Hair colour", { brown: "Brown", black: "Black", red: "Red", blonde: "Blonde", grey: "Grey", white: "White" }],
  top: ["Top", OUTFITS],
  arms: ["Sleeves", OUTFITS],
  legs: ["Legs", OUTFITS],
  feet: ["Boots", OUTFITS],
  cloth: ["Cloth dye", { natural: "Natural", crimson: "Crimson", blue: "Blue", moss: "Moss", ochre: "Ochre", black: "Black" }],
  hood: ["Hood", YESNO],
  pauldron: ["Pauldron", YESNO],
  weapon: ["Weapon", { yes: "Yes", no: "No" }],
  trinkets: ["Trinkets", { yes: "Yes", no: "No" }],
};
// multiplied over the pack's textures, so "natural", "fair" are untouched
export const TINTS = {
  skin: { fair: "#ffffff", tan: "#dfbb9e", brown: "#ad7f64", deep: "#74503f", ashen: "#b4bac6", green: "#97b878" },
  hairColor: { brown: "#613f27", black: "#211d1a", red: "#a04b21", blonde: "#bc9959", grey: "#959595", white: "#f2f0ea" },
  cloth: { natural: "#ffffff", crimson: "#d98a8a", blue: "#a9b8da", moss: "#b5cba0", ochre: "#e0c07a", black: "#5a5a60" },
};
// imps and puglins have their own bodies, so only these choices apply to them; everyone else has all but weapon and trinkets
export const isMonster = (race) => race === "imp" || race === "puglin";
export const applies = (key, race) => (isMonster(race) ? ["race", "skin", "weapon", "trinkets"].includes(key) : key !== "weapon" && key !== "trinkets");
// the outfits' bare hands are human skin; these bring them to the colour of the head
export const HANDS = { orc: "#8fb070", elf: "#ffffff" };

export const BUILDS = { average: [1, 1], short: [1, 0.92], broad: [1.12, 1.02], dwarf: [1, 1] }; // [wide, tall]; the dwarf is reshaped instead

// anything not on a list becomes that list's first entry, so a hand-edited link cannot break the page; colours may also be "#rrggbb"
export const clean = (r = {}) => Object.fromEntries(Object.entries(CHOICES).map(([k, [, options]]) => [k, Object.hasOwn(options, r[k]) || (TINTS[k] && /^#[0-9a-f]{6}$/i.test(r[k])) ? r[k] : Object.keys(options)[0]]));
export const tintOf = (kind, value) => (value.startsWith("#") ? value : TINTS[kind][value]);

// A Blockfolk hero (blockfolk.html) as a townsfolk figure. Races with snouts, wings or beast legs have no pieces here, so
// they, and monsters, give null and keep their Blockfolk mini.
const FOLK_RACE = { Human: "human", Aasimar: "human", Tiefling: "human", Firbolg: "human", Goliath: "human", Dwarf: "human", Halfling: "human", Gnome: "human", Elf: "elf", Dhampir: "elf", "Half-Orc": "orc", Goblin: "puglin" };
const SIZE = { Halfling: [0.66, 0.74], Gnome: [0.6, 0.68], Goliath: [1.2, 1.22], Firbolg: [1.16, 1.14] }; // [tall, wide]
const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const hex = (list) => "#" + list.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0")).join("");
export function fromHero(h) {
  const race = h && !h.creature && Object.hasOwn(FOLK_RACE, h.race) && FOLK_RACE[h.race];
  if (!race) return null;
  const female = h.sex === "female", armoured = ["leather", "studded", "hide", "chain", "scale", "plate", "coat"].includes(h.style);
  const outfit = armoured ? "ranger" : "peasant", colour = (v) => /^#[0-9a-f]{6}$/i.test(v);
  // the pieces' textures are tinted by multiplying: skin relative to the fair texture, cloth lightened so patterns show
  const skin = race === "orc" || race === "puglin" || !colour(h.skin) ? "fair" : hex(channels(h.skin).map((v, i) => 255 * v / [241, 199, 165][i]));
  const recipe = {
    race, sex: female ? "female" : "male", build: h.race === "Dwarf" ? "dwarf" : "average", skin,
    hair: { bald: "none", short: female ? "cropped" : "parted", long: "long", mohawk: "buzzed", bun: "buns", braids: "long" }[h.hair] || "parted",
    beard: !female && h.beard && h.beard !== "none" ? "yes" : "no",
    hairColor: colour(h.hairC) ? h.hairC : "brown",
    top: outfit, arms: h.style === "bare" ? "peasant" : outfit, legs: outfit, feet: armoured ? "ranger" : "peasant",
    cloth: colour(h.top) ? hex(channels(h.top).map((v) => v + (255 - v) * 0.4)) : "natural",
    hood: h.hat === "hood" ? "yes" : "no", pauldron: ["plate", "chain", "scale"].includes(h.style) ? "yes" : "no",
  };
  const [tall, wide] = SIZE[h.race] || [1, 1];
  return { recipe, scale: [tall * (Number(h.height) || 1), wide * (Number(h.build) || 1)], horns: h.race === "Tiefling" };
}

// Each hairstyle was made for one head, and the male head sits 5 cm higher. [x, y, z] to move a piece for the head wearing it.
const MADE_FOR = { hair_parted: "male", hair_buzzed: "male", hair_beard: "male", hair_cropped: "female", hair_long: "female", hair_buns: "female" };
export function shiftFor(name, sex) {
  if (!MADE_FOR[name] || MADE_FOR[name] === sex) return null;
  return sex === "male" ? [0, 0.05, -0.006] : [0, -0.05, 0.006];
}

export function partNames(recipe) {
  const r = clean(recipe), s = r.sex;
  if (isMonster(r.race)) {
    const gear = r.race === "imp" ? { weapon: ["imp_mace"], trinkets: ["imp_chains", "imp_spikedcollar"] } : { weapon: ["puglin_stick"], trinkets: ["puglin_tusks"] };
    return [`${r.race}_body`, ...(r.race === "imp" ? ["imp_shorts"] : []), ...Object.entries(gear).flatMap(([k, list]) => (r[k] === "yes" ? list : []))];
  }
  const kin = r.race === "human" ? s : `${r.race}_${s}`;
  const names = [`${kin}_head`, `${s}_${r.top}_body`, `${s}_${r.arms}_arms`, `${s}_${r.legs}_legs`, `${s}_${r.feet}_feet`];
  if (r.hood === "yes") names.push(`${s}_hood`); // the hood replaces the hair, which would poke through
  else if (r.hair === "own" && r.race !== "human") names.push(`${kin}_hair`);
  else if (r.hair !== "none") names.push(r.hair === "own" ? "hair_parted" : `hair_${r.hair}`);
  if (r.beard === "yes") names.push("hair_beard");
  if (r.pauldron === "yes") names.push(`${s}_pauldron`);
  return names;
}

// Dwarf build for a point in metres with y up: short legs, broad torso, a head that keeps its shape. As stout() in art/townsfolk_blender.py.
export function stout(x, y, z) {
  const hip = 0.95, neck = 1.52, head = Math.min(1, Math.max(0, (y - neck + 0.04) / 0.08)), wide = 1.28 + (1.12 - 1.28) * head;
  return [x * wide, 0.64 * Math.min(y, hip) + 0.84 * Math.max(0, Math.min(y, neck) - hip) + 1.12 * Math.max(0, y - neck), z * wide];
}
