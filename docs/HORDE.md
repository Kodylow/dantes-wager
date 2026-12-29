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
