# Long finishers
Four to five and a half seconds, two bodies locked together, cut like a film, with one moment that makes somebody watching shout. Data in the sim, bodies in the renderer, one player for all of them.

## To add one
1. `src/sim/combat/executions/<id>.ts`: `export const <id> = make({ ... })`, and a line in `index.ts` there. The id is that name everywhere. Copy `scissors.ts`.
   - `gap`: metres between them at the start, face to face. `dur`, `kill`: seconds. `end`: where he has got to when it is over, on the stage, and degrees turned to his left. The simulation walks him there while it runs (if the place is free), so the crowd and the waiting camera follow; his body stays on the stage, where the keys move it.
   - `beats`: what happens when. `kind` picks the effect and the sound; `ticks` holds both bodies that many 1/60 s; `slow: [share of speed, seconds of the clip]`; `on` is a bone (`foe.Neck2`) or a sword's point (`hero.tip`); `way` is where the blood goes. The beat at `kill` says what is `lost`.
   - `on`, `room`, `when`, `tier`: which foe, how much floor, what the place must offer (`fire`, `wall`, `ledge`, `pair`, `behind`, `last`, `lying`). `pick()` knows no names.
   - `verdict`: what Dante says. `says` are line ids of `src/story/verdicts.ts`; `blow` is the place in `stops` of the blow that ends the sentence; `after: true` is said over the body.
   - `lens: { on, keys: [[second, eye, look, field of view], ...] }`, with `shots: []`: one moving lens, a smooth curve, which is how new ones are made. It comes out of the play camera and goes home to it by itself, so neither needs a key.
   - Or `shots`, the older way: from 0 to `dur` without a gap. They are not cut: the lens glides from each to the next, never more than about a sixth of a turn round the two. The stage: he starts at the origin looking along -Z, his right is +X, the foe is at z = -gap.
2. `src/render/body/executions/<id>.ts`: `export const <id>: Cut`, and a line in `index.ts`.
   - Recorded: `takes: takes('<id>', [[0, 0], [dur, dur]], fallen)`, each pair a second of the finisher and a second of the clip; `fallen`, if it ends on the ground, is when it starts to go down. The clips are `finish/<id>/hero` in hero.glb and `finish/<id>/foe` in the foe's file, on one clock, and are shown exactly as recorded. `binds` then only moves swords and fingers: `{ do: 'carry', of: 'foe', by: 'hero.L', from, to }` puts the foe's sword in his left hand.
   - Keyed: `hero: H(bars, leftFoot, rightFoot)`, `foe: F(...)` from `kit.ts`, and `binds` for every contact (`bind.ts` has the list).
   - Both, which has given the best so far: `takes: { hero: act([...], go), foe: act([...]) }`. A recorded blow opens it and often ends it (`{ at, clip: 'hero/heavy', hit: [3.3, 0.84] }`: the clip's own contact at 0.84 s falls on 3.3), and `clip: null` hands the body to the keys between. `go` moves a recorded body about the stage: `[second, degrees left, right, up, back]`.
   - Somebody on a blade: `{ do: 'ride', who: 'foe', frame: 'hero.blade', ... }`. Its hips are placed on the steel and go where it goes. By the neck in a fist: `hang`. A sword left standing in something: `sword` along a path, then `leave`.
   - `lost` on a beat before `kill` takes that off a foe that still lives. After `kill` no beat has `ticks`: the death is the last thing that stops the world.
   - Through the crowd: `swing` in the sim row throws whoever the swung body passes (`turns` must say what the body file does), `ring` whoever is near when it dies. `when: ['crowd']` asks for three more close by, and the crowd presses in on him before a `swing`. Film with `--level slaughter --crowd`. See `threshed.ts`.
   - Two foes: `second: { at: [x, z, turn], dies }` in the sim row, `foe2: F(...)` in the body file, `lost2` on the beat at `dies`. It is keyed from its own place, facing its own way, and binds may name `foe2.Chest`.
   - What came off, in somebody's hand: `{ do: 'trophy', who: 'foe', part: 'head', by: 'hero.LeftGrip', off, turn, v }`; at `to` it is let go at `v`.
   - Ice: `frost: [[second, 0 to 1], ...]`. Over half, a body does not bleed. Beats `freeze` and `shatter` go with it.
   - Wind: beat `gale` (a ring of dust, a swirl and its sound). `toss` flings what was in a hand, `raise` lifts a trophy.
   - Mud: beat `mire` opens a bog under the body and heaves it (`bog.ts`); `claw` stirs it. `taken: true` in the body file: the ground keeps him and no corpse is left. Keys keep every body on the floor, so to go under it takes a `ride` on the stage.
   - A beast: the hound has no man's bones. `beast: [[second, { neck, jaw, bend, ... }], ...]` drives the channels of `hound.ts`, a `ride` on the stage carries it whole (its frame is the ground under its middle), and binds may name `foe.Head`, `foe.Jaw`, `foe.Neck1`, `foe.Chest`. See `jaws.ts`. Nothing can be cut off it. Film it with `--level gym`.
   - Wings: `wings: { keys, lost }` for a foe whose body carries `userData.wings`. `keys` beat all four; each of `lost` takes one off, holds it in the hand of its side and lets it go. Beats `flail` and `pluck` are its sounds. Sweep them forward (below 0) when he stands behind, or they hide him. See `plucked.ts`; film it with `--level proving`.
   - Stone: `vise: { at, keys }` brings two slabs up out of the floor and shuts them (`vise.ts`). Beats `quake`, `grind`, `clap` and `sink` go with it. See `tomb.ts`.
   - Water: `globe: { from, shut, red, burst }` sends water from his left hand up the foe and shuts it round his head; blood clouds it from `red`, and it falls at `burst` (`globe.ts`). Beats `splash`, `drown` and `spill` go with it. See `drowned.ts`.
   - From the air: `loose: 1` with `y` over 2 lifts a body clean off the floor; beat `thunder` lights the sky behind him. With `ring` the crowd comes in under him first, and the ground heaves as far as it reaches. See `lightning.ts`.
   - Fire: `brand: { from, all, out }` in the body file: his blade burns from the hilt out, whole at `all`, and every stroke leaves a sheet of flame. Beat `kindle` goes with it. See `flaming.ts`.
   - Only for some: `sin: ['mired']`, by the ids of `src/sim/arsenal/sins.ts`; `when: ['fire' | 'ice' | 'earth' | 'water' | 'wind']` is what he holds in his hand.
   - A body of another size is cut where `GREAT` in `sever.ts` says, by its own joints.
3. A new kind of beat: add it to `BeatKind` and give it a case in `fire()` in `src/render/fight/execution.ts`, and a sound in `src/audio/sfx/execution.ts`.

The clock is `sim.player.t`, in seconds of the clip, and the id is `sim.player.fin.id`. Slow motion changes how fast that clock runs (`pace(entry, t)`), never the clock's meaning.

## To film one
Open the pictures and look at them; port, folder and size are options.
- `node tools/execution.mjs <id> --at 0.3,0.7,1.5`: moments through its own camera, on one sheet.
- `--view side|other|front|back|top|quarter --light 1`: from a fixed place, to judge the bodies. Do this first.
- `--level violence --spot 2.5,-46,-263.5,45`: somewhere else, for a drop or a pool. Four numbers: the foe's place, and which way Dante faces.
- `--film`: an mp4 as it is seen, stops and slow motion included, and a sheet of five frames a second.

It runs in the arena through the real game, whether or not the sim offers it yet.

## What good looks like
- At a glance, and at twice the speed, every shot says what the hands and the steel are doing. If a cloak or a back fills the lens, move the lens.
- No cuts. One lens that moves with the blow, low rather than high. Kody saw the cuts, five to seven in six seconds, as choppy (2026-12-29).
- No freezes either: a hold is 4 ticks on the kill and 2 elsewhere at most (`HOLD` in `types.ts`), whatever a beat's `ticks` say, and the picture eases into it.
- `node tools/execution.mjs <id> --smooth --log --fps 18` says where it still jerks: stops, cuts and joints that jump. Try 18 and 60 frames a second.
- Keep to one side of the line between them. Cross it on a contact, if it buys something.
- Steel is seen to go in, to stick for two or three frames, and to come out. What is cut off leaves on that very frame, along the cut. The shot never changes on the kill.
- One still: slow, one push in, the victim's face and the threat both in the frame. Hold on its fear. Then the kill at full speed and whole, in a wider shot, with what comes off leaving the frame.
- The rest is weight: a stop on each contact, dust where a knee lands, blood that goes the way the blade went.
- No human faces close: hoods, helms, hands, backs.
- With reduced motion the player drops the shortest cuts, the shake, the roll and the soft focus by itself.

Two effects reach past their own beat. `pour` lights the foe from within (`look.fire` in `skin.ts`): it runs from the throat to the belly in 0.75 s, and lasts until the `burst`. A kill beat's `way` is a throw as well as a direction: length 1 is a common blow, and `furnace` throws half a body with 2.6.
