# On a real graphics card
The playtest lab draws in software, so it cannot judge speed or WebGPU. This does.

```
node tools/gpu/run.mjs arena,elements                 # needs a machine with a graphics card; opens a browser window on Mac and Windows
node tools/gpu/run.mjs lust --channel chrome          # the Chrome that is installed, instead of Playwright's Chromium
node tools/gpu/run.mjs arena --software --points 1    # only checks that the tool works; its numbers mean nothing
```
It needs Playwright: `npm install --no-save --no-package-lock playwright && npx playwright install chromium`.

For each level, in WebGPU and in WebGL, the bot plays to four route points. At each it measures, takes a still and films six seconds. Open `shots/gpu/index.html`.

| Figure | Meaning |
|---|---|
| fps | at the screen's own pace, so never above the screen's rate |
| Frame ms | one frame from start to finished drawing, as fast as the card can go. The honest cost: under 16.7 is 60 a second |
| CPU ms | the part spent in our own code and three.js. When this is close to Frame ms, the card is not what is slow |
| Hitches | frames over 50 ms, often a shader being built the first time it is seen |

**Without a card of your own:** put the label `graphics card` on a pull request. GitHub plays the levels it touches on a Mac with an Apple chip and puts the table in the run's summary. The Macs are virtual and shared: trust them for "does WebGPU work", for errors and for comparing two builds, not for what a player's computer will reach. To run it again after a change, take the label off and put it back.

## A rented NVIDIA card: the quick way to film and time
`bash tools/card/run.sh NAME COMMAND...` packs this folder as it stands, uncommitted work too, runs any tool of ours on a Hugging Face card in real WebGPU, and brings back what it wrote to `shots/`. A 27 second fight takes about a minute; the fast card costs about 5 cents a minute. Look at motion this way before you call a picture finished: software drawing is too slow for it and hides faults.

```
pip install -U huggingface_hub; export HF_TOKEN=hf_dummy      # the key is added on the way out, never in the folder
CARD=rtx-pro-6000 LIMIT=15m bash tools/card/run.sh wood1 node tools/duel.mjs --level wood --seed 2 --out shots/wood1
CARD=rtx-pro-6000 LIMIT=15m bash tools/card/run.sh crowd1 node tools/strip.mjs slaughter --out shots/crowd1 --from "s.time>12" --secs 12 --film
```
Before a build goes to anyone: `LIMIT=20m bash tools/card/run.sh look node tools/card/look.mjs shots/look` photographs three fights and two scenes in all twelve levels and prints what the card refused; with `scenes` before the levels, three moments of every scene.

Without credit for a rented card, put the label `look` on the pull request: GitHub's Macs do both for every level and the great fights (`.github/workflows/look.yml`), and the run's summary says what was refused.

`tools/duel.mjs` plays the same fight tick for tick each time, so two films, one with `INFERNO_ADDRESS='&without=past'` before `node` (inside `bash -c "..."`), can be laid side by side. Always give a `LIMIT`, use your own `NAME`, and write the cost down. **Trust it for pictures, films and errors. For time, trust it only to compare our own work (the processor's part):** the card is so fast that most shader costs vanish. What a shader costs is timed on GitHub's Mac.

**What do past frames, triangles and draws cost?** `node tools/gpu/past.mjs shots/past wood:2` draws one moment many ways and waits for each picture.

The clearing of the Dark Wood, 1992 wide, 30 December 2026, milliseconds added to a picture:

| | GitHub's Macs (three; 23 to 27 before) | RTX PRO 6000 (4.9 before) |
|---|---|---|
| past frames, same size | 2.3 to 5.6 | 0.3 |
| the same with the scene drawn at 0.75 | -0.5 to 4.3 | 0.3 |
| shown half as large again (2989), scene the same | 11.1 to 14.7 | 0.3 |
| three more bodies of a million triangles, shadows too | 2.5 to 6.8 | nothing to see |
| 300 more things, each its own draw and shadow | 6.9 to 12.8 | 3.2 |

So triangles are cheap and separate things are not: a million triangles cost those small Macs about what 50 more draws do. Give a hero or a rock more triangles; do not cut a place into more pieces. (The bodies were not skinned; a man costs a little more.)

## Memory on the card
Every picture of 512 points a side or more that comes as a file is pressed on the card itself while a level loads (BC7, `src/render/press.ts`): a quarter of the memory, the same downloads. `?without=press` keeps them whole. `node tools/gpu/press.mjs shots/press malebolge:malebolge-mosca:2` draws a shot both ways, says how far they differ and what each holds. Malebolge, RTX PRO 6000, 30 December 2026: 1,550 MB whole, 618 pressed, loading time the same, no difference to be seen. Drawing in software keeps them whole.

## Shaders built during play
`node tools/gpu/variants.mjs <level>` plays the route in software and lists every shader built after loading, with the lights that came or went. There should be none. `Game.warm` draws everything once behind the loading cover, and `src/render/steady.ts` keeps hidden lights in the count. What can still break it: a material, mesh or light made after the level has loaded. Make it at load and hide it.

**What does each part cost?** `node tools/gpu/parts.mjs elements` stops at four points of the route, leaves out one part at a time, held still and then in play (each thing drawn, the shadows, the simulations of fire and ground, the steps of the final image, and all the surface shaders at once) and says how many milliseconds a frame gets back. On a pull request, the label `card elements` (or `card elements styx`) plays only the levels it names and adds this table. The row `nothing` leaves nothing out: its figure is how far the timing wanders, so ignore any saving as small. A `draw` row includes the shadow the thing casts.

**How smooth is a real fight?** `node tools/gpu/live.mjs slaughter` lets the bot fight for 40 seconds in real time, with the picture shrunk when the card falls behind, as a player has it. It lists the slowest frames and what went on in each: the rules, the horde, the effects, the drawing, shaders being built, or a card that has not caught up. The table's `card` is how long a frame took to come back, with those queued before it. The label `card slaughter` runs it on machines that have never opened the game. Add `--versus here` to play it in turn with and without `?here` (or any other word the address takes) in one job.

**What holds it back?** `node tools/gpu/blame.mjs slaughter` leaves something else out every second and a half of a live fight, in shuffled order on one machine: the pixels, the interface, the after-effects, the shadows, the crowd, the whole scene, all drawing. The frame rate of each says which of them the rest is waiting for. The `card ...` label runs it too.

**The interface costs frames too.** On three shared Macs in December 2026, hiding `#ui` during the slaughter gave a third more frames. Marks over the foes that were repainted in every frame were part of it. Whatever changes in every frame should only be moved, scaled and faded (`transform` and `opacity`), never blurred, clipped or redrawn.

**Where does the processor's time go?** `node tools/gpu/profile.mjs slaughter` lets the bot play on in real frames and weighs every function, in milliseconds a frame. The `card ...` label runs it too. A scene held still costs the processor little; only this shows what a moving fight adds.

## What each way of making noise costs
`node tools/gpu/noise.mjs` times `src/render/noise.ts` against three.js's own. On GitHub's Apple chip, twelve readings for each pixel at 1080p take 8.0 ms with three's at any distance. A stored volume without the fade took 0.9 ms near and 56 ms far; Perlin's noise without a volume or a branch took 6.6. With a small volume that goes quiet where it cannot be seen it is 1.5 at any distance.

## What reading the scanned stone costs
`node tools/gpu/scans.mjs` times `readScan` in `src/render/skins/scans.ts` against reading all three planes everywhere. On GitHub's Apple chip, four layers over a 1080p picture took 2.9, 13.7 and 6.6 ms (near, middle, far) with every plane read. Leaving out the planes that carry almost nothing takes 1.0, 1.4 and 1.0 on a face that points one way, and saves nothing beyond the near distance on one that points three ways. Telling the card how the picture shrinks (`grad`) so that the branch is strictly correct took 2.6 to 3.4, and up to 15 on a corner.

## Check culling without a GPU

Run `node tools/gpu/culling.ts` from the repository root. The probe builds fixed solids and selected procedural scenery for Gym, Elements, Malebolge and Cocytus. It looks in both directions at each waypoint and tests the directional shadow camera separately. For every mesh dropped by the box test after the sphere passes, it checks every referenced vertex against a common separating frustum plane. It fails if it cannot prove the rejection.

The 31 December sweep covered 942 player views and 471 shadow views. Of the selected geometry it removed 243 camera submissions and nine shadow submissions. For a rendered spot check, run `node tools/shot.mjs lust --at 0 --w 640 --settle 2 --port 5387 --out shots/lust-culling`. Against main at 14c4b556 this opening frame went from 2,175,695 to 2,074,617 triangles with 442 calls in both captures. Software rendering, 640 × 360, tick 2. This does not measure frame pacing.

Use the FX, combat and scenery tests for delayed particles, pool wrap, camera reversals, moving wings, wind paths, wall tiers and shadow bounds. Before tightening anything else, compare production frame times on the same hardware and inspect camera cuts and low-angle shadows. Keep moving characters, telegraphs and transparent effects visible until their complete motion can be bounded.
