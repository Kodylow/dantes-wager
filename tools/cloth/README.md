# Clothes that are pieces of their own
Dante's hood and cloak are not part of his body. Each is cut from a flat pattern, hung on him, and moved in the game by its own simulation, so its folds are real ones.

1. **Pattern and hanging**: `hood.py`, `cloak.py` say how the cloth is cut (all lengths in metres), where it is sewn and pinned, and where it starts. `drape.py` hangs it: coarse first, then every square in four, three times over, to a third of a millimetre. On a rented card all four steps take about a minute (`job.sh` in the bucket's `cloth/` folder); one step runs here in half a minute: `python3 hood.py <dir> 1`, and `hood.png` shows it on him.
2. **To the game**: `python3 sew.py <dir> <dir of the hung cloth> x public/assets/cloth/hawk` makes the coarse grids, the finer skin with its rolled and worn hems (31,000 triangles, one draw), and three pictures: dye, creases, and roughness, gold and sign.
3. **In the game**: `src/render/assets/drape.ts` moves the grids (no three.js in it, tested by `drape.test.ts`), `worn.ts` lays the skin over them on the card. The body is `body/<suit>-bare2.glb`, worn only when his face and his clothes are all there; which suits have clothes stands in `CLAD` in `index.ts`.
4. **Look**: `node tools/cloth/see.mjs --at 300,330 --eye "0.9,1.6,3/-0.9,1.6,-1.5"` photographs him in the one fight of the Dark Wood.

`<dir>` holds the body's arrays: `node arrays.mjs public/assets/body/hawk-bare2.glb <dir>/hawk-raw`, and his head: `node arrays.mjs public/assets/face/hawk.glb <dir>/face`, then `python3 head.py <dir>/face <dir>`.

**The skirts of his coat** are four leather panels: `coat.py` cuts and hangs them (`job-coat.sh` on the card, two and a half minutes; `<dir>` from `hawk-bare2.glb`, which has no skirts of its own), `sew_coat.py <dir> <dir of the hung panels> public/assets/cloth/hawk-coat` makes the files. A further garment is one more set of files and one more name in `CLAD`.

What was learnt
- A cloak needs far more cloth than the space it fills (hem 2.3 m, cord 0.78 m gathered to 0.5 m). A slab with painted pleats never moves like wool.
- More rounds for every finer step (8, 16, 40, 90), or the cloth stretches under its own weight and wool looks like silk.
- The edge about his face must be cut to the length it is drawn along, or it ripples like cord.
- The hood keeps the folds it was hung in and only sways; the cloak has the pattern's own lengths and makes new folds as he moves. So the cloak's picture of creases is faint, and nothing about its folds may be painted into its colour.
- Cloth is hung in the order it is put on: the cloak first, then the mantle over it, or they run through each other.
- Steel comes through cloth at every bend unless it has room: `tucked()` in `sew.py` says how far each part of the armour draws in under cloth that lies on it, and `tuckIn()` does it once at load.
- Leather folds like wool when its pattern has too much width: 1.34 times at the hem is a coat, 1.6 a pleated kilt.
- Lay the arrays of the body he wears now beside the old ones (`node arrays.mjs hawk-bare2.glb <dir>/bare`): `sew.py` draws in the plates of both. Do it again when that body changes. The mantle also lies on two rods, one in each upper arm (`sleeves` in `worn.ts`).
- Cloth that is moved on the processor must say where it was a picture ago (`STIRRED` in `src/render/post/stir.ts`), or past frames smear it.
- Judge it close, under the light of a scene, from the front, the side and the nape: the fight's camera hides black hems and holes.
