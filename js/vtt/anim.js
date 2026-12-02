// Animated floor cells: whatever is under a painted cell moves, drawn by the floor's own shader (no extra meshes).
// Stored one per cell: map/anims/<floor>_<x>_<y> = "direction:speed". Pure: no DOM, no three.js.
export const ANIM_DIRS = { n: [0, -1], w: [-1, 0], still: [0, 0], e: [1, 0], s: [0, 1] };
export const ANIM_SPEEDS = { 1: 0.5, 2: 1.5, 3: 4 };   // cells a second
// How a surface moves, by the floor material under it. Any other floor's own texture scrolls along (SCROLL); bare ground
// and floors with no material rush by as speckles (SLIDE).
const WATER = 1, LAVA = 2, SLIDE = 3, ART = 4, SCROLL = 5, STYLE = { water: WATER, shallow: WATER, swamp: WATER, lava: LAVA };

export const animKey = (lv, x, y) => `${lv}_${x}_${y}`;
// Database changes for a dragged rectangle (map px, whole cells). A null value erases.
export function paintAnim(cells, { x, y, w, h }, lv, value) {
  const changes = {};
  for (let cy = y / 40; cy < (y + h) / 40; cy++) for (let cx = x / 40; cx < (x + w) / 40; cx++) {
    const key = animKey(lv, cx, cy);
    if (value || cells?.[key]) changes[`map/anims/${key}`] = value;
  }
  return changes;
}

// Whether a painted cell goes anywhere: solid ground told to stay "still" does not.
export const moves = (value, mat) => !!value && (!!STYLE[mat] || !String(value).split(":").includes("still"));

// The material of the top floor in each cell of this level ("" for a floor with no material).
export function materials(floors, lv) {
  const out = new Map();
  for (const f of Object.values(floors || {})) if ((f.lv ?? 0) === lv) {
    for (let y = Math.floor(f.y / 40); y < (f.y + f.h) / 40; y++) for (let x = Math.floor(f.x / 40); x < (f.x + f.w) / 40; x++) out.set(`${x},${y}`, f.mat || "");
  }
  return out;
}

// One RGBA texel per map cell for the shader: style (0 = not animated), then x and y speed as 128 + cells a second * 16.
// `picture`: this level has map art, which ripples where no floor is painted over it. null when nothing moves.
export function animPixels(cells, floors, lv, { x, y, cols, rows }, picture = false) {
  let px = null, under = null;
  for (const [key, value] of Object.entries(cells || {})) {
    const [l, cx, cy] = key.split("_").map(Number);
    if (l !== lv || !(cx >= x && cy >= y && cx < x + cols && cy < y + rows)) continue;
    const [dir, speed] = String(value).split(":").slice(-2), [dx, dy] = ANIM_DIRS[dir] || ANIM_DIRS.still, v = (ANIM_SPEEDS[speed] || ANIM_SPEEDS[2]) * 16;
    const mat = (under ||= materials(floors, lv)).get(`${cx},${cy}`), style = STYLE[mat] || (mat === undefined && picture ? ART : mat ? SCROLL : SLIDE);
    if ((style === SLIDE || style === SCROLL) && !dx && !dy) continue;   // solid ground with no direction just stays put
    px ||= new Uint8Array(cols * rows * 4);
    px.set([style, 128 + dx * v, 128 + dy * v, 255], ((cy - y) * cols + (cx - x)) * 4);
  }
  return px;
}

const HEAD = `uniform sampler2D uAnim; uniform float uAnimTime;
float aHash(vec2 i) { return fract(sin(dot(mod(i, 289.0), vec2(12.9898, 78.233))) * 43758.5453); }   // wrapped, so a long session stays smooth
float aNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(aHash(i), aHash(i + vec2(1.0, 0.0)), f.x), mix(aHash(i + vec2(0.0, 1.0)), aHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
`;
const BODY = `
  vec3 aGlow = vec3(0.0);
  {
    vec2 aAt = vWp.xz - uOrigin;
    vec4 aCell = texture2D(uAnim, (floor(aAt) + 0.5) / uSize);
    int aKind = int(aCell.r * 255.0 + 0.5);
    vec2 aVel = (aCell.gb * 255.0 - 128.0) / 16.0, aP = vWp.xz - aVel * uAnimTime, aShift = vec2(0.0);
    float t = uAnimTime, n = 0.0, m = 0.0;
    if (aKind == 1) {   // water: two ripples crossing each other
      n = aNoise(aP * 1.7 + t * vec2(0.35, 0.2)); m = aNoise(aP * 3.3 - t * vec2(0.25, 0.45));
      aShift = (vec2(n, m) - 0.5) * 0.14 / uSize;
    } else if (aKind == 2) {   // lava: slow churning crust
      n = aNoise(aP * 1.2 + t * vec2(0.12, 0.08)); m = aNoise(aP * 2.9 - t * vec2(0.1, 0.16));
      aShift = (vec2(n, m) - 0.5) * 0.2 / uSize;
    } else if (aKind == 4) {   // map art: the picture itself ripples along
      n = aNoise(aP * 1.7); m = aNoise(aP * 3.3 + 31.0);
      aShift = (vec2(n, m) - 0.5) * 0.18 / uSize;
    }
    vec2 aSoft = vec2(0.0);
    if (aKind == 5) {   // the floor's own tile, one to a square, so each square can scroll within itself without a join
      vec2 aStep = fract(aP) - fract(vWp.xz);
      aShift = vec2(aStep.x, -aStep.y) / uSize;
      aSoft = 1.0 / (uSize * 16.0);   // and a soft copy, about 16 texels to a square, reads as speed
    }
    // slopes from the unshifted spot, so the wrap does not upset the choice of mip level
    vec4 aTex = textureGrad(map, vMapUv + aShift, dFdx(vMapUv) + vec2(aSoft.x, 0.0), dFdy(vMapUv) + vec2(0.0, aSoft.y));
    if (aKind == 1) {
      aTex.rgb *= 0.75 + 0.5 * n;
      aTex.rgb += vec3(0.16, 0.22, 0.25) * smoothstep(0.55, 0.85, n * 0.5 + m * 0.5);
    } else if (aKind == 2) {
      float heat = smoothstep(0.35, 0.8, n * 0.65 + m * 0.35);
      aTex.rgb *= mix(0.3, 1.3, heat);
      aGlow = vec3(0.85, 0.18, 0.01) * heat * heat * (0.85 + 0.15 * sin(t * 1.7 + n * 6.0));
    } else if (aKind == 3) {   // any other surface rushes by: its own colour, speckled and stretched along the way it moves
      vec2 d = normalize(aVel), q = vec2(dot(aP, d) * 0.55, dot(aP, vec2(-d.y, d.x)));
      n = aNoise(q * 2.2); m = aNoise(q * 7.0);
      aTex.rgb *= 0.4 + 0.85 * n + 0.4 * m;
      aTex.rgb *= 1.0 - 0.5 * smoothstep(0.7, 0.78, aNoise(q * 3.7 + 17.0));   // dark stones
      aTex.rgb += aTex.rgb * 0.9 * smoothstep(0.74, 0.82, aNoise(q * 2.9 + 41.0));   // and pale ones, easy to follow
    } else if (aKind == 4) {
      aTex.rgb *= 0.85 + 0.3 * n;
    }
    diffuseColor *= aTex;
  }`;

export const FOG_LINE = "vec2 inMap = vWp.xz - uOrigin;";   // the line of view3d's lit shader that starts its fog of war
// Adds the animation to a floor material that already passes the world position as vWp (view3d's lit and dimmed).
export function animate(material, uniforms) {
  const before = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.onBeforeCompile = (s, r) => {
    before.call(material, s, r);
    Object.assign(s.uniforms, uniforms);
    const f = s.fragmentShader.replace("#include <map_fragment>", BODY);
    // On a lit floor the lava glow goes in after moonlight drains the colour (so it stays orange, twice as bright at
    // night: uGain runs 1.1 by day to 4 at night) and before fog of war, which still hides it.
    s.fragmentShader = HEAD + (f.includes(FOG_LINE)
      ? f.replace(FOG_LINE, "outgoingLight += aGlow * mix(1.0, 2.0, clamp((uGain - 1.1) / 2.9, 0.0, 1.0));\n      " + FOG_LINE)
      : f.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n  totalEmissiveRadiance += aGlow;"));
  };
  material.customProgramCacheKey = () => key + "-anim";
  return material;
}
