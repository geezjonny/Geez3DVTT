import assert from "node:assert/strict";
import { test } from "node:test";
import { propEffects, detectChanges, playAct } from "../flatfx.js";

test("import and pre-init acts need neither DOM nor shared state", () => {
  assert.doesNotThrow(() => playAct("a", { act: "hurt" }));
});
test("prop effects select enabled known keys, current floor, and role", () => {
  const S = { map: { level: 2, props: {
    a: { x: 20, y: 60, lv: 2, fx: { glow: true, ablaze: false, fairy: true, unknown: true } },
    b: { lv: 2, hidden: true, fx: { ablaze: true } },
    c: { lv: 0, fx: { glow: true } },
    d: { lv: 2 },
  } } };
  assert.deepEqual(propEffects(S), [{ id: "a", key: "glow", x: 20, y: 60 }, { id: "a", key: "fairy", x: 20, y: 60 }]);
  assert.equal(propEffects({ ...S, isGM: true }).length, 3);
  assert.deepEqual(propEffects({ ...S, level: 0 }).map(p => p.id), ["c"]);
  assert.deepEqual(propEffects({}), []);
  assert.equal(propEffects({ map: { props: { a: { fx: { glow: true } } } } }).length, 1);
});
test("initial values do not flash; snapshots survive in-place mutations", () => {
  const S = { tokens: { a: { hp: 10 } }, objects: { b: { kind: "catapult", state: "armed" } } };
  const first = detectChanges(S);
  assert.deepEqual(first.events, []);
  S.tokens.a.hp = 9; S.objects.b.state = "fired";
  const next = detectChanges(S, first.snapshot);
  assert.deepEqual(next.events, [{ type: "hurt", id: "a" }, { type: "puff", id: "b" }]);
  assert.deepEqual(detectChanges(S, next.snapshot).events, []);
  S.tokens.a.hp = 10; S.objects.b.state = "armed";
  assert.deepEqual(detectChanges(S, next.snapshot).events, []);
});
test("only siege armed-to-fired transitions puff", () => {
  for (const kind of ["catapult", "fire_cannon", "ballista", "door"]) {
    const S = { objects: { a: { kind, state: "fired" } } };
    assert.equal(detectChanges(S, { objects: { a: "armed" } }).events.length, kind === "door" ? 0 : 1);
    assert.deepEqual(detectChanges(S, { objects: { a: "idle" } }).events, []);
  }
});
test("hidden and off-floor changes update baselines without exposing effects", () => {
  const S = { tokens: { a: { hp: 0, hidden: true }, b: { hp: 1, lv: 1 } }, objects: { c: { kind: "ballista", state: "fired", hidden: true } } };
  const prev = { tokens: { a: 10, b: 10 }, objects: { c: "armed" } };
  const next = detectChanges(S, prev);
  assert.deepEqual(next.events, []);
  assert.equal(detectChanges({ ...S, isGM: true }, prev).events.length, 2);
  S.tokens.a.hidden = false; S.objects.c.hidden = false;
  assert.deepEqual(detectChanges(S, next.snapshot).events, []);
  assert.deepEqual(detectChanges({}, next.snapshot).snapshot, { tokens: {}, objects: {} });
});
test("missing or nonnumeric hp does not cause damage flashes", () => {
  for (const hp of [undefined, null, "2", NaN]) assert.deepEqual(detectChanges({ tokens: { a: { hp } } }, { tokens: { a: 10 } }).events, []);
  assert.deepEqual(detectChanges({ tokens: { a: { hp: 0 } } }, { tokens: { a: null } }).events, []);
});
