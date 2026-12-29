# The horde
Kody, 04:06: "I want this as cool as the force unleashed or shadow of war or John wick, like wading in to slaughter". Play it with `?level=slaughter`.

- **Rules**: `src/sim/horde/horde.ts`. All numbers are in `HORDE`. Every one of them is an ordinary entry in `sim.enemies` with `common: true`, so every blow, throw and wrath works on it.
  - They press shoulder to shoulder, go round whoever stands before them, and keep out of the wedge behind the camera.
  - Every few seconds the thickest side surges (`surge`). Those at the back leap over the front rank (`pounce`) and strike as they land.
  - Each has a heart. Deaths near it, finishers and wraths frighten it; when fear is greater than heart it runs (`rout`), never more than 40 % at once. An elite close by steadies them.
  - A body that flies fast enough knocks down up to four others (`bowl`).
  - One killed by far more than a body can take bursts (`rend`): a strong blow late in a streak, a wrath, or stone at speed. What flies out of him strikes those within a metre and a half, and they may burst in their turn a moment later, up to four deep. `blast(p, f, r)` is the same thing for whoever stages a burst himself: `f` sends it one way only.
  - The place kills (`spit`). A living man who is flung on to a stake hangs on it, two on a barricade, until something breaks it; flung into a lit brazier he takes the fire with him over those behind. Whoever dies burning (`alight`) burns on for some seconds where he lies, then goes black. Within 2.8 m he is drawn to either, if he flies nearly that way. All numbers are in `HORDE.burst` and `HORDE.spit`.
- **A level with a horde**: put many `dormant` foes in one group and name it in `horde: { group, start, most, grow, mouths, beats }`. `start` stand there when it opens; as they die the rest come over the `mouths` (walls, pits); `beats` call other groups after so many deaths. The dead stay dead when he falls.
- **Inside a level of the story** (first done at the gate of Dis, `src/levels/styx.ts`):
  - `after`: the trigger or scene that lets them loose. Before it a level's own foes fight as they always did. Give each of the many `rank: 'common'`.
  - `until`: the trigger after which they are gone. A scene should start on it, to cover it.
  - `endless`: nobody is counted out. After five seconds a body lies on, and another takes its name (`Horde.raise`), so 150 names give a fight with no bottom.
  - `beats[].after`: a great one waits until those before him are dead, however fast the crowd dies. Triggers can ask for `slain: n`.
  - `host`: they stand and wait for the one sent from Heaven, fight nobody, and go over the edges into the water as he comes. `sent.after` starts his walk; its id counts as fired once he is there.
  - `within.c` is the middle of the place. The mouths want ground to land on: `tests/dis-gate.test.ts` checks it.
  - **To give another level one**, in this order:
    1. Ground: one flat place at least 36 by 34 m, clear in the middle, with a wall or a drop round it. `within` is that place. A spot to look on from, with no foe's post inside 14 m of it, or the fight never ends for whoever waits there.
    2. Entrances: three to five `mouths` on two sides or more, each landing on ground: over a wall, out of water, up from a drop. Put the many in one group, `dormant` and `common`: 150 names for 54 at once.
    3. Fire, water or loose stone in reach, so that he and the `turners` have something to take up, and `things` to break. Then a few barricades that he can be thrown into.
    4. How it starts: the trigger or scene in `after`, and a saved checkpoint on each step (`slain`), about 30, 160 and 340. Heal on one of them only.
    5. How it swells: `beats` of giants, one, then two, then two more, then scourgers last. They take the next blow before the common ones (`rhythm.great` in `tuning.ts`), and they are what presses a weak player: more bodies do not.
    6. How it ends: `slain` and `cleared` together, so that the last great ones must fall, on a scene that starts `until`. Give eight seconds before anything hunts him again.
    7. The picture: add `fiend` and `fiend-far` to the level in `CAST` (`src/render/assets/index.ts`). At the gate of Dis the fight draws up to 1.1M triangles and 200 calls, so the place itself must leave about 0.8M and 100 calls free.
    8. Prove it: 20 seeds each of novice and expert must finish; read the novice's deaths and wounds in the fight, not only the finish. Then film it and look.
  - **On the bank of the blood** (`src/levels/violence.ts`), the second one, built to feel unlike the square at Dis:
    - `climb`: even the first come in at the mouths, and so do the great ones of the `beats`.
    - `water`: a height. Whoever is thrown below it is drowned, a giant too. Two sides of a place can then be a weapon.
    - `Strikes` with `all` hit the many as well as him; with `hunts` they are aimed at one of the many. `what: 'shaft'` draws them as arrows. Such a kill is not his: no streak, no grace.
    - `ebb`: from that trigger nobody more comes, and whoever is left runs to a mouth and out by it. Something in the level ends the fight (Chiron lifts his hand), not a count.
  - The third is the kitchens' yard in Gluttony. `foes` on a hazard makes it burn them too; `foes` on a mire is what it leaves of their pace, and where such a jet blows over it they are held by the feet. A great one called by `beats` is brought back if it is thrown out of `within`, and does not go back to sleep.
  - If the crowd is `endless`, the route points by which he leaves it need `past: true`, or the bot fights on for ever. Name `fiend` and `fiend-far` for the level in `CAST` (`src/render/assets/index.ts`), or every one of them is drawn by itself.
  - Film it: `node tools/horde/film.mjs --level styx --from "s.fired.has('siege1')" --at 2,20`.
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
- **What it does to the place**: `src/render/fight/touch.ts` is given where the drawn steel is, where the bodies struck (`Legion.knocks`), how far they slid (`Legion.drags`) and where feet come down, and marks what is really there. A place says what lies on its floor with `field.lie` (ash and water, 0 to 1); the floor's shader reads `surfaceAt` (ash left, and broken stone as a number below nought where frost is above it) and `liquidAt`. So far only the court of Dis does (`arena`, `proving`, `slaughter`). Where a level has a sheet with `userData.bed` (Gluttony's filth, with `userData.mire`; the snow of `elements`) that is said for it: bodies and great blows dig pits there and throw up clots or snow, and break no stone. `node src/render/fight/touched.mjs --at 4,9 --eye "0,4.5,4>0,0,-1"` photographs it.
