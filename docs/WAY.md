# Finding the way
The small map, the great map, the star and the hints all read one thing: `Level.route`, the way the bot must be able to finish. **A level thread has nothing to add.** When the route is right, so is the map.

| Part | File |
|---|---|
| Where he is on the way, what comes next, whether he is lost | `src/teach/way.ts` |
| How to do a thing he has never done, and how to get on when he is held up | `src/teach/coach.ts` |
| The small map, the star in the world, the great map | `src/ui/chart.ts` |

## How it behaves
- **Small map**, top right. Turns with the view. It is drawn for the height he stands at: bright ground is his floor, darker is lower, ruled stone is a wall, an orange edge can be climbed, dashes are stone overhead. Dots are the way on; the gold star is the next thing to be done, with an arrow when it lies above or below.
- **Foes**: filled on his floor, a ring above it, faint below it, pale while they have not seen him.
- **The star in the world** shows for six seconds when there is a new objective, while Sight is held, and by itself after 40 seconds without getting on.
- **Sight** also says again the last hint the level gave.
- **M**, or the pause page, opens the great map: only ground he has covered, one floor at a time.
- **Settings, Help**: the map with the way, without it, or off; whether it turns; hints on or off.

## The play screen
Kody, playing Lucifer: "the text in the middle is annoying", and the map stood in the way. So:
- **Nothing stands in the middle.** All words of play have one place, at the foot of the picture between the life and the weapons: a level's hint, or a lesson of the fight (which goes before a hint), and what `{interact}` does just above. Under a thumb, on a phone, they stand higher, clear of the hands.
- **In a fight there is no map, no star and no note on the poem.** `hud.ts` puts the class `fray` on `#ui` while a foe is awake, a guardian is unbeaten or a killing streak runs, and for 1.5 s after; with it `boss` before a guardian. Sight does not bring them back: in Malebolge it is held in the fight, to see through lies.
- **The size goes by the height of the picture** (`--u`, set by `hud.ts`): a small window shows what a full screen shows.
- A hint is one line: about 60 characters. In a fight it stays five seconds at most.
- `node tools/way/fights.mjs <levels>` photographs fights, lists every mark on the screen and fails if one is in the middle.

- **On a phone** the thumbs own the right side up to 256 px from the foot. `node tools/way/phone.mjs <level>` photographs two phones held sideways and one upright, and fails if anything lies over a button. Whoever adds a mark to the play screen runs it.

## Leaps of faith
Kody could not tell where and when one could be made (30 December). So the world says it, in every level alike, from the level's `leaps` list; a level adds nothing.
- **Where:** a drift of leaves at the brink, leaves running to it and going over, falling along the very line on which he will fall, and below a heap of them, seen from above ("the leaves fall off, first one and then another", Inf. 3.112-116). `src/render/fx/leaps.ts`, two draws a level.
- **When:** `offered(sim)` in `src/sim/offer.ts`. Everything that shows the moment asks it: the leaves at the brink hurry, they and the heap take the light, and the key stands at the foot of the screen. The key comes for his first three leaps, and after that only if he stands there 2.5 s.
- **The rule:** he must face the way out, or lean to it. From further back he first runs up to the brink. Nothing he falls through is stone.
- **An ordinary gap:** while he stands before it, out of a fight, a few leaves settle on the far side where the sure leap would set him down (`across(sim)`).
- `zone` should end at the edge and hold no ground but what one leaps from. If something hangs over the landing, give the leap `by`, a point outside the edge to go out by.
- `node tools/way/leaps.ts <level|all>` tries every leap from every place where one can stand. `node tools/way/leaps.mjs <level> --leap 0` photographs one from behind, at the brink, half way down and landed. `src/sim/offer.test.ts` holds the rule for all levels.

## Climbs

Every wall that can be climbed bears the same sign in every circle: pale prints of the hands that went up before him, left and right, up to the lip (`src/render/fx/hands.ts`). One to three trails to a wall, each as one man climbed it, with bare wall between; they are fainter at middle distance. They are laid at load from `climb: true`, so a level adds nothing, and a wall that crumbles takes its prints with it. Soot round each keeps it plain on pale stone; from afar it is drawn larger; those within his reach take the light. A level has 14,000 at the most, and the walls by the way are served first. A wall that moves has none.

- `src/render/fx/hands.test.ts`: every climb of every way is signed.
- `node tools/way/climbs.mjs <level> --climb 0,3 --far 12` photographs a climb from so far off, `--gap 0,1` the open gaps between two footings.
- A leap may say what he comes down in: `into: 'ash'` lays grey ash with live embers and sends flakes of it over the edge; `into: 'snow'` lays drifted snow. Leaves otherwise.
- `node tools/way/leaps.ts <level>` now fails also where the brink of a leap of faith lies outside its zone: there the key and the leap would be gone at the very edge.

## Rules
- After 22 seconds without getting on he is told how the next piece is taken; after two deaths on one piece, at once. Never in a fight or before a guardian. A level's own hint always comes first.
- Each control is taught when he could use it, twice at most, and never again once he has done it.
- In a hint, write `{jump}`, `{sprint}`, `{parry}` and so on, never the name of a key: players change them, and some hold a gamepad.
- In each frame the map is only moved, turned and faded. The land is painted again only after 34 m, or on a new floor.
- An `interact` or `wait` point of a route is a gate: the map does not look past it until its trigger has fired.

## Checking
- `node tools/way/check.ts <level|all>`: the bot plays, and the map's idea of where he is is held against the bot's. Run it after changing a route.
- `node tools/way/look.mjs <level> --at 12`: pictures of the small map, the hint, the star and the great map there.
