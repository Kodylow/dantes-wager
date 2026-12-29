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

Walking, falling and being hit need no path: a sentence is enough.
