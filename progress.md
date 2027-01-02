# Progress

## 2027-01-02

- **Geez3DVtt stands alone.** It no longer uses GeezAPI: `js/core/` is its own, edited here. The unfinished Pixel look and the (empty) list of things marked for the public table are gone. Opening maps made in GeezCreate still works.
- `tools/table-check.cjs` (was `pixel-check.cjs`) now tries the normal table in a browser, GM and player, on a table kept in memory.
- Checked: all 303 tests and the 21 browser checks. Not tried on the live table.
- Left: the steps to "done" in `plan.md`.

## 2026-12-30

- GeezAPI moved from `DnD/GeezAPI` to `GitHub/GeezAPI`, one place for every project; the paths to it follow. Only the Pixel look and tests use it. `kit.test.mjs` fails, as before the move: `blockitem.js` and `blockitem-data.js` here are older than in the kit.

## 2026-12-29

- **The LEGO look (Bricks) is gone**: its figure and hair shapes had no clear licence. No more Look choice; a table saved as Bricks opens in the normal look. Blast rubble is plain chunks and boards.
- "Edit in monster creator" is now always in the token menu.
- Checked: all 209 tests, the creators, and the table in a browser with a fake database. Not tried: that menu item by click, real character sheets.
- Left: the old shapes are still in this public repo's git history, and the pictures in `token/` have no recorded source.
- GeezCreateAPI is now called GeezAPI (folder and GitHub repo); the paths to it follow.
- `js/core/blockfolk.js` refreshed from the kit (new movements for figures). Checked: 238 tests and `tools/pixel-check.cjs`, which also opens the normal look.
- Pixel look (still off by default, only on this PC): fog of war, player sight, secret doors, weather and wind.
- Wind slider in the Weather window; it also slants the rain and snow of the normal look.
- Fixed: while a player's page loaded, they could see through closed doors for a moment, and the map remembered it.
- **Pixel look (first version):** `gm.html?look=pixel` draws the table with GeezCreateAPI (`js/vtt/pixelview.js`). GM only and off by default; it needs the GeezCreateAPI folder beside this one, so it does not work on the public site. Try it: `python -m http.server 8020` in the DnD folder.
- Works: map, doors, props, floors, figures, dragging, ruler, ping, grid, top-down, first person. Checked: 315 tests and `tools/pixel-check.cjs` (a pretend table).
- Left: fog and player sight (before any player may use it), vehicles, labels, damage, auras, effects. Not tried on a real campaign.
- New from the core: 13 items (ring to key) and faces for characters. GeezViewer is now called GeezCreateAPI.
- Checked: all tests pass.
- **The shared files moved to `js/core/`**, written only by GeezViewer's `kit/publish.py`. Everything in `js/vtt/` is the table's own. Nothing should look different.
- Checked: 315 tests, and every page loads without errors. Not tried on a live table with players.
- Left: run the 3D drawing and the map format on GeezViewer's core too.
- **New from the kit:** 162 props (with a Cave group), 15 floors, 15 walls, 10 roofs, each with a flat pattern for the map view.
- The lists of surfaces and of these props now come from the kit (`codetex.js`, `propmodels.js`), so new ones show up after `publish.py` without typing them here.
- `glbart.js` can lay floors over hills; only the fork `Geez3DVttTerrain` uses that, nothing changes here.
- Checked: 314 tests pass, and GeezViewer's 63 buildings through the importer. Not tried on a live table.

## 2026-12-27

- Figures, items and props now come from `GeezViewer/kit`: change them there, then run its `publish.py`. A test fails if the copy here is edited.
- The 3D mini menu and the item lists also offer what GeezViewer marks for the public table (`js/vtt/library.js`, empty so far).
- Checked: 259 tests pass. Not tried on the live table.
- **Import > Battlemap** reads the whole map (floors, walls, roofs, doors, windows, props, stairs, levels) from a dd2vtt made by GeezViewer Pixel, not only its walls and picture. Other dd2vtt files import as before.
- Checked: 258 tests pass, and the demo inn in the GM page with a fake database. Not tried on a live table.

## 2026-12-25

- **Blockfolk: Spiderkin.** The 32nd race, so Blockfolk has the same races as Spritefolk: a person on a spider's body with eight legs that step in turn. Any race can pick spider legs. Creator page and table mini checked, all tests pass. Left: long capes hang through the abdomen, not tried on a live table, GeezQuest's own copy of Blockfolk does not have it.

## 2026-12-24

- **Several players at once:** a GM and 4 simulated players against an in-memory database. Fixed: a walking token jerked back when others moved; ghost tokens after a delete; the GM's move now beats a walking player (`tokens/<id>/moved`); pings in the same instant all show. Blasts and initiative calls use the database clock.
- **Monsters:** birds (11), fish (5), swarms (5). Humanoids and most giants have their own people, clothes, hats, hair and beards. Ettin has two heads, Cyclops one eye; ogre, troll, stone giant and the golems look different.
- **Block items** from `blockitem.html` (same browser): loot, inventories, hold, and place on the floor. Players can't pick them up from the floor, and `.geezmap` leaves placed ones out.
- Brick look: axe, spear, hammer, torch, hood, crown and thrall show.
- `serve.py` no longer refuses files when a page asks for many at once.
- All 312 tests pass. The multiplayer run passed 5 times in a row; one earlier run failed on a busy PC.
- Left: everyone reloads the page once before the next game; a real session over the internet, player login and Owlbear with the locked database; turn off public sign-up in Firebase; the Full/Half/Miss window not seen; the iron golem's sword does not show in bricks.

## 2026-12-23

- Full repo audit, then fixes. Checked in Chrome on throwaway tables and a throwaway character; all 303 tests pass.
- Scenes: Load backs up the table first and is one write; Save asks before replacing; two names never share a key (`sceneKey`).
- Explored memory is saved with each scene and cleared by New, Load and Import.
- Table damage uses gaia-core `hp.damage` (concentration DC, death saves). Roll calls roll the bonus they show; save bonuses count for saves only (`callmod.js`).
- Sight, spawns and attacks respect floors; off-centre and big tokens can be hit (`attack-shape.js`).
- Dice, handouts and pings use the database clock (`store.now`). One dice tray however many rolls arrive. A PC token added during a lookup still links to its sheet.
- Companion level up is one save, worked out again on the current sheet. Names are escaped in the Token window.
- One copy of gaia-core, gaia-db, gaia-firebase and dice3d (in `js/`), and one of the SRD data (in `sheets/data/`).
- Database: first set of rules published, old test tables deleted, backup kept outside the repo.
- Password login (`js/login.js`): one GM account, one for the players, once per browser. Pages ask only when the database refuses strangers. Both passwords tried and working.
- Final rules (`database.rules.json`) are published: only the two accounts get in; saved scenes, weather and spawns are GM only. Checked live: strangers refused, GM reads and saves work on the table and sheets.
- GeezOBR 2.3.15 (the backup table) uses the same login and live reads. It is live; its repo is archived again.
- Left: try the player login and an Owlbear room with the locked database; turn off public sign-up in Firebase. Blast animation still uses each PC's own clock. Not tried with several players at once.

## 2026-12-19

- `plan.md`: plan for a GM text command line (weather, spawn, look, delete) and a later `gm-dashboard.html`. Not started.

## 2026-12-17

- Blockfolk `run` pose (longer strides, arms pumping, leaning in), from GeezQuest's player figure. Not seen in this repo's pages.
- Blockcreature parts: upright figure body, material skins (stone, metal, wood, fire, water, ghost, gel), animal heads, hooves and a horse tail.
- Monster list menu with 236 compendium monsters (`monsterlist-data.js`); new Zombie; armoured Skeleton that holds gear; upright monsters have Main hand and Off hand.
- Left: upright humanoids and giants look much alike; no birds, fish or swarms. When the Skeleton becomes a playable Blockfolk, change its face a bit.
- Blockcreature: sculpted four-legged body, legs and dragon neck; a wolf head; a new face per body type; a bulging eyeball on the Floating eye.
- Slime is now a see-through humanoid ooze (new `ooze` body) with two dot eyes, and a playable Blockfolk race drawn as the same model (keeps skin colour, height and held items only).
- Fixed `blockfolk.html` not starting (no rows for Gloves and Boots).
- Left: the dragon head and chest rework was undone (too much). Not checked: animations, the table, the brick look.
- Blockitem item creator (`blockitem.html`, `js/vtt/blockitem*.js`, `js/vtt/cards.js`), copied from GeezWorldsmith: shape, craft and roll items; FX follow what the item does.
- Left: not wired to tokens, loot or the table.
- Every race: torso, legs and neck 25% deeper (`DEEP`), head 15% bigger (`HEAD`). Still slim from the side; could go to 40%. Not checked on screen here.
- Mushroomkin redone: floppy cap, chubby face, scarf, ragged tunic, pack with toadstools; any size from Small to giant (default Medium).
- New `toadstool` hat: on a Mushroomkin it gives a lean, normal-height body with glowing cracks (with dark skin, claws and talons).
- Creator height slider follows the race's range. Tests updated for the sculpted-head default (two had been failing since the last ship); all 197 pass. Looks not checked on screen here.
- All 30 races start with a sculpted head; eight borrow the closest one (Elf, Human, Tiefling, Dragonborn) for head and heroic torso, which also stops the heroic torso crashing for them.
- Held items, hats, shoulder pieces, capes, packs, face and neck wear and outfits redone to match the faceted gloves and boots. Wings unchanged.
- Not checked on screen here (syntax check only).
- Blockfolk synced from GeezWorldsmith: hands 1.4x bigger, faceted gloves and boots (`gloves: leather`, `boots: leather`). Not checked on screen here.

## 2026-12-11

- **Lock in place for props:** right-click a prop (2D or 3D) > Lock in place / Unlock. A locked prop can't be dragged;
  players still use it. Saved as `locked` on the prop. Page loads clean; locking and dragging not tried yet.
- Shared figure code now comes from `GeezWorldsmith/models` (it holds all models, rollers and creators); `Geez3DVtt` is the VTT home.

- From `models`: Blockfolk fish tail (Mermaid) and face marks (new races, hats, items). Not opened here.
- Added the `castlealarus.geezmap` battle map.

## 2026-12-09

- **Blast is on the real table:** Build Controls > **Blast** (GM). Takes walls and floors where clicked and above, fells
  trees, leaves rubble everyone sees (`map/debris`); Ctrl+Z undoes. Once 30% of a building's ground-floor walls are
  gone, the whole building falls. Tokens are not hurt. Tried in Bricks, GM and player pages; not in Classic.
- **Brick floors have raised studs**, on built floors and under the map picture. Off on Low quality.
  196 tests pass.
- **Brought back `destroy-test.html`** with a **Bricks** mode: the table's brick walls, 3×3 studded plate floors, and
  blasts that throw square and round 1×1 bricks. A blast takes the clicked floor and what is above, never below.
  Trees do not break into bricks.
- **Spell areas that stay:** Area > **Stays**, then drag; remove with its ✕ in the Area bar (`map/areas`).
- **Auras:** token menu > Settings > **Aura**, 5 to 30 ft, follows the token (`tokens/<id>/ring`).
- **Movement count:** during combat a badge shows the active creature's feet used against its speed (`js/vtt/movecount.js`).
  Players still cannot move in combat. Tried on a GM test table; not on the player page, in Bricks or with a real sheet.
  192 tests pass.
- **Fixed holes between floors:** walls on other floors now reach across the gap between levels. Checked in Classic on a
  three-floor test table; not in Bricks or on a real map.
- **One hero creator:** Blockfolk 2 is deleted. A hero code is the only saved data; Classic and Bricks just draw it
  differently (`js/vtt/blockfolk-port.js` translates). Token > More > 3D mini… > **Edit in Blockfolk**, then **Send to
  table**, works in both looks. `blockfolk.html?brick` previews the minifig. 190 tests pass.
- Left in the brick renderer: no thrall look; axe, spear, hammer, torch and others show empty hands; no hood or crown.
  Scars, tattoos, expressions and the bark arm can no longer be picked. Old `brick` fields on tokens are ignored.
- **Monster stat blocks are GM only:** players no longer see **View stat block** in the token menu. Not tried in a browser.
- **Area markers:** the new **Area** button beside Ping drags out a circle, cone, line or square that everyone sees for
  8 seconds (`js/vtt/measure.js`, sent on the ping channel). Checked in 3D on a test table; not in top-down or on a
  second player's screen.
- **Chests hold items and coins:** GM right-clicks a chest > **Contents…**; players open it and use **Look inside** to take
  things into their sheet (`js/vtt/chest.js`). Tried on a test table with Kairon, whose sheet was then put back.
- **Traps hit things:** catapult, cannon, ballista and rolling stone fire straight ahead (or at a spot picked in Logic), and
  the GM gets Full / Half / Miss for each creature caught. Firing reveals a trap; **Reset** hides it again.
- Left: shot animation and target picker not seen on screen; cannon, ballista and stone only covered by tests; shots pass
  through walls. 230 tests pass.
- Deleted `brick.html`, the standalone brick map editor. Nothing linked to it.
- Looked at folding Blockfolk 2 into Blockfolk as a brick mode; **keeping both for now** (brick mode would lose
  Blockfolk 2's own choices).
- **Shells are now roofs only** (`js/vtt/roofs.js`, replaces `tavern.js`), sitting on the map's own walls so real doors
  show. Right-click for Tavern, Castle (old "keep"), Chapel, Palace or Hut. Upper-floor walls are solid under a roof.
  Checked in Classic and Bricks on a test table; not on a real map or in first person. Left: imported walls with small
  gaps may give odd roof shapes; in Bricks the chapel cross floats a little.
- Deleted `dragon-test.html`, `gm-brick.html` (old bookmarks now 404), the `.stl` originals and their bake scripts (in
  git history, commit 567cfb6), and the stashed 2D view work.
- **Minifig and hair STLs baked into `js/vtt/minifig-data.js`** (`tools/bake-stl.cjs`): 770 KB instead of 3.3 MB, nothing
  fetched. The `.stl` files stay as originals. Only the default hero checked by eye, not every hair or the brick table.
- Deleted the uncommitted hair downloads (Thingiverse 1427220, 5100301, 6496645), the folkkit and fighter experiments,
  `blockfolk2-old.html` and old test pages. Removed `game-night.cmd`. `bake-dragon.cjs` can now bake any one-texture model.
- **Bricks are now a mode, not a separate page:** GM's **Look** menu (next to Quality) picks Classic or Bricks, and
  player pages follow. `?look=classic` or `?look=brick` overrides it in one browser. `gm-brick.html` just forwards.
  Brick code only loads in brick mode.
- **Brick table optimised** (20 figures, High): 1,222 → 91 draw calls, 611k → 59k triangles, CPU 7.3 → 2.2 ms a frame
  (`gm.html`: 94, 50k, 1.3 ms). Floor studs are painted in the shader; each figure is one skinned mesh with a lighter
  copy for far away (`js/vtt/bake.js`). Not timed: page load.
- **Token > More > 3D mini… > Edit in monster creator**, then **Send to table**.
- **Zersayth** (the Illithid dragon) is brick-built on `gm-brick.html`, as big as the old model. Its wings don't flap.
- **Brick monster creator: `blockcreature.html?brick`** (linked from the normal creator and the brick table). Same
  monster codes. Brick monsters now show heads, bulk, aura and whole-body poses.
- Dragons (beast body, dragon head, legs or paws) have their own winged build after Lego's Medieval Dragon, with slanted
  slit eyes. New **Great dragon** preset. A bulkier version was tried and rejected.
- Left: limbs don't move on their own; not checked on the brick table, where the dragon likely overhangs its square;
  the final shorter eyes weren't checked by eye.
- **Brick table: `gm-brick.html`** (`gm.html` and the players' page look as before): studded 3×3 floors, walls laid on the
  studs, brick doors, stepped roofs and chimneys. **New `brick.html`** is a standalone brick map editor.
- Monsters become brick builds with smooth tentacles and tails; heroes become Blockfolk 2 minifigs (shared builder in
  `js/vtt/minifig.js`). Added mace, bow, lute, spellbook and cap.
- **Token > More > 3D mini… > Edit in Blockfolk 2**, then **Send to table**. Saved on the token as `brick`, so other pages
  keep the old figure. Blockfolk 2 can also bring over Blockfolk heroes.
- Mouse-wheel zoom now zooms toward the pointer (all table pages).
- Left: players still see the old look; brick water doesn't move; brick monsters don't animate; the big dragon is the old
  model; Bark Skin's tree form and glowing blades don't show on minifigs. Not checked by eye: walk and attack on minifigs,
  the moved cap, clicking doors on the brick table.
- Added a code-built **Ponytail** hair. Next, from a look over blockfolk2: class weapons, hoods, more code-built hair,
  more poses; later, rebuild the two downloaded hairs in code and use these figures as table tokens.
- Later: **Face style > Feminine** (all six expressions); the full beard is now a moulded 3D piece; flame hair no longer
  animates; the Cap hat is gone; **Roll a hero** now also rolls eyewear, scars, tattoos and facial hair.
- **New `blockfolk2.html`: a brick-minifig character creator**, with `blockfolk.html`'s controls (race, class, undo, party,
  code/JSON/glb/PNG export). Needs `minifig_front_v10.stl` and the four `hair_*.stl` files; serve the folder over http.
- Dark fantasy faces and palettes; face decals for facial hair, eyewear, scars and tattoos; chest armour decals; elf ears,
  horns, wings, tails; a code-built dragonborn head; flame hair; bark arm; sleeve colour separate from the shirt.
- Races change leg length and body width, never the head's shape. Held items follow the hand in every pose. Helmet hides hair.
- Checked by headless screenshots and clicks. Not checked: JSON file import, glb export, fit tools, helmet fit sliders,
  hats on the dragon head, the bark arm while posing.
- Left: nothing wired into the table yet (`blockfolk.html` still makes the token minis). Hair credit: LEGO Hair Collection
  by mpallison64 (CC BY); source and licence of the long and bob hair and the body STL still to be confirmed.
- Not committed: the folkkit files, `blockfolk2-old.html` (the earlier blockfolk2, which needs them), test pages, downloads.

## 2026-12-08

- Deleted the two minigames: `minigame.html`, `minigame2.html`, `js/minigame*.js` and `minigame.css`, plus their Firebase data
  (`geez3d/minigame` and `geez3d/minigame2`, about 5 KB). In git history if wanted. 184 tests pass.
- **Slip, fixed:** while checking ships I opened the table with `?root=claude-...`. Only roots starting `geez3d` give a separate
  table, so that was the real table, and two Black Pearl imports landed in it. Restoring the saved scene "Before new scene 12/1"
  put it back (93 walls, no vehicles, atmosphere untouched). Tokens, HP and doors went back to that scene's state. Use `?root=geez3d-name` for tests.
- Shell tool left as is (code-ready, tests pass, not seen on screen). Idea only: auto-roof on the top floor from connected walls.
- **Friday check.** 186 tests pass. In a browser on a throwaway table (`?root=claude-fridaycheck`): player and GM pages load with no
  console errors; the GM token menu has no stealth, patrol or guard entries; `dragon-test.html` renders the dragon and its mind blast.
  Not checked: walking a token, old tokens with `guard`/`patrol` fields, the blast flash and shake, a weak PC.
- Dropped the `mount.html` ship builder (`mount.js` and its test); ships will be done another way. Blockcreature is shelved: it stays as
  is, and `art/monster_heads.bbmodel` (one dragon head) is still its source. Committed `dragon-test.html`, the `battlemap/` edits
  (`palace_grounds_00` deleted) and the usage comments in `tools/blockbench-parts.cjs`.
- **Guard patrol routes and stealth mode removed.** Deleted `stealth.js`, `stealth-rules.js` and their test; gone from the token menu
  (Draw/Clear patrol, Tag as guard, Neutral to guards, turn and sweep), the guard view cones, the Stealth button and badge, and the
  sneak pace in `walk.js`. Kept: the Stealth skill roll, Chain Mail's Stealth disadvantage, Disable movement, and generic Turn.
  Old `guard`, `sneak`, `neutral`, `spotted`, `mood` and `patrol` fields stay on saved tokens, unread. 186 tests pass; not tried in a browser.
- `destroy-test.html` (tree felling and blasting) was deleted in the clean-up above; it is in git history at `d7312ef` if the Fell/Blast
  action is ever built. Dungeon generator is wired and tested but not looked at on the table.
- **No more model files.** Removed the five `.glb` files, their Blender scripts, the townsfolk creator (`folk.html`, `folk.js`,
  `folkfigure.js`) and `?classic`. `js/vtt/glbart.js` (name kept) now only paints walls, floors, doors, window frames and roofs
  in code; props are the code-built shapes. The code-built chest has no separate lid, so it opens without moving.
  Old tokens with a `folk` figure show their picture. Removed the throwaway pages `destroy-test.html` and `squishy-test.html`.
- **Illithid dragon is code-only.** `node tools/bake-dragon.cjs` turns `art/illithid_dragon.bbmodel` into `js/vtt/dragon-data.js`
  (68 KB, 9 palette colours, flat-coloured faces, animations by bone name); `js/vtt/bakedmodel.js` builds it with vertex colours.
  No fetch, no texture. Seen in `dragon-test.html` (not committed): flight and mind blast work. Not yet tried on the real table.
  191 tests pass. Left: `bbmodel.js` is unused here (`models/send.py` still sends it); delete `firebase-store.mjs` and the
  `minigame*` files if still wanted; a general bbmodel-to-code tool.
- **Show buildings** (GM button in VTT Controls, saved as `map/showBuildings`): everyone sees every floor's walls and roofs;
  players see unexplored walls faintly. Upstairs furniture stays hidden. Checked on a test table
  (`?root=geez3d-buildtest`, still in the database), not on a real town map or a weak PC.
- `destroy-test.html`: click a tree to fell it, click a wall or the ground to blast it (uses the Clear tool's wall cutting).
  Fallen logs and rubble stay and ignore clicks. Not in the real table yet. Left: a GM Fell/Blast action with Undo, and
  debris saved under `map/debris`.
- Rurik is translucent while Crystal Cannon pulses. Beards redone (they started at eye level): jaw, sideburns and a
  drooping moustache. Rurik always wears a monocle (`PC_LOOKS` in `js/vtt/vtt.js`), hard to see while crystal.
- More ability effects: Seris has a black blade with red fire (Bloodthirst); Ashara black eyes, floating swaying hair and
  black-green flames at the feet (Queen of the Dead); Liora a tornado round the legs, lightning eyes and a lightning
  bowstring (Wind Form); Rurik pulses with light from within (Crystal Cannon).
- New story ability **Bark Form** for Lark (token menu: Unlock, then Activate): a tree guardian twice a human's height,
  modeled on a tabletop miniature. Look only, no stat changes yet.
- Animations stop with flicker off, reduced motion, or a sitting, sleeping or frozen figure.
- Seen only in a temporary preview page, not on the real table. Left: try it there and on a weak PC; watch Bark Form
  walk and attack (its shield is fixed to the body); decide Bark Form's rules.
- Conditions pose the figure while ticked (`conditionPose` in `js/vtt/acts.js`): prone/unconscious lie, paralyzed/petrified
  freeze, and incapacitated, stunned, frightened, restrained, grappled, blinded, deafened and charmed each have a pose.
  195 tests pass; the poses were not watched one by one.
- Illithid dragon is 4.5 times bigger (27 squares across at Huge). Mind blast now has a purple screen flash, shock rings
  and domes, and a harder shake (no flash or shake with reduced motion). Size seen on the real table; blast only in a demo.
- Thralls: Blockfolk has **Alternate: Normal / Thrall**. In the GM's Tokens window, a number in **Thralls** drops that many
  random ones (visible to players, HP blank = 9, one Ctrl+Z removes them). Walls are not checked.
- Illithid dragon (for Zersayth): token menu **3D mini > Illithid dragon** (sets size 3), and **Mind blast** for the GM
  (`js/vtt/dragon.js`, model from `../models`).
- 194 tests pass; dragon and thralls viewed in a demo scene. Left: try the drop, the menu and Mind blast on the real table.
- The new look is now what `gm.html` and `index.html` show; `?classic` brings back the old one.
- Walls, floors, doors, roofs, windows, raised floors, other storeys and 3D buildings are painted in code
  (`js/vtt/codetex.js`). Model files are used only for figures and props (`js/vtt/glbart.js`, about 23 MB to download).
- Figures are Blockfolk again. Heroes translated into townsfolk figures were tried and dropped; a townsfolk figure
  shows only if picked from a token's menu (model download now about 16 MB).
- Walls with no material, such as imported ones, are painted plaster.
- Right-click a chest to open or close it; players need a clear line to it, as with doors. Nothing inside yet.
- Fixed: reloading the GM page erased the initiative list. The Zersayth table's list was copied back from its save.
- Active abilities change the figure: Bark (huge bark arm, no weapon, root ring), Bloodthirst (red eyes), Queen of the
  Dead (green hair), Crystal Cannon (all crystal), Wind Form (white eyes, wind ring). `TOKEN_LOOKS` in `js/vtt/bark.js`.
  Checked on test tables only, not yet from a real character sheet. The figure code lives in `../models`.
- Checked on test tables here: drawn buildings, a dd2vtt import, upper storeys, ships, player fog and first person.
- Left: check Friday's own maps; try a phone and the weakest player PC.
- Earlier today, the first trial (its `glb.html` and `tavern-glb-test.html` are since removed):

- Trial of a GLB look, apart from the live table (no live page or `view3d.js` change):
  `tavern-glb-test.html` (a six-room tavern), `glb.html` (a watch-only view of the real table data; `?gm` shows all) and
  `folk.html` (character creator; the link keeps the character).
- Look settled on: Codex's textured walls, floors and doors (`art/bg3_set_blender.py`, which paints its own textures into
  `art/bg3_textures`, not committed) with the smoother CC0 Quaternius figures and props.
- Creator: human, elf, orc (mix outfits, hair, dyes, builds), imp and puglin (gear on or off). `art/folk_parts_blender.py`.
  Hair is shifted 5 cm between male and female heads.
- Map view: 28 prop kinds use the free Fantasy Props MegaKit (`art/props_kit_blender.py`), fitted to the table prop's spot.
- Packs are unzipped in `~/Downloads/quaternius`.
- Tried and removed: code-built walls, Quaternius' low-poly "Ultimate" packs (hated), Poly Haven textures, Erika.
- Simulated no graphics card (older, lighter scene): about 12 fps on low while moving the camera. Not tried: a real weak PC
  or a phone. The real map now draws about 1.1 million triangles, mostly walls.
- Left: put creations on map tokens (a token's figure is still picked from its id); imp and puglin on the map; elf hair
  reads ginger when blonde; `glb.html` has no token moving, traps, labels, roofs, ships or buildings.

## 2026-12-07

- Trial: smooth "Squishy" made in Blender (`art/squishy_blender.py` writes `art/squishy.glb`, 21k triangles, 425 KB) and
  `squishy-test.html`, old against smooth with the VTT's quality levels and a speed test.
- On an RTX 4050 laptop the smooth one was about as fast or faster (100 moving: 11 ms against 15.8 ms a frame); draw calls
  mattered more than triangles. Not tried: weaker devices, a real map, aura and the other poses.
- Tried and reverted: Blockcreature parts remodeled after the DndGeez monsters (bodies and heads came out boxy).
- Left: a wolf or goat trial before deciding on GLB figures.

## 2026-12-06

- Removed the picture server and dropped pictures: `picserver.py`, `imgdrop.js`, `pictures.js`, `dropsize.js`, their tests, the `pic:`
  handling (`picUrl`, `/pictureHost`, `pictureschange`) and the README and TODO sections. The Handout window (image URL) is the way to
  show a picture to players. `game-night.cmd` now pulls, opens the GM page, OBS and Discord. `pictures/` on this PC is left (git-ignored).
- A token, prop or mount that used a `pic:` picture stops loading; none are in the repo's scenes or maps.
- Tests: 148 in `js/vtt/test` pass; the GM table loaded on a local test table with no console errors. Not tried: players' pages, the
  rewritten `game-night.cmd`.
- Not shipped: `mount.html`, `building-test.html`, `crop.html` and their modules (still being tried), and local changes to `battlemap/`.

## 2026-12-05

- Ashara's Queen of the Dead border is now flames instead of thorned vines: green bodies (bright at the base, darker at
  the tips) with a lit rim, drawn as one mass along every edge, creeping in from the corners and flickering.
  Height and edge glow were cut down on request (tongues about 0.35 of reach).
- Checked only in a throwaway preview page (dark backdrop), not on the live table. At this size it reads as a jagged green
  border more than fire; curling wisps instead of spikes would be the next try.

## 2026-12-03

### Done (latest: 3D only, one dark look)
- Removed the 2D Dark, 2D Pixel and 3D Pixel themes and the Theme list. The flat map's painted art (`texture/`, `prop/`,
  `pixel/`), `paint.js`, `topview.js`, `flatfx.js` and `themes.js` are gone. Character pages always wear the dark look.
- Top-down stays (the 3D scene from above, with the SVG as its hidden click layer). A pictureless token shows its disc.
- Long right-click menus now scroll.
- Tests: 161 table and puzzle, 77 sheet pass (the vision timing test failed once, then passed). Local test table: GM view,
  top-down zoom and a token drag worked; player and character pages opened with no console errors captured.
- Not tried: a player after picking a character, first person, ruler or attack aiming, a phone, the live site.
- Left: delete Firebase test table `geez3d-claude-3donly`; the minigame keeps its own pixel characters; unused SVG styles
  of the hidden layer could be trimmed.

### Done (latest: attach tokens, as in Owlbear Rodeo)
- Right-click a token > **Attach to…** > click a token, prop or mount; **Detach** undoes it (`js/vtt/attach.js`). The
  attached token follows its carrier's moves, turns and floor changes and can still be moved on its own. The GM page does
  the following, so it has to be open.
- Tests: `js/vtt/test` 162 pass. Clicked through on a local test table: token carrier in 3D, mount and prop in top-down.
- Not tried: turning or floor changes in the browser, a player walking, the flat 2D themes.
- Limits: GM only; only tokens attach; drawn ships can't be picked (they already carry riders); no raise onto a mount in 3D.

### Done (latest: drop pictures, served from the GM's PC)
- GM drops a PNG on the table and picks **Token, Prop, Mount or Map** (`js/vtt/imgdrop.js`). A mount behaves like a
  vehicle; a plain mount resizes by its corner in 2D or top-down. A size like `12x30` in the name sets the width.
- Pictures are saved in `pictures/` (ignored by git) by `picserver.py`; Firebase holds `pic:<file>` and `/pictureHost`.
  `game-night.cmd` starts it with a Cloudflare tunnel and opens the GM page (which receives the upload key), OBS, Discord.
- `Image > URL` pictures now show only on their own floor in 2D too.
- Tests: `js/vtt/test` 159 pass, `tools/test_picserver.py` passes. All four drops tried on a local test table.
- Still to do: install `cloudflared` (`winget install --id Cloudflare.cloudflared`), then try `game-night.cmd`, the live
  site and one remote player. Not tried: a real drag from the desktop, resize in a turned mount. TODO boxes stay unticked.
- Limits: saved scenes and exported files hold picture names only (back up `pictures/`); no Pictures library window.

### Earlier
- Copied the 41 `.dd2vtt` maps and `index.json` from GeezSheets into `battlemap/`; the board now loads them from this site. GeezSheets keeps its copies.

### Done (latest: import ship floors inside Make ship) - ship work shelved here
- **Make ship** has **Import floor (.dd2vtt)**: the file becomes the viewed floor of the ship, edits join it, **Accept
  ship** finishes. Imported ships now have **Keep building**. One picture a floor; a turned ship takes no new floor, and
  a ship with drawn floors loses the Turn options. Changes save as you go.
- Tests: `js/vtt/test` 156 pass. Checked on a local test table with a generated pictureless file and a faked file
  picker. Not tried: a real `.dd2vtt` with artwork, mouse dragging the result, 3D.
- Still open: the wall tool "deselects" report; test table `geez3d-claude-zoom` and the server on port 8497.

### Done (latest: zoom the flat map further out)
- The 2D view zooms out to four map widths (`OUT` in `js/vtt/view.js`); it used to stop at the whole map. 3D unchanged.
- Tests: `js/vtt/test` 155 pass. Checked on a local test table with simulated wheel events. Not tried: touch pinch.
- Left open on purpose: test table `geez3d-claude-zoom` and the local server on port 8497; delete when finished.

### Done (latest: diagonal walls)
- The Walls tool runs between any two grid corners (`segmentEnd` in `js/vtt/tools.js`); doors are still straight only.
- Tests: `js/vtt/test` 155 pass. Drawn on a temporary local table, 2D and 3D.
- Open: "the wall tool deselects after a wall" was not reproduced. Changing the Theme does deselect it and leaves the
  Walls window open; waiting to hear if that was it.

### Done (latest: wooden walls)
- 3D `wood` walls are long level planks with a flat top beam and plain wooden posts (`wallPlanks` in `js/vtt/view3d.js`).
  Before, every wall material was the stone brickwork in another colour; the others (timber, palisade too) still are.
- 2D wooden walls: the greyish `texture/wall/wood.png` is tinted brown (`js/vtt/paint.js`).
- Tests: `js/vtt/test` 155 pass. Looked at on temporary local tables (3D and 2D Dark).
- Not tried: Low quality, top-down, a door in a wooden wall close up, 2D Pixel.
- Noted: a `.dd2vtt` ship takes more floors with **Add as this floor of …**; Make ship (drawn) ships cannot import one.
  A floor added to an already turned ship would not have its walls turned (from reading the code).

## 2026-12-02

### Done (latest: GM activates abilities, token glows)
- GM token menu lists a character's activated abilities with **Activate / End**; no use spent, no HP requirement
  (`force` in `effects-model.js`). Rurik and Liora still need **Unlock** first.
- A token or 3D mini glows in the ability's colour while one is on (2D and 3D): bark amber, Bloodthirst red, Queen of the
  Dead green, Crystal Cannon blue, Wind Form white.
- Queen of the Dead is active on Ashara's live sheet, use spent (intended for the campaign).
- Careful when testing on a `?root` table: a GM page with a low-HP character's token auto-activates on the live sheet.
- Tests: all four suites, 247 pass. Menu and glows checked in Chrome; Activate itself not clicked on a live sheet.

### Done (latest: aura rework and feats on the party sheet)
- Bloodthirst: Bark Arm's shaded vines in black bark with a red glow. Queen of the Dead: the same vines in dead wood
  with a green necrotic glow pulsing in and out. Wind Form: spinning white eddies over longer curls.
- `sheets/sheet.html` now lists feats and built abilities (Bark Arm, Bloodthirst, Queen of the Dead) under
  Features & Traits, view only. Rurik and Liora are still not unlocked.
- Looked at on a local preview page; party sheet checked in Chrome with live data. Not tried: auras on the live table
  or a weak PC (Queen of the Dead and Wind Form redraw continuously).

### Done (latest: Rurik and Liora story abilities)
- Crystal Cannon (Rurik) and Wind Form (Liora), defined in `sheets/js/geez/future-abilities.js`. Nothing is on a sheet
  until the GM right-clicks the token and picks **Unlock**; then **Activate / End** and **Lock again**. Both once a day
  and last the day.
- Crystal Cannon: +2 CON/CHA/STR, -2 WIS/INT/DEX, halves weapon and elemental damage taken, Crystal Stream cantrip
  (heals 2d8, 60 ft), turns on by itself at 10% HP. +100 lb is description only.
- Wind Form: needs over 50% HP, +2 DEX, -2 CON, +5 Perception, +1d6 on ranged weapons, loses Umbral Sight and Pass
  Without Trace while on. Levitation is description only.
- Both table effects grow like Lark's vines (`js/vtt/bark.js`): blue crystal veins and shards; curling white wind.
- The Attack card can heal; automatic halving only works through it, not the manual Damage button.
- Tests: all four suites, 245 pass. Not tried: unlock/activate on a live sheet, the heal button, sheet pages.

### Done (latest: ability auras, character sheets moved here, table themes and scenery on the sheets)
- Player table screen effects (`js/vtt/bark.js`) while an ability is active on the sheet: thorned vines (any "bark"
  ability, Lark's Bark Arm), black and red cracks (Bloodthirst), green flame (Queen of the Dead, also a ring on the token).
- Sheet data added (live): Seris feat Bloodthirst, Ashara feat Queen of the Dead with a spell swap (7 healing spells
  crossed out, 7 necromancy spells added, only while on). Both once a day, automatic at 30% HP (`auto_hp_percent`,
  `js/vtt/autoability.js`; needs the GM page open and the token on the table).
- `sheet.html`, `companion.html`, `gm-companion.html`, `creator.html` moved from GeezSheets to `sheets/`; the old
  GeezSheets pages forward here. They follow the table theme (`sheets/js/table-theme.js`); companion and party sheet have
  a code-drawn mountain, river and dragon backdrop, pixelated in the pixel themes (`sheets/js/scenery.js`).
- Tests: `node --test "js/vtt/test/*"` and `"js/puzzle/test/*"` (169), `"sheets/js/test/*.test.mjs"` and
  `"sheets/js/test/geez/*.test.mjs"` (74). Looked at in Chrome from a local copy with live data.
- Not tried: auras and the auto trigger on the live table, token ring, crossed-out spells on screen, saving and rolling
  from the moved pages, creator, phones, a weak PC.
- Left: fold the creator into `blockfolk.html`/`blockcreature.html`; remove unused page code left in GeezSheets;
  `levelup` and `recipes` tests stayed in GeezSheets (they need a backup of player data).

### Done (latest: table themes, shipped to main)
- **Theme** dropdown in VTT Controls (GM): 3D Dark, 2D Dark, 3D Pixel, 2D Pixel (`js/vtt/themes.js`). Saved at `theme`
  beside the map, so scenes keep it and players follow. 2D is locked to the flat map; the 3D scene is closed.
- Floating windows use high-contrast dark fantasy colours (blue "on" state, tested for WCAG AA); pixel themes square them off.
- 2D uses the painted art from Geez2DVtt. Pixel floors, walls and doors: `python pixel/pixel.py convert` (into `pixel/conv/`;
  hand-drawn ones in `pixel/out/`). Traps, switches and unpainted props are drawn from the 3D models seen from above
  (`js/vtt/topview.js`).
- 3D Pixel: world-mapped texels, flat pixel floors, pixel-shaded minis, chunky stand-in figures for tokens with no picture.
- Tests: `node --test "js/vtt/test/*"` (151 pass) and `node --test "js/puzzle/test/*"` (15 pass). Checked on an offline copy
  and the live GM page on a test table. Not tried: phone, building and dragging in 2D, first person after switching,
  multiple floors, picking and playing as a character.
- Left: 2D phone layout (not brought over from Geez2DVtt); hand-draw the plain pixel props (pillar, table); pixel tokens
  in 2D; maybe a dark outline on minis; token ring colours for colour-blind players; more themes (ink, futuristic).

### Done (backport from Geez2DVtt, 3dbackport.md items 1-9)
- No panning while picking a spot; map pictures under props; unnamed tokens show as "Token xx".
- Short right-click menus (`js/vtt/menu.js`); Image, Handouts, Pause and new Generate dungeon buttons.
- Top-down: GM click works doors and levers, props drag without a tool, click to select then move, resize or turn
  (`js/vtt/select.js`, `handles.js`). A token's angle shows on the top-down disc only.
- Fixed the dungeon generator: vertical walls ran toward the top of the map.
- Tests pass (152). In Chrome (throwaway table): prop drag, resize, turn, token resize, door click, token menu, generator,
  GM and player pages load. Not tried: patrol and connect clicks, picture handles, playing as a character, touch.

## 2026-12-01

### Done (latest: firing traps, merged prop categories, .geezship)
- **Cannon and ballista traps** (`fire_cannon`, `ballista`): event traps like the catapult, with armed and fired models in
  `js/vtt/propmodels.js`. Going armed to fired plays a half-second puff at the muzzle (`blast` in `js/vtt/view3d.js`).
  `fire_cannon` is named so to not clash with the decor `cannon` prop.
- **Prop picker categories:** Lights, Traps, Nature, Dungeon, Furniture, Storage, Magic, Workshop & Shop, Structures, Decor,
  Decals (`CATS` in `js/vtt/draw.js`). Lit props go under Lights automatically; every trap and switch kind is listed under
  Traps. Traps are still puzzle objects (placed with `placeObject`), not stored in `map/props`.
- **.geezship:** right-click a ship > Export ship; Import Map accepts `.geezship` (`js/vtt/geezship.js` pure,
  `js/vtt/shipfile.js` browser side). Positions are relative to the ship's corner and lowest floor, ids are renamed on
  import, links inside the ship are kept, pictures travel in the file. No tokens or When/Then rule groups.
- Tests pass (148). Not tried in Chrome: the picker, the blast, an export/import round trip.
- Left: really moving traps into `map/props` (needs the rules code and drag/link handling reworked); a +Ship workspace.

### Done (latest: picture ships that turn, ship hulls)
- **Picture ships turn:** a `.dd2vtt` or snapshot ship has `rot` (degrees) on its lead floor and turns about that floor's centre;
  all floors turn together. Walls, doors, lights and whatever stands on it (tokens, props, objects) swing with it
  (`turnVehicle` in `js/vtt/vehicles.js`; `vehicleAt` and `aboard` un-turn the point first). Right-click: Turn right 15°,
  left 15°, right 90°. Drawn ships cannot turn (floors are rectangles).
- **Snapshot to picture ship** (right-click a drawn ship, `js/vtt/shipshot.js`): paints each floor flat from above into one
  PNG, same frame for all, and replaces the drawn ship. Walls, doors and props become paint; lights are dropped; tokens stay.
  `shipFrame` and `pictureShip` are pure.
- **Hull and mast** (`shipHull` in `js/vtt/view3d.js`, for drawn ships and picture ships with `hull: true`; right-click to
  add or remove): plank siding, portholes on floors above the lowest, a bulwark, a rail on posts and a mast and sail on the
  top floor. The bow and stern rake in toward the waterline over the floors (a one-floor ship shows only bulwark and rail).
  Every height row shares one texture measure so boards do not shear.
- Tests pass (132). In Chrome, throwaway tables: a snapshot of a 3-floor drawn ship, turning 15° and 30°, riders turning,
  hull from the top and lower floors, no console errors. Not tried: dragging a turned ship, the menu's 90° turn, undo of
  the snapshot, a stern-heavy or L-shaped ship.
- Left: on-canvas rotate and scale handles (OBR style); riders do not face the ship's heading; the map box does not grow for
  a turned ship's corners; a snap-to-grid toggle and `feetPerCell`; Blockbench showpieces (figurehead, stern cabin); the hull is
  the floors' box, not their outline.

### Done (latest: identical props draw together)
- **Batching** (`batchProps` in `js/vtt/view3d.js`): props with the same shape and material on a floor draw as one
  instanced mesh. Each prop keeps its own meshes on layer 1 (the camera skips them; clicks, the selection ring and
  dragging still use them). Mirrored and see-through (hidden, for the GM) props draw on their own. Redone when the
  scene rebuilds or players' culling changes.
- Castle Alarus, Medium, this PC, ms per frame (draw calls): GM top 5.8 (424) to 2.3 (99), before torch props was 2.5;
  GM ground 2.8 (232) to 2.1 (84); player top 1.75 (57) to 1.25 (30); player ground 1.95 (67) to 1.7 (66).
- In Chrome: right-click and drag a batched chest, a prop hiding again once the party moves away, no console errors.
- Left: a weaker PC, mirrored props, props on a ship floor, first person.

### Done (earlier: draw only the props that matter)
- **Occupied floors (GM and players):** props are drawn on the floor you are viewing and on floors with a party token
  (NPCs don't count). Torch and lava light is still worked out only for the viewed floor.
- **Player page:** a prop is drawn only within 10 squares of a party token (or the token's longer vision) and in a seen
  square (`js/vtt/propsight.js`). It is hidden and shown without rebuilding; walls, floors and the download are unchanged.
- **Held torches** no longer reveal through walls or closed doors.
- Castle Alarus draw calls, Medium, party on ground with one on top: player 226 to 67 (ground), 683 to 57 (top); GM 233
  unchanged (ground), 744 to 426 (top; 256 with the whole party up there).
- Tests pass (145). In Chrome: those counts, and a prop appearing as a token moved close.
- Left: frame rate, the torch-through-wall fix on screen, a prop disappearing as a token leaves, batching the GM's
  torches. With explored memory off, a far torch may still glow with no model.

### Done (earlier: Room tool, lights built into things)
- **Build Controls > Room:** floor and wall dropdowns (default, none or a material) and a props dropdown with
  checkboxes. Drag to build; one undo. Each ticked prop is placed once along the inside walls (`js/vtt/room.js`).
- **No more standalone Light** (button, object, and the Clear and Replace choices). Light comes from torches, braziers,
  campfire, candelabra, fireplace, oven, forge, lamps, rune circles, lava floors and token torches
  (`js/vtt/light-types.js`).
- **Imported and old lights become torches:** a sconce on a wall within half a square, else a standing torch. They keep
  their light colour (`glow`; a prop's Color overrides it) but not their size or brightness. Old ones convert, with the
  same id, when the GM page sees them, so lever links still work.
- Lit props and lava do not clear fog (placed lights used to clear 2 squares). Hidden props give no light.
- Fixed an older bug: the dd2vtt half of exports wrote colours as RRGGBBAA instead of AARRGGBB. Files saved before this
  still have it there; loading them here is unaffected, and saving again fixes them.
- Tests pass (143). Castle Alarus saves: all 316 lights convert and keep their colour through `.geezscene` and
  `.geezmap`. In Chrome (before the colour work): old-light conversion, Room and undo, a small dd2vtt import, night
  lighting, player page loads.
- Left to check in the browser: top-down view, a joined player, `.geezmap` import from GeezSheets, frame rate with
  large lava areas.

### Done (later: Clear tool)
- **Build Controls > Clear** (`js/vtt/clear.js`): choose Everything, Walls, Floors, Lights, Props or Tokens, then **All**
  (every floor), **Entire floor** (both ask first), **Select area** (drag; walls, floors, roofs and fog are cut at the
  edge) or **Select single** (click). Ctrl+Z undoes. The window opens with neither Select button active.
- Walls include doors and windows; Props include levers, buttons, plates and tripwires; Floors include animation.
- Kept: the imported map picture, map size and floor names. Area and single leave imported ship pictures alone.
- Tests pass (139). In Chrome: single, area and undo in 3D; single and area top-down; Entire floor (Walls) and All.
- Left to check in the browser: several floors, ships, and the Floors, Lights, Props and Tokens choices. Undo may not
  restore a deleted token's place in initiative; an imported wall a few pixels outside a dragged area stays.

### Done (later: Make ship, floors with depth, smoother drops)
- **Build Controls > Make ship:** while on, every floor, wall, door, light and prop drawn, on any floor, is tagged as one
  ship (`map/vehicles/<id>` with `drawn: true`). **Done**, then drag it. Right-click: keep building, lock, unlink back
  into ordinary pieces, or delete.
- **Floors like the walls** (the first painted-texture try looked too flat): wood, stone, slab, cobble, cave, tile,
  marble and iron are low 3D blocks (`js/vtt/floor-blocks.js`); loose ground has pebbles, tufts or drifts. Low quality
  and other floors show painted tiles (`js/vtt/floor-textures.js`). Walls are code-built 3D, not Blockbench.
- **Moving floors** show a soft, lower-resolution copy of their own texture scrolling; bare ground keeps the speckles.
- **Ship drops:** pictures are kept between rebuilds; the large three-floor test ship went from about 1.2 s to 0.18 s.
- A sailing ship is usually about 20x5 squares (galley 26x4, keelboat 12x4).
- Tests pass (136). In Chrome: floor materials, still against moving floors, Low quality, drop timing, and a drawn ship
  on two floors (floors, walls, door, light, prop, token) moving over animated water, plus unlink.

### Done (later: ships and carts that move, floor names)
- **Import > Battlemap** (or **Load > Battlemap**) **> Add as a vehicle:** a `.dd2vtt` goes on its own layer above the
  floor (`map/vehicles`), so the animation under it keeps running. Drag it like a token, a square at a time. Its walls,
  doors and lights are tagged to it, and tokens and props on its picture ride along. Right-click: lock or delete.
- **Several floors:** import the next file one floor up and choose **Add as this floor of …**. All floors move, lock
  and delete as one.
- **Floor names:** the GM types in the floor name on VTT Controls; emptying it restores the usual name.
- Tests pass (131). Checked in Chrome on a throwaway table with generated ships: both views, riders, undo, lock,
  three floors, water, lava and dirt moving under a still ship, floor renaming, and Save Map, Save Scene and
  Load > Scene reloading with no differences (a map file leaves tokens out, by design).

### Done (toward fights on moving carts, ships and flyers)
- **Build > Blank grid:** pick a width and height for a plain slate map with clear grid lines.
- **Build > Animation:** pick **Flows toward** and a speed, then drag over cells. Whatever is underneath moves: water,
  shallow and swamp ripple, lava churns and glows (brighter at night), other floors and bare ground rush by, and map art
  with no floor over it ripples. **Erase** removes it; applying again changes direction. Stored per cell in `map/anims`;
  drawn by the floor shader in `js/vtt/anim.js`.
- Replaced the first version's Water / Lava / Moving ground / Clouds filters: the floor underneath decides now.

### Where it stands
- Not tried: real ship files, a library (GeezSheets) map as a vehicle, saving and reloading a drawn ship or saving with
  initiative running, undo while making a ship, labels on a ship, player movement or fog on a ship or the new floors,
  raised floors, an imported map picture under animation, frame rates on a large map or weak PC.
- Draw water and ground before turning Make ship on, or they join the ship. Animation, fog and picture cuts never join.
  Ships drawn before Make ship existed are not linked: redraw them. One piece cannot yet be released on its own.
- An imported ship picture must be see-through around the hull; its floor files line up by their top-left corner, and
  walls drawn on it after importing stay behind. Upper floors show only faint walls from below.
- Large maps have many 3D floor pieces (a 61x61 gravel map is about 900,000 triangles).
- Moving water has bright foam that still water does not.
- Devices set to reduce motion show the floors still. Animation stays on a cell until erased.
- Saves leave out wall height, explored areas, token poses, handouts and the stealth and pause switches.
- The throwaway table `geez3d-claude-vehicle` (the user tried the floors there) has not been deleted.

### Left
- Save one ship as its own `.geezmap` and import it later (its pieces already share one tag).
- Limit 3D floor pieces on very large maps, if frame rates need it.
- Turning a ship.
- No clouds for flying yet; a "sky" floor could bring them back.

## 2026-11-28

### Done (later: sphinx, a whole creature cut into pieces)
- **Sphinx** preset in `blockcreature.html`, plus pieces that mix with other monsters: **Lion** body and tail,
  **Pharaoh** head, **Lion paws**, **Eagle wings**.
- Method: model the whole creature in `art/sphinx.bbmodel`, one mesh per piece (`part:<name>`, origin = joint,
  `ref:` meshes only for viewing), then
  `node tools/blockbench-parts.cjs art/sphinx.bbmodel js/vtt/sphinxparts-data.js --creature`.
- Tests pass (106 in `js/vtt/test`); body, legs, head and markings combinations all build. Sphinx is 1,518
  triangles. Checked as test renders; live table, frame rates, sliders and import/export not checked.
- **Left:** wings look thin from an exact side view; pharaoh face has two eyes or none; head with eyes is 428
  triangles (dragon head limit was 400).

### Done (later: design files and dragon head)
- **Both creators:** **Export JSON** / **Import JSON** save and reload a design (64 KB limit, Undo works). `README.md`
  shows how another three.js game builds a mini from the file and which files to copy.
- **Dragon head** (`blockcreature.html`): sculpted in Blockbench, stored in `js/vtt/monsterparts-data.js`; the user
  likes it. Largest dragon head combination is 364 triangles. To fit a 400 limit, its eyes are flat, tentacle feelers
  are ribbons and antlers three-sided. Teeth now show only with **fangs** or **maw**.
- Blockbench sources are now in `art/`, the converter in `tools/blockbench-parts.cjs` (add `--monster` for monsters).
- Tests pass (119). Import/export not yet clicked through; frame rates and the live table not checked.
- **Left:** `beast`, `skull` and `bird` heads in the same style, limit about 600 triangles (the monster parts test
  expects exactly 140 triangles, so it changes with them). Other ideas: creator buttons lose keyboard focus; hero
  eyes stay nearly shut with reduced motion; faint Werewolf snout, Dhampir fangs and cheek markings; patchy helm on
  heroic heads; centaur outfits and gait; wings that flap. BlockItem comes after the models.

### Done (fixes after the first session)
- **Dragon minis:** long neck, wedge head with open jaw and slit eyes, frill, one-piece bat wings; new **Tentacles**
  mouth and **Illithid dragon** preset. Checked as test renders.
- **Roll call:** stays open after the last result.
- **Guard routes:** right-click an NPC > **Draw patrol route**, click spots, right-click, Enter or Esc to finish.
- **New tokens** without a player character start hidden.
- **Skill rolls (GeezSheets):** `sheet.html` now sends rolls to the board; both sheet pages warn when a send fails.
- Token sizes checked: Medium to Gargantuan are 1 to 4 squares, as in D&D.

### Done (later: Blockbench and race heads)
- **Heroic heads** (`blockfolk.html`, **Head > Heroic**): sculpted head shapes, ears, horns and tusks for all 12 races,
  male and female, with the cute sparkly-eyed face drawn on top. Dragonborn keeps a modelled snout and teeth.
- **Body > Female:** female head, narrower shoulders and waist, wider hips. Old hero codes stay male with their old head.
- Shapes were modelled in Blockbench and stored in `js/vtt/raceparts-data.js`. The Blockbench-to-data script and the
  `race_heads` project are not in the repo (temporary folder / unsaved tab).
- Tests pass (88). All 24 heads render and build as table minis; not yet clicked through in the creator or on the live
  table. Cheek markings and male/female differences are faint at a distance; the old helm looks patchy on these heads.
- Also in Blockbench, not part of the game: a sailing ship (unsaved) and an illithid dragon exported to
  `Documents\illithid_dragon.glb`. Companion save and pack fixes are recorded in GeezSheets.

### Done (later: torsos and extended races)
- **Torso > Heroic:** a build per race, male and female. Done as ring sizes in `js/vtt/blockfolk.js` (not Blockbench
  meshes), so every outfit follows the body.
- **10 new races:** Fairy, Dhampir, Werewolf, Centaur, Satyr, Minotaur, Firbolg, Lizardfolk, Aarakocra, Harengon, with
  male and female heads. New legs (goat, paws, talons, centaur), rabbit ears, ram and bull horns, wolf, horse, bull and
  bunny tails, and fairy wings. A new race starts with the heroic head and its own legs, tail and wings.
- Tests pass (90). Renders and table minis checked; not yet clicked through in the creator or tried on the live table.
- **Left:** centaur drops long skirts and tabards and its sit/sleep poses are unchecked; Dhampir fangs and the Werewolf
  snout are hard to see; fairy wings do not flap. Click through the creator and place a few new minis on the table.
- Editable Blockbench projects and the Blockbench-to-data script (`blockbench-parts.cjs`, run as
  `node blockbench-parts.cjs race_heads.bbmodel js/vtt/raceparts-data.js`) are in `Documents\Blockbench`, not the repo.

### Done (later: creator fixes)
- **Both creators:** the design survives a reload; **Undo** (Ctrl+Z); save needs a name, asks before replacing and
  reports success or failure; a removed creature can be put back. Shared code is in `js/vtt/creator.js`.
- **Race, class and body** change only what was still at its starting value.
- **Monster size:** applying a monster sets the token to the nearest standard size and the figure keeps the difference.
- **Monster creator:** memory leak fixed (stored shapes after 40 slider steps went from 401 to 19). Spider legs start
  at eight and legs count in pairs.

### Done (later: model fixes)
- Hair, helms, hoods and bandanas on heroic heads are cut from the head's own shape; mohawks and circlets fit.
- Centaurs rest on their belly to sit or sleep. Longer, lighter muzzles for Dragonborn, Lizardfolk and Werewolf.
- Serpent is one continuous body; stripes wrap spiders, beasts and brutes.
- All in code. `race_heads.bbmodel` and `raceparts-data.js` are unchanged; the script still reproduces that file exactly.

### Where it stands
- Tests pass (100). 4,420 option combinations built without errors. Creator pages checked in headless Chrome; fixes
  checked as test renders. None of today's creator or model changes have been tried on the live table.
- A `companion.html` skill roll showed on the live GM board (two tabs on one computer). Why players' rolls did not show
  in the session is unknown; only one reached the database that night.
- Not committed: the changed castle scene and the new battlemap file.

### Left to do
- On the live table: place a hero and a monster mini, check the monster's size, try centaur sit and sleep.
- Next session: each player rolls one skill while the GM watches; note the page address of any that fails.
- Set Zersayth to **Mouth > Tentacles** in the creator and reapply it with **3D mini...**.
- Try on real devices: `sheet.html` rolls, patrol routes on the castle map, hidden NPCs.
- Hidden guards can still spot players. Large and Gargantuan tokens sit half a square off the grid lines.

### Creator plan (models first)
1. Rough model bits: a walking centaur's back legs kick out too far, centaurs drop long skirts and tabards, fairy wings
   do not flap, Dhampir fangs and face markings are faint.
2. NPC roles (commoner, guard, merchant, innkeeper, noble, priest, bandit, cultist), work clothes, child and elder
   bodies, **Roll an NPC**.
3. Monsters: skeleton, zombie, rat, bear, golem and giant presets; new bodies and held weapons; bite, slam, tail and
   breath attacks.
4. Table: send a mini from a creator, players set their own, edit a token's mini, lie down at 0 HP, backup and restore,
   thumbnails, duplicate.
5. Upkeep: keyboard focus is lost after each choice; glTF as a download; share page styling; move
   `blockbench-parts.cjs` and the `.bbmodel` (in `Documents\Blockbench`) into the repo.
6. **BlockItem creator:** the user models base items, the creator adds effects; code only, no GLBs. GeezSuite hookup later.

## 2026-11-27

### Done
- **Doors:** a drag makes one long door; iron draws as iron; every door type and door material has its own 3D look.
  Bars are now a swinging gate (only the portcullis lifts).
- **Token minis (optional):** Blockfolk heroes from `blockfolk.html`, set per token by the GM. Pictures stay the default.
- **Animations:** walk while moving, attack on a hit, flinch on HP loss.
- **Attack effects:** slash for weapons, flash for spells and cantrips, small camera shake.
- **Emotes:** speech bubbles on any token; poses for minis, including sit and sleep until the token moves.
- **Creator:** body sliders; head, torso, arm and leg types; ears, horns, tail; more armour, weapons, hats and
  accessories; any skin, hair and eye colour.
- **Squishy:** a floating, glowing six-eyed octopus mini, picked from **3D mini…**.
- **Monster creator:** new `blockcreature.html` with seven body shapes, legs, arms, heads, eyes, wings, tails, markings
  and presets (Squishy included). Saved monsters appear in **3D mini…** like heroes.
- **Token menu:** type or step HP, and set token size.
- Castle scene saved in `scene/` as "Battle at Castle Alaris": more props, and minis on 7 tokens.
- **Stealth:** GM can right-click a character and pick **Neutral to guards**; no guard sees or hears them until switched
  back. Tests pass (83); not yet tried in a live browser.
- **Minigame:** new `minigame.html` (GM adds `?gm=jonny`, a link and not a password). GM brings table tokens in as
  hostiles or Fighter/Ranger/Cleric/Bard heroes; players pick one, move with arrows, type words to attack and use a
  Space-bar skill gauge. Synced under `geez3d/minigame`; the GM page runs the hostiles, so keep it open. A five-screen
  headless test passed; real keyboards, separate computers, reset and late joining are untried.
- **Minigame, later changes:** each enemy has its own word overhead; a d20 per hero at Start sets word length and gauge
  timing; waves spawn as pixel guards, pixel zombies or any `token/` picture chosen by the GM.
- **Sneak and escape:** new `minigame2.html` (own table, `geez3d/minigame2`). GM sets map size, drags rectangular rooms,
  puts doors into walls, wires levers to doors, marks exits, places heroes, guards (two-click patrol with a vision cone)
  and zombies (follow the closest sound). Everyone must escape. Both pages share `js/minigame*.js` and `js/minigame.css`.
- **Caught (`minigame2.html`):** a guard or zombie that reaches a hero holds them instead of doing damage. The player
  presses Space for one Stealth check (d20 + sheet modifier, GM can type over it) against the GM's DC (default 12);
  rolls itself after 8 seconds. Pass: that enemy ignores them for 3 seconds. Fail: back to their start. A fighter holding
  the line cannot be caught. The headless test covers both results but does not check the position after a fail.
- Headless tests passed for both pages. Left: try hand drawing, real keyboards, separate computers and several players on
  `minigame2.html`. There is no quiet-walk key.

### Where it stands
- Everything is on `main`, the only branch, and live on the GitHub Pages site. Every push updates the live table.
- Tests pass. Doors, minis, animations and effects were checked in a test copy with the database stubbed out.

### Left to do
- Try in the live app: dragging and moving long doors, the **Emote** menu, a GM attack, a companion attack roll (the GM
  page must be open), an HP drop, the HP boxes, **Size** and the octopus.
- Try a saved monster on a token. Monster looks were checked as test renders; their animations only for errors.
- Doors in the top-down view and glTF export from the creator are untested.
- Player spells cast without any roll show no effect.
- Older open items are in `TODO.md`.
