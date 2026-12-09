// Turns a Blockfolk hero (blockfolk.html) into Blockfolk 2 choices (blockfolk2.html): the closest match for each, and a
// list of what has no match. Blockfolk 2 fills anything not set here from its own race and class.
import { cleanHero, RACES } from "./blockfolk-data.js";

const RACE = { Gnome:"Halfling", Tabaxi:"Human", Goliath:"Half-Orc", Fairy:"Elf", Dhampir:"Human", Werewolf:"Human", Centaur:"Human", Satyr:"Tiefling", Minotaur:"Half-Orc", Firbolg:"Half-Orc", Lizardfolk:"Dragonborn", Aarakocra:"Dragonborn", Harengon:"Halfling" };
const CLASS = { Druid:"Ranger", Monk:"Rogue", Sorcerer:"Warlock" };
const HAIR = { bald:"none", short:"quiff", long:"long", mohawk:"fire", bun:"hp", braids:"pony" };
const BEARD = { none:"none", stubble:"stubble", short:"goatee", long:"full" };
const ARMOR = { cloth:"none", leather:"leather", studded:"leather", hide:"leather", chain:"chain", scale:"chain", plate:"plate", robe:"none", coat:"none", bare:"none" };
const HAT = { none:"none", wizard:"wizard", helm:"helmet", horned:"helmet", cap:"cap" };
const HAND = { none:"none", sword:"sword", greatsword:"sword", rapier:"sword", dagger:"sword", wand:"wand", staff:"wand", rod:"wand", tankard:"mug", mace:"mace" };
const OFF = { none:"none", shield:"shield", towershield:"shield", buckler:"shield", bow:"bow", lute:"lute", book:"book" };
const BACK = { none:{}, cape:{ cape:"on" }, long:{ cape:"on" }, featherwings:{ wings:"feather" }, batwings:{ wings:"bat" }, fairywings:{ wings:"feather" } };
const EARS = { none:"none", round:"none", small:"none", elf:"elf", goblin:"elf" };
const HORNS = { none:"none", tief:"tiefling", ram:"ram", drag:"demon", bull:"demon" };
const TAIL = { none:"none", tief:"tiefling", drag:"dragon" };
const EYEWEAR = { none:"none", glasses:"round", monocle:"monocle" };

// Throws on anything that is not a Blockfolk hero.
export function portHero(code) {
  const h = cleanHero(code);
  if (h.creature) throw new Error("That is a monster. Only heroes can be brought over.");
  const R = RACES[h.race], lost = [];
  // the match from `table`, or `fallback` with the choice noted as lost
  const match = (table, value, fallback, label) => {
    if (Object.hasOwn(table, value)) return table[value];
    lost.push(`${value} ${label}`);
    return fallback;
  };
  const own = (key) => (h[key] === "race" ? R[key] || "none" : h[key]);
  const race = RACE[h.race] || h.race, cls = CLASS[h.cls] || h.cls;
  if (race !== h.race) lost.push(`${h.race} race (now ${race})`);
  if (cls !== h.cls) lost.push(`${h.cls} class (now ${cls})`);
  const design = {
    name:h.name, race, cls, skin:h.skin, hairC:h.hairC, eyeC:h.eye, torso:h.top, legs:h.bot, hatC:h.top,
    faceStyle:h.sex === "female" ? "fem" : "rugged",
    headType:race === "Dragonborn" ? "dragon" : "minifig",
    hair:HAIR[h.hair], beard:BEARD[h.beard], armor:ARMOR[h.style], sleeve:h.style === "bare" ? "bare" : "shirt",
    hat:match(HAT, h.hat, "none", "hat"),
    hand:match(HAND, h.main, "none", "in the main hand"),
    off:match(OFF, h.off, "none", "in the off hand"),
    cape:"off", wings:"none", ...match(BACK, h.cape, {}, "on the back"),
    ears:match(EARS, own("ears"), "none", "ears"),
    horns:match(HORNS, own("horns"), "none", "horns"),
    tail:match(TAIL, own("tail"), "none", "tail"),
    eyewear:match(EYEWEAR, h.face, "none", "on the face"),
  };
  // sliders: multiply onto the race's own size
  return { design, scale:{ height:h.height, build:h.build, legLen:h.legLen }, lost };
}
