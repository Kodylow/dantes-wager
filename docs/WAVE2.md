# Second pass: a leap in quality, and deeper levels

Kody played the first preview and said: *"this looks like RuneScape not AAA. We can do so much better especially the combat. Be deeply ambitious. Do more and better research for tooling you can leverage."* That comes first. A bot passing says a level can be finished. It says nothing about how it looks or feels, so it is never offered as proof of either.

## What changed
- **Real assets are allowed.** The old rule "everything is made with code" is gone. Use sculpted and scanned models, motion capture, textures and recorded sound where the licence lets us **publish the file itself in this public repository**: CC0, CC-BY and the like. That rules out sources whose files may only be shipped inside a product and not handed on (Mixamo and Megascans among them). Every file has a line in `public/assets/CREDITS.json`: source page, author, licence, what was changed.
- **The proof is one fight in one place**: the `arena` level, a ruined court inside the walls of Dis. Nothing rolls out to twelve levels until that scene is good next to a shipped game, judged by looking at stills and motion side by side.

## Who owns what
| Thread | Files | Work |
| --- | --- | --- |
| Tools | `tools/assets/**`, `public/assets/**` apart from places, `src/render/assets/**`, `docs/research/` | Research, source to game-ready file, loader, licences, the hero and one foe as skinned models with real clips |
| Hero and foes | `src/render/characters.ts`, `src/render/body/**`, `src/render/fight/**`, combat in `src/sim/sim.ts` and `tuning.ts`, `tools/combat.ts` | How a fight plays and reads: hits, weight, animation choice and blending, enemy minds |
| World and light | `src/levels/arena.ts`, `src/render/arena/**`, `src/render/{materials,stage,moving,post,fx,sky,forms}.ts` and folders, `public/assets/places/**` | The place, its materials, light and air |
| Elements | `src/render/elements/**`, the `elements` showcase level, its part of `src/render/fx.ts` as agreed with World and light | Fire, snow, water, air, earth, heat and cold that behave and that the player disturbs. Kody: *"unbelievably impressive things with fire and snow and cold and heat"* |
| Powers | `src/sim/arsenal/**` (what weapons, powers, statuses, demons and angels are, as data), `docs/POWERS.md` | Dante's powers and weapons, enemy powers, angels and demons, all drawn from the poem and its Christian frame. Combat runs them in `src/sim/combat/**`; Elements draws and simulates them |
| Cinematics | `src/render/cine/**`, `src/render/camera.ts` | The fight camera, and scenes with the new figures |
| Sound | `src/audio/**` | Blows, cloth, armour and voices that land with the picture |
| Integration | everything else in `src/`, `docs/`, `package.json` | Loading, joining, merging, roll-out |

**One interface for blows.** Weapons, powers and elements meet in `src/sim/combat/`: a blow carries `{ damage, element?, status?, push, source }`, and a status is a named, timed state on a body with fixed ticks. Powers defines them as data, Combat applies them, Elements shows them. If the three disagree, Combat's file wins until Integration settles it.

Combat in `src/sim` stays deterministic and in fixed ticks. Animation may never decide a hit; the tuning table does, and the clips are fitted to it.

## For the level threads until the roll-out
Plan one moment in your level where an element is the star, and say what it must do in `NEEDS`: fire that spreads and is outrun, snow that keeps your tracks and buries, water that carries, wind you can see, breath and frost, heat that bends the view.

Work on what will survive: **layout, routes, encounters, pacing, set pieces, scenes, the use of height and space**. Hold off on detailed props, materials, and balancing fights by number. Name what each place needs in one list at the top of the level's file, `NEEDS: broken arch 6 m, iron gate, 3 kinds of tomb`, so that the roll-out can bring it.

## The bar for a level
- First, a person stops and looks. Compare your three best stills with a shipped game of this kind, and say in the PR what is worse.
- **Expert bot time without scenes: 8 minutes or more** (`lust` 6, `limbo` and `dis` 7, `malebolge` 12). This is a floor for a level with enough in it, never a goal by itself. A longer walk, a repeated fight or a wait does not count.
- **A new idea at least every 90 seconds**: a new use of the rule, a new way to move, a place that changes, a choice, a person from the canto. `node tools/lab/pace.ts <level>` shows the longest stretch without one (from PR 28).
- **The rule grows in four steps**: shown safely, used, combined with another verb, then turned on its head. Say in the PR where each step is.
- **At least two roads** through one large space: a fast high one and a slow low one, each with something the other lacks.
- **Two secrets**, one of them hard. Each leads to a soul from the canto.
- **A place that is not a corridor**: one open space the player reads and solves in their own order.
- **Fights that differ**: never the same group on the same flat ground twice. Use height, wind, mire, movers, archers, the edge.
- Everything the first bar asked still holds, and so does the budget. All twelve levels ship in one page, so share geometry and materials.

## How
1. Merge the integration branch, look at your level's pictures in the new light, play it with the bot, and read the pacing report.
2. Write the new beats as five to ten lines at the top of the PR before building them. Grey boxes first, proved by the bot, then dressing.
3. Have it broken by a critic who built none of it.
4. One PR for each large beat. Do not hold a finished one for the next.

## Priorities for each level
- **wood**: make the three beasts three different games: stealth and balance with the leopard, a duel of nerve in the open with the lion, the flight from the wolf. Show the wolf ahead of the player at least once. An open glade of giant trees to climb in any order.
- **gate**: riding the crowd's current is the best idea here: make a whole region of it, with branches and eddies. The barge should truly cross and change on the way (rocks, a boarding, the lantern going out). An open shore of the waiting dead.
- **limbo**: seven gates, seven different ways of moving: check that no two feel alike. The green meadow (4.111) as an open place where the great shades can be found in any order. After the summit, let the way back show how small the light is.
- **lust**: flying on the wind as a true verb: chain gusts, turn in the air, choose streams. A second storm region ridden from inside. Minos as a presence that notices.
- **gluttony**: healing that makes you heavier should decide something large, not only slow you. A drowned banquet hall as the open place. A second mood of colour, since it is one grey-green throughout. Ease the first shadow and the two carvers by layout and warning.
- **avarice**: the bowl as a machine the player learns to read, then to use: send weights into walls and into each other. Gold carried by choice, with a reason to carry it. Fortune's wheel (7.61–96) as a place to climb, not only a speech.
- **styx**: the most fighting in the game, so the most varied: wrecks that list and sink, a duel on a mast, a fight half under water. Let the boat change course. Keep the siege unwinnable.
- **heresy**: the lids' rhythm as music: a long rooftop run in time with them, first alone, then hunted. Farinata's field as an open place. Something the player does with the heretics' far sight (10.97–108): they see what is far and not what is near.
- **violence**: three lands, so three short games of near equal weight. The wood stays without combat or spectacle. The sand needs its own idea for sheltering and moving on. Geryon should last long enough to be learned.
- **malebolge**: ten ditches, ten looks, ten ideas. List them in the PR and be honest about which two are weakest; rebuild those. Lies that grow cleverer as the player learns to sense them.
- **cocytus**: walking among the giants, one of them climbed. The cold taking verbs one by one needs a puzzle solved without each. Ptolomea and its false promise as play, not only a scene. Antenora's two brutes are never met: give them a place on the road.
- **dis**: one new idea between the hip and the stars, about up and down: gravity that is still settling, or finding the way in the dark by the sound of the little stream (34.129–132). A quieter, longer approach across the ice, with the wind as the only clock.

## The picture pass (every level, now)
The mark is `?level=arena`. Method: `docs/PLACES.md`. Each level thread builds its own still stone, wood or ice from its own boxes: `tools/places/<id>.py`, `public/assets/places/<id>/` with a `credit.json`, loaded from `src/render/props/<id>/`. Do not touch `materials.ts` or `stage.ts`. A prop holds the level back with a promise in `userData.ready`.

1. Pick the three widest views on the route, and photograph them before you start. They are what you are judged by, at 1280 wide, beside the court.
2. Do one of the three to the end before you touch the others.
3. At most 12 MB for the level and 300 draw calls, 1.2M triangles a view. Load scans the court or the shared skins already have; never copy one.
4. One cold light, one warm. Baked bounce. Contact between things and floor. Nothing flat for more than 5 m, nothing faceted, nothing that repeats where the eye rests.
5. The sim's boxes do not move. What is drawn as solid is solid, and what can be climbed must still read as climbable at a glance.
6. An outside critic compares the picture with the court and with a shipped game, not with how it looked before.

## Wading in to slaughter (Kody, 04:06 UTC)
> "I want this as cool as the force unleashed or shadow of war or John wick, like wading in to slaughter"

This comes before everything else, and its pull requests are merged first. Where this table and the one above differ, this one is right.

| Thread | Owns |
| --- | --- |
| Combat | `src/sim/combat/{fight,moves,grasp}.ts`, `src/render/fight/**` except `execution.ts`, `src/render/body/**` except `finishcuts.ts`, `camera.ts` in play. What Dante does and what a blow does: flow, quick kills, streak, shield, throws, severing, blood, hit stop. |
| Horde (now the Powers thread) | `src/sim/horde/**`, `src/render/horde/**`, the slaughter level. Steering, places round Dante, surging and breaking; drawing crowds; dead bodies as physics; scenery that breaks. |
| Finishers (now the Combat thread) | `src/sim/combat/executions.ts`, `src/render/body/finishcuts.ts`, `src/render/fight/execution.ts`. The long staged kills on an elite, a brute, a guardian or the last of a crowd. |
| Powers | `src/sim/arsenal/**`, `src/render/arsenal/**`. When a great power comes and what it does to whom. |
| Rivals (Nemesis thread) | `src/sim/rivals/**`, `src/render/rivals/**`, `src/ui/rivals.ts`, `docs/RIVALS.md`. One-line calls in the fight's `slay`, `land` and `movesOf`, agreed with Combat. A rival changes only by what Dante did to him, never by what happened to another foe; nobody adds a rule that breaks this. |
| Elements | `src/sim/elements/**`, `src/render/elements/**`. How a wave, a wall of fire, a whirlwind, torn earth or a freezing front moves and looks. |
| Tools | Bodies, motion and cheap crowd bodies in `public/assets/**`, `src/render/assets/**`. |

- **One kind of body.** Every foe that can be hurt is an entry in `sim.enemies` and is thrown by the same fields. What is only drawn, beyond the reach of any blow, never becomes an entry by surprise.
- **Rules in the sim, wreckage in the picture.** Whoever is alive, hit, thrown into or crushed is decided in `src/sim`, the same each time. Limbs, cloth, rubble and dead bodies may tumble freely in the picture, and nothing in the sim reads them.
- `sim.ts`, `tuning.ts` and `types.ts` are shared: add your own small block or file and call it from one line.
- Push small and often. The four branches meet in the integration branch, not in each other.
- A budget for a slaughter view: 60 awake near him, 300 draw calls, 1.8M triangles, and 60 frames a second on the Apple chip that `graphics card` runs on. Levels keep their 1.2M.
- Levels do not add massed fights before the arena is judged good.
