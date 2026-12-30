# The trailer, "One fall"
Two minutes, always going down, narrated only in lines of the poem. Every picture is the game itself: Kody saw a cut with generated film shots in it and wanted them all out (2026-12-30). `cut.json` is the whole of it: shots, effects, voice and levels, in beats of 0.6 s.

A shot has `id`, `beats`, `film` and `from` (seconds). Optional: `x` and `y` (0 to 1, which part of the film the wide picture keeps), `speed`, `light` (over 1 is brighter), `fade` and `out` (seconds), `still` (a picture in place of a film), `silent`. Effects and voices are placed in seconds; the score reads where shots start by their `id`, so keep the ids it names.

The films, the voices and the shot list with its history are in the project files under `trailer/` (`boss/`, `films/`, `voice/`, `one-fall/work/`). Put every film and `title.png` in one folder F, then:
1. `node tools/trailer/score.mjs music.wav` and `node tools/trailer/score.mjs effects.wav --effects --port 5481`
2. `python3 tools/trailer/mix.py F music.wav effects.wav VOICES mix.wav` (also writes `mix.vtt`, the captions)
3. `python3 tools/trailer/build.py F trailer.mp4 --sound mix.wav` (`--draft` for half size)

A film's own hidden cut near the start or end of a shot shows as a flash frame. Look for them with ffmpeg's `select='gt(scene,0.08)'` over each used stretch before showing a cut.

Films come from `tools/card/run.sh` on a rented card: 1920 wide, 60 frames a second, no words, bars, beam or rings. No boss is shown dying.

Credit the voice: "Built with Fish Audio" for 1.1, 1.2-3, 1.54, 2.3-5 and 3.9; VoxCPM2 (Apache-2.0) for 5.28, 34.25 and 34.139.

For the home screen the film goes down to 1600x900, because at 1920 it turns blocky under the 20 MB a file may weigh: `ffmpeg -i trailer.mp4 -vf scale=1600:900:flags=lanczos -c:v libx264 -preset slower -b:v 1140k -maxrate 6000k -bufsize 9000k -aq-mode 3 -pix_fmt yuv420p -pass 1|2 -c:a aac -b:a 112k -movflags +faststart public/assets/home/trailer.mp4`. (AV1 at the same weight was worse just after each cut.) The captions go beside it as `trailer.vtt` and a still as `trailer.webp`.
