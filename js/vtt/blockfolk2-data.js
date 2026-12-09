// Blockfolk 2's choices (blockfolk2.html and the table's brick minifigs), the check every saved design goes through,
// and the translation of a first-creator Blockfolk hero into them.
import { portHero } from "./blockfolk-port.js";

// ---------- options: one table drives the UI, the saved link and Random ----------
export const COLS = { Crimson:"#7f1d1d", Midnight:"#1e2a4a", Forest:"#2f4a2a", Rust:"#9a4a1f", Gold:"#b8860b", Royal:"#4c2a63", Bone:"#d9cfb8", Shadow:"#1f1d22", Leather:"#5a3a22", Steel:"#6b7280" };
const pick = (...n) => n.map((k) => [k, COLS[k]]);
export const OPTS = [
  { k:"torso", t:"Torso & arms", sw:pick("Crimson","Midnight","Forest","Rust","Gold","Royal","Bone","Shadow","Leather","Steel") },
  { k:"armor", t:"Armour", sel:[["none","None"],["leather","Leather"],["chain","Chainmail"],["plate","Plate"],["tabard","Knight tabard"]] },
  { k:"legs",  t:"Legs", sw:pick("Leather","Shadow","Steel","Midnight","Forest","Crimson","Bone") },
  { k:"skin",  t:"Skin", sw:[["Fair","#e8bd9a"],["Tan","#c68e5f"],["Brown","#8d5a3b"],["Dark","#4f3225"],["Orc","#6b7f3a"],["Goblin","#8a9a3b"],["Tiefling","#a13a32"],["Drow","#5b5470"],["Deep gnome","#8b8f94"],["Dragonborn","#9c6b30"],["Undead","#a9b5a0"],["Classic","#ffd000"]] },
  { k:"faceStyle", t:"Face style", sel:[["rugged","Rugged"],["fem","Feminine"]] },
  { k:"face",  t:"Expression", sel:[["happy","Stoic"],["smile","Fanged grin"],["surprised","Haunted"],["wink","Scarred"],["angry","Snarl"],["sleepy","Weary"]] },
  { k:"eyeC",  t:"Eye colour", sw:[["Amber","#f59e0b"],["Blood","#dc2626"],["Frost","#7dd3fc"],["Fel","#84cc16"],["Arcane","#a855f7"],["Hazel","#8a5a24"],["Pale","#cbd5e1"]] },
  { k:"hair",  t:"Hair", sel:[["none","Bald"],["long","Long"],["quiff","Quiff"],["hp","Bob"],["fire","Flame"],["pony","Ponytail"],["bald","Bald cap"]] },
  { k:"hairC", t:"Hair colour", sw:[["Raven","#15121a"],["Brown","#4a2c17"],["Auburn","#7c2d12"],["Straw","#c9a24b"],["Ash","#8b8d91"],["White","#e5e1d8"],["Nightshade","#3b2a5c"]] },
  { k:"headType", t:"Head", sel:[["minifig","Minifig"],["dragon","Dragonborn"]] },
  { k:"beard",   t:"Facial hair", sel:[["none","None"],["stubble","Stubble"],["mustache","Moustache"],["goatee","Goatee"],["chops","Mutton chops"],["full","Full beard"]] },
  { k:"eyewear", t:"Eyewear", sel:[["none","None"],["monocle","Monocle"],["round","Round glasses"],["square","Square glasses"]] },
  { k:"scar",    t:"Scar", sel:[["none","None"],["eye","Eye slash"],["claw","Claw marks"],["cross","Cheek cross"],["lip","Split lip"],["burn","Burn"]] },
  { k:"tattoo",  t:"Tattoo", sel:[["none","None"],["warpaint","War paint"],["tribal","Tribal"],["runes","Runes"],["chin","Chin lines"]] },
  { k:"sleeve",  t:"Sleeves", sel:[["shirt","Match shirt"],["bare","Bare arms"],["own","Own colour"]] },
  { k:"armC",    t:"Sleeve colour", sw:pick("Crimson","Midnight","Forest","Rust","Gold","Royal","Bone","Shadow","Leather","Steel") },
  { k:"bark",    t:"Bark arm", sel:[["none","None"],["left","Left"],["right","Right"],["both","Both"]] },
  { k:"ears",  t:"Ears", sel:[["none","None"],["elf","Elf"]] },
  { k:"horns", t:"Horns", sel:[["none","None"],["tiefling","Tiefling"],["ram","Ram"],["demon","Demon"]] },
  { k:"wings", t:"Wings", sel:[["none","None"],["bat","Bat"],["feather","Raven"]] },
  { k:"tail",  t:"Tail", sel:[["none","None"],["tiefling","Tiefling"],["dragon","Dragon"]] },
  { k:"hat",   t:"Hat", sel:[["none","None"],["wizard","Wizard hat"],["helmet","Helmet"],["cap","Cap"]] },
  { k:"hatC",  t:"Hat colour", sw:pick("Midnight","Crimson","Forest","Royal","Leather","Shadow","Bone") },
  { k:"hand",  t:"Right hand", sel:[["none","Empty"],["mug","Coffee mug"],["sword","Sword"],["wand","Wand"],["mace","Mace"]] },
  { k:"off",   t:"Left hand", sel:[["none","Empty"],["shield","Shield"],["bow","Bow"],["lute","Lute"],["book","Spellbook"]] },
  { k:"cape",  t:"Cape", sel:[["off","None"],["on","Cape"]] },
  { k:"pose",  t:"Pose", sel:[["idle","Idle"],["wave","Wave"],["cheer","Cheer"],["walk","Walk"]] },
];
export const DEF = { face:"happy", eyeC:"#f59e0b", torso:COLS.Crimson, legs:COLS.Leather, skin:"#e8bd9a", hair:"quiff", hairC:"#4a2c17", hat:"none", hatC:COLS.Midnight, hand:"wand", off:"shield", cape:"off", pose:"idle", ears:"none", horns:"none", wings:"none", tail:"none", armor:"none", headType:"minifig", beard:"none", eyewear:"none", scar:"none", tattoo:"none", sleeve:"shirt", armC:COLS.Bone, bark:"none", faceStyle:"rugged" };
// A race or class is a starting point: it sets these options, and every one can still be changed.
export const plain = { headType:"minifig", beard:"none", ears:"none", horns:"none", wings:"none", tail:"none", height:1, build:1, legLen:1 };
export const RACES = { // height = overall size, legLen = leg length, build = body width; the head is never stretched
  Human:{ skin:"#e8bd9a" }, Elf:{ skin:"#e8bd9a", ears:"elf", hair:"long", height:1.05, legLen:1.15, build:.92 }, Drow:{ skin:"#5b5470", ears:"elf", hair:"long", hairC:"#e5e1d8", height:1.05, legLen:1.15, build:.92 },
  Dwarf:{ skin:"#c68e5f", beard:"full", height:.95, legLen:.55, build:1.2 }, Halfling:{ skin:"#e8bd9a", height:.85, legLen:.55, build:.95 }, "Half-Orc":{ skin:"#6b7f3a", face:"angry", height:1.12, build:1.18 },
  Goblin:{ skin:"#8a9a3b", ears:"elf", hair:"none", height:.82, legLen:.6, build:.9 }, Tiefling:{ skin:"#a13a32", horns:"tiefling", tail:"tiefling" },
  Dragonborn:{ skin:"#9c6b30", headType:"dragon", tail:"dragon", hair:"none", height:1.12, legLen:1.05, build:1.15 }, Aasimar:{ skin:"#e8bd9a", wings:"feather", hairC:"#e5e1d8", height:1.05 },
};
export const CLASSES = {
  Fighter:{ torso:COLS.Crimson, armor:"plate", hat:"none", hand:"sword", off:"shield", cape:"on" },
  Wizard:{ torso:COLS.Midnight, armor:"none", hat:"wizard", hatC:COLS.Midnight, hand:"wand", off:"none", cape:"off" },
  Rogue:{ torso:COLS.Shadow, armor:"leather", hat:"none", hand:"sword", off:"none", cape:"off" },
  Ranger:{ torso:COLS.Forest, armor:"leather", hat:"none", hand:"none", off:"none", cape:"on" },
  Cleric:{ torso:COLS.Bone, armor:"chain", hat:"none", hand:"none", off:"shield", cape:"off" },
  Paladin:{ torso:COLS.Midnight, armor:"tabard", hat:"helmet", hatC:COLS.Crimson, hand:"sword", off:"shield", cape:"on" },
  Barbarian:{ torso:COLS.Leather, armor:"leather", hat:"none", hand:"sword", off:"none", cape:"off" },
  Bard:{ torso:COLS.Royal, armor:"none", hat:"none", hand:"mug", off:"none", cape:"off" },
  Warlock:{ torso:COLS.Shadow, armor:"none", hat:"none", hand:"wand", off:"none", cape:"on" },
};
const HEX = /^#[0-9a-f]{6}$/i;
const valid = (o, v) => (o.sw ? HEX.test(v) : o.sel.some(([id]) => id === v));
const size = (v, lo, hi) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : 1);
export const clean = (s) => ({ ...Object.fromEntries(OPTS.map((o) => [o.k, s && valid(o, s[o.k]) ? s[o.k] : DEF[o.k]])), // a bad link falls back to defaults
  name:typeof s?.name === "string" ? s.name.slice(0, 40) : "",
  race:Object.hasOwn(RACES, s?.race) ? s.race : "Human", cls:Object.hasOwn(CLASSES, s?.cls) ? s.cls : "Fighter",
  height:size(s?.height, .6, 1.3), build:size(s?.build, .8, 1.3), legLen:size(s?.legLen, .5, 1.2) });

// A Blockfolk (first creator) hero as a Blockfolk 2 one. lost: what had no match.
export function fromBlockfolk(code) {
  const p = portHero(code), base = { ...plain, ...CLASSES[p.design.cls], ...RACES[p.design.race] };
  return { design:clean({ ...base, ...p.design, height:base.height * p.scale.height, build:base.build * p.scale.build, legLen:base.legLen * p.scale.legLen }), lost:p.lost };
}
