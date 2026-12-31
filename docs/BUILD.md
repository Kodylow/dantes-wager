# Building in parallel

> **Ownership has moved on.** The table in `docs/WAVE2.md` is the current one where the two differ.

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
| Hero and foes | `src/render/characters.ts`, `src/render/body/**`, `tools/combat.ts` |
| Cinematics | `src/render/cine/**`, `src/render/camera.ts`, `tests/camera.test.ts` |
| World and light | `src/render/{materials,stage,moving,post,fx,sky,forms}.ts` and their folders, `docs/FORMS.md` |
| Sound and score | `src/audio/**` |
| Test lab | `.github/**`, `tests/lab/**`, other `tools/**` |
| Podcast | `docs/research/ascend-inferno-episodes.md` |
| **Integration** | `src/sim/*.ts`, `src/bot/**`, `src/game.ts`, `src/main.ts`, `src/ui/**`, `src/levels/{index,kit,gym}.ts`, `src/story/{index,types}.ts`, `src/render/props/{index,types}.ts`, `tests/core.test.ts`, `package.json`, all other docs |

## The shared systems have landed
Merge the integration branch, then read `docs/MECHANICS.md` (what a level can use, with safe distances), `docs/FORMS.md` (shapes for set dressing), `docs/GUARDIANS.md` and `docs/WAVE1.md` (known weak points).

**Level threads:**
1. Fit your `// NEEDS:` comments. A mover with `off: true` that a `switch` action turns on is a boat, a lift or a giant's hand; `mode: 'once'` makes it a door that stops. A `switch` also removes or brings in any solid. Mire, ice, rivers, jets, burning sand, cold, sieges and chases are in the kit.
2. Prove every fight again. Enemy health and timing changed: umbrae turn cuts from in front, so a fight asks for parries. Archers and hounds are new.
3. Look at every picture again. Light, stone, fog and bodies have all changed. Stone is now drawn from your solids, so drop any stand-in stone it makes pointless.
4. Death now undoes everything since the checkpoint except groups wiped out, scenes watched and what was won from a guardian.
5. The podcast notes are in `docs/research/ascend-inferno-episodes.md`, in detail through Canto 17.

**A guardian with ground of his own.** Name his level in `PART` (`src/levels/order.ts`) with the circle it lies in, not in `ORDER`. The circle ends one trigger with `{ do: 'next', level: 'arena-worm' }`. The arena ends with `next` to the circle that follows, or back into its own by a door: `{ do: 'next', level: 'gluttony', at: 'beyond' }`, where the level says `k.door('beyond', x, y, z, yaw)` at that point of its route. The door's name then counts as a trigger that has fired, so what lies behind may come `after` it. `src/sim/passage.ts` carries him across. Prove it with `tools/resume.ts` and, in the page, `tools/journey.mjs`.

## Shared changes that are in
- **Animated props get the sim and the shot.** `userData.tick` is a `Tick` (`src/render/props/types.ts`): `(time, dt, sim, scene)`. Use `sim.time` for any rhythm the player must read. It stops in pauses and cutscenes, so use `time` for idle motion and for motion inside a scene. `scene` is `{ id, shot, u }` while a cutscene plays, else null. Read the sim, never write to it.
- **Hidden solids.** `hidden: true` keeps collision and `skin` (for footsteps) and draws nothing, for levels that draw their own merged stone.
- **Sun strength.** `mood.sun`, now 3.4 if left out, because the light changed. Look again if you set it.
- **Sense.** `sim.sensing` is true while the button is held.
- **Answers carry over.** `sim.choices[sceneId]` is the option picked in a scene, kept between levels and visits. `chose: { scene, option }` on a trigger opens it only for that answer; `option: null` means never asked. Always give the never-asked player a way through: the bot is one.
- **Checkpoints land.** One reached in mid-air, on a wall, on a false floor or in fire is saved where the player next stands safely.
- **Guardians are in the sim.** `guardians: [...]` on a level is enough: sim, bot, picture and every tool know them.
- **Mercy.** From the second death on, blows hurt less and cuts bite deeper; each checkpoint reached takes one step back. It is a net, not a plan: do not tune a fight around it.
- **Leaping on the wind takes a press.** The automatic leap ignores a tailwind, so a gap only the gust can cross needs jump. A press up to 0.4 s early waits for the gust, and wind never pushes a standing player over a deadly edge.
- **Taken by the fall.** `{ do: 'dive', to }` starts a leap of faith from a trigger.
- **Verse breaks by itself.** A quotation with a `ref` is shown in the poem's own lines; write it as one string.
- **Why the player died** is `sim.cause`.

Prefix every scene id with its level (`lust-francesca`): two scenes with one id silently become one, and the lab reports it as broken.

## Limits that keep twelve levels fixable
- Flat gaps on the main route: 6 m at most in still air, 10 m on a tailwind of strength 12. The bot's tested limits are 7 m and 11 m.
- Never copy a number out of `tuning.ts` into a level.
- One guardian arena per level is at least 24 m across, flat enough to fight in, with something to climb.
- At most 450 draw calls and 4M triangles in any view, shadows counted.

## Before you ask for a merge
1. `npm run check` passes, and the bot finishes your level on 20 of 20 seeds. Run the playtest lab on your level (`tools/lab/README.md`): nothing broken, and an answer for each thing it says to look at. The same checks run on every pull request.
2. You looked at screenshots of at least six route points and every shot of every scene, and fixed what looked like plastic, a primitive or a template.
3. An agent who built none of it has played it by bot and picture and tried to break it. Give its findings, including what you did not fix.
4. The pull request says what is weakest. "Looks good" is not evidence.

No bot can say it is fun. Do not claim it.

## A full playthrough with friends

Use [the friends build](FRIENDS-PLAYTEST.md) for a public link with normal progression and portable saves. `npm run build:friends` makes a self-contained `dist`. The studio preview below has separate asset storage and a different chapter menu.

## The preview
One version of the preview page may hold 256 MiB and 512 files. Beside it the page has a store of its own for uploaded pictures and films (WebP, JPEG, PNG, MP4, WebM): 1 GiB, 5,000 files, 32 MiB a file. So **pictures need not be shrunk to make room**; models (without their pictures), sound and code are what counts. To build:
1. Take the list of what the store holds. It is kept in the project's files, `graphics-cards/store/held.json`; add the answer of each upload to it (any text with their `opaque_id` and `sha256` does, one after the other). `list_assets` of the preview gives the same, but is long. Never put in what another page's store answered: the ids are that page's own.
2. `tools/preview.sh OUT that-file`. It says what the page weighs. Only pictures of 128 KB and more go to the store. Those that are not in it yet stay in the page and are copied to `OUT-to-store/`, a folder for each `upload_asset` call.
3. Upload those, add the answers to the list, and run step 2 again, until it says nothing is missing. Then publish.

To publish, or to go back to an older build: `node tools/publish-steps.mjs LIVE NEXT CALLS` takes the folder of the build that is live and the one to put there, and lays out what each call of `publish_files` sends and removes (`CALLS/calls.json`), index.html last. So keep the folder of every build you publish, as a tar: loose pictures do not always come back unchanged from the project's files.

Uploading changes nothing for a page somebody has open. **Never delete anything from the store**: an older page may still ask for it. If a picture does not arrive the page asks three times more, then shows a small copy it carries itself, and names it in the console and in `__lost`. `STORE=folder LOSE=0.3 node tools/journey.mjs OUT` plays such a build and loses a third of what it asks for. Replit (`npm run play`) and development do not use the store. How it works: `tools/store.mjs`.

## What Kody writes down while playing
B stops the game and opens a small panel, in every build. In the preview the note goes to the preview page's own private store, not to this public repository. Anywhere else (Replit, a build of your own) there is no such store: notes wait in the browser with their pictures, and "Save my notes to a file" on the title and pause pages puts them in one file to hand over. `src/notes/moment.ts` takes down the moment, `src/notes/post.ts` sends it and keeps what cannot be sent yet, `attic.ts` is where it waits, `file.ts` the file, `src/ui/note.ts` the panel. A page opened with `?test` has none of it unless `?notes` is there too.
- `node tools/unpack-notes.mjs <file> <folder>` takes such a file apart into notes and pictures. Never put either in this repository.
- Each note is a document `notes/<time>-<id>` with `tag`, `words`, `build`, `moment` and `pictures.now` / `pictures.before` (ids of the page's assets: the moment itself, and twelve small pictures of the six seconds before it, half a second apart, oldest first). `moment.route.point` is what `tools/shot.mjs <level> --at` takes.
- A page published without the `db` and `assets` capabilities cannot send: notes then wait in the browser.
- `node tools/notes.mjs <preview folder>` presses the key in the real build and says whether it all arrived; with `--file`, in a plain build, that the file has it all. The label `note` on a pull request does so on a Mac with WebGPU.
