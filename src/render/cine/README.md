# Cutscenes
`Director` plays the shot lists in `src/story`. A plain shot needs nothing new; it is already given:

- **Light.** A key from the side and a rim from behind that only the cast can feel. They are set per shot, on the side the level's own light comes from.
- **Pace.** A shot lasts `dur`, or as long as its line needs at 2.9 words a second, whichever is longer. Props get `scene.u` for the real length.
- **Moves.** A move round one subject follows an arc. Heads the top bar would shave get air. A camera inside a visible solid steps out along its own view.
- **Cuts.** Two shots in a row with nearly the same picture, and the same people in the same places, are joined into one long take. Anyone who stands still between shots turns on their feet; walkers are in stride and cloth has settled when the shot begins.
- **In and out.** Play closes to black and the scene opens. If Dante ends the scene where the player stands, the camera walks back to the shoulder with no cut.
- **Questions.** The last shot goes on creeping in until the player answers.

## Asking for more
`film` on a shot, all optional (`film.ts` has the details):

| | |
|---|---|
| `cut: 'dip'` | Through black, for a change of time or place. `'cut'` forces a straight cut |
| `hand` | 0 a tripod, 1 the usual breath, 2 to 3 fear |
| `key`, `rim` | Strength of the two lights. 0 leaves the figures to the place |
| `side` | Which side of the picture the key comes from |
| `path: 'line'` | Straight from `from` to `to`, however far round |
| `focus` | A name from the cast, or a point |
| `exact` | Leave the framing as written |

## Looking
- `node src/render/cine/review.ts <level>` reads every shot against the solids: feet off the ground, speakers behind walls, faces too close, jump cuts. Each line is a thing to look at, not a verdict.
- `node src/render/cine/sheet.mjs <level> [--scene id] [--u 0.1,0.5,0.9]` photographs every shot on contact sheets, with the player and the level as they are when the scene happens.

## For the image
While a scene plays, the director sets, nearest figure first, `post.focus` (`{ dist, amount }`) and `post.figures` (`{ x, y, z, r }[]`) if the image has those fields, and sets them to null afterwards.
