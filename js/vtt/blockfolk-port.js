// A Blockfolk hero (blockfolk.html) as the choices the brick renderer (minifig.js) draws: the closest match for each.
// The hero code is the only saved data; this is worked out every time a figure is drawn.
import { cleanHero, RACES } from "./blockfolk-data.js";

const RACE = { Gnome:"Halfling", Tabaxi:"Human", Goliath:"Half-Orc", Fairy:"Elf", Dhampir:"Human", Werewolf:"Human", Centaur:"Human", Satyr:"Tiefling", Minotaur:"Half-Orc", Firbolg:"Half-Orc", Lizardfolk:"Dragonborn", Aarakocra:"Dragonborn", Harengon:"Halfling" };
// brick figure size by race: [height, leg length, body width]; the head is never stretched
const SIZE = { Elf:[1.05,1.15,.92], Dwarf:[.95,.55,1.2], Halfling:[.85,.55,.95], "Half-Orc":[1.12,1,1.18], Goblin:[.82,.6,.9], Dragonborn:[1.12,1.05,1.15], Aasimar:[1.05,1,1] };
const HAIR = { bald:"none", short:"quiff", long:"long", mohawk:"fire", bun:"hp", braids:"pony" };
const BEARD = { none:"none", stubble:"stubble", short:"goatee", long:"full" };
const ARMOR = { cloth:"none", leather:"leather", studded:"leather", hide:"leather", chain:"chain", scale:"chain", plate:"plate", robe:"none", coat:"none", bare:"none" };
const HAT = { wizard:"wizard", helm:"helmet", horned:"helmet", cap:"cap", hood:"hood", crown:"crown", circlet:"crown" };
const HAND = { sword:"sword", greatsword:"sword", rapier:"sword", dagger:"sword", wand:"wand", staff:"wand", rod:"wand", tankard:"mug", mace:"mace", flail:"mace", club:"mace", axe:"axe", halberd:"axe", hammer:"hammer", maul:"hammer", spear:"spear", trident:"spear", pike:"spear", lance:"spear", glaive:"spear", scythe:"axe", scimitar:"sword", sickle:"sword", torch:"torch", lantern:"torch" };
const OFF = { shield:"shield", towershield:"shield", buckler:"shield", bow:"bow", lute:"lute", book:"book", torch:"offtorch", lantern:"offtorch", dagger:"offsword", sword:"offsword", scimitar:"offsword", axe:"offaxe" };
const BACK = { cape:{ cape:"on" }, long:{ cape:"on" }, featherwings:{ wings:"feather" }, batwings:{ wings:"bat" }, fairywings:{ wings:"feather" } };
const EARS = { elf:"elf", goblin:"elf" };
const HORNS = { tief:"tiefling", ram:"ram", drag:"demon", bull:"demon" };
const TAIL = { tief:"tiefling", drag:"dragon" };
const EYEWEAR = { glasses:"round", monocle:"monocle" };
// a thrall's drained skin and blank violet eyes, as blockfolk.js colours them
const drained = (hex) => "#" + [1, 3, 5].map((i, k) => Math.round(parseInt(hex.slice(i, i + 2), 16) * .55 + [139, 134, 168][k] * .45).toString(16).padStart(2, "0")).join("");
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// Throws on anything that is not a Blockfolk hero.
export function brickDesign(code) {
  const h = cleanHero(code);
  if (h.creature) throw new Error("That is a monster, not a hero.");
  const R = RACES[h.race], race = RACE[h.race] || h.race, [height, legLen, build] = SIZE[race] || [1, 1, 1];
  const own = (key) => (h[key] === "race" ? R[key] : h[key]);
  const thrall = h.alt === "thrall";
  const match = (table, value) => (Object.hasOwn(table, value) ? table[value] : "none"); // no brick version: left off
  return {
    thrall, skin:thrall ? drained(h.skin) : h.skin, hairC:h.hairC, eyeC:thrall ? "#d9b8ff" : h.eye, torso:h.top, legs:h.bot, hatC:h.top,
    face:race === "Half-Orc" ? "angry" : "happy", faceStyle:h.sex === "female" ? "fem" : "rugged",
    headType:race === "Dragonborn" ? "dragon" : "minifig",
    hair:HAIR[h.hair], beard:BEARD[h.beard], armor:ARMOR[h.style], sleeve:h.style === "bare" ? "bare" : "shirt",
    hat:match(HAT, h.hat), hand:match(HAND, h.main), off:match(OFF, h.off),
    cape:"off", wings:"none", ...(Object.hasOwn(BACK, h.cape) ? BACK[h.cape] : {}),
    ears:match(EARS, own("ears")), horns:match(HORNS, own("horns")), tail:match(TAIL, own("tail")),
    eyewear:match(EYEWEAR, h.face), scar:"none", tattoo:"none", bark:"none",
    // the hero's sliders multiply onto the race's own size
    height:clamp(height * h.height, .6, 1.3), build:clamp(build * h.build, .8, 1.3), legLen:clamp(legLen * h.legLen, .5, 1.2),
  };
}
