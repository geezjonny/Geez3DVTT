// Abilities that turn themselves on at low HP: a sheet effect with auto_hp_percent. It spends a use, like pressing Activate.
export function autoActivate(pc) {
  const { hp_current: hp, hp_max: max } = pc?.combat || {};
  if (!(hp > 0 && max > 0)) return;   // not while down
  let out;
  for (const group of ["effects", "abilities", "feats"]) for (const [key, e] of Object.entries(pc[group] || {})) {
    const id = `${group}:${key}`, uses = e?.current ?? e?.max;
    if (!(e?.auto_hp_percent > 0) || hp * 100 > max * e.auto_hp_percent || pc.activeEffects?.[id] || (e.max > 0 && !(uses > 0))) continue;
    out ||= structuredClone(pc);
    if (e.max > 0) out[group][key].current = uses - 1;
    (out.activeEffects ||= {})[id] = { remainingMinutes: e.duration_minutes || -1 };
  }
  return out;   // undefined: nothing to do
}
