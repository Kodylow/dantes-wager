# Faces that live
A figure with a file in `public/assets/face/` blinks, looks about, breathes, frowns, snarls and speaks. Dante has one. Nobody has to call anything: `Skin` hangs the face on the body and feeds it.

- `controls.ts`: the 34 things a face can do, in the order of the file, and how each mood looks.
- `life.ts`: what he does with them. Pure numbers: blinks, eyes that dart and settle, breath, a gasp before he speaks, bared teeth at a blow, shut eyes when he is hit. All the figures for the feel are here.
- `lips.ts`: the mouth of every recorded line, from `assets/face/lips/<canto>.bin`.
- `face.ts`: draws it: light under the skin, an iris behind its cornea, a glint, a mouth that is dark inside. Four draw calls close by, two beyond 6 m; nothing moves beyond 25 m.

## In a scene
His mood follows from his pose (`beg` is fear, `weep` grief, `level` wrath: `moodOf`). To say otherwise, put `mood: 'scorn'` on the cast member, or on one of his acts to change it during the shot. `eyes` turns the eyes too. Lips need nothing: the line's own recording moves them.
A face is worth a close-up: `fov` 24 to 30 from about a metre, the light to one side of him.

## A new or changed recording
`tools/voice/lips.py` (its head says how). A test fails for any recorded line without lips.

## A face for somebody else
1. Pictures of him, and a GNM Head v4 fitted to them: a folder like project files `dante/head2` (its README says how), then `visage.py` for the skin.
2. `python3 tools/assets/face.py <that folder> <visage.npz> out.glb [his body, unpacked]`, then `sh tools/assets/pack.sh out.glb public/assets/face/<name>.glb 2048`, and a `<name>.credit.json`. With his body given, ears and nape are drawn in as they are there.
3. One line in `FACES` (`src/render/assets/index.ts`): the file, and which squares of the body's picture hold the still head it replaces. His body needs the bones Head and Neck1.
The recorded lips serve every face made this way. The beard, brows and scalp are found in the skin picture by where they are dark; for a woman, look at what `beard()` finds and leave it out.

## To look at one
`node src/render/face/look.mjs wood.virgil:2:0.4 --as rest,wrath,blinkL=1+blinkR=1,say:1.65.66.dante@0.5 --side 35`: close-ups in the light of a real scene.
