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

## Rules
- After 22 seconds without getting on he is told how the next piece is taken; after two deaths on one piece, at once. Never in a fight or before a guardian. A level's own hint always comes first.
- Each control is taught when he could use it, twice at most, and never again once he has done it.
- In a hint, write `{jump}`, `{sprint}`, `{parry}` and so on, never the name of a key: players change them, and some hold a gamepad.
- In each frame the map is only moved, turned and faded. The land is painted again only after 34 m, or on a new floor.
- An `interact` or `wait` point of a route is a gate: the map does not look past it until its trigger has fired.

## Checking
- `node tools/way/check.ts <level|all>`: the bot plays, and the map's idea of where he is is held against the bot's. Run it after changing a route.
- `node tools/way/look.mjs <level> --at 12`: pictures of the small map, the hint, the star and the great map there.
