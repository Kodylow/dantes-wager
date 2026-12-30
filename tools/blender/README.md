# Dante's animation studio
A whole performance is drawn on Dante's own body as key poses, a motion model acts what lies between them, and the chain is simulated link by link. The game then plays body and chain by the same clock as the blows.

1. `chain.py`: the key poses, where the end of the chain is wished, and `warp`, which sets the performer's seconds against the game's.
2. `poses.py`, `sheet.py`: the poses as drawings. Look before going on.
3. `act.sh`, `act.py`: Kimodo acts the way from pose to pose on a rented card, weighing the poses five ways. Many takes, one is picked.
4. `polish.py <take> <out>`: hands and feet where the poses put them, wrists as a wrist can.
5. `act_out.py chain:all <take> <out.jpg|mp4>`: the finished performance with its chain, seen in Blender. `links.py` is the chain; `joints.py` keeps every hinge a hinge.
6. `bake.py <dir> chain:all=<take>=hero/chain ...`, then `sh tools/assets/pack.sh <dir>/chain-raw.glb public/assets/anim/chain.glb` and copy `chain.json`, `chain-lines.json`, `chain.bin` beside it.
7. `node tools/blender/measure.ts <dir>/chain-raw.glb`: every joint past `LIMITS` in `src/render/body/man.ts`, by picture.
8. In the game: `node tools/warrior.mjs --want gate --bare 1 --film 1`, and against a horde `node tools/film.mjs slaughter --who chain --seed 42 --from 26.7`.

Blender here is the `bpy` package in a Python 3.13 venv; EEVEE draws without a graphics card once `libegl1` and `libegl-mesa0` are installed.

## Without a chain: the sword
`sword.py` holds the same kind of table for the four cuts, the heavy and the riposte (`act.py keys sword:combo ...`). Hand turns are asked for only at the hits and the wound poses; asked for at every key they break the wrists. Polish the take, then `clip.py` makes `anim/sword.glb`, and the rows in `src/render/body/blows.ts` put it on the game's clock. At the tick that counts the blade must just be entering him, because the hit stop draws it on. Prove it with `node tools/cuts.mjs light1,light2,light3,light4 --d 1.5,2.4,3`.
