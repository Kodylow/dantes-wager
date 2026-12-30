# Long finishers
Three and a half to four seconds of the watcher's own time, two bodies locked together, one movement that never stops, with one moment that makes somebody watching shout. Data in the sim, bodies in the renderer, one player for all of them.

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

## The best way so far: one unbroken recording
`lantern` is the model. Both bodies are one captured-style clip each from the first step to the last, so there is no join to see.
1. Draw both in `tools/assets/finishers.py`: where each walks and turns, where the hands and the blade go, how high the hips are. Begin where a fight leaves them: Dante on guard, the foe on his knees (hips at 0.54).
2. `motion.py` makes the bodies (about 50 s for three takes on a processor). Let Dante be the model's work whole. A dying man is not its strength: it lets him drop too soon, so his kneeling, bowing and falling are laid over it in the lock.
3. The lock, a function in the same file: a hand on the hood, his hand on that wrist, the edge through the arm and the neck. It prints how far each was off; over 0.2 m, change the drawing and not the lock.
   Then `wrists.sound()`: it keeps both wrists and forearms inside a man's limits (60 degrees to palm or back, 38 to the little finger, 20 to the thumb) for the whole clip. If the blade then does something dull, the stroke was drawn wrong: the forearm leads and the blade follows it round. Kody saw the old wrists at once (2026-12-29).
4. `clips.py finish <takes> finish.glb`, `pack.sh`, into `public/assets/anim/`. Then the two rows, with `takes('<id>', [[0, 0], [dur, dur]])` and a `lens`.

What the most admired finishers of other games have in common, and ours are held to:
- Short. DOOM's makers found 30 to 60 frames right for a glory kill: longer, and the player feels removed from the fight. Ours are longer, so they must never stand still.
- The blade is seen inside the body for a moment, then torn out (God of War). The stop is on contact and nowhere else.
- One idea that can be told in a sentence, and one that only this hero would do.
- The victim fights it: he claws, bows, is dragged. A man who waits to be killed is a dummy.
- The first blow comes out of the fight and the last step goes back into it. No reset, no pose held for applause.
- The body falls the way it was hit, and is still falling while he walks away from it.
- What Dante says goes over the walk away. Never stretch a movement to fit a line.

## Silent kills and named men
- `when: ['behind', 'unaware']` is offered only where a blow would have been a silent kill, with clear floor about the foe (`Fight.quietly`). No line, no lowering of the body, no closing of eyes: those belong to one man.
- `named: 'pazzi'` in the row and `name: 'pazzi'` on an enemy in a level keep a finisher for that man, and he always gets it. `miser` is a kind of man: the souls of Avarice stoop for a coin.
- Nothing from outside strikes while a long finisher runs, so a silent kill is not broken by arrows.
- A cut whose `way` points down lets the head drop where it is instead of flying up.
- A new recorded clip needs its two or three lines in `tools/assets/takes.json`, or the raw take is packed.

## The first of its sort
- `first: ['brute']` in a row keeps it for the first of that sort he ever kills (`typeOf` in `src/sim/known.ts`: a name, a guise, `throng` for one of the many, or the kind). The blow that would have killed holds the foe on its feet instead (`Fight.due`), and the finisher begins a tick later. No room, off the ground or out of reach: it dies as usual, and the debt stands. Who has been met and killed is kept beside the save.
- Every finisher asked for by name runs at its own pace, also on one of the many. Before, those ran at 1.9 times the speed.

## The end of a fight
- `last` ends a fight on open ground: `when: ['standing']`, so the game never picks it; whoever stages the fight calls `s.fight.finish(foe, 'last')`. The foe is on his feet, 2.2 to 2.8 m before Dante, facing him, with 4 m free behind him. 6.3 s, one lens.
- See it where it belongs: `node tools/execution.mjs last --level wood --spot 0,0,3,0 --film`.

## Drawn in Blender
- Two bodies in one room: `tools/blender/pair.py` shows key poses, or takes, of Dante and the foe together, with the sword in his hand (it needs `stage.py`, `pose.py` and `act.py` of the Blender studio beside it). `felled_hero.py` and `felled_foe.py` are such key poses. The motion model acts between them, and `finishers.py` locks hands, steel and boots.
- `node tools/steel.mjs <id|all> --log`: is the edge in the body at each cut, and where does it pass? Run it on every finisher that is touched. With `--way folder` it also writes where hilt, steel and limb are, moment by moment. The nearest way from the steel to the middle of the limb is what a `shift` bind wants: `{ do: 'shift', hand: 'hero.R', by: [right, up, back], from, to, in, out }` moves the hand and the sword in it aside for as long as the cut lasts, and leaves the rest of the movement as it was. If the steel is there a moment early or late, move the beat, not the hand. For a swing at the wrong height altogether, lead the sword (`do: 'sword'`) and let the hand `grip` it.
- `wield`: a severed arm whose hand still holds its sword, used by Dante (`torn`). The sword is always the weapon in a finisher, whatever he holds otherwise.

## A beast's death, drawn whole
No model of men's motion can act a hound. `unseam` is the pattern.
1. `tools/blender/<id>_foe.py`: `GAP` and `KEYS`, whole poses on the stage in metres. Hips and ribs are placed and turned, each paw is either planted in the world (`'w'`) or carried with the body (`'b'`); `tools/assets/prey.py` solves the rest. Give every leg something to do in every key: dead legs trail, live ones push.
2. Dante's half is a man's: `<id>_hero.py`, acted, then locked against the beast's belly, jaw and skull in `tools/assets/finishers.py` (`None` for the foe's size in `PAIRS`).
3. `python3 tools/blender/hunt.py out.jpg <hero> <id>_foe` shows the two together. Name it in `KILLS` in `prey.py`; `paws.py` bakes it into `hound.glb`.
4. `prey: '<id>'` in the body file. `rip: [[second, how far open], ...]` opens its belly: the wound is in the hide's own material, the blood runs from the open edge and what hangs out of it is three ropes (`fight/coils.ts`). `maw: [strains, gives, until]` is for jaws pulled apart (`jaws.ts`).

## A demon's own lash
`cord: { ... }` in the body file says when the scourge is round his arm, when the hand that held it is off, when it goes round the neck, bites and is let fall. `fight/cord.ts` works out from the bodies where each link is held; the rest of the rope swings and lies by itself (`Strand.tied`). See `cords.ts`.

## An arrow, wings, and a way through the air
- `shaft: { ... }` puts one arrow through a kill: loosed, turned aside, nocked again, taken from the quiver, in, driven home (`fight/shaft.ts`, see `notch.ts`). What hangs on a foe goes with the bone it hangs on while a clip plays (`load` and `slung` in `src/render/body/actor.ts`).
- `wings: { lost, keys }` beats, folds and lays down the wings second by second, and says which one is cut off (`fallen.ts`). Lay the last one on the ground: too low a `sweep` buries it.
- `LIFT` in `tools/blender/fallen_hero.py` and `fallen_foe.py` is the way up and down for both men: the motion model acts them on the ground, and the lock carries them.
- `fight/weight.ts` is a round stone that comes up, rolls over a head and lies there (`miser.ts`).

## To film one
Open the pictures and look at them; port, folder and size are options.
- `node tools/execution.mjs <id> --at 0.3,0.7,1.5`: moments through its own camera, on one sheet.
- `--view side|other|front|back|top|quarter --light 1`: from a fixed place, to judge the bodies. Do this first.
- `--level violence --spot 2.5,-46,-263.5,45`: somewhere else, for a drop or a pool. Four numbers: the foe's place, and which way Dante faces.
- `--film --sound only`: just the sound, as 48 kHz stereo `.pcm`. Quick on a machine with no card; picture and sound together are slow on a small one.
- `--film`: an mp4 as it is seen, stops and slow motion included, and a sheet of five frames a second.

It runs in the arena through the real game, whether or not the sim offers it yet.

## What good looks like
- At a glance, and at twice the speed, every shot says what the hands and the steel are doing. If a cloak or a back fills the lens, move the lens.
- No cuts. One lens that moves with the blow, low rather than high. Kody saw the cuts, five to seven in six seconds, as choppy (2026-12-29).
- No freezes either: a hold is 4 ticks on the kill and 2 elsewhere at most (`HOLD` in `types.ts`), whatever a beat's `ticks` say, and the picture eases into it.
- `node tools/framed.mjs <id|all> --log` plays it in the open, by walls, in a corner and beside a pillar, and says when Dante or the other man is out of the picture. The player turns the lens and draws it back by itself to keep both in (`both` in `src/render/fight/execution.ts`), but a lens that is planned right needs none of that.
- `node tools/execution.mjs <id> --smooth --log --fps 18` says where it still jerks: stops, cuts and joints that jump. Try 18 and 60 frames a second.
- Keep to one side of the line between them. Cross it on a contact, if it buys something.
- Steel is seen to go in, to stick for two or three frames, and to come out. What is cut off leaves on that very frame, along the cut. The shot never changes on the kill.
- One still: slow, one push in, the victim's face and the threat both in the frame. Hold on its fear. Then the kill at full speed and whole, in a wider shot, with what comes off leaving the frame.
- The rest is weight: a stop on each contact, dust where a knee lands, blood that goes the way the blade went.
- No human faces close: hoods, helms, hands, backs.
- With reduced motion the player drops the shortest cuts, the shake, the roll and the soft focus by itself.

Two effects reach past their own beat. `pour` lights the foe from within (`look.fire` in `skin.ts`): it runs from the throat to the belly in 0.75 s, and lasts until the `burst`. A kill beat's `way` is a throw as well as a direction: length 1 is a common blow, and `furnace` throws half a body with 2.6.

A grown body whose head hangs before its breast needs its own cut (`HUNCH` in `src/render/body/sever.ts`) and its points tied along the same plane: `node tools/assets/nod.mjs <body.glb> <gltf-transform folder>`, once, on a freshly packed body. Without it horns stay hanging in the air, and a raised arm hauls up the flank.
