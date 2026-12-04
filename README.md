# Geez 3D VTT

## Game night: pictures from your PC
Double-click `game-night.cmd`. It shares only the `pictures/` folder through a Cloudflare tunnel (install once with
`winget install --id Cloudflare.cloudflared`), opens the GM page, OBS and Discord, and players use the usual site.
As GM, drop a picture on the table and pick Token, Prop, Mount or Map; it is saved in `pictures/`. Keep the window open:
pictures only load while it runs. Saved scenes and exported files hold picture names, not the pictures.

## Reuse creator designs in a three.js game

In `blockfolk.html` (heroes) or `blockcreature.html` (monsters), **Export JSON**
downloads a design named after the character. **Import JSON** restores it for
editing; Undo restores the previous design. Files are limited to 64 KB.
The file contains `{ "format": "blockfolk", "version": 1, "design": { ... } }`
(or `"blockcreature"`), using the existing character code fields, without geometry.
Copy code / Load code still use the original bare character codes.

Copy these files from `js/vtt/`, keeping them together:
`creator.js`, `blockfolk-data.js`, `blockcreature-data.js`, `blockfolk.js`,
`blockcreature.js`, `raceparts-data.js`, `monsterparts-data.js`, and `sphinxparts-data.js`. Supply three.js and its
`three/addons/` imports through your game's bundler or import map (the creators
use three.js 0.170.0). No creator page or other VTT modules are needed.

```js
import * as THREE from "three";
import { parseDesignJSON } from "./js/vtt/creator.js";
import { makeMini } from "./js/vtt/blockfolk.js";

// Run in a browser with your existing scene and render loop.
const response = await fetch("./Brannoc_Ironvein.json");
if (!response.ok) throw new Error("Could not load design");
const design = parseDesignJSON(await response.text(), "blockfolk");
// For a monster file, use "blockcreature" above; makeMini handles both.
const mini = makeMini(design, [
  new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }),
  new THREE.MeshBasicMaterial({ vertexColors: true }),
]);
scene.add(mini.group); // miniature scale, feet at y = 0
// In your render loop, with elapsed seconds:
mini.pose("walk", elapsedSeconds);
mini.hover?.(elapsedSeconds);
```

`buildHero(design)` is also exported for a larger hero model and returns
`{ model, refs }`, as used by the hero creator. `makeMini` provides the shared
hero/monster API, including animation.
