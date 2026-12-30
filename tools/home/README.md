# The home screen
The way in, the pages of the menus, and the journeys.

- `src/ui/home/`: the page (`home.ts`), the film behind it (`reel.ts`), sparks, and the trailer's player (`trailer.ts`). `src/render/vista.ts` is the live view of the player's own Dante. `wordmark()` in `src/ui/ornament.ts` is the lettering.
- Flow: `menus.splash()` puts the name up at once, the level is built behind the film, `home.arrived()` lets the player in with any key. While the film hides the game the game is not drawn.
- `node tools/home/reel.mjs /mnt/project-files` cuts the reel from the takes named in `reel.json`. Every take shows the new Dante. Pick shots whose subject stands right of the middle, for the title and the list are on the left, and keep the file near 16 MB: the preview has little room.
- `node tools/home/film.mjs --level dis --at 2 --stills 2,8,20,29` photographs it; without `--stills` it films it.
- `node tools/home/pages.mjs [--w 390 --h 844] [--only saves,sets:hound]` photographs the pages of the menus. `node tools/home/journeys.mjs <folder of a build>` tries the real page by keys and gamepad: an old save, a second journey, a file, erasing. `node tools/home/reload.mjs` times the change from one journey to another. Both also run on a rented card (`tools/card/run.sh`, about 3 cents); drawn in software that change takes minutes and can outlast the test, on a T4 card it takes 20 s.
- `src/ui/pages.css` is the one design of all the pages. Tabs: `TABS` in `src/ui/menus.ts`; Q and E or the shoulder buttons turn them.
- `src/journeys/journeys.ts` keeps up to nine journeys. The one being played stays under the browser keys the game has always used; the others are whole copies beside it. A new thing the game keeps for a journey goes into `LIVE` there, or it is shared by all of them.
- Armour that is built in 3D goes into `MADE` in `src/ui/book.ts`: it is then shown on Dante himself and no longer as its drawing.
- The trailer plays from `public/assets/home/trailer.mp4` (with `trailer.vtt`, `trailer.webp`), from its own line and after 45 s untouched. Without the file, when the page is built, the line is not there.
