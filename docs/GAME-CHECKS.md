# Dante’s Wager · 50 checks

Audit of main at 8a252d4a against [David Norman’s guide](https://davidnorman.dev/game-checks/) and its [numbered data](https://davidnorman.dev/game-checks/checks.json). Each number links to the original exercise. The tests below adapt its intent to this game. The guide’s example measurements are illustrative.

## First implementation pass

| Checks | Change and evidence | Still to verify |
|---|---|---|
| 1, 3, 50 | 60 paired fights per build. Normal novice wins were 10/10 against an umbra, 8/10 against a brute, 10/10 against two hounds. Light-button runs won 9, 7 and 5. Win counts held after separating heavy counters from ripostes. All six normal follow-ups were ripostes before the change. One became a heavy counter. | More enemy types and player choices. A light-button run can trigger multiple moves. |
| 2, 5, 21, 27, 29, 34 | Development session export and last three gameplay inputs in issue reports. | Uncoached first play, physical devices and target GPU. |
| 4, 30, 31, 42 | Walking dialogue now records meetings independently of completed speech. Existing validated hearing credit can restore missing meeting credit. Direct practice fights and benchmarking suppress story saves. Both Gate bots finished seed 1. | Browser walkthrough of every launch, interruption and return path. |
| 8, 20, 25, 26 | [Regression tests](../tests/game-checks.test.ts) cover swept grace, fixed-step jump cadence and a [Wood checkpoint from 690b8980](../tests/fixtures/wood-690b8980.json). It resumed, reached a later checkpoint and loaded again. Outgoing and returning purses now resolve a thin wall before damaging a target. | Historical guardian saves, additional projectile types and physical input timing. |
| 19, 22, 32 | Browser contracts passed offline storage failure and recovery, simulated pad disconnect, keyboard activation and reconnect with confirm held. | Cold boot without assets, actual hardware disconnect and storage eviction. |
| 10, 28, 33, 38 | Reviewed three WebGPU frames in Wood. The hill uses angled sunlight. Seeking into a continuing line restores the appropriate caption. Prayer failures explain cost or blocking state. | Silent and grayscale comprehension and real-time transitions. |

The method column below identifies who or what can answer each question. Entries are repeatable protocols. Evidence above covers only the specified cases.

## Running the checks

- Run `node tools/lab/checks.mjs` and open `shots/checks/checks.html`. Filter by method. Use one browser profile per session, export before reusing it and keep participant codes anonymous. An entry without evidence stays pending. The sheet stores edits locally and sends nothing.
- Use `?playtest` on the Vite development page for checks 2, 5, 21, 27 and 29. With the participant’s agreement, press F8 to download the first minute of positions, actions, events and display intervals plus the first death observed so far. The clock starts with the first live control tick. Pauses and subsequent scenes count toward the minute. Pre-control intervals include loading and the opening film. Display callbacks do not measure GPU execution. Use [the hardware lab](../tools/gpu/README.md) for that.
- Run `node tools/lab/decisions.ts 10` for checks 1, 3 and 50. Open `shots/decisions/contacts.html` or inspect `runs.json`. The first seed of each matchup contains active melee samples. Each row describes one target. A valid contact can still be blocked. The restricted bot uses the light button and dodge, so contextual ripostes and finishers remain possible. A follow-up expires after 90 simulation ticks. These bots reveal what the rules allow, not what people prefer.
- Run `node tools/lab/browser-checks.mjs` with Playwright and Chromium installed for the isolated browser storage and simulated controller checks. Wood CI runs both this and the paired fights. The combat report is a separate artifact.
- Run `node tools/lab/descent.ts 1` for checks 30, 39 and 42. The bot follows actual exits, serializes transfers and wears no optional boons. It skips dialogue and stops at the end signal. For checkpoint coverage also run `node tools/resume.ts wood`.
- Use `node tools/shot.mjs wood --scene wood.waking:0,wood.waking:7,wood.hill:2 --webgpu --settle 12` to check the cinematic framing and captions. For the hero’s feet, let at least eight frames settle before comparing detail and counts. The first frames can include shader preparation. The four-frame cold sample of the boots exceeded the target at 498 calls and 5.83 million triangles. At the same 960 × 540 resolution, a 12-frame capture of that shot settled at 221 calls and 1.85 million triangles with the forest visible. This is capture timing, not a renderer speedup.

## Decisions in play

| # | Method | Existing hook and test |
|---|---|---|
| [01](https://davidnorman.dev/game-checks/?check=001) | Lab | Use [the paired trial](../tools/lab/decisions.ts) to pair each successful evade with the next committed action, including no follow-up. Repeat one fight ten times, recording distance, HP and grace. If one response dominates, check whether another response ever pays off. |
| [02](https://davidnorman.dev/game-checks/?check=002) | Player | [src/ui/hud.ts](../src/ui/hud.ts) has cause-specific death tips. At first death ask for the cause and warning before showing advice. Compare with the hurt event and replay. Separate a missed cue from an incorrect death label. |
| [03](https://davidnorman.dev/game-checks/?check=003) | Lab | Restrict a bot to light attacks for damage, retaining movement. Compare an ordinary foe, a guarding foe and the Locked against unrestricted runs with identical seeds. Log blocks, time and damage taken. [tests/locked.test.ts](../tests/locked.test.ts) already distinguishes heavy daze. |
| [04](https://davidnorman.dev/game-checks/?check=004) | Player | In matched saves offer The open hand or Too bright to look on ([src/sim/book/gifts.ts](../src/sim/book/gifts.ts)). Watch for a spare or a late dodge in the next fight. Ask whether the gift changed the plan. |
| [05](https://davidnorman.dev/game-checks/?check=005) | Player | Skip Wood’s introductory text where possible. Note the first move repeated voluntarily and time to it, excluding forced retries. Compare with a normal introduction. |
| [06](https://davidnorman.dev/game-checks/?check=006) | Lab | Replace the potion example with grace. Start near the cap, spend on a prayer early versus saving it, then compare wasted gains, health and powers available in the next wave. Use [src/sim/arsenal/grace.ts](../src/sim/arsenal/grace.ts). |
| [07](https://davidnorman.dev/game-checks/?check=007) | Lab | Use two traversable lines between the same route points, one with a risky jump. Run each at full and low HP with the lab’s sprinter and wanderer. Include deaths and checkpoint walk-back in total time. Discard pairs where only one route is legal. |
| [08](https://davidnorman.dev/game-checks/?check=008) | Adapt | No player crafting resale loop identified. Test the equivalent resource loop in [src/sim/arsenal/keeper.ts](../src/sim/arsenal/keeper.ts). With other gains isolated, repeat divine sweeps five times and assert their kills grant zero grace, including after a restart. A cap alone could hide a refund. |

## What people expect

| # | Method | Existing hook and test |
|---|---|---|
| [09](https://davidnorman.dev/game-checks/?check=009) | Player | Give strangers five seconds with a candidate thumbnail from [tools/shot.mjs](../tools/shot.mjs). Ask for a verb. If they only name Hell, try Dante mid-parry or crossing a gap. |
| [10](https://davidnorman.dev/game-checks/?check=010) | Player | Mute a combat cut from [tools/trailer/cut.json](../tools/trailer/cut.json) and hide text. Freeze on windup, contact and reaction. Ask who acted and what changed before explaining it. |
| [11](https://davidnorman.dev/game-checks/?check=011) | Player | The cut starts with ink, walking, then a leap at 3.6 seconds. Time New Game to the first controllable equivalent leap and fight separately. If the leap comes late, lead with an early playable move. |
| [12](https://davidnorman.dev/game-checks/?check=012) | Player | Mix an unbranded Wood or Gate image with four comparable games. After recognition, use a different scene to see if the silhouette or composition transfers. |
| [13](https://davidnorman.dev/game-checks/?check=013) | Release | On a phone follow the actual posted clip link to first control. Record taps, waits and unsupported-browser states separately. Needs the intended published path. Verify a desktop handoff if mobile play is unsupported. |
| [14](https://davidnorman.dev/game-checks/?check=014) | Player | Give three action-adventure fans the same one-line pitch based on [docs/PLAN.md](../docs/PLAN.md). Compare their expected split between traversal, combat and story with a recorded Wood run. |

## Planning

| # | Method | Existing hook and test |
|---|---|---|
| [15](https://davidnorman.dev/game-checks/?check=015) | Device | Before increasing horde density, run the busiest intended wave through the tightest passage on target hardware. Check enemy congestion, camera visibility and frame spikes together using [tools/gpu](../tools/gpu) and lab traces. |
| [16](https://davidnorman.dev/game-checks/?check=016) | Release | Trace one patch through [.github/workflows/checks.yml](../.github/workflows/checks.yml) and packaging. Separate queue time, install, typecheck, tests, lab, capture and build. Optimize the longest blocking stage. |
| [17](https://davidnorman.dev/game-checks/?check=017) | Player | Map three Heresy encounters to [src/sim/flame.ts](../src/sim/flame.ts). Introduce crossing fire safely, require the refreshed dash, then add enemy pressure. Verify players discover the rule before depending on it. |
| [18](https://davidnorman.dev/game-checks/?check=018) | Player | For a leap prototype, set a provisional goal of correctly predicting four of five landings from varied angles. Compare predictions to [src/sim/offer.ts](../src/sim/offer.ts) before investing in more animation. |

## Runtime and reproducibility

| # | Method | Existing hook and test |
|---|---|---|
| [19](https://davidnorman.dev/game-checks/?check=019) | Browser | [src/save.ts](../src/save.ts) writes locally. Block note uploads while keeping game assets available, save, reload and resume. Separately force storage failure. The checkpoint writer retains the last good save, indicates unsaved progress and retries with backoff. A fully offline cold start needs separate asset testing. |
| [20](https://davidnorman.dev/game-checks/?check=020) | Lab | Preserve a real previous-release save inside arena-charon and another on reaching Limbo. Parse, resume, finish, re-save and reload. Assert door, checkpoint and rewards. Reject silent level restarts. [tools/resume.ts](../tools/resume.ts) now rejects any current save that fails parseSave. |
| [21](https://davidnorman.dev/game-checks/?check=021) | Device | Use [tools/gpu/run.mjs](../tools/gpu/run.mjs) on the minimum supported GPU for an effects-heavy arena wave and the opening menu separately. Record frame times, p95, p99 and longest stalls cold and warm. Compare to the agreed target. Software captures and draw counts cannot settle this. |
| [22](https://davidnorman.dev/game-checks/?check=022) | Browser | [src/ui/nav.ts](../src/ui/nav.ts) and [src/ui/input.ts](../src/ui/input.ts) poll pads separately. Focus a pause option, unplug, press Enter once, reconnect. Expect stable focus, one activation and no stale movement when play resumes. |
| [23](https://davidnorman.dev/game-checks/?check=023) | Release | CI already runs npm ci. Add a second-machine cold checkout with an empty npm cache, npm run build and a served build smoke test. Open Wood and a guardian arena and check models, voices and asset errors. |
| [24](https://davidnorman.dev/game-checks/?check=024) | Lab | [tools/lab](../tools/lab) already checks repeatability. Replay one seed and recorded tick inputs with and without visual effects via [src/render/without.ts](../src/render/without.ts). Compare per-tick simulation hashes, checkpoint contents and exit, excluding render state. |
| [25](https://davidnorman.dev/game-checks/?check=025) | Browser | [src/game.ts](../src/game.ts) accumulates fixed simulation steps. Drive the same jump at 30, 60 and 120 render Hz with inputs indexed by simulation tick. Compare simulated apex and landing tick, then check real button edges for dropped or doubled jumps. |
| [26](https://davidnorman.dev/game-checks/?check=026) | Lab | [tests/purse.test.ts](../tests/purse.test.ts) covers a wall. Use a barrier thinner than one tick of maximum projectile travel, vary initial offset and angle, and repeat on parry return. Require the first valid collision before any hit behind the wall. |

## Playtests and regressions

| # | Method | Existing hook and test |
|---|---|---|
| [27](https://davidnorman.dev/game-checks/?check=027) | Device | Before each session show raw binding and resolved action from [src/ui/input.ts](../src/ui/input.ts) in a developer view. Exercise movement, camera, jump, parry, dodge, pause and confirm on each intended device. Fix setup mismatches before scoring. |
| [28](https://davidnorman.dev/game-checks/?check=028) | Player | Substitute grace readiness, health and attack warnings for colored pickups. Show grayscale HUD and combat frames at play size without text. Ask which resource is ready and when to parry. Add a distinct shape or motion where confused. |
| [29](https://davidnorman.dev/game-checks/?check=029) | Player | Observe a silent first minute in Wood. Mark pauses, wrong turns and the first objective reached. Capture the full minute separately since [src/notes/moment.ts](../src/notes/moment.ts) only keeps a short rolling trail. Compare with the authored route. |
| [30](https://davidnorman.dev/game-checks/?check=030) | Lab | Attempt to answer Charon before clearing the deck. Check entry to Limbo after the fight and the separate Gluttony return door after the Worm. Assert one transition per valid crossing, no duplicate rewards and no trapped state. Extend [tests/passage.test.ts](../tests/passage.test.ts). |
| [31](https://davidnorman.dev/game-checks/?check=031) | Browser | Suspend or reload before the Gate exit, during arena loading and on arrival in Limbo. Compare inferno.save, entry door and carried progress with uninterrupted play. [src/game.ts](../src/game.ts) writes the destination before loading it. Also test failed storage at this boundary. |
| [32](https://davidnorman.dev/game-checks/?check=032) | Lab | For each fixed bug, retain the smallest failing save, seed and tick inputs. Run the same assertion against the parent and fix. Require failure then success and keep the case in tests alongside the affected mechanic. |

## Communication

| # | Method | Existing hook and test |
|---|---|---|
| [33](https://davidnorman.dev/game-checks/?check=033) | Player | Ask two players to predict Through the Flame from its description, including a grounded dodge versus an airborne dash and crossing the same flame twice. Compare their predictions with [src/sim/flame.ts](../src/sim/flame.ts) and [tests/flame.test.ts](../tests/flame.test.ts). Clarify only the disputed condition. |
| [34](https://davidnorman.dev/game-checks/?check=034) | Browser | Have a tester submit a plain-language note. [src/notes/moment.ts](../src/notes/moment.ts) captures pictures, trail and events. Include a build revision and the last three resolved gameplay actions with ticks in the export. Give only the bundle to a second person to reproduce. Avoid raw typing. |
| [35](https://davidnorman.dev/game-checks/?check=035) | Release | Round-trip a note through [src/notes/file.ts](../src/notes/file.ts) and [tools/unpack-notes.mjs](../tools/unpack-notes.mjs). Keep the player’s original wording, image and route point alongside any diagnosis. Have another developer locate the spot. |
| [36](https://davidnorman.dev/game-checks/?check=036) | Release | Pick an old traversal adjustment. Find the reason and rejected alternative in [docs/PRACTICE.md](../docs/PRACTICE.md) or the change record. For future changes add the level, observation, decision and replay command to the relevant design note. |
| [37](https://davidnorman.dev/game-checks/?check=037) | Player | Show a returning player a proposed tuning note about parry timing. Ask them to demonstrate which attacks are easier and whether damage changed. Compare with the actual diff before publishing. |
| [38](https://davidnorman.dev/game-checks/?check=038) | Browser | [src/sim/arsenal/grace.ts](../src/sim/arsenal/grace.ts) already distinguishes short, dread and wrath. Force each refusal with the same prayer. Verify [src/ui/hud.ts](../src/ui/hud.ts) explains the precise deficit or blocking state on attempt, with a recovery action and no menu visit. |

## Scope

| # | Method | Existing hook and test |
|---|---|---|
| [39](https://davidnorman.dev/game-checks/?check=039) | Lab | Link the 12 entries in [src/levels/order.ts](../src/levels/order.ts) into one fresh progression run including nested arenas. Skip optional rewards and verify the end callback and credits in a browser. Independent level wins cannot prove continuity. |
| [40](https://davidnorman.dev/game-checks/?check=040) | Lab | Reuse a fight in the proving ground. First clear it quickly, then spare one eligible broken foe before exiting. Record both outcomes in the lab before adding any UI or geometry. |
| [41](https://davidnorman.dev/game-checks/?check=041) | Release | Price a new Virgil interaction by counting affected scenes, voice recordings, subtitles, movement clips, camera exceptions and checkpoint cases. Use [src/story](../src/story) and [docs/MOTION.md](../docs/MOTION.md) to cost one scene before multiplying. |
| [42](https://davidnorman.dev/game-checks/?check=042) | Lab | Run the story with no boons equipped. [src/sim/book/boons.ts](../src/sim/book/boons.ts) supports an empty loadout. Check required doors and fights still resolve and compare deaths with a normal run. Keep required story powers intact. |
| [43](https://davidnorman.dev/game-checks/?check=043) | Release | Estimate rivals as a standalone feature using [src/sim/rivals](../src/sim/rivals), [src/ui/rivals.ts](../src/ui/rivals.ts) and [tests/rivals.test.ts](../tests/rivals.test.ts). Include persistence, encounter balance and presentation. Defer additions that jeopardize the core descent. |
| [44](https://davidnorman.dev/game-checks/?check=044) | Lab | For another playable rig, enumerate compatible weapons × moves × terrain fixtures. Use [tools/swings.mjs](../tools/swings.mjs) for sword, spear and chain, then check reach, clearance and foot contact in narrow and sloped spaces. Count valid combinations before approving the rig. |

## Tools

| # | Method | Existing hook and test |
|---|---|---|
| [45](https://davidnorman.dev/game-checks/?check=045) | Release | Time a single HUD style edit in [src/ui/style.css](../src/ui/style.css) through Vite to the first corrected frame. Repeat for one body asset, separating export, load, shader setup and navigation back to the shot. Optimize the slowest repeated step. |
| [46](https://davidnorman.dev/game-checks/?check=046) | Browser | [src/render/horde/wreck.ts](../src/render/horde/wreck.ts) imports Rapier and [vite.config.ts](../vite.config.ts) handles its bundle. In an isolated test build simulate physics initialization failure. Confirm whether boot and horde scenes survive. If needed, isolate the import and use a simple fall animation. An effects toggle alone cannot test a missing dependency. |
| [47](https://davidnorman.dev/game-checks/?check=047) | Lab | Edit one enemy HP value in [src/sim/tuning.ts](../src/sim/tuning.ts) in development, restart a fresh encounter and count constant-damage hits. Verify the new value before timing the loop. Use a fixture override if module reload loses the setup. |
| [48](https://davidnorman.dev/game-checks/?check=048) | Release | Rebuild a known problematic revision with its own [package-lock.json](../package-lock.json) and npm ci, then compare a controlled dependency update using the same save, browser and inputs. Archive Node, browser, asset revision and lockfile with the result. |
| [49](https://davidnorman.dev/game-checks/?check=049) | Lab | Trace an idle and attack using [tools/duel.mjs](../tools/duel.mjs) and [tools/feet.mjs](../tools/feet.mjs). Compare a manual export and scripted export at the same scale and sampling rate. Track planted-toe drift and floor penetration against [docs/MOTION.md](../docs/MOTION.md). |
| [50](https://davidnorman.dev/game-checks/?check=050) | Browser | Step through a missed strike in the combat report. Draw the actual attack sector, target radius and vertical tolerance from [src/sim/combat/fight.ts](../src/sim/combat/fight.ts). Show active ticks and the first rejection reason, including already struck or ineligible state. Share the simulation predicate to avoid drift. |

## Baseline before implementation

- `node tools/resume.ts wood` finished from all 40 saves. No missed checkpoints, largest save 2.7 KB, longest gap 30 seconds. This exercises the current simulation with seed 1 and skips cutscenes. It does not exercise browser storage or migration.
- Focused Vitest run on Node 26.10.0 with Vitest 5.1.2, concurrent with the Wood replay. Of 137 tests, 128 passed and nine timed out (one combat, three keep, five lab). Those nine remain inconclusive. No assertion failures were reported. No timeout or test was changed.

```sh
node_modules/.bin/vitest run tests/{checkpoint,keep,passage,combat,purse,locked,motion,sim-purity}.test.ts src/notes/notes.test.ts tests/lab
```

No human playtest, release migration, published funnel, physical controller or minimum-spec GPU result is claimed here.

## Local measurements after the changes

- The seed 1 campaign reached the end signal through all 12 cantos with no optional boons and no deaths. It visited Charon between Gate and Limbo and returned to Gluttony after the Worm. This was a simulation run, before the subsequent ladder guidance change. The later standalone Gate run finished as expert and novice.
- A four-second headless Chrome WebGPU capture on Apple Metal at 1280 × 720 high, Slaughter point 0, measured 54.3 FPS over 218 frames. Median draw time was 13.48 ms and p95 was 17.13 ms. The p99 display gap was 66.6 ms. Three hitches exceeded 50 ms. It used 201 calls and 1.14 million triangles with zero reported browser errors. The initial load took 85.9 seconds while other verification jobs ran. This single sample misses steady 60 FPS. It does not establish a minimum spec or a before/after improvement.
- The local browser test used a synthetic controller, temporary Playwright installation and installed Chrome. The isolated save test reconnected before loading the page again. It verifies local persistence during an outage, not an offline asset cache.
- The production build emitted a large-chunk warning. The main bundle was about 6.20 MB minified and 2.33 MB gzipped. Compare representative startup traces before changing the preload order.
- The nine-file focused run passed 116 tests. Separate runs also passed the legacy canopy migration, meeting credit, ladder guidance and text fidelity checks. Two heavier Vitest cases still exceeded their unchanged time limits. A direct Node check of the same behavior found the Minotaur victory among 98 unique milestones and resumed all 64 checkpoints generated during the first simulated minute of each of the 12 cantos, each under 20,000 characters. The Vitest timing failures remain open.
