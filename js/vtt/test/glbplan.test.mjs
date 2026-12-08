import test from "node:test";
import assert from "node:assert/strict";
import { structure, sight, showToken, exploredCells } from "../glbplan.js";
import { decodeCells } from "../explored.js";

const map = { size: { cols: 8, rows: 4 }, walls: { a: { x1: 160, y1: 0, x2: 160, y2: 160 }, trick: { x1: 0, y1: 0, x2: 40, y2: 0, hidden: true } } };
const objects = { s: { kind: "door", doorKind: "secret", x: 160, y: 60, dir: "v" } };

test("players get a shut secret door as wall and no hidden walls", () => {
  const player = structure(map, objects, 0, false), gm = structure(map, objects, 0, true);
  assert.equal(player.doors.length, 0);
  assert.equal(player.walls.length, 3);   // two pieces of the cut wall and the secret door
  assert.equal(gm.doors.length, 1);
  assert.equal(gm.walls.length, 3);       // two pieces and the hidden wall
  assert.equal(structure(map, { s: { ...objects.s, state: "open" } }, 0, false).doors.length, 1);
});

test("a wall blocks sight, memory stays dim, hidden and unseen tokens stay off the player's screen", () => {
  const tokens = { me: { pc: "x", x: 60, y: 60 }, foe: { npc: true, x: 260, y: 60 }, sneak: { npc: true, x: 100, y: 60, hidden: true }, near: { npc: true, x: 100, y: 100 } };
  const explored = exploredCells({ p1: { f0: "v1|0:7" } }, 0, decodeCells);
  const at = sight({ map, tokens, blocking: structure(map, objects, 0, false).blocking, explored, lv: 0, gm: false });
  assert.equal(at.value(1, 1), 255);
  assert.equal(at.value(6, 1), 0);
  assert.equal(at.value(7, 0), 165);
  const see = (t) => showToken(t, { map, lv: 0, gm: false, now: at.now });
  assert.deepEqual([see(tokens.near), see(tokens.foe), see(tokens.sneak)], [true, false, false]);
});
