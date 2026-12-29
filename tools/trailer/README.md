# The trailer
88 seconds, narrated by Dante in lines of the poem only. `cut.json` is the whole of it: shots, effects, voice and levels, in beats of 0.6 s. Change a shot's `film` and `from` and nothing else moves. `weak` says what is still wrong with a shot.

State at 22:37 UTC on 2026-12-29: paused by Kody until the Dark Wood fight is good enough. The pictures were judged from still sheets only; nobody has yet reviewed the shots in motion for physics faults, or heard the mix. Dante's fighting shots all show his old body and want filming again.

Films, voices and the last mix are in the project files under `trailer/`. With `P=/mnt/project-files/trailer`:
1. `node tools/trailer/score.mjs music.wav` and `node tools/trailer/score.mjs effects.wav --effects --port 5481`
2. `python3 tools/trailer/mix.py $P/films music.wav effects.wav $P/voice mix.wav` (also writes `mix.vtt`, the captions)
3. `python3 tools/trailer/build.py $P/films trailer.mp4 --sound mix.wav` (`--draft` for half size)

A shot's `sound` needs `<film>.wav` beside the film: `tools/film.sound.mjs` run on a checkout of the filmed commit with `trailer/bare-sound.patch`, which leaves out music and Dante's fight lines.

Not made yet: the title card, captions burned into the copy shown outside the game, and the files for the home screen (`public/assets/home/trailer.mp4` 1920x1080 under 30 MB, `trailer.vtt`, `trailer.webp` 1280x720). Credit the voice: "Built with Fish Audio" for 1.1, 1.2-3, 1.54, 2.3-5 and 3.9; VoxCPM2 (Apache-2.0) for 5.28, 34.25 and 34.139.
