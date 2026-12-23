// What a called roll adds to its d20. Pure: no DOM, no Firebase.
import { effectBonuses } from "./effects.js";

export const ABIL = { str: "Strength", dex: "Dexterity", con: "Constitution", int: "Intelligence", wis: "Wisdom", cha: "Charisma" };
export const SKILLS = [
  ["acrobatics", "Acrobatics", "dex"], ["animal_handling", "Animal Handling", "wis"], ["arcana", "Arcana", "int"], ["athletics", "Athletics", "str"],
  ["deception", "Deception", "cha"], ["history", "History", "int"], ["insight", "Insight", "wis"], ["intimidation", "Intimidation", "cha"],
  ["investigation", "Investigation", "int"], ["medicine", "Medicine", "wis"], ["nature", "Nature", "int"], ["perception", "Perception", "wis"],
  ["performance", "Performance", "cha"], ["persuasion", "Persuasion", "cha"], ["religion", "Religion", "int"], ["sleight_of_hand", "Sleight of Hand", "dex"],
  ["stealth", "Stealth", "dex"], ["survival", "Survival", "wis"],
];

const asList = (x) => (Array.isArray(x) ? x : x && typeof x === "object" ? Object.values(x) : []);
const abMod = (score) => Math.floor(((Number(score) || 10) - 10) / 2);
const statOf = (c, ab) => c?.stats?.[ab] ?? c?.abilities?.[ab]?.score ?? 10;

// Modifier from the character sheet, with a breakdown: { mod, parts: [[label, n]] }
export function callMod(c, call, effects) {
  const prof = Number(c?.combat?.proficiency_bonus) || 2, parts = [];
  if (call.kind === "init") {
    const ib = c?.combat?.initiative_bonus;
    if (ib != null && ib !== "") parts.push(["Initiative", Number(ib) || 0]); else parts.push(["DEX", abMod(statOf(c, "dex"))]);
  } else if (call.kind === "save") {
    parts.push([call.key.toUpperCase(), abMod(statOf(c, call.key))]);
    if (asList(c?.saves?.proficient).includes(call.key)) parts.push(["Proficient", prof]);
  } else if (call.kind === "skill") {
    const sk = SKILLS.find((s) => s[0] === call.key), data = c?.skills?.[call.key] || {};
    if (data.bonus != null && data.bonus !== "") parts.push([sk?.[1] || "Skill", Number(data.bonus) || 0]);
    else {
      parts.push([(sk?.[2] || "dex").toUpperCase(), abMod(statOf(c, sk?.[2] || "dex"))]);
      if (data.proficient) parts.push(["Proficient", prof]);
      if (data.expertise) parts.push(["Expertise", prof]);
    }
  } else if (call.kind === "ability") parts.push([call.key.toUpperCase(), abMod(statOf(c, call.key))]);
  const bonus = call.kind === "save" ? effectBonuses(effects).save : 0;
  if (bonus) parts.push(["Effects", bonus]);
  return { mod: parts.reduce((a, p) => a + p[1], 0), parts };
}
