// Table themes: the GM picks one for everyone.
// dim: 2 locks the table to the flat map, 3 is the 3D scene. skin: window colours (vtt.css). art: flat-map pictures (paint.js).
// texels: art pixels per grid square in 3D; 0 keeps the smooth look.
export const THEMES = {
  "3d-dark": { label: "3D Dark", dim: 3, skin: "dark", art: "painted", texels: 0 },
  "2d-dark": { label: "2D Dark", dim: 2, skin: "dark", art: "painted", texels: 0 },
  "3d-pixel": { label: "3D Pixel", dim: 3, skin: "pixel", art: "pixel", texels: 32 },
  "2d-pixel": { label: "2D Pixel", dim: 2, skin: "pixel", art: "pixel", texels: 0 },
};
export const themeId = (v) => (Object.hasOwn(THEMES, v) ? v : "3d-dark");

// The stand-in figure for a pictureless token in 3D Pixel: always the same for the same token.
export function standIn(id, hostile) {
  let n = 0; for (const c of id) n = (n * 31 + c.charCodeAt(0)) >>> 0;
  const chunky = { headSize: 1.35, thick: 1.35, build: 1.15 };   // reads at table zoom
  if (hostile) return { ...chunky, race: "Goblin", cls: "Rogue" };
  return { ...chunky, race: ["Human", "Elf", "Dwarf", "Halfling", "Half-Orc"][n % 5], cls: ["Fighter", "Wizard", "Rogue", "Ranger", "Cleric"][(n * 7 + (n >>> 8)) % 5] };
}
