# Inferno
Third-person action-adventure through Dante's Hell, in the browser. TypeScript, three.js 0.188 (`three/webgpu`, TSL), Vite. Read `docs/PLAN.md` for the design and `docs/LEVELS.md` for the level briefs, and `docs/BUILD.md` for how parallel threads branch, own files and merge (`docs/PRACTICE.md` is how the game should feel in the hand; `docs/MOTION.md` holds the gait figures, joint limits and checks for every clip of a man; `docs/WAVE2.md` is the second pass; `docs/SWARM.md` covers agents sharing one folder).

## Commands
- `npm run check`: types and tests. Must pass before any commit.
- `npm run typecheck`: tsrs, about a second. Run it after every edit.
- `npm run test:changed`: tests that reach uncommitted edits, leaving out files timed at 20 s or more in `tests/share.ts`. `npm run test:fast`: every file but those.
- `node tools/bot.ts <level|all> [seeds]`: the bot plays it. This is how you prove a level can be finished.
- `node tools/shot.mjs <level> --at 0,3 --port 53xx --out shots/<you>`: bot-plays to those route points and photographs them. `--scene id:shot` photographs a cutscene. Open the images and look at them.
- `node tools/resume.ts <level|all>`: goes on from every save of a level, as after closing the page. State a guardian or a system must keep past a checkpoint goes in `src/sim/keep.ts`.
- `node tools/lab/run.ts <level>`: five kinds of player find where a level breaks. See `tools/lab/README.md`.

## Architecture
- `src/sim/` is the game. Pure, deterministic, fixed 1/60 s ticks. No three.js, DOM, `Date` or `Math.random`. All feel numbers are in `tuning.ts`.
- `src/render`, `src/audio`, `src/ui` read sim state and events and never change gameplay.
- `src/levels/<id>.ts` geometry, enemies, triggers and `route` (the critical path the bot must finish). `src/story/<id>.ts` cutscenes. `src/render/props/<id>.ts` set dressing.
- `src/game.ts` is the only file that joins systems.

## Rules
- The bar is a shipped AAA action game, in picture and above all in combat. Look at stills and motion and compare; a passing bot proves only that a level can be finished.
- Downloaded models, motion clips, textures, fonts and sounds are welcome if their licence lets us publish the file in this public repository (CC0, CC-BY). List each in `public/assets/CREDITS.json`. See `docs/WAVE2.md`.
- Dante's words come from `content/poem/longfellow.json` with a `ref`; a test checks them verbatim. A line spoken in a scene also needs `plain`: our own plain English of the same verses, which is what the screen shows while the Italian is spoken (Kody's choice; copy no translator). Longfellow stays in the book. Anything we write is marked `ours`. Never put invented words in the mouth of the podcast; cite its page.
- Dante and Virgil show their faces (Kody chose both). A face is judged beside a real photograph, on a rented card, before Kody sees it (`src/render/face/README.md`). For everyone else no human faces in close-up: hoods, masks, silhouettes, backs, hands, stone.
- Metres, seconds, Y up, yaw 0 faces -Z. Sprint 7.6 m/s; a sprint leap crosses about 6.5 m flat; walls over 2.6 m need `climb: true`.
- Budget per view, shadows counted: 450 draw calls, 4M triangles (a judgement from timings of 30 December 2026 in `tools/gpu/README.md`, to be corrected once Kody's Mac has been timed). Detail is cheap, separate objects are dear: put triangles into a thing, but merge static geometry, instance repeats, share materials.
- Never weaken a test, threshold or bot to get a pass. Fix the game.
