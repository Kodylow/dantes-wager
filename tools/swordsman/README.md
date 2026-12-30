# Sword blows learnt by a machine
No recording of a swordsman was bought or copied. Video models know how a man cuts; the motion model of `tools/assets` does not. So:

1. `film.py NAME MODEL SECONDS RESOLUTION SEED prompt.txt`: a masked man in an empty studio does ONE blow at quarter speed, still camera. `x-ai/grok-imagine-video-1.5-lite` costs $0.24 a film. Ask for one blow only: in chains of four the man doubles. Prompts and films are in the project files, `swordsman/`.
2. `card/watch.sh <films> <takes>` on a rented card: NVIDIA's GEM-X turns each film into 77 joints (code Apache-2.0, weights NVIDIA Open Model License).
   For a parry let a long padded pole swing in from outside the picture: with something real to meet, he beats it aside; without it he only waves.
3. `steel.py film take out sheet.jpg`: finds the blade itself in every picture. Look at the sheet: the red line must lie on the steel.
4. `fit.py take out --from .3 --fast 18`: the pose of `figure.py` (82 kg, every joint inside a man's limits, a wrist of two hinges) nearest to the film, edge first through the cut, at a man's speed. `--fast` is the speed of the point in m/s.
5. A chain is filmed one cut at a time, each film begun from the last picture of the one before (`film.py next FILM SECONDS out.png`). `chain.py out.npz a.npz:from:to ... --ease 12` joins the fits with his feet left where they stand, `pace.py in out picture:second ...` sets when each cut lands, and `polish.py in out` takes out what no body can do (jumps, sliding feet).
6. `trial.py <folder> <work>` puts any of them on Dante, then `node tools/swings.mjs <names> --acts <work>/acts.json [--measure]` films or measures him, and `node tools/cuts.mjs` says whether the steel goes through the man.
   A man who is **struck** goes another way: no steel to find. `react.py take out --from .2 [--quick a:b:k]` fits him, lets him fall under his weight and lays him on the floor; then `give.py out take --faces 95`, and `tools/assets/clips.py` with a list of `man/...` clips. All `man/` clips run at half speed: two clip seconds are one of life.
7. `card/film.sh <tree.tgz> <out> "<command>" ...` runs any film tool on a rented card in real WebGPU: a 34 s fight in about a minute.

`card/learn.sh` and `learn.py` are a further step, not used by any clip yet: thousands of copies try the take under gravity, on their own feet, with a sword of 1.25 kg. A clean take from step 5 did not need it.

`show.py` draws the bare figure; `give.py` turns a performance into a take for `tools/assets/clips.py`.
For another weapon change `SWORD`, `GRIP` and `TILT` in `figure.py`, and the length `steel.py` looks for.

The spear of Achilles is made the same way by `spear.py`: the films show where both fists are, and the shaft is laid through them (`also` and `first` of `fit.py`). `python3 spear.py <takes> <fits> [names]`, then `python3 spear.py bake <fits> raw.glb` and `tools/assets/pack.sh`. `tools/blender/spear_sheet.py` draws a take on Dante; `node tools/swings.mjs pierce1,pelian --arm spear` films the blow in the game and `node tools/cuts.mjs pierce1` says whether it goes through the man.
