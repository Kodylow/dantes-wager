# Who builds what

`docs/SWARM.md` has the rules every agent follows. This page has the order of work and the ownership map. **One owner per file at a time.** If a file is not on your line, ask for the change in your report.

## The order
| Wave | Agents | Work | Ends when |
|---|---|---|---|
| **1. Systems** | 11 jobs | Mechanics, then combat; bodies, matter, forms, weather, image, camera, sound, music, interface | Pushed to `main`, `npm run check` passes, the gym can be played |
| **2. First circle** | 6 | `lust`, to the brief in `docs/FIRST-CIRCLE.md` | Its "Done means" table passes, including Kody's three rows |
| **3. All circles** | 2 dozen or more | The other eleven, in the groups below | Each level passes the same table |
| **4. Whole game** | 6 | Continuity, pacing, speed, bugs | A stranger plays from the wood to the stars |

Wave 1 was started by the earlier session on 29 December. Nobody else edits `src/` until it is pushed.

## Wave 2: the first circle
| Job | Owns | Delivers |
|---|---|---|
| Level | `src/levels/lust.ts` | Grey-box route first, played by the bot, before any dressing |
| Scenes | `src/story/lust.ts` | Minos, Francesca, the fall, and the second look |
| Dressing | `src/render/props/lust.ts` | Cliff, court, tower, the river of souls |
| Feel | `src/sim/**`, `src/bot/**` | Tunes movement and combat from what Kody reports. The only one who may change `tuning.ts` |
| Picture and sound | `src/render/**` except `props/`, `src/audio/**` | Fixes what this circle exposes in the shared systems |
| Critic | `tests/**`, `tools/**` | Plays, photographs, files faults. Never fixes the game itself, never loosens a check |

Order inside the wave: Level and Feel first. **Kody plays the grey box.** Then Scenes, Dressing, Picture and sound. Kody approves three stills. Then polish.

## Wave 3: the other circles
Each level has three files that nobody else touches: `src/levels/<id>.ts`, `src/story/<id>.ts`, `src/render/props/<id>.ts`. That is why this wave can be wide. Each level gets a builder, then a scene-and-dressing artist, then a critic who built neither.

| Group | Levels | Needs from wave 1 |
|---|---|---|
| A | `wood`, `gate`, `limbo` | Chase, swarm current |
| B | `gluttony`, `avarice`, `styx` | Mire, rolling weights, siege |
| C | `heresy`, `violence`, `malebolge` | Fire on a rhythm, false ledges, sense |
| D | `cocytus`, `dis` | Cold that removes verbs, climbing a moving giant |

`malebolge` covers thirteen cantos and should be split between two builders. The shared systems stay with one owner each through this wave; level builders send requests.

## Why not every circle at once
**For going wide now:** the levels are already separate files, and small independent jobs are where swarms do well. The article Kody shared describes more than 100 agents rebuilding Manhattan that way.

**Against:** every level is measured in the player's reach. Today that is a 7 m leap. If playing shows the leap should be 6 m or 9 m, we correct one circle instead of rebuilding twelve. Nobody has played it yet, and no bot can say whether it is fun. The research in `docs/research/verification-and-assets.md` found no account of a swarm shipping a large third-person browser game, and found teams getting slower when agents shared files.

**So:** narrow until the feel is right, then as wide as the files allow.

## Still missing
- **The podcast's own episodes.** `docs/research/` has the Ascend essays, mostly as free previews. The dossier on the seven Lent 2025 *Inferno* episodes was still being transcribed and is not in the repo. Levels written before it lands must not claim to follow those episodes.
- **A real graphics card.** The build machines have none, so frame rate is unknown until Kody runs it.
- **Permission.** The poem and Doré's plates are public domain. Ascend's words are not: link and credit them, quote briefly, and ask before a public launch that uses the podcast's name.
