// Story abilities a character doesn't have yet. Nothing is on the sheet until the GM unlocks it from the token menu.
const add = (target, value) => ({ target, operation: 'add', value });
const feat = (label, description, extra) => ({ label, description, category: 'Feat', mode: 'activated', consume: false, inventoryKey: '', max: 1, current: 1, recharge: 'daily', duration_minutes: 1440, ...extra });

export const FUTURE_ABILITIES = {
  lark: { key: 'bark_form', value: feat('Bark Form',
    'Final form: bark covers your whole body and you grow to twice the size of your companions. Lasts the day. Once per day.') },
  rurik: { key: 'crystal_cannon', value: feat('Crystal Cannon',
    '+2 CON, CHA and STR; -2 WIS, INT and DEX while active. You weigh 100 lb more. Weapon and elemental damage against you is halved (not necrotic, force, psychic, radiant or poison). Grants the Crystal Stream healing cantrip. Lasts the day. Once per day; turns on by itself at 10% HP or lower.',
    { auto_hp_percent: 10,
      modifiers: [add('con', 2), add('cha', 2), add('str', 2), add('wis', -2), add('int', -2), add('dex', -2)],
      resist: ['bludgeoning', 'piercing', 'slashing', 'acid', 'cold', 'fire', 'lightning', 'thunder'],
      spell_swap: { add: [{ name: 'Crystal Stream', level: 0, prepared_type: 'cantrip', custom: true, cast_time: '1 action', range: '60 feet', duration: 'instantaneous', healing: '2d8', desc: 'A stream of crystal light flies to one creature in range and restores 2d8 hit points.' }] } }) },
  liora: { key: 'wind_form', value: feat('Wind Form',
    '+2 DEX, -2 CON while active. Lasts the day. You levitate, gain Wind Sense (+5 Perception) and Wind Shot (+1d6 piercing on ranged weapon attacks). Umbral Sight and Pass Without Trace are lost while active. Once per day; needs more than 50% HP.',
    { min_hp_percent: 50,
      modifiers: [add('dex', 2), add('con', -2), add('skill:perception', 5)],
      weapon_dice: { dice: '1d6', ranged: true },
      suppresses: ['Umbral Sight'],
      spell_swap: { remove: ['Pass Without Trace'] } }) },
};

// GM only. 'unlock' puts the ability on the sheet; 'lock' takes it (and its effect) off again.
export function setUnlocked(pc, ability, unlocked) {
  const id = `feats:${ability.key}`;
  if (unlocked) { pc.feats ||= {}; pc.feats[ability.key] ||= structuredClone(ability.value); return; }
  if (pc.feats) delete pc.feats[ability.key];
  if (pc.activeEffects) delete pc.activeEffects[id];
}
