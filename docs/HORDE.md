# The horde
Kody, 04:06: "I want this as cool as the force unleashed or shadow of war or John wick, like wading in to slaughter". Play it with `?level=slaughter`.

- **Rules**: `src/sim/horde/horde.ts`. All numbers are in `HORDE`. Every one of them is an ordinary entry in `sim.enemies` with `common: true`, so every blow, throw and wrath works on it.
  - They press shoulder to shoulder, go round whoever stands before them, and keep out of the wedge behind the camera.
  - Every few seconds the thickest side surges (`surge`). Those at the back leap over the front rank (`pounce`) and strike as they land.
  - Each has a heart. Deaths near it, finishers and wraths frighten it; when fear is greater than heart it runs (`rout`), never more than 40 % at once. An elite close by steadies them.
  - A body that flies fast enough knocks down up to four others (`bowl`).
- **A level with a horde**: put many `dormant` foes in one group and name it in `horde: { group, start, most, grow, mouths, beats }`. `start` stand there when it opens; as they die the rest come over the `mouths` (walls, pits); `beats` call other groups after so many deaths. The dead stay dead when he falls.
- **Picture**: `src/render/horde/`. `film.ts` bakes every recorded motion into one texture, 30 moments a second. `host.ts` draws many bodies in one call from it, blends two motions, hides lost limbs, and shows blood, fire and ice. `legion.ts` decides what each is doing, through the same `FoeReader` as any foe. The nearest 15 are the full sculpture; the shadows are always the plain one's.
- **The dead**: `wreck.ts` (Rapier) from the exact pose they died in; the sim reads nothing of it. A severed limb is a second instance of the same body with everything else hidden.
- **Watch it**: `node tools/horde/film.mjs --at 4,8 --strip 6 --every 0.1`.
- **What stands about**: `horde.things` in the level: barrels, racks, carts, cages, urns, slabs, stakes, barricades. Dante, giants, wraths and flying bodies break them; `STOUT` says how fast a body must fly. `scenery.ts` draws each as the pieces it will break into.
- **Nobody is lost**: `horde.within` is the court. Whoever is outside it for two seconds comes in again at a mouth.
- **The elements in their hands**: `src/sim/arsenal/turners.ts`, for a level with `turners`. One of the many draws from a fire, a pool or loose stone, holds it overhead and throws. Strike him down with full hands and it bursts among his own.
- **Keeping it fast** (goal: 16.7 ms a frame on the Apple chip with 60 awake; put the label `card slaughter` on a pull request to time it):
  - The dead fall on a thread of their own: `afar.ts` keeps where each part was when the worker (`worker.ts`, holding a `Wreck`) last wrote, a frame ago, and `limp.ts` is what both ends share. Where a worker is refused, the game does it itself. Tools that step many frames at once open the game with `?here`, which does the same; `load(level, true)` in `tools/lab/page.mjs` leaves it out.
  - With more than eight bodies falling, `wreck.ts` works them out thirty times a second and draws the moments between; with five or fewer, sixty. `Wreck.warm` kills a dozen unseen while the level loads, because the first body costs far more than the rest. Rubble at rest leaves the physics until something touches it. `node tools/horde/bench.ts 24` measures a tick (`--cold` leaves the warming out).
  - `tools/horde/thin.mjs` writes shorter lists of triangles over the same corners: near, far, fallen, shadow, fallen further off, and the cleaver and the sword in hand and dropped. Run it again when `fiend.glb`, `fiend-far.glb`, `cleaver.glb`, `corpse-sword.glb` or `arena.glb` changes.
  - The fallen are drawn finely within 7.5 m of the lens or 3.5 m of Dante, coarsely beyond. At rest, those behind the lens and those under three others are not drawn, and after four seconds only the near ones throw a shadow. `node tools/horde/count.mjs 20,35` counts what fills a view, mesh by mesh.
  - All noise comes from one small volume, `grain.ts`. Do not work noise out in a shader here.
  - Far, fallen, blood and broken things are lit by the sun and the two great fires alone (`few` in `legion.ts`). Only the few bodies between the eye and Dante can be seen through (`veil`): a mask costs a card its early depth test.
  - What only throws shadows is on the layer `UNSEEN`, so the eye never draws it.
