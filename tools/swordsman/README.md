# Sword blows learnt by a machine
No recording of a swordsman was bought or copied. Video models know how a man cuts; the motion model of `tools/assets` does not. So:

1. `film.py NAME MODEL SECONDS RESOLUTION SEED prompt.txt`: a masked man in an empty studio does ONE blow at quarter speed, still camera. `x-ai/grok-imagine-video-1.5-lite` costs $0.24 a film. Ask for one blow only: in chains of four the man doubles. Prompts and films are in the project files, `swordsman/`.
2. `card/watch.sh <films> <takes>` on a rented card: NVIDIA's GEM-X turns each film into 77 joints (code Apache-2.0, weights NVIDIA Open Model License).
3. `steel.py film take out sheet.jpg`: finds the blade itself in every picture. Look at the sheet: the red line must lie on the steel.
4. `fit.py take out --from .3 --fast 18`: the pose of `figure.py` (82 kg, every joint inside a man's limits, a wrist of two hinges) nearest to the film, edge first through the cut, at a man's speed. `--fast` is the speed of the point in m/s.
5. `card/learn.sh <clips> <out> <minutes>` on a rented card: thousands of copies try to do it under gravity, on their own feet, with a sword of 1.25 kg (`learn.py`).
6. `trial.py <folder> <work>` puts any of them on Dante, then `node tools/swings.mjs <names> --acts <work>/acts.json [--measure]` films or measures him.

`show.py` draws the bare figure; `give.py` turns a performance into a take for `tools/assets/clips.py`.
For another weapon change `SWORD`, `GRIP` and `TILT` in `figure.py`, and the length `steel.py` looks for.
