import assert from "node:assert/strict";
import { test } from "node:test";
import { asVehicle, moveVehicle, removeVehicle, unlinkVehicle, vehicleAt, decks, shipsWithout, hasParts, outline } from "../vehicles.js";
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
