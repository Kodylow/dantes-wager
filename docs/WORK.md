# Who builds what

`docs/SWARM.md` has the rules every agent follows. This page has the order of work and the ownership map. **One owner per file at a time.** If a file is not on your line, ask for the change in your report.

## The order
| Wave | Agents | Work | Ends when |
|---|---|---|---|
| **1. Systems** | 11 jobs | Mechanics, then combat; bodies, matter, forms, weather, image, camera, sound, music, interface | Pushed to `main`, `npm run check` passes, the gym can be played |
| **2. All circles** | About four per level, 48 in all | All twelve levels at once, in the groups below | Each level passes the checks in "Done for any level" |
| **3. Whole game** | 6 | Continuity, pacing, speed, bugs | A stranger plays from the wood to the stars |

Kody chose on 29 December to build all twelve levels at once, then asked for more agents and more ambition. The levels are built in this project, each in its own thread. `docs/BUILD.md` has the branches, ownership and limits; `docs/LEVELS.md` has the briefs.

Wave 1 is being finished by the earlier session, which pushes it to `main` and stops.

## Wave 2: the circles
Each level has three files that nobody else touches: `src/levels/<id>.ts`, `src/story/<id>.ts`, `src/render/props/<id>.ts`. That is why this wave can be wide. Each level gets a builder, then a scene-and-dressing artist, then a critic who built neither.

| Group | Levels | Needs from wave 1 |
|---|---|---|
| A | `wood`, `gate`, `limbo` | Chase, swarm current |
| B | `lust`, `gluttony`, `avarice`, `styx` | Wind (already works), mire, rolling weights, siege |
| C | `heresy`, `violence`, `malebolge` | Fire on a rhythm, false ledges, sense |
| D | `cocytus`, `dis` | Cold that removes verbs, climbing a moving giant |

`malebolge` covers thirteen cantos and should be split between two builders. The shared systems stay with one owner each through this wave; level builders send requests.

### Done for any level
The bot finishes 20 of 20 seeds. Every quoted line is verbatim. Every view stays within 300 draw calls and 1.2M triangles. A critic who built none of it has played it and photographed it. `docs/FIRST-CIRCLE.md` shows the depth of brief each level deserves, worked through for `lust`.

## Keeping a wide swarm cheap to correct
Every level is measured in the player's reach, and no person has played the movement yet. If the leap changes later, twelve levels change with it. So:
- **Kody plays the gym as soon as wave 1 is pushed.** It needs no finished level, and it is the cheapest moment to change a number.
- **`src/sim/tuning.ts` has one owner** and is frozen once the levels start, unless Kody asks for a change.
- **Leave slack.** Flat gaps on the main route stay at or under 6 m in still air, 1 m inside the tested limit. Gust gaps stay at or under 10 m.
- **After any change to `tuning.ts`, run the bot on all twelve levels** before pushing.

## Still missing
- **The podcast's own episodes.** `docs/research/` has the Ascend essays, mostly as free previews. The dossier on the seven Lent 2025 *Inferno* episodes was still being transcribed and is not in the repo. Levels written before it lands must not claim to follow those episodes.
- **A real graphics card.** The build machines have none, so frame rate is unknown until Kody runs it.
- **Permission.** The poem and Doré's plates are public domain. Ascend's words are not: link and credit them, quote briefly, and ask before a public launch that uses the podcast's name.
