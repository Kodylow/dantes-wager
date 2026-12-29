# Dante's voice
He speaks over a long finisher, so that his last heavy word is out as the blow falls. The poem is spoken in its own Italian and Scripture in the Latin Vulgate; the English is on screen.

- `content/verdicts.json`: the lines. `text` is what is said, `say` the same words respelt so that they are stressed and sounded rightly (Latin as the Church in Italy reads it), `en` what is shown, `ref` or `verse` where it is written, `for` the sins it fits.
- `content/verdicts.sources.json`: the verses themselves, against which `tests/verdicts.test.ts` checks every line. The poem's Italian is Petrocchi's text from Project Gutenberg (1000), the Latin the Clementine Vulgate, the English the King James.
- `dante.flac`: the voice. It is nobody's. It was made by Qwen3-TTS VoiceDesign (Apache-2.0) from this description alone: "A Florentine man of about thirty-five, low baritone, rough and dry. He speaks quietly, very close to the microphone, through clenched teeth, slowly, with cold contempt. No theatrical flourish, no smile. Each word is placed like a blow." Every line is then spoken in that voice by the Base model of the same family.
- `speak.py <work folder> [id ...]`: speaks what is new and carries the rest over untouched, keeps the clearest of four readings, finds where the last heavy syllable strikes (an accent in `say` marks it; otherwise it is the last but one), shortens any breath over 0.28 s, and writes `public/assets/sound/dante.flac` and `src/story/verdicts.times.json`. No graphics card needed; a line takes about a minute and a half. `pip install torch qwen-tts faster-whisper scipy soundfile`, and ffmpeg.

A line marked `low` is a prayer, said under the breath over the dead (`after` in a finisher): it is dressed without hardness, kept quieter and nearly dry, and the whole fight sinks under it until it is out. It names its `prayer` in place of a `verse`.

To add a line: put it in `verdicts.json` and its verse in `verdicts.sources.json`, run `speak.py`, then name it in a finisher: `verdict: { says: ['<id>', ...], blow: <place in stops> }`, or `after: true` to say it over the body. It needs `land` + 0.16 s of real time before that blow; if none of its lines fits, the word comes late. Of those that fit, the one longest unheard is chosen.

## Everyone else, in the scenes
`src/story/spoken.ts` finds a line's recording by who says it and by its place in the poem: `9.91.96.angel` is `public/assets/sound/voices/9.91.96.angel.mp3`, and `src/story/spoken.times.json` holds its length in seconds. A line without one is hummed, as before. A shot is made as long as its recording by itself. The verses in `GREAT` have silence before and after them, and the music and the world almost gone.

Every voice begins as a written description, so it copies nobody. VoxCPM2 (Apache-2.0) invents it; Fish Audio Drama 3 (Fish Audio Community License: the output is ours) then acts the lines with it. Only Dante's own Italian is spoken, never a line marked `ours`.
