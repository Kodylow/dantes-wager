# Building in parallel

For threads that each have their own machine and branch. `docs/SWARM.md` was written for agents sharing one folder; where the two differ, follow this page.

## Branches
- Start from `claude/project-thread-00zaqh`, the **integration branch**, and keep merging it into yours.
- Commit and push to your own branch often. Unpushed work is lost work.
- When a piece passes, open a pull request **into the integration branch**, not `main`. The integration thread merges it, runs everything, and carries one pull request to `main` for Kody.
- Kody wants boldness and speed. Do not wait for approval on design choices; make them and say so.

## Ownership
Edit only the files on your line. Everything else is a request in your pull request.

| Thread | Owns |
|---|---|
| Each level | `src/levels/<id>.ts`, `src/levels/<id>/**`, `src/story/<id>.ts`, `src/render/props/<id>.ts`, `src/render/props/<id>/**`, `tests/levels/<id>.test.ts` |
| Guardians | `src/sim/guardians/**`, `src/render/guardians/**`, `docs/GUARDIANS.md`, `tests/guardians.test.ts` |
| Hero and foes | `src/render/characters.ts`, `src/render/body/**` |
| Cinematics | `src/render/cine/**`, `src/render/camera.ts` |
| World and light | `src/render/{materials,stage,post,fx,sky,forms}.ts` and their folders |
| Sound and score | `src/audio/**` |
| Test lab | `.github/**`, `tests/lab/**`, `tools/**` |
| Podcast | `docs/research/ascend-inferno-episodes.md` |
| **Integration** | `src/sim/*.ts`, `src/bot/**`, `src/game.ts`, `src/main.ts`, `src/ui/**`, `src/levels/{index,kit,gym}.ts`, `src/story/{index,types}.ts`, `src/render/props/{index,types}.ts`, `tests/core.test.ts`, `package.json`, all other docs |

## Before the systems push
The shared systems (moving solids, mire, ice, fire, false ledges, archers, hounds, cold, siege, chase, timed triggers, new bodies, materials, weather, sound) are being finished in another place and will arrive on `main`, then on the integration branch. Until then nobody edits files that wave owns: `src/sim`, `src/bot`, `src/audio`, `src/ui`, `src/main.ts`, `src/levels/{kit,gym}.ts`, and everything in `src/render` except `props/`.

**Level threads, start now, in this order:**
1. Read your cantos whole. Write the scenes in `src/story/<id>.ts`; that format will not change.
2. Build the full grey-box route from what exists: climbs, leaps, vaults, dives, wind, strikes, umbrae and brutes. The bot must finish it.
3. Where a coming mechanic belongs, leave a plain route through and a comment `// NEEDS: <mechanic>`. Fit it after the push.
4. Dress it in `props`, starting with silhouettes and scale.

## Shared changes that are in
- **Animated props get the sim and the shot.** `userData.tick` is a `Tick` (`src/render/props/types.ts`): `(time, dt, sim, scene)`. Use `sim.time` for any rhythm the player must read. It stops in pauses and cutscenes, so use `time` for idle motion and for motion inside a scene. `scene` is `{ id, shot, u }` while a cutscene plays, else null. Read the sim, never write to it.
- **Hidden solids.** `hidden: true` keeps collision and `skin` (for footsteps) and draws nothing, for levels that draw their own merged stone.
- **Sun strength.** `mood.sun`, 2.6 if left out.
- **Sense.** `sim.sensing` is true while the button is held.
- **Answers carry over.** `sim.choices[sceneId]` is the option picked in a scene, kept between levels and visits. `chose: { scene, option }` on a trigger opens it only for that answer; `option: null` means never asked. Always give the never-asked player a way through: the bot is one.
- **Checkpoints land.** One reached in mid-air, on a wall or in a scripted move is saved where the player next stands. If they die first, it is saved when they reach the zone again.

## Agreed shared changes
Build against these now, with a fallback. The integration thread adds them right after the systems push.
- **Moving solids that wait for a trigger.** The push brings solids that travel a path on a schedule and carry the player. The integration thread adds a start on trigger, with easing, for lifts, boats and a giant's hand.
- **Verbs given and taken by triggers.** The push brings a trigger action for this, so a level can take sprint, attack and the great leap one at a time.
- **Causes of harm.** The sim's `hurt` and `death` events carry `cause` (such as `fall`, `cold`, an enemy kind or a hazard id), so playtest reports can name it.

Prefix every scene id with its level (`lust-francesca`): two scenes with one id silently become one, and the lab reports it as broken.

## Limits that keep twelve levels fixable
- Flat gaps on the main route: 6 m at most in still air, 10 m on a tailwind of strength 12. The bot's tested limits are 7 m and 11 m.
- Never copy a number out of `tuning.ts` into a level.
- One guardian arena per level is at least 24 m across, flat enough to fight in, with something to climb.
- At most 300 draw calls and 1.2M triangles in any view.

## Before you ask for a merge
1. `npm run check` passes, and the bot finishes your level on 20 of 20 seeds. Run the playtest lab on your level (`tools/lab/README.md`): nothing broken, and an answer for each thing it says to look at. The same checks run on every pull request.
2. You looked at screenshots of at least six route points and every shot of every scene, and fixed what looked like plastic, a primitive or a template.
3. An agent who built none of it has played it by bot and picture and tried to break it. Give its findings, including what you did not fix.
4. The pull request says what is weakest. "Looks good" is not evidence.

No bot can say it is fun. Do not claim it.
