// The table's copy of GeezSheets' js/geez/spell-swap.js: while an active effect has spell_swap { remove, add },
// removed spells leave the attack menu and the added ones join it.
export function swapSpells(pc) {
  let spells = Object.values(pc?.spellcasting?.spells || {}).filter((s) => s && typeof s === "object");
  for (const [id, a] of Object.entries(pc?.activeEffects || {})) {
    const [group, key] = id.split(":"), swap = pc[group]?.[key]?.spell_swap;
    if (!swap || !(a?.remainingMinutes === -1 || a?.remainingMinutes > 0)) continue;
    const gone = new Set(Object.values(swap.remove || {}).map((n) => n.toLowerCase()));
    spells = [...spells.filter((s) => !gone.has(String(s.name).toLowerCase())), ...Object.values(swap.add || {})];
  }
  return spells;
}
