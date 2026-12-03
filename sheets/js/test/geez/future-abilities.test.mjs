import test from 'node:test';
import assert from 'node:assert/strict';
import { FUTURE_ABILITIES, setUnlocked } from '../../geez/future-abilities.js';
import { changeEffects, validateEffect, resistedTypes, boostedDamage, rechargeEffects } from '../../geez/effects-model.js';
import { featEntries } from '../../geez/feats-model.js';
import { spellCast } from '../../geez/spell-model.js';
import { swappedSpells } from '../../geez/spell-swap.js';
import { characterStats } from '../../geez/equipment-modifiers.js';
import { autoActivate } from '../../../../js/vtt/autoability.js';

const pc = hp => ({ combat: { hp_current: hp, hp_max: 40 }, stats: { dex: 18, con: 14 }, abilities: { u: { label: 'Umbral Sight' } },
  spellcasting: { spells: [{ name: 'Pass Without Trace', level: 2 }] } });
const names = p => Object.values(swappedSpells(p)).filter(s => !s.disabled_by).map(s => s.name);

test('Wind Form: locked until unlocked, needs over 50% HP, swaps stealth for wind', () => {
  const wind = FUTURE_ABILITIES.liora, id = 'feats:wind_form', p = pc(20);
  validateEffect(wind.value);
  assert.throws(() => changeEffects(p, { type: 'activate', id }), /unavailable/);
  setUnlocked(p, wind, true);
  assert.throws(() => changeEffects(p, { type: 'activate', id }), /50% HP/);
  p.combat.hp_current = 21;
  changeEffects(p, { type: 'activate', id });
  assert.deepEqual([characterStats(p).stats.dex, characterStats(p).stats.con], [20, 12]);
  assert.deepEqual(names(p), []);
  assert.match(featEntries(p).find(f => f.id === 'abilities:u').name, /lost: Wind Form/);
  assert.equal(boostedDamage(p, { type: 'ranged', damage: '1d8+4' }), '1d8+4+1d6');
  assert.equal(boostedDamage(p, { type: 'melee', damage: '1d6+4' }), '1d6+4');
  setUnlocked(p, wind, false);
  assert.deepEqual(names(p), ['Pass Without Trace']);
  assert.equal(p.activeEffects[id], undefined);
});

test('GM can switch an ability on for the story with no use left and low HP', () => {
  const p = pc(1), id = 'feats:wind_form';
  setUnlocked(p, FUTURE_ABILITIES.liora, true);
  p.feats.wind_form.current = 0;
  changeEffects(p, { type: 'force', id });
  assert.equal(p.activeEffects[id].remainingMinutes, 1440);
  assert.equal(p.feats.wind_form.current, 0);
});

test('Crystal Cannon: automatic at 10% only once unlocked, resists, grants Crystal Stream', () => {
  const crystal = FUTURE_ABILITIES.rurik, p = pc(4);
  validateEffect(crystal.value);
  assert.equal(autoActivate(p), undefined);
  setUnlocked(p, crystal, true);
  const on = autoActivate(p);
  assert.ok(resistedTypes(on).includes('fire') && !resistedTypes(on).includes('necrotic'));
  assert.ok(names(on).includes('Crystal Stream'));
  assert.equal(on.feats.crystal_cannon.current, 0);
  const cast = spellCast(on, Object.keys(swappedSpells(on)).find(k => swappedSpells(on)[k].name === 'Crystal Stream'), 0);
  assert.deepEqual(cast.rolls, [{ label: 'Crystal Stream healing', expression: '2d8' }]);
  rechargeEffects(on, true);
  assert.equal(on.activeEffects['feats:crystal_cannon'], undefined);
  assert.deepEqual(resistedTypes(p), []);
});
