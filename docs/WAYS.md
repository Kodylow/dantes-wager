# Eleven ways to move, won going down
Kody, 21:06 UTC on 29 December: "Dante needs more interesting and better ways to move that he unlocks as he moves deeper and deeper into hell".

## Rules
1. **One a circle, and kept.** Each is won once, on the road, and works everywhere below. Dis is the exception: what is won there is for there.
2. **A joy with nobody about, and a weapon with somebody.** If it isn't fun on an empty floor it isn't done. Each has a use in a fight.
3. **They join.** Any one runs into any other with the speed kept: wall, leap, storm, chain, slide. The best way through a place uses three.
4. **Same buttons.** Jump, dodge, throw and the stick; the place says which way is meant. No new keys.
5. **Taught in the place, tested by the boss.** First where a miss costs nothing, then over a drop, then with foes, then by the next guardian.
6. **An older way round.** Until the bot can use a way, the critical path has another road past it. Afterwards the older road stays as the slow one.
7. The verse is the poem's. What Dante can do with it is ours.

## The list
Metres are what a level may ask of a player on the critical path; a good player gets more. "Has" is in the game now, "new" isn't.

| Circle | Way | The verse | What he does | Reaches | In a fight | State | Tested by |
|---|---|---|---|---|---|---|---|
| Gate | **The Lighter Vessel** | "A lighter vessel needs must carry thee" (3.93) | A second leap in the air | a lip at 5 m, a gap of 9 m | Over a ring of them; onto a flier | has, no level uses it | Charon |
| Limbo | **The Seven Walls** | "Seven times encompassed with lofty walls" (4.107) | Runs along a wall, up it, and kicks off to the one opposite | 6 m along; a lip at 4.5 m; walls 4 to 6 m apart | Kicks off the wall into a blow | has, no level uses it | Minos |
| Lust | **The Starlings** | "It hither, thither, downward, upward, drives them" (5.43) | Rides the storm, steers in it, leaps from one wind to the next, and is flung out at its full speed | any length at 11 m/s, 16 folded; 11 m from wind to wind; flung 14 m, or 20 out of a race; dives on a man within 20 m | Takes a foe by the throat into the wind; dives out of it | has, but for seizing a foe into the wind | Cerberus |
| Gluttony | **The Hail** | "Huge hail ... pour down amain" (6.10-12) | Falls like a stone from any height unhurt, breaks a crust, and bounds up again | down 25 m; the bound 3 m | Scatters all within 5 m | the plunge has; crust, bound and safe fall are new | Plutus |
| Avarice | **Main Force** | "Rolling weights forward by main force of chest" (7.27) | Runs over things that roll and swing, and springs off a man or a weight, which flies the other way | 3.5 m up, 7 m on; keeps the pace of what he stood on | From head to head through a crowd | **built** (men; weights to come) | Argenti |
| Styx | **The Chain** | "Your Cerberus ... still bears his chin and gullet peeled" (9.98-99) | Throws the hook to a ring: swings, lets go at the top, or is pulled straight to it | a ring within 14 m; a swing of 16 m; let go, 10 m on | Goes through a crowd feet first; lets go for a blow and falls on a man; pulls a flier down | has, over the court at Dis | the Furies |
| Heresy | **Through the Flame** | "For flames between the sepulchres were scattered" (9.118) | The dash goes through fire, and he comes out of it burning | 7 m, and again from each fire | The next blow burns; a trail of fire behind him | **built** | the Minotaur |
| Violence | **Geryon's Wheel** | "Wheels and descends" (17.116) | Spreads the cloak and glides; a rising wind lifts him | 4 m across for each down; up as high as the wind goes | Drops on whoever he likes; wheels over a crowd | **built** | Geryon, then the Malebranche with the chain |
| Malebolge | **The Pendent Rock** | "Supine he gave him to the pendent rock" (23.44) | Slides down banks on his back or on his feet, steers, and leaps out of it | any slope over 15 degrees at up to 14 m/s; a leap of 12 m | Cuts the legs from a line of them | **built** | the giants of the well |
| Cocytus | **The Glass** | "The semblance had of glass, and not of water" (32.24) | Skates, brakes on the sword, breaks through the ice, goes under it and bursts up elsewhere | 12 m/s; under for 15 m; bursts up 4 m | Up through the floor beneath a man | **built** | Lucifer |
| Dis | **The Turning** | "Turned round his head where he had had his legs" (34.79) | Down turns to up, and he falls to what was the roof | wherever the place marks it | On Lucifer only | new | Lucifer |

The slide is won in flight from the Malebranche, as Virgil does it, so it is the giants who test it. Farinata is fought with both feet on the ground, on purpose. The Dark Wood gives nothing: there the beasts are quicker than he is, and he loses.

## How a level marks a place
Drawn by the place and not by a sign: pale scuffs on a wall to run, a ring of the gate's iron for the chain, a dull crust that has cracked once, ash rising where the wind does.
The fields will come with each way. Now: `streams` for the storm; the first two need nothing but a wall or a gap. `heavy` zones withhold those two where he could cheat with them. `rings` for the chain (`k.ring(x, y, z)`: 5 to 9 m over the floor, 10 to 14 m apart, never a deadly floor under the first). To come: `crust`, `glide` winds as streams that go up, `slides` on any solid's slope, `ice`, `turn`.

## Order of work
1. Done: what a level grants and he keeps. `LEARNT` in `src/levels/descent.ts` says where, `src/sim/ways.ts` what each is called and how it is used, `sim.has(way)` asks. The Lighter Vessel comes with Charon, the Seven Walls at the top of the castle, the Starlings when the crown is won.
2. Done: the Starlings. How his body lies in the air is `src/render/body/aloft.ts`; `node tools/ways.mjs storm` films it.
3. Done: the Chain (`src/sim/swing.ts`, `src/render/fx/irons.ts`, `tests/swing.test.ts`; `node tools/ways.mjs chain,rout` films it). The hand key hooks the ring that glows: held in the air he swings, let go he flies on; from the floor it draws him up and over, unless a foe, a flame or an arrow has the hand first.
4. Done: the Hail (`src/sim/hail.ts`, `tests/hail.test.ts`; `node tools/ways.mjs hail`). After 4 m of fall a strike brings him down at 30 m/s, unhurt; all within 3 to 5 m are thrown; a jump within 0.4 s bounds up 3 m. A crust to break through waits for a level that wants one. And Geryon's Wheel (`src/sim/wheel.ts`, `tests/wheel.test.ts`; `node tools/ways.mjs wheel` films it). After 2.4 m of true fall, jump held opens the cloak: lean to wheel, sprint to dive, lean back to slow, let go to fall, strike to come down on a man. Next: Main Force.
5. Done: Main Force off men (`src/sim/force.ts`, `tests/force.test.ts`; `node tools/ways.mjs heads`): a jump with a man under his feet; leaning at another man throws him on to that one. Still to do with it: weights that roll and swing.
6. Done: Through the Flame (`src/sim/flame.ts`, `tests/flame.test.ts`; `node tools/ways.mjs flame`): a dash or a dodge that meets any fire. The fire of the place, thrown fire and burning floor all count, his own trail does not. A fire of over 400 damage a second is a wall and lets nobody through: that is how a level says so.
7. Done: the Pendent Rock (`src/sim/slide.ts`, `tests/slide.test.ts`; `node tools/ways.mjs slide`, his body alone with `node tools/moves.mjs slide`): the dodge downhill on any flight of small steps that falls 15 degrees or more. Lean to steer, back to brake, jump to leap out of it, strike or dodge to stand up. Whoever is in the way goes down over him. Malebolge has few slopes yet; it wants a long one with men on it. And the Glass (`src/sim/glass.ts`, `tests/glass.test.ts`; `node tools/ways.mjs glass`, `node tools/moves.mjs skate`): any floor whose skin is `ice`, or an `ice` surface. A sprint grows into a glide of 12.5 m/s; let go, and the sword stops him; the dodge goes through the ice for 15 m, and jump brings him up sooner. It holds in `heavy` zones too, but there a leap is only a leap. A glide begins only with 12 m of open ice ahead, and ends in a run before an edge or a wall, so small shelves of ice (Lucifer's body) are climbed as before.
8. The Turning is made in Lucifer's fight by the boss thread; the ending of Dis then uses the same.

## Checking a new way
`node tools/lab/run.ts <level> --kind leaper` strays through every later level at a run with all he has learnt by then. It dies often, because it leaps blind; what counts is "trapped", and then only if he couldn't walk on from there either (the lab tries the points behind him, not those ahead).

**Heavy air:** a level's `heavy` zones are the few places where the second leap and the wall run fail him, because they would carry him past what locks the way: Lust (Minos' court), Gluttony (the larder's filth, the granary), Heresy (the breaths over the fire, the dark lids), Violence (the brink before the cord), Malebolge (the arch, the diviners, the ninth floor, the coins, the ship) and Cocytus (the lake). He hears and sees that it was the air, and is told so once. Whoever rebuilds such a place so that a leap no longer cheats it takes its zone out; the level's own tests name every place he gets past. The storm works everywhere.
