// The flat 2D view's painted art (from Geez2DVtt), as SVG patterns and images. Pure: no DOM, so tests can run it.
//   texture/<floor|wall|door>/<name>.png   one picture over 4 x 4 squares (a door picture covers one leaf)
//   prop/<name>.png                        props that have a painting; the others keep their drawn icon
import { ANIM_DIRS, ANIM_SPEEDS } from "./anim.js";

const SPAN = 160;   // map px a texture covers
export const FLOOR_ART = "stone slab cobble marble tile wood carpet dirt cave sand grass snow water mud shallow ice lava swamp bone void gravel moss iron".split(" ");
export const WALL_ART = "stone ashlar marble brick fieldstone plaster timber wood palisade cave hedge earth cobble iron".split(" ");
export const PIXEL_ART = "texture/floor/wood texture/wall/stone texture/door/wood prop/barrel prop/tree".split(" ").map((p) => `${p}.png`);
// "painted", or "pixel": the hand-drawn pixel pictures, and a converted copy (pixel.py convert) of every other one.
let pixel = false;
export const setArt = (name) => { pixel = name === "pixel"; };
const skin = (file) => (pixel ? `pixel/${PIXEL_ART.includes(file) ? "out" : "conv"}/${file}` : file);
export const artFile = (kind, name) => skin(`texture/${kind}/${kind !== "floor" && name === "iron" ? "metal" : name}.png`);
const PROPS = new Set("barrel bed bookshelf campfire chair chest crate fountain pillar rug table torch altar bone_pile candelabra cauldron coffin gravestone skull_pillar statue armchair bar_counter bench boulder brazier bunk_bed bush butcher_block chains cliff_rock dead_tree desk dresser fallen_log fireplace flowers hearth_oven iron_cage keg_rack kitchen_counter ladder lamp lamp_post lectern mug_clutter mushrooms nightstand pantry_shelf pew pine pine_tree portal pot_rack reeds rock rocks round_table sacks stairs standing_torch stool strongbox stump tall_brazier tall_grass_clump tree wardrobe alchemy_table anvil book_pile crystal_cluster crystal_pedestal display_shelf forge globe grindstone hat_display hat_stand hay_bale holy_font manacles_wall market_stall mine_cart mirror obelisk ore_pile potion_shelf scroll_rack shop_counter stalagmite stocks summoning_circle_stones torture_rack woodpile workbench".split(" "));   // the pictures in prop/
export const propArt = (kind) => {
  const file = kind === "torch_sconce" ? "torch" : kind;
  if (!PROPS.has(file) || (pixel && !PIXEL_ART.includes(`prop/${file}.png`))) return null;   // pixel: drawn from the 3D model instead
  return skin(`prop/${file}.png`);
};

const tile = (id, file, extra = "") => `<pattern id="${id}" patternUnits="userSpaceOnUse" width="${SPAN}" height="${SPAN}"><image href="${file}" width="${SPAN}" height="${SPAN}"/>${extra}</pattern>`;
const WARM = `<rect width="${SPAN}" height="${SPAN}" fill="#9a5a24" opacity="0.5"/>`;   // wood.png is greyish: tint it brown, keep its grain
// The patterns and the style rules that put them on floors and walls.
export function artSheet() {
  const defs = [...FLOOR_ART.map((m) => tile(`art-floor-${m}`, artFile("floor", m))), ...WALL_ART.map((m) => tile(`art-wall-${m}`, artFile("wall", m), m === "wood" ? WARM : ""))].join("");
  const css = [".wall { stroke: url(#art-wall-stone); stroke-width: 9; }", ...FLOOR_ART.map((m) => `.floorrect.f-${m} { fill: url(#art-floor-${m}); }`), ...WALL_ART.map((m) => `.wall.m-${m} { stroke: url(#art-wall-${m}); }`)].join("\n");
  return { defs, css: pixel ? `${css}
#map image[href^="pixel/"] { image-rendering: pixelated; }
.wall { stroke-width: 12; }\n.floorrect:not([class*="f-"]) { fill: url(#art-floor-slab); }` : css };
}
// A scrolling copy of a floor's pattern for a painted animation cell ("direction:speed"); null when it does not travel.
export function flowPattern(mat, value) {
  const [dir, speed] = String(value).split(":"), [dx, dy] = ANIM_DIRS[dir] || [0, 0];
  if (!FLOOR_ART.includes(mat) || (!dx && !dy)) return null;
  const id = `art-flow-${mat}-${dir}-${speed || 1}`, seconds = SPAN / 40 / (ANIM_SPEEDS[speed] || ANIM_SPEEDS[1]);
  return { id, markup: tile(id, artFile("floor", mat), `<animateTransform attributeName="patternTransform" type="translate" from="0 0" to="${dx * SPAN} ${dy * SPAN}" dur="${seconds}s" repeatCount="indefinite"/>`) };
}
// The painted leaves of a door along seg [x1, y1, x2, y2]; an open leaf swings a quarter turn about its hinge.
export function doorLeaves(kind, mat, open, [x1, y1, x2, y2]) {
  const turn = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI, long = Math.hypot(x2 - x1, y2 - y1), name = kind === "iron" ? "iron" : WALL_ART.includes(mat) ? mat : "wood";
  const leaves = kind === "double" ? [[x1, y1, turn, long / 2, -1], [x2, y2, turn + 180, long / 2, 1]] : [[x1, y1, turn, long, -1]];
  return leaves.map(([x, y, angle, width, side]) => ({ href: artFile("door", name), x, y: y - 6, width, height: 12, preserveAspectRatio: "none", transform: `rotate(${angle + (open ? side * 90 : 0)} ${x} ${y})`, "pointer-events": "none" }));
}
