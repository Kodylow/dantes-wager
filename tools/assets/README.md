# Bodies, weapons and motion
Real, openly licensed models and motion made for each blow, on one skeleton. Everything ends up in `public/assets`, and every file there has a credit beside it (`<name>.credit.json`, or one `credit.json` for a folder). `tests/assets.test.ts` fails without it. Only CC0, CC-BY, MIT, Apache-2.0 or our own work.

## In the game
`src/render/assets/index.ts`: `await prepare()` once, then `makeRig('umbra')`, `rig.hold('Right', 'corpse-sword')`, `rig.clip('umbra/cut')`, `marksOf('umbra/cut')`, and `rig.update(dt, wind)` after the pose is set, for the cloth. Each rig is one skinned mesh and one material: one draw, plus its shadow.

## The skeleton (`canon.py`)
Metres, Y up, facing -Z, the left hand towards -X. At rest it stands in a T with no rotation anywhere, so any clip plays on any body. `RightGrip` and `LeftGrip` hold weapons: the grip at the origin, the point towards -Z, the edges along X. `Hips` moves in units of the body's own hip height; `makeRig` scales it. `Root` carries the path over the ground. `Cape*` and `Skirt*` are cloth and belong to `springs.ts`; no clip touches them.

## Making a body
Needs `pip install bpy numpy pillow scipy` (Blender as a Python module). Put the models named in the credits into a folder as `<first 8 letters of the id>.glb`; they come from [Objaverse](https://huggingface.co/datasets/allenai/objaverse), 700,000 models with a licence each, no account needed.
1. A recipe in `bodies.py`: which meshes, which colours, what to drape. `python3 tools/assets/bodies.py hero <sources> raw.glb`. `weapon.py` does blades.
2. `sh tools/assets/pack.sh raw.glb public/assets/body/hero.glb`: WebP and Meshopt, about 7 times smaller.
3. `node tools/assets/look.mjs out.png "body=/assets/body/hero.glb&spin=1&n=4"` and look at it.

## Making a blow
1. Draw the path of the blade in `strokes.py`: where the hand is and where the blade points, moment by moment, and when it lands.
2. `motion.py` asks [Kimodo](https://github.com/nv-tlabs/kimodo), a model trained on 700 hours of captured motion, for a whole body that moves its hand along that path. About a minute a take on four CPU cores. Take more than one and choose.
3. `clips.py` puts both hands exactly on the hilt, spares the wrists, lifts the head, and writes the clip and its marks (`hit`, `plant`, `travel`, `root`).
4. Look: `look.mjs out.png "body=..&weapon=/assets/weapon/sword.glb&clips=/assets/anim/hero.glb&clip=hero/heavy&from=.3&to=1.2&n=8"`.

**Better, and now the way to do it: several blows as one movement (`combo.py`).** With the blade drawn for every frame the body only follows the hand, and each cut starts and stops by itself. `combo.py` asks for much less: a sentence, the hand and blade at each hit, the wound pose before each hit, and the guard at both ends. Hips, feet, shoulders and the left arm are the model's own.
- `make` a couple of dozen takes, `score` them (how surely each cut goes through what stands before him, and the right way), `wrists` holds the best to a man's limits, `score` again because that can weaken a cut, then `clip`.
- One clip, `hero/combo`, holds all four cuts. `src/render/body/blows.ts` cuts it at the branch points with `cuts()`, and `flow: true` lets it run through them at an even pace, so that each recovery is the next wind-up. Every contact stays at the tick `moves.ts` gives it.
- Look at it with `node tools/swings.mjs combo --slow 3`, and measure it with `--measure`: no wrist past 60 degrees, the point between 20 and 45 m/s.

Walking, falling and being hit need no path: a sentence is enough. **Write it as a sentence: "A person falls to both knees."** With no capital or no full stop the model ignores it and the body just stands there.

Walks and idles are recorded people instead: `stride.py` cuts loops from 100STYLE. The runs in it are too slow for a charge; those use a generated run.

## Two bodies at once
A finisher is two clips on one clock, `finish/<id>/hero` and `finish/<id>/foe`, begun face to face at the gap given in `pairs.py`.
1. Draw both in `strokes.py`. `path` is where each walks, `off` the left hand, `hips` how high he stands.
2. Make takes of each with `motion.py`. They will be close to the plan but not to each other.
3. `SEED=10 python3 tools/assets/pairs.py <takes> scissors` locks them (take 1 of the hero, 0 of the foe): hands close on wrists, steel goes where flesh is, he kneels, he topples. It writes take 7, which `clips.py` must not settle again.
4. Look at both together: `look.mjs out.png "body=..&foe=/assets/body/umbra.glb&clip=finish/scissors/hero&fclip=finish/scissors/foe&root=1&.."`. `took=1.05` moves the foe's blade to the hero's left hand at that second.

## Giants
`minotaur.py` makes a body in several meshes. The second UV set is (wound / 16, how deep), so one number opens a wound: hide skin where depth is over 1 minus how far it is open; what lies beneath is already there. `holds.py` lists places to climb. `PAGE=giant node tools/assets/look.mjs out.png "stand=1&scale=4.4&open=.6"` shows one at his true size.

## Beasts and giants: motion drawn by hand
No capture exists for a bull that walks on his fists. `keys.py` turns a few poses (where the hips, hands and feet are, how the hips, chest and head are turned) into a clip, with the limbs bent to reach and the weight ringing after a blow. `bull.py` is every move of the Minotaur in it: `python3 tools/assets/bull.py <minotaur raw.glb> <out.glb>`, then `pack.sh` as for any clips. A clip takes minutes to draw and a second to build, so use it wherever a body is held, helpless, huge or on four legs.
`damned.py` is what the damned do when nobody is killing them (`shade/plead`, `crawl`, `weep`, `sunk`, `drown`, `seat`, `prop`, `kneel`, `push`, `writhe`, `lie`, `reach`, `back`, `trip`, `fall`), written to `anim/damned.glb` and loaded with any shade; it also holds the archers `hooves.py` sets on their horses.

`rivals.py` is what the giants and archers do who come back (docs/RIVALS.md), run by `rivals.sh`. A clip there may say `aim=[(t, (right, up, forward)), ...]`: the wrist is turned so that the weapon points that way, which `keys.py` by itself does not do.

## Four feet
The three beasts of Canto 1 are grown: `greatbeast.py <wolf|lion|leopard> <body.npz> <head.npz> <raw.glb>` takes two TRELLIS.2 figures drawn from our own words, the body and the head by itself with its jaws open, and joins them on the skeleton of `beasts.py`. What was read off each figure (joints, middle line, where the head sits, where hair is long) is in `greatbeasts.py`. It writes a thin third skin, `pelt`, whose points say how long the hair is and which way it lies; `src/render/assets/fur.ts` draws that as real hair, all layers in one draw. `KEPT=1` takes the skins made before and is done in seconds; building all needs 10 GB. Then `paws.py` for the clips, `pawcheck.py <anim.glb> <raw.glb>` for loops that do not close, joints that snap and paws that slide, and `pack.sh` for both. Look at one with `PAGE=beasts node tools/assets/look.mjs out.png "file=/x.glb&who=wolf&yaw=-70"`. Pictures, words and scripts: project files `beasts/`.

The skeleton, and the hound: `beasts.py <leopard|lion|wolf|hound> <source.glb> <out.glb>` puts three sculpted animals onto one skeleton (1 unit is chest to rump) and grows what they lack: a mane, a ruff, fangs, starved flanks. Simplify the source first, never the result, because simplifying eats locks of hair. `paws.py <beast> <raw.glb> <out.glb>` moves them from where the feet fall: `stand`, `prowl`, `run`, `crouch`, `roar`, `sit`, `pounce`, `skid`. In the game `beast(id)` in `src/render/assets/beasts.ts` picks the clip from the gait and speed, and returns null until the body has loaded. `hound` is the wolf flayed: one surface and one draw a dog, its teeth, eyes and spines coloured by their points. `src/render/body/pelt.ts` wears it over the pose `hound.ts` works out, and shows the clips where it walks, runs or springs.

To see any foe in any state: `PAGE=foes node tools/assets/look.mjs out.png "kind=hound&poses=chase~7,leap@.6,snap@.4,stagger@.3,dead@.5&w=1500&h=500"` (state or blow, @seconds into it, ~metres a second).

## Wings
`wings.py <out.glb>` draws a pair of wings feather by feather, on the plan of an eagle's, with a bone in every flight feather; nothing is downloaded. `new Wings(rig.bone('Chest'), 'black' | 'white', reach)` in `src/render/assets/wings.ts` puts a pair on any body: set `open`, `lift`, `sweep` and `beat`, and call `update` after the pose.
- `cherub.py` makes the Black Cherub's burnt body and his other three faces (Ezekiel 1:10) out of our own lion and Minotaur and an eagle. `src/render/assets/cherub.ts` dresses a body in them; `src/render/arsenal/cherub.ts` moves the wings by what the sim says he is doing. Any level with a `cherub` among its enemies loads him.
- `src/render/assets/angel.ts` is the one sent from Heaven, for the arena and for the gate of Dis.
- `PAGE=winged node tools/assets/look.mjs out.png "cherub=1&body=cherub&yaw=20&tall=3&poses=0,.5,1,b.2,c"` shows them shut, open, beating and wrapped round.

- One script for each named figure: `ferryman.py` (Charon), `farinata.py`, `glutton.py` (Ciacco: fat laid on the bare man, bone weights by rule), `phlegyas.py`, `lovers.py` (Paolo and Francesca, one still group with wind-blown cloth) `cavalcante.py` (dressed, blown and painted with the tools of `lovers.py`) and `bertran.py` (a headless body and the head it carries).
- `grown.py`: figures grown by TRELLIS.2 on a rented card from pictures we made. See "A body from pictures" below.
- `asterion.py`, `cow.py`: the Minotaur grown the same way on the skeleton of `minotaur.py`, the hollow cow he breaks out of, sawn into boards, and the horn that Dante keeps. `KEEP=<folder> python3 asterion.py shape <raw.npz>`, then `body <raw.glb>`, then `pack.sh`; `QUICK=1` paints at half size, `KEPT=1` uses the last painting again. Paste the `sole` it prints into `src/render/guardians/asterion/body-bull.ts`.
- `dante.py` dresses Dante: one build for each suit of armour, on his own joints, with old gloves whose fingers close, a cloak in pleats, the sword and nine rings, and the laurel. `head.py` sets a head that was grown by itself in the hood: `HEAD=<head.npz>,<front.png>,<left.png>` before the command. It makes the cloak, gloves and coat tails of the next. A suit goes in by its name in `SUITS` (`src/render/assets/index.ts`), then `wear(id)` or `?suit=<id>`.
- `hawk.py` is Dante as Kody chose him: hood, body, head and gloves are separate figures, each at its own fineness, laid over each other. `python3 hawk.py <figures and cut-outs> <head dir> <sources> <out.glb>`; `BARE=1` makes `hawk-bare.glb`, without the head, hood, mantle and cloak that are files and cloth of their own, and `BARE=2` `hawk-bare2.glb`, also without the skirts of his coat and with whole trousers; `KEPT=1` keeps the painted maps in `/tmp/hawk-*.npz` (delete them when a shape changes). The raw figures are in the project's bucket (`dante/hawk`, `dante/head2`). `visage.py` paints the head from three pictures, front, three quarters and side. Learned on him: TRELLIS calls red wool metal, so red is always made cloth; steel shines like liquid if the picture's dents are carved a second time; and any scrap of coat with an arm's weights becomes a spike when the arm lifts (`gathered()` looks for them). The steel's normals come from `unfacet.py` (project files, graphics-cards/hf): `hawk-even.npz` and `hood-even.npz` lie beside the figures, `hand-back.npz` is the plate on his hands. The first quarter of the atlas (coat and legs) is lit from both sides in `skin.ts`, or the coat's inner layer shows as black holes when he walks. Threads, grain, scratches and pores are not in his atlas: `skins/close.webp` holds them (four squares side by side, hollows below), and `close()` in `skin.ts` lays them on at their true size, by where a point lies in the atlas and whether it is metal. `BARE=1` builds `hawk-bare.glb`: the same man without head, hood, mantle and cloak, for those who bring them as files of their own; the cloak's bones stay. `fleshed()` gives the bones of `src/render/assets/flesh.ts` (forearm and upper-arm twist, elbows, knees) their share of the skin.
- `bracers.py` and `greaves.py` build his arms and his legs below the knee in code (`BARE=1` or `2`): leather with straps, and plates that all share one sheet of steel painted by `lames` in `hawk.py`. If a part of him seems to be missing in the game, draw that part alone first: it may lie under the mantle, or in a square that `FACES` in `src/render/assets/index.ts` leaves out.
- `gear.py`: the iron of his other weapons, from grown figures: `python3 gear.py <figure.npz> spear|hook <out.glb>`. `sword` forges his sword on a grown hilt, with Inf. III 9 on one side and Par. XXXIII 145 on the other.
- `wear.py`: ages the pictures of a finished body and leaves its shape and skeleton alone: dirt in the hollows, blood, fine scratches, rust, bare edges and baked shadow. `python3 wear.py <raw.glb> <out.glb> [dirt] [blood] [size]`. Dante is worn at .7 and .25.
- After any change to `fiend.glb` or `fiend-far.glb`, run `node tools/horde/thin.mjs`, or the crowd is drawn as splinters.

The cutscene cast can wear a sculpted body too: give its entry in `src/render/body/cast.ts` a `skin` and it keeps every pose it has. Virgil, Homer, Horace, Ovid and Lucan have one (`bodies.py virgil`, and so on): one body, and a line each in `POETS` for the head, the turn of it and the colours. See one in any pose: `PAGE=foes node tools/assets/look.mjs out.png "who=virgil&poses=stand,point,reach,kneel,weep,stand~1.2"`.

Crowds who only wait (Limbo) are `throng.py`: six poses, a robe and a hooded mantle dropped on each by a cloth simulation, baked to three thicknesses with no skeleton. `throng(who, {...})` in `src/render/assets/throng.ts` draws hundreds in at most twenty draw calls, chooses by distance and leaves out whoever is behind the camera.
Crowds who move are `Crowd` in `src/render/assets/crowd.ts`, or `filmed()` in the same file where the graphics card works out the places (the 7,000 of the Gate). A clip may be named `a+b`: the legs of `a` under the arms and head of `b`. The shade comes in four thicknesses: `shade` (11,400 triangles), `shade-far` (1,900), `shade-mid` (530, from `shade-far` by `gltf-transform weld` and `simplify --ratio .27 --error .1`) and `shade-dot` (68, no texture, by `speck.mjs`).

## How Dante gets about
Running, turning, stopping, leaping, vaulting, climbing and dodging are not clips played one after another. `moves.py` asks Kimodo (Apache-2.0; what it makes is ours) for hundreds of takes along drawn paths: `python3 tools/assets/moves.py list`, then `make`, on a graphics card. `moveset.json` names the ones chosen, with the seconds that belong to the sim's own move; `python3 tools/assets/moveset.py <takes dir>` packs them into `anim/move.bin`. In the game `src/render/body/moves.ts` finds the moment most like how he stands and where he is going, `mover.ts` carries him from one to the next with his feet where they are, and `skin.ts` holds his feet to the ground (`tread`) and his hands to the stone (`clutch`). The sim is only read.
- A path over 14 m makes Kimodo lose the ground: keep to 12. For vaults and leaps fix only the start and the end (`loose`), make 20 seeds, and pick by eye: fewer than half leave the ground. Holding the hips to a height bends him double.
- `node tools/moves.mjs run,parkour,climb,jump,fight,roll --measure --leaps` says how far planted feet slide and names every joint that snaps in one frame. Without `--measure` it films them.

## A body from pictures
This is how every enemy, boss and named figure is made now. Needs `pip install bpy numpy pillow scipy xatlas scikit-image fast-simplification`.
1. **Two pictures**, from before and from behind, drawn from our own words (Z-Image-Turbo, then FLUX.2 klein for the back). Plain grey, even light, standing straight, legs apart, arms well clear of the body, hands open and empty, nothing long hanging between them. A face that will be seen close is a picture and a figure of its own.
2. **The figure**: TRELLIS.2 at 1536 from both, two or three seeds. Look at four sides of each. Common faults: two tails, a hole down the back, two bodies back to back.
3. **Joints**: `python3 tools/assets/grown.py look <figure.npz> sheet.png` finds them, marks them on four views and prints them. Copy the line into `WHO` and mend what is off. A joint belongs in the middle of the limb, from the side as well.
4. **Build**: `python3 tools/assets/grown.py <name> <figure.npz> raw.glb front.png back.png`, about two minutes. The pictures' own grain is laid back on the skin. `KEPT=1` tries other joints or weights without that wait.
5. `sh tools/assets/pack.sh raw.glb public/assets/body/<name>.glb 2048`, a credit beside it, the name in `CreatureId` and `MOVES`, and its eyes in `EYES` (skin.ts).
6. Look at it moving: `PAGE=foes node tools/assets/look.mjs out.png "kind=umbra&bring=<name>&poses=chase~4,attack@.4,stagger@.3,dead@.8&w=1600&h=600"`.

In `WHO`: `size` makes him larger than the 2.1 m all else is read at, `tris` (26,000 for a foe, 3,000 for one far off), `light`, `dirt` and `gore` (0 to 1), `metal=0` where nothing is iron, `flap` (a loincloth between the legs), `hold` (a box that goes with one bone: a tail, a pouch), `robe` (cloth to the ankles, see `penitent`), `cut` (a box thrown away).
What went wrong and why:
- Black specks: Cycles strikes so fine a skin from the wrong side at every other point. `laid` replaces it.
- Shreds under a coat: the figure has a second skin a few millimetres down. `bared` drops what no eye outside can see.
- Cloth that tears when a knee comes up: it was half leg and half skirt. Let it follow one or the other, with a soft border.
- Spikes: points of a hem or a sleeve that follow the wrong bone. Look at the T pose from four sides before anything else.
- Black leaves or ribbons: their faces look the wrong way, and the game darkens the back of any cloth.

## A face that lives
`face.py` makes the head a file of its own with 34 controls, mouth, teeth, eyes, lashes and beard, which takes the place of the still head on the body. `src/render/face/README.md` says how, also for somebody else than Dante.
