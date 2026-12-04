# To-do: closing the gaps

Gaps checked against this code on 2026-11-26. Tick an item when it works and has been tried at the table.

## Next: drag a PNG onto the table (ship battles)
- [ ] **Drop a PNG** from the desktop or a web page onto the map; it lands where dropped.
- [ ] **Drag it** and it snaps to the grid.
- [ ] **Resize by dragging a corner**, keeping its shape.
- [ ] **Behaves like a vehicle:** tokens on it ride along (also after a resize); turn and lock on right-click.
- [ ] **Players see it move** on their own screens.

## Missing from GeezVTT
- [ ] **Chest contents:** GM adds SRD or custom items and coins; players right-click > Interact and take them into the bag
      they see in `companion.html`.
- [ ] **Loot generator** for chests (four tiers).
- [ ] **Other containers:** crates, barrels, wardrobes and the like.
- [ ] **Rename and remove floors.**
- [x] **Prop effects:** glow, fire, fairy particles (props only).
- [ ] **Combat movement:** movement range on your turn, action and bonus action, end turn.
- [ ] **Deck of Chance push and Card Creator** from the table (check first whether the GM companion covers these).

## Traps and connections
- [ ] **Traps do something when activated:** a catapult only shows a "fires!" notice.
- [ ] **Projectile and explosive traps** (dispensers).
- [ ] **Catapult, rolling stone and spawn in the Props window** (today only in the Traps window).
- [ ] **Reset re-hides revealed traps.**
- [ ] **Hidden doors look hidden to the GM** (hidden props and walls already show faded).

## Built, but no button
- [ ] Pause player actions
- [ ] Handouts
- [ ] Images on the map
- [ ] Roofs
- [ ] Floor height (elevation)
- [ ] Map labels
- [ ] Dungeon generator
- [ ] `.dd2vtt` export

## Try at the table
- [ ] Loot: give one roll to a character and check it shows in `companion.html`.
- [x] A real `companion.html` roll shows on `gm.html` and `index.html`.
- [x] Roll call reaches a companion and the result comes back, initiative included.
- [ ] Pack items in the companion: use, send, remove (on GeezSheets branch `companion-pack-items`, **not live** until merged).
- [ ] Players cannot use a lever through a wall.
- [ ] Button prop, and connecting in top-down view.
- [ ] Download a `.geezmap` and a `.geezscene`, then Import each.
- [x] First person on a real map: walk, look up, leave, and check the view centres on the token.
- [ ] Dragging props and levers in top-down view.
- [ ] Speed on a weak PC with many props and shadows on.

## Decide
- [ ] Must a player also stand next to a lever or button, or is a clear line enough?
- [ ] Hide **View stat block** from players? They can read monster stats today.
- [ ] Should every lever pull fire a trap? Today the first fires and the second re-arms.
- [ ] Should only player tokens reveal hidden traps? Today monsters do too.

## Left out on purpose
Removed at your request, so not gaps: journal, audio, View menu, Build Tools window (erase, brush, bucket), explore and
reset-explored, reference, orbit, marks, and the flat 2D map.
