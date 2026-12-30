# Cutscenes
`Director` plays the shot lists in `src/story`. A plain shot needs nothing new; it is already given:

- **Light.** A key three quarters to the side, a rim from behind and a little sky, felt only by the cast, in place of the level's sun and sky. They are set per shot, on the side the level's own light comes from, or, when that stands ahead or behind, on the side the face turns to. Both throw true shadows from everything a figure wears, every lash and leaf (layer `FILM`). Near, the key is warm and strong and little even light is left, as in a portrait; a man seen whole from afar keeps the light of the place.
- **Pace.** A shot lasts `dur`, or as long as its line needs at 2.9 words a second, whichever is longer. Props get `scene.u` for the real length.
- **Moves.** A move round one subject follows an arc. There are no black bars: the picture fills the screen, and the words lie over a soft shade in its lowest fifth. Heads the top edge would shave get air (not with `exact`; use `exact` when somebody's head is meant to be out of the picture, or the lens tilts up after it). A camera inside a visible solid steps out along its own view.
- **Cuts.** Two shots in a row with nearly the same picture, and the same people in the same places, are joined into one long take. Anyone who stands still between shots turns on their feet; walkers are in stride and cloth has settled when the shot begins.
- **In and out.** Play closes to black and the scene opens. If Dante ends the scene where the player stands, the camera walks back to the shoulder with no cut.
- **Questions.** The last shot goes on creeping in until the player answers.

## Words
`line.text` is Longfellow, word for word, with its `ref`. `line.plain` is what the player reads: short enough to be understood at the speed of speech, made by us from the Italian. A line without one fails `src/story/plain.test.ts`.

## Asking for more
`film` on a shot, all optional (`film.ts` has the details):

| | |
|---|---|
| `cut: 'dip'` | Through black, for a change of time or place. `'cut'` forces a straight cut |
| `hand` | 0 a tripod, 1 the usual breath, 2 to 3 fear |
| `roll` | `[from, to]` in radians: the picture lies over. `Math.PI` stands it on its head |
| `key`, `rim` | Strength of the two lights. 0 leaves the figures to the place |
| `side` | Which side of the picture the key comes from |
| `path: 'line'` | Straight from `from` to `to`, however far round |
| `focus` | A name from the cast, or a point |
| `exact` | Leave the framing as written |
| `beats` | What strikes, breaks and burns, and when: see below |

## Action
A shot's `beats` (`beats.ts`) each happen once, `at` so far through the shot. That is the same clock a prop reads as `scene.u`, so a fist and the floor it breaks stay together.

| | |
|---|---|
| `shake`, `secs` | The camera is struck. 1 is a giant's footfall, 2 the end of a wall. Nothing for those who asked for less motion |
| `slow: [0.3, 0.9]` | The scene drops to three tenths of its speed for 0.9 real seconds, fire and falling stone with it |
| `fire` | Tongues of real flame, which also light the place. They burn across cuts until `secs` is up or the scene ends |
| `burst` | `dust`, `smoke`, `sparks`, `embers`, `spray` or a `flash`, sized in metres |
| `rubble` | Broken stone that flies, bounces and lies where it stops. Give the height of the floor. Keep it from flying at the lens |
| `shaft` | A column of light from above that breaks in and stays; `sign` hangs a cross of light that many metres tall in it |
| `glow` | A light without a flame, for a boss who would else be a black shape |
| `sound` | Names from `src/audio/sfx`. They are fetched with the level |

A great moment wants one long take, one blow that everything answers to, and slow motion once. Fire in front of a figure hides it: let the tall flames die and keep low ones.

## Acting
A scene lives on who looks at whom, and when. All of it is in the shot's `cast` (`src/story/types.ts`):
- `eyes`: a name in the same shot, or a point. The head goes, then the neck, then the shoulders. `hand`: a point the left hand is put to: a shoulder, a sleeve, a rock.
- `then: [{ at, by, to, yaw, pose, eyes, hand }]`: what he does during the shot, each from `at` (0 to 1). `to` with `by` walks him there with real steps. `eyes: null` or `hand: null` lets go.
- Poses for two people: `offer` holds out the forearm, `level` puts the point of the sword to somebody, `sink` lets it fall, `beg` kneels with the face lifted, `hands` looks at his own two hands, `crawl`.
- Two of one kind need a number: `shade#1`, `shade#2`.
- `film.black: [from, to]`: the picture comes up out of the dark between those moments, and until then there is only sound.
- `plain`: our own plain English, which the screen shows; `text` stays Longfellow, word for word.
- A shot without a line is worth as much as one with. Give a look two seconds, a hand three.
- `mood` on a cast member or on one of his acts: what is on his mind, for a figure whose face lives (`src/render/face/README.md`). Left out, it follows from the pose.

## Looking
- `node src/render/cine/play.mjs heresy.farinata --from 2.1 --secs 10` films a scene as the player sees it. Use this for anything that moves. Photographs restart the scene every time, which makes cloth look as if it shivers.
- With `--out film.mp4` it makes a film, and `node src/render/cine/sound.mjs film.mp4` gives that its sound. The whole picture is filmed, without the words. `--dry` writes only what is heard, in seconds, so a sound can be tried without drawing.
- `node src/render/cine/review.ts <level>` reads every shot against the solids: feet off the ground, speakers behind walls, faces too close, jump cuts. Each line is a thing to look at, not a verdict.
- `node src/render/cine/sheet.mjs <level> [--scene id] [--u 0.1,0.5,0.9]` photographs every shot on contact sheets, with the player and the level as they are when the scene happens.

## For the image
While a scene plays, the director sets, nearest figure first, `post.focus` (`{ dist, amount }`) and `post.figures` (`{ x, y, z, r }[]`) if the image has those fields, and sets them to null afterwards.

## Cutting a scene like film
The Dark Wood (`src/story/wood.ts`, `src/story/wood/canto2.ts`) is the pattern. `node tools/lab/cuts.ts wood` measures any level: how long its shots are, and how large a head stands in each.
- A spoken line runs over two or three pictures: who speaks, who hears it, what it is about. `over(line, ...shots)` in `src/story/frame.ts` does it. The middling shot is about three seconds.
- `face(head, az, { h })` stands a long lens off a head, `h` its share of the height: 0.3 is a close-up. One shot in three or more should be one.
- `part(from, to, acts)` cuts one movement over several pictures. `cue` tells set dressing which old shot number and moment a new shot stands for.
- What needs no picture is not a scene. `talk: true` and `{ do: 'talk', id }` say it while he walks; an `interact` trigger makes it something the player asks for.
- The music follows the lines, not the cuts (`phrased` in `src/audio/score/scenes.ts`): one level in `e` for each line or silent pause.
- Dress the set from `scene.eye`, never from the last frame's camera, or the first picture after a cut is wrong.
