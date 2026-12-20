# Plan

## GM command line (not started)

Extend the GM command console (`js/vtt/cmd.js`, `cmdparse.js`; also `window.vtt.run("...")`) so the table can be run by text.

- Already there: `roll` (call roll), `init start|next|end`, `move`, `hp`, `open|close|toggle`.
- To add:
  - `weather clear|rain|snow [#color]`: writes `atmosphere` (time, weather and color are all kept).
  - `spawn <n> <name> [hp] [at col,row]`: places tokens with `patch`, spacing them with `cellsAround`;
    `thrall` uses `randomHero("thrall")` as `placeThralls` in `tools.js` does.
  - `look classic|brick`: `put("look", ...)`; the table reloads itself.
  - `delete <who>`: `put("tokens/<id>", null)` for each match, and `removeFromInitiative` if they are in it.
- Why: on 2026-12-15 57 thralls were cleared by importing `state.js` and `store.js` in the browser console. That should be a command.
- Questions: placement when no `at` is given (near the first PC?); whether a terminal version is wanted, which would
  need a way to reach the open GM tab or the Firebase database.

## gm-dashboard.html (later)

A GM dashboard page; the command line above is a likely part of it.

- Why: the ⌨ Command button never shows. `addBarButton` only places buttons that have an `ICONS` entry in VTT Controls, and
  `cmd` has none, so it sits in the hidden `barStore()`. Only the `/` key opens the console today (against the no-hotkeys rule).
  The dashboard replaces fixing that.
