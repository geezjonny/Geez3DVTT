// A tavern's OUTSIDE, hollow inside, put together like a Sims house: a main block plus wings, each with its own walls on the sides that
// face out, its own pitched roof, and one door, porch, sign and chimney on the main block. Wings are a floor lower when there are several.
// Pure geometry: takes THREE so tests can pass a stub. Cell units, origin at the box's top-left, +y up, the door on the +z (south) side.
// parts: [{ x, y, w, h }] in cells, biggest first (see splitRects in shell.js); or just { w, d } for one block.
export function buildTavern(THREE, { parts, w, d, floors = 2, open = false }, { deep = 3.1 } = {}) {
  parts = parts?.length ? parts : [{ x: 0, y: 0, w, h: d }];
  const hw = deep - 0.14, t = 0.3, group = new THREE.Group(), dummy = new THREE.Object3D();
  const COL = { plaster: 0xe2d5af, wood: 0x4a3018, stone: 0x77747a, glass: 0xffc566, roof: 0x7a4430, dark: 0x1a120c, batten: 0x1a120c, chimney: 0x77747a, sign: 0x8a5a2a };
  let seed = 5, target = {}; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const box = (kind, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0, jitter = 0) => {   // jitter keeps plaster and roof from looking printed
    dummy.position.set(x, y, z); dummy.rotation.set(rx, ry, rz); dummy.scale.set(sx, sy, sz); dummy.updateMatrix();
    (target[kind] ||= []).push({ m: dummy.matrix.clone(), c: new THREE.Color(COL[kind]).multiplyScalar(1 + (rnd() - 0.5) * jitter) });
  };
  const SKINS = { plaster: ["wall", "plaster"], wood: ["wall", "wood"], stone: ["wall", "stone"], chimney: ["wall", "stone"], roof: ["roof", "tile"] };
  const wearing = (kind, material) => { if (SKINS[kind]) material.userData = { ...material.userData, skin: SKINS[kind] }; return material; };   // the painted look reads this
  const geo = new THREE.BoxGeometry(1, 1, 1);
  function build(src, into) {
    for (const [kind, list] of Object.entries(src)) {
      if (!list.length) continue;
      const mesh = new THREE.InstancedMesh(geo, wearing(kind, new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true, ...(kind === "glass" ? { emissive: 0xaa6a20 } : {}) })), list.length);
      list.forEach((it, i) => { mesh.setMatrixAt(i, it.m); mesh.setColorAt(i, it.c); });
      mesh.name = kind; mesh.castShadow = mesh.receiveShadow = true; into.add(mesh);
    }
  }
  const has = new Set(); for (const p of parts) for (let y = p.y; y < p.y + p.h; y++) for (let x = p.x; x < p.x + p.w; x++) has.add(`${x},${y}`);
  const cells = (p, side) => {   // the stretches of one side that face outside: [from, to] in cells along it
    const out = []; let from = null;
    const n = side === "front" || side === "back" ? p.w : p.h;
    for (let i = 0; i <= n; i++) {
      const [cx, cy] = side === "front" ? [p.x + i, p.y + p.h] : side === "back" ? [p.x + i, p.y - 1] : side === "left" ? [p.x - 1, p.y + i] : [p.x + p.w, p.y + i];
      const outside = i < n && !has.has(`${cx},${cy}`);
      if (outside && from === null) from = i; if (!outside && from !== null) { out.push([from, i]); from = null; }
    }
    return out;
  };
  const SIDES = { front: ["x", (p) => p.y + p.h, 1, (p) => p.x], back: ["x", (p) => p.y, -1, (p) => p.x], left: ["z", (p) => p.x, -1, (p) => p.y], right: ["z", (p) => p.x + p.w, 1, (p) => p.y] };
  // the door: the longest outside stretch on the southernmost front of the main block's wing set
  let door = null;
  parts.forEach((p, pi) => cells(p, "front").forEach(([a, b]) => { const score = (p.y + p.h) * 100 + (b - a) + (pi === 0 ? 50 : 0); if (b - a >= 2 && (!door || score > door.score)) door = { p, pi, a: p.x + a, b: p.x + b, score }; }));
  const doorW = door ? Math.min(1.6, Math.max(1.1, (door.b - door.a) * 0.35)) : 1.4, doorH = Math.min(2.4, hw - 0.3), doorMid = door ? (door.a + door.b) / 2 : 0, gap = [doorMid - doorW / 2, doorMid + doorW / 2];
  const isDoor = (p, side, a, b) => door && side === "front" && door.p === p && a + p.x === door.a && b + p.x === door.b;

  parts.forEach((p, pi) => {
    const fp = pi === 0 ? floors : Math.max(1, floors - 1), top = fp * deep - 0.12;
    for (const side of Object.keys(SIDES)) {
      const [axis, fixedOf, dir, startOf] = SIDES[side], fixed = fixedOf(p), start = startOf(p);
      for (const [a, b] of cells(p, side)) {
        const A = start + a, B = start + b, run = B - A, doorHere = isDoor(p, side, a, b), mid = (A + B) / 2;
        const put = (kind, u, y, off, su, sy, so, rot = 0, rz = 0, jitter = 0) => (axis === "x" ? box(kind, u, y, fixed + off, su, sy, so, 0, 0, rz, jitter) : box(kind, fixed + off, y, u, so, sy, su, 0, 0, rz, jitter));
        box("stone", ...(axis === "x" ? [mid, 0.15, fixed + dir * 0.075, run + 0.3, 0.3, 0.15] : [fixed + dir * 0.075, 0.15, mid, 0.15, 0.3, run + 0.3]), 0, 0, 0, 0.1);   // plinth strip, so the map shows inside
        for (let f = 0; f < fp; f++) {
          const y = f * deep + 0.02, slab = (u0, u1, y0, h) => { if (u1 - u0 > 0.02) put("plaster", (u0 + u1) / 2, y0 + h / 2, -dir * t / 2 + 0, u1 - u0, h, t, 0, 0, 0.12); };
          if (doorHere && f === 0) { slab(A, gap[0], y, hw); slab(gap[1], B, y, hw); slab(gap[0], gap[1], y + doorH, hw - doorH); } else slab(A, B, y, hw);
          for (const by of [y + 0.1, y + hw - 0.1]) put("wood", mid, by, dir * 0.02, run, 0.2, 0.2);   // beams
          for (const u of [A, B]) put("wood", u, y + hw / 2, 0, 0.36, hw, 0.36);   // posts where the stretch ends
          const studs = Math.max(1, Math.round(run / 1.7));
          for (let i = 1; i < studs; i++) {
            const u = A + run * i / studs;
            if (doorHere && f === 0 && u > gap[0] - 0.2 && u < gap[1] + 0.2) continue;
            put("wood", u, y + hw / 2, dir * 0.04, 0.14, hw - 0.2, 0.1);
            if (i % 2) put("wood", u + run / studs / 2, y + hw / 2, dir * 0.04, 0.1, Math.hypot(hw - 0.2, run / studs) * 0.9, 0.1, 0, (i % 4 ? 1 : -1) * Math.atan2(run / studs, hw - 0.2));
          }
          const n = Math.max(0, Math.floor(run / 2.6));
          for (let i = 0; i < n; i++) {
            const u = A + run * (i + 0.5) / n; if (doorHere && f === 0 && Math.abs(u - doorMid) < doorW / 2 + 0.9) continue;
            const wy = y + hw * 0.55, o = dir * 0.06;
            put("glass", u, wy, o, 0.55, 0.62, 0.08); put("wood", u, wy - 0.38, o, 0.8, 0.08, 0.16);
            for (const s of [-1, 1]) put("wood", u + s * 0.46, wy, o, 0.26, 0.7, 0.06);
          }
        }
        if (doorHere) {   // frame, an open leaf, a step, a lantern, an awning on posts, and the hanging sign
          for (const u of gap) put("wood", u, doorH / 2, 0, 0.16, doorH, t + 0.12);
          put("wood", doorMid, doorH + 0.05, 0, doorW + 0.3, 0.2, t + 0.14);
          put("wood", gap[0] + 0.08, doorH / 2, 0.3, 0.08, doorH - 0.1, doorW * 0.8, 0, 0, 0);
          put("stone", doorMid, 0.08, 0.45, doorW + 0.8, 0.16, 0.9, 0, 0, 0.1);
          put("wood", gap[1] + 0.45, 1.9, 0.05, 0.14, 0.2, 0.14); put("glass", gap[1] + 0.45, 1.65, 0.12, 0.14, 0.2, 0.14);
          put("roof", doorMid, doorH + 0.55, 0.75, doorW + 1.1, 0.12, 1.5, 0, 0, 0.2);
          for (const s of [-1, 1]) put("wood", doorMid + s * (doorW / 2 + 0.4), (doorH + 0.5) / 2, 1.4, 0.12, doorH + 0.5, 0.12);
          put("wood", gap[0] - 0.9, hw * 0.78, 0.5, 0.08, 0.08, 1.0); put("sign", gap[0] - 0.9, hw * 0.78 - 0.5, 0.95, 0.85, 0.6, 0.08);
          put("dark", gap[0] - 0.9, hw * 0.78 - 0.5, 1.0, 0.24, 0.3, 0.04); put("wood", gap[0] - 0.9, hw * 0.78 - 0.14, 0.95, 0.06, 0.2, 0.06);
        }
      }
    }
  });
  build(target, group);

  // one pitched roof per part, built in its own frame (ridge along the longer side) and turned into place
  if (!open) parts.forEach((p, pi) => {
    const fp = pi === 0 ? floors : Math.max(1, floors - 1), topY = fp * deep - 0.12, L = Math.max(p.w, p.h), S = Math.min(p.w, p.h), ov = 0.5, rise = Math.min(3.4, S * 0.38), run = S / 2 + ov, slope = Math.hypot(run, rise), tilt = Math.atan2(rise, run);
    target = {}; const holder = new THREE.Group();
    for (const side of [-1, 1]) {
      box("roof", 0, topY + rise / 2 - 0.02, side * run / 2, L + 2 * ov, 0.18, slope + 0.1, side * tilt, 0, 0, 0.2);
      for (let q = 0.12; q < 0.97; q += 0.14) box("batten", 0, topY + rise * q + 0.1, side * run * (1 - q), L + 2 * ov - 0.1, 0.05, 0.1, side * tilt);
    }
    box("wood", 0, topY + rise + 0.05, 0, L + 2 * ov, 0.2, 0.2);
    for (const e of [-1, 1]) {
      const m = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-S / 2, 0), new THREE.Vector2(S / 2, 0), new THREE.Vector2(0, rise)])), wearing("plaster", new THREE.MeshLambertMaterial({ color: COL.plaster, side: THREE.DoubleSide, flatShading: true })));
      m.rotation.y = Math.PI / 2; m.position.set(e * (L / 2 - 0.02), topY, 0); holder.add(m); box("wood", e * (L / 2 - 0.02), topY + rise / 2, 0, 0.14, rise, 0.14);
    }
    if (pi === 0) { box("chimney", -L * 0.3, topY + rise * 0.6, S * 0.1, 0.8, rise + 1.6, 0.8, 0, 0, 0, 0.1); box("chimney", -L * 0.3, topY + rise * 1.4 + 0.9, S * 0.1, 1.0, 0.18, 1.0); }   // chimney
    build(target, holder);
    holder.position.set(p.x + p.w / 2, 0, p.y + p.h / 2); holder.rotation.y = p.h > p.w ? Math.PI / 2 : 0; group.add(holder);
  });
  return group;
}
