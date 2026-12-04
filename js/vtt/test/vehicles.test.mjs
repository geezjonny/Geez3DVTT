import assert from "node:assert/strict";
import { test } from "node:test";
import { asVehicle, moveVehicle, turnVehicle, shipFrame, pictureShip, removeVehicle, unlinkVehicle, vehicleAt, decks, shipsWithout, hasParts, outline, floorSlot, canTurn, canResize, resized } from "../vehicles.js";
import { imageIds } from "../scenefile.js";

const data = { cols: 4, rows: 2, walls: [{ x1: 0, y1: 0, x2: 160, y2: 0 }], doors: [{ x: 40, y: 20, seg: [20, 20, 60, 20] }], lights: [{ x: 60, y: 60, radius: 80 }] };
const size = { x: 0, y: 0, cols: 20, rows: 14 };

test("a vehicle lands where it is put, with everything on it tagged", () => {
  const v = asVehicle(data, "v1", { id: "pic", name: "Cart" }, 3, 2, 1);
  assert.deepEqual(v.walls[0], { x1: 120, y1: 80, x2: 280, y2: 80, lv: 1, vehicle: "v1" });
  assert.deepEqual(v.doors[0].seg, [140, 100, 180, 100]);
  assert.deepEqual([v.lights[0].x, v.lights[0].y, v.x, v.y], [180, 140, 3, 2]);
  assert.deepEqual(v.vehicles.v1, { id: "pic", name: "Cart", x: 120, y: 80, w: 160, h: 80, lv: 1 });
  assert.deepEqual(imageIds(v.vehicles), ["pic"]);   // so save files carry its picture
});

const table = {
  map: { vehicles: { v1: { x: 0, y: 0, w: 160, h: 80, lv: 0 } }, walls: { own: { x1: 0, y1: 0, x2: 40, y2: 0, vehicle: "v1" }, dock: { x1: 0, y1: 40, x2: 40, y2: 40 } }, props: { crate: { x: 60, y: 20 } } },
  objects: { door: { kind: "door", x: 40, y: 20, sx: 40, sy: 20, seg: [20, 20, 60, 20], vehicle: "v1" }, other: { kind: "light", x: 600, y: 20 } },
  tokens: { sailor: { x: 100, y: 60, patrol: [[100, 60]] }, swimmer: { x: 20, y: 60 }, below: { x: 100, y: 60, lv: -1 }, far: { x: 300, y: 60 } },
};
const sea = (a, p) => p.x !== 20 || p.y !== 60;   // the picture is see-through where the swimmer is

test("dragging moves the vehicle and what stands on it, nothing else", () => {
  const c = moveVehicle(table, size, "v1", 40, 80, sea);
  assert.deepEqual(c, {
    "map/vehicles/v1/x": 40, "map/vehicles/v1/y": 80,
    "map/walls/own/x1": 40, "map/walls/own/x2": 80, "map/walls/own/y1": 80, "map/walls/own/y2": 80,
    "objects/door/x": 80, "objects/door/y": 100, "objects/door/sx": 80, "objects/door/sy": 100, "objects/door/seg": [60, 100, 100, 100],
    "map/props/crate/x": 100, "map/props/crate/y": 100,
    "tokens/sailor/x": 140, "tokens/sailor/y": 140, "tokens/sailor/patrol": [[140, 140]],
  });
  assert.deepEqual(moveVehicle(table, size, "v1", 0, 0), {});
});

test("the map grows to hold a vehicle, up to its limit", () => {
  assert.deepEqual(moveVehicle(table, size, "v1", -80, 0)["map/size"], { x: -2, y: 0, cols: 22, rows: 14, grown: true });
  assert.deepEqual(moveVehicle(table, size, "v1", 40000, 0), {});
});

test("finding and deleting a vehicle", () => {
  assert.equal(vehicleAt(table.map, { x: 20, y: 20 }, 0), "v1");
  assert.equal(vehicleAt(table.map, { x: 20, y: 60 }, 0, sea), null);
  assert.equal(vehicleAt(table.map, { x: 20, y: 20 }, 1), null);
  assert.deepEqual(removeVehicle(table, "v1"), { "map/vehicles/v1": null, "map/walls/own": null, "objects/door": null });
});

test("a three-floor ship moves and deletes as one", () => {
  const deck = (lv, ship) => ({ x: 0, y: 0, w: 80, h: 80, lv, ...(ship ? { ship } : {}) });
  const ship = {
    map: { vehicles: { low: deck(0), mid: deck(1, "low"), top: deck(2, "low"), cart: { x: 400, y: 0, w: 40, h: 40, lv: 0 } }, walls: { rail: { x1: 0, y1: 0, x2: 40, y2: 0, lv: 2, vehicle: "top" } } },
    objects: {}, tokens: { lookout: { x: 20, y: 20, lv: 2 }, driver: { x: 420, y: 20 } },
  };
  for (const grabbed of ["low", "top"]) {
    const c = moveVehicle(ship, size, grabbed, 40, 0);
    assert.deepEqual(c, { "map/vehicles/low/x": 40, "map/vehicles/mid/x": 40, "map/vehicles/top/x": 40, "map/walls/rail/x1": 40, "map/walls/rail/x2": 80, "tokens/lookout/x": 60 });
  }
  assert.deepEqual(decks(ship.map.vehicles, "cart"), ["cart"]);
  assert.deepEqual(shipsWithout(ship.map.vehicles, 1).map((s) => s.ship), ["cart"]);
  assert.deepEqual(shipsWithout(ship.map.vehicles, 3).map((s) => s.ship), ["low", "cart"]);
  assert.deepEqual(Object.keys(removeVehicle(ship, "mid")), ["map/vehicles/low", "map/vehicles/mid", "map/vehicles/top", "map/walls/rail"]);
});

test("a drawn ship is whatever carries its tag, on every floor", () => {
  const drawn = {
    map: { vehicles: { s: { drawn: true, name: "Ship" } },
      floors: { sea: { x: 0, y: 0, w: 400, h: 400 }, deck: { x: 40, y: 40, w: 80, h: 40, vehicle: "s" }, up: { x: 40, y: 40, w: 40, h: 40, lv: 1, vehicle: "s" } },
      walls: { rail: { x1: 40, y1: 40, x2: 120, y2: 40, lv: 1, vehicle: "s" } }, props: { mast: { x: 60, y: 60, vehicle: "s" }, buoy: { x: 300, y: 300 } } },
    objects: { lamp: { x: 100, y: 60, vehicle: "s" } },
    tokens: { crew: { x: 100, y: 60 }, aloft: { x: 60, y: 60, lv: 1 }, swim: { x: 220, y: 60 }, under: { x: 100, y: 60, lv: -1 } },
  };
  assert.equal(vehicleAt(drawn.map, { x: 100, y: 60 }, 0), "s");
  assert.equal(vehicleAt(drawn.map, { x: 100, y: 60 }, 1), null);   // that floor is smaller
  assert.equal(vehicleAt(drawn.map, { x: 220, y: 60 }, 0), null);
  assert.deepEqual(moveVehicle(drawn, size, "s", 40, 0), {
    "map/floors/deck/x": 80, "map/floors/up/x": 80, "map/walls/rail/x1": 80, "map/walls/rail/x2": 160, "map/props/mast/x": 100,
    "objects/lamp/x": 140, "tokens/crew/x": 140, "tokens/aloft/x": 100,
  });
  assert.equal(moveVehicle(drawn, size, "s", -80, 0)["map/size"].x, -1);
  assert.equal(outline(drawn.map, "s", 1, 40, 0).length, 5);   // one floor's box and its wall
  assert.deepEqual(shipsWithout(drawn.map.vehicles, 3), []);
  assert.deepEqual([hasParts(drawn, "s"), hasParts(drawn, "other")], [true, false]);
  assert.deepEqual(Object.keys(removeVehicle(drawn, "s")).sort(), ["map/floors/deck", "map/floors/up", "map/props/mast", "map/vehicles/s", "map/walls/rail", "objects/lamp"]);
  const loose = unlinkVehicle(drawn, "s");
  assert.equal(loose["map/vehicles/s"], null);
  assert.equal(loose["map/floors/deck/vehicle"], null);
  assert.equal(Object.keys(loose).length, 6);
});

test("a picture ship turns about its centre, and what stands on it turns with it", () => {
  const ship = { map: { vehicles: { s: { x: 0, y: 0, w: 160, h: 40, lv: 0 }, up: { x: 0, y: 0, w: 160, h: 40, lv: 1, ship: "s" } }, walls: {}, props: { crate: { x: 140, y: 20 } } }, objects: {}, tokens: { sailor: { x: 100, y: 20 }, swimmer: { x: 300, y: 20 } } };
  const c = turnVehicle(ship, "s", 90);   // centre (80, 20): a point 20 right of it ends 20 below it
  assert.equal(c["map/vehicles/s/rot"], 90); assert.equal(c["map/vehicles/up/rot"], 90);
  assert.deepEqual([c["tokens/sailor/x"], c["tokens/sailor/y"]], [80, 40]);
  assert.deepEqual([c["map/props/crate/x"], c["map/props/crate/y"]], [80, 80]);
  assert.equal(c["tokens/swimmer/x"], undefined);
  const after = { ...ship, map: { ...ship.map, vehicles: { s: { ...ship.map.vehicles.s, rot: 90 }, up: { ...ship.map.vehicles.up, rot: 90 } } } };
  assert.equal(vehicleAt(after.map, { x: 80, y: 90 }, 0), "s");    // now the ship runs up and down
  assert.equal(vehicleAt(after.map, { x: 150, y: 20 }, 0), null);
  assert.deepEqual(turnVehicle(after, "s", 90), {});
  assert.equal(turnVehicle(after, "s", 0)["map/vehicles/s/rot"], null);   // back to straight
  assert.deepEqual(turnVehicle({ map: { vehicles: { d: { drawn: true } } } }, "d", 30), {});
});

test("a drawn ship becomes a picture ship: one picture a floor, same frame, old pieces gone", () => {
  const drawn = { map: { vehicles: { s: { drawn: true, name: "Sloop" } }, floors: { sea: { x: 0, y: 0, w: 400, h: 400 }, a: { x: 40, y: 40, w: 160, h: 80, vehicle: "s" }, b: { x: 80, y: 40, w: 80, h: 80, lv: 1, vehicle: "s" } }, walls: { rail: { x1: 40, y1: 40, x2: 200, y2: 40, vehicle: "s" } }, props: {} }, objects: {}, tokens: { sailor: { x: 100, y: 60 } } };
  const f = shipFrame(drawn.map, "s");
  assert.deepEqual(f, { x: 40, y: 40, w: 160, h: 80, levels: [0, 1] });
  assert.equal(shipFrame({ floors: {} }, "s"), null);
  const c = pictureShip(drawn, "s", f, { 0: { id: "p0" }, 1: { id: "p1" } });
  assert.deepEqual(c["map/vehicles/s"], { id: "p0", name: "Sloop", x: 40, y: 40, w: 160, h: 80, lv: 0, hull: true });
  assert.deepEqual(c["map/vehicles/s-1"], { id: "p1", name: "Sloop", x: 40, y: 40, w: 160, h: 80, lv: 1, ship: "s" });
  assert.deepEqual([c["map/floors/a"], c["map/floors/b"], c["map/walls/rail"], c["map/floors/sea"]], [null, null, null, undefined]);
  assert.equal(c["tokens/sailor"], undefined);   // the sailor stays, now standing on the picture
});

test("a ship round-trips through .geezship, renamed, moved and with its links kept", async () => {
  const { buildShip, placeShip } = await import("../geezship.js");
  const state = { map: { vehicles: { s1: { drawn: true, name: "Sloop" } }, floors: { f1: { x: 80, y: 120, w: 160, h: 80, lv: 2, vehicle: "s1" } }, walls: { w1: { x1: 80, y1: 120, x2: 240, y2: 120, lv: 2, vehicle: "s1" } }, props: { p1: { kind: "crate", x: 100, y: 140, lv: 2, vehicle: "s1" }, other: { kind: "crate", x: 0, y: 0 } } },
    objects: { t1: { kind: "switch", x: 120, y: 140, lv: 2, vehicle: "s1", links: { t2: { activate: true }, away: { vis: true } } }, t2: { kind: "catapult", x: 200, y: 140, lv: 2, vehicle: "s1" } } };
  const file = buildShip(state, "s1");
  assert.equal(file.ship.parts["map/floors/f1"].x, 0);
  assert.equal(file.ship.parts["map/floors/f1"].lv, 0);
  assert.deepEqual(file.ship.size, { w: 160, h: 80 });
  assert.equal(Object.keys(file.ship.parts).length, 5);   // not the prop that is not aboard
  const { changes } = placeShip(JSON.parse(JSON.stringify(file)), { x: 400, y: 40, lv: 1 }, "-x");
  assert.deepEqual(changes["map/floors/f1-x"], { x: 400, y: 40, w: 160, h: 80, lv: 1, vehicle: "s1-x" });
  assert.deepEqual(changes["objects/t1-x"].links, { "t2-x": { activate: true } });
  assert.equal(changes["map/vehicles/s1-x"].drawn, true);
  assert.throws(() => placeShip({ format: "other" }, { x: 0, y: 0, lv: 0 }, "-x"));
});

test("files go into the ship being built, one picture a floor; a ship with drawn floors does not turn", () => {
  assert.deepEqual(floorSlot({ s: { drawn: true } }, "s", 0), { vid: "s" });
  const vehicles = { s: { x: 40, y: 80, w: 160, h: 80, lv: 0 } };
  assert.deepEqual(floorSlot(vehicles, "s", 1), { ship: { ship: "s", x: 40, y: 80 } });
  assert.ok(floorSlot(vehicles, "s", 0).error);
  assert.ok(floorSlot({ s: { ...vehicles.s, rot: 15 } }, "s", 1).error);
  const state = { map: { vehicles, floors: {} } };
  assert.equal(canTurn(state, "s"), true);
  state.map.floors.f = { x: 40, y: 80, w: 40, h: 40, vehicle: "s" };
  assert.equal(canTurn(state, "s"), false);
  assert.deepEqual(turnVehicle(state, "s", 90), {});
});

test("a plain picture sizes by its corner, keeping its shape and the opposite corner", () => {
  const a = { x: 40, y: 80, w: 160, h: 80 };
  assert.deepEqual(resized(a, { x: 200, y: 160 }, { x: 360, y: 240 }), { x: 40, y: 80, w: 320, h: 160 });
  assert.deepEqual(resized(a, { x: 200, y: 160 }, { x: 40, y: 80 }), { x: 40, y: 80, w: 80, h: 40 });
  // turned half round, the unturned top-left shows at (200, 160): that point stays
  assert.deepEqual(resized({ ...a, rot: 180 }, { x: 40, y: 80 }, { x: -120, y: 0 }), { x: -120, y: 0, w: 320, h: 160 });
  assert.equal(canResize({ map: { vehicles: { v: a } }, objects: {} }, "v"), true);
  assert.equal(canResize({ map: { vehicles: { v: { ...a, locked: true } } }, objects: {} }, "v"), false);
  assert.equal(canResize(table, "v1"), false);   // it has walls of its own
});
