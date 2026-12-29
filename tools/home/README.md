# The home screen
State 2026-12-29: paused by Kody ("One fight first") before it was finished. It builds and shows; it has not been merged.

- `src/ui/home/`: the page (`home.ts`), the film behind it (`reel.ts`), sparks, and the trailer's player (`trailer.ts`). `src/render/vista.ts` is the live view of the player's own Dante. `wordmark()` in `src/ui/ornament.ts` is the lettering.
- Flow: `menus.splash()` puts the name up at once, the level is built behind the film, `home.arrived()` lets the player in with any key. While the film hides the game the game is not drawn.
- `node tools/home/reel.mjs /mnt/project-files` cuts the reel from the takes named in `reel.json`. The takes are first ones, several with the old Dante: change them when better ones exist.
- `node tools/home/film.mjs --level dis --at 2 --stills 2,8,20,29` photographs it; without `--stills` it films it.
- The trailer plays from `public/assets/home/trailer.mp4` (with `trailer.vtt`, `trailer.webp`), from its own line and after 45 s untouched. Without the file the line is not there.

## Not done
- The film of it for Kody, with the music (`audio.theme`, the Gate's score) under it.
- `node tools/journey.mjs`: its `open()` must press a key once `.home.ready` is there. Not changed, so it fails now.
- Nobody has tried it in the real page: loading, first sound, gamepad, Continue into play (`Game.enter`), phone sizes.
- One design for saves, pause, settings, specials, armour, map and book, over the live picture, with tabs. Several journeys at once, each kept as a copy of the present storage keys, so that nothing inside a save is renamed.
