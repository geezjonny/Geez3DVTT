// Puts one townsfolk creator recipe together from art/folk_parts.glb. Used by folk.html and the table's GLB look.
import { BUILDS, HANDS, applies, clean, partNames, shiftFor, stout, tintOf } from "./folk.js";

export function folkMaker(THREE, parts, finish = (m) => m) {
  const dyed = new Map(), moved = new Map(), reshaped = new Map(); // made once each, so rebuilding does not pile up memory
  const once = (map, key, make) => { if (!map.has(key)) map.set(key, make()); return map.get(key); };
  function material(source, r) {
    const kind = /Hair/.test(source.name) ? "hairColor" : /Eyes/.test(source.name) ? null : /Regular|Superhero|_Elf|_Orc|_Imp|_Puglin/.test(source.name) ? "skin" : "cloth";
    const hand = /Regular/.test(source.name) ? HANDS[r.race] : undefined;
    const tint = kind ? tintOf(kind, r[kind]) : "";
    return once(dyed, source.uuid + tint + (hand || ""), () => {
      const m = source.clone();
      if (kind) m.color.multiply(new THREE.Color(tint));
      if (hand) m.color.multiply(new THREE.Color(hand));
      return finish(m);
    });
  }
  const dwarfed = (geometry) => once(reshaped, geometry, () => {
    const g = geometry.clone(), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, ...stout(p.getX(i), p.getY(i), p.getZ(i)));
    g.computeBoundingBox(); g.computeBoundingSphere();
    return g;
  });
  // metres, feet at y = 0
  return (recipe) => {
    const r = clean(recipe), figure = new THREE.Group();
    for (const name of partNames(r)) {
      const piece = parts.getObjectByName(name).clone();
      piece.traverse((o) => {
        if (!o.isMesh) return;
        o.material = material(o.material, r);
        const by = shiftFor(name, r.sex);
        if (by) o.geometry = once(moved, o.geometry.uuid + by, () => o.geometry.clone().translate(...by));
        if (r.build === "dwarf" && applies("build", r.race)) o.geometry = dwarfed(o.geometry);
      });
      figure.add(piece);
    }
    const [wide, tall] = BUILDS[applies("build", r.race) ? r.build : "average"];
    figure.scale.set(wide, tall, wide);
    figure.position.y = -new THREE.Box3().setFromObject(figure).min.y;
    return figure;
  };
}
