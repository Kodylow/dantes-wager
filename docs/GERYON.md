# Geryon
The abyss between the circle of the violent and the ten ditches (Inferno 16.106 to 17.136). After the Minotaur and the centaurs, before the Malebranche, Cacus, Nimrod and Lucifer.

*"Behold the monster with the pointed tail, / Who cleaves the hills, and breaketh walls and weapons, / Behold him who infecteth all the world" (17.1-3).*

**The one idea: there is no ground. One long fall, and the abyss you fall through turns out to be him.** Fraud: whatever you lean on in this fight is false once. His face is a just man's; his hide is painted; the walls are not walls.

| What is his | Source | What it is in the fight |
| --- | --- | --- |
| "The face was as the face of a just man" | 17.10 | It looks at the way you should not take. His tail does not lie |
| Two paws, "hairy unto the armpits"; a serpent all the trunk beside | 17.12-13 | He swims in the air, "and with his paws drew to himself the air" (17.105): each stroke is a wind that throws or lifts |
| Back, breast and sides painted "with nooses and with shields" | 17.14-15 | The hide is armour and trap. A shield turns the blade; a noose closes on the hand that holds it. Cut the cord between them and the hide opens |
| "Contorting upwards the envenomed fork, / That in the guise of scorpion armed its point" | 17.26-27 | The one true weapon. It ends him |
| Virgil: "I will be midway, / So that the tail may have no power to harm thee" | 17.83-84 | He sits between Dante and the sting from the first breath to the last |
| "I heard already on the right the whirlpool"; "I fires beheld, and heard laments" | 17.118, 17.122 | What the eye steers by in the dark: the fall of blood on the right, the fires of the ditches below, growing |
| The falcon who comes down "thorough a hundred circles ... sullen and disdainful" | 17.127-132 | The stoop, and the end |
| Three bodies joined in one, killed by Hercules with one arrow through all three | Apollodorus 2.5.10; Aeneid 6.289, "forma tricorporis umbrae" | Three bodies, one inside the other, and one thrust at the end |
| Locusts with men's faces, and stings in their tails, out of the smoke of the pit | Revelation 9:7-10 | Torn-off shields that fly |

He is 34 m from brow to fork. He falls with Dante at 20 to 34 m/s: the shaft is what moves.

- **I. The seat (25 s).** He comes up out of the dark and over the edge, "Even as he returns who goeth down / Sometimes to clear an anchor" (16.133-134), and comes down on it (`F.rise`). He lays his head and breast on the edge and offers his back. Virgil behind, Dante before. Slow circles, the whole gulf shown. Then the just man looks round and smiles, and he rolls over. They hang from the painted cords by the hands; the shields turn like scales under them. Three grips, three lies: his face looks at the hold that is a noose.
- **II. The fall (50 s).** They are thrown off. Free fall beside the river of blood, Virgil falling with his gown full of air and always between Dante and the tail. Steer, dive (faster, narrow), spread (slower, wide). He comes up from below, from the side, from behind the blood: three passes, each with its own answer (cut the cord as he goes by; catch the wind of his paws and be thrown over him; turn him into a spur of the cliff). Shields that come off fly at you as locusts. Four cords cut, and the hide lets go.
- **III. The second body (35 s).** The hide comes off whole, like a cloak, wide as a sail, and wraps round the lens and Dante. He cuts his way out from inside. What was in it has no face: raw, pale, blind, twice as quick. It hunts by the sound of the blade. Strike and be somewhere else. Ride it: it goes through a natural arch, through the river, along the wall with Dante's back to the stone. Open it from the neck down.
- **IV. The walls move (40 s).** It is empty. And the cliffs on every side, that have gone by for two minutes, are breathing. What looked like ledges are the edges of shields, each as large as a square; what looked like cracks are cords. The third body is wound round the whole shaft. The lens goes back up and up to show it. Ring after ring closes; dive through each as it shuts; the fork, as big as a ship, comes through from outside, stabs where Dante was and nails the coil to itself. Three times: three pins.
- **V. His own neck (20 s).** The last ring is his neck, and over it, upside down and large as a church front, the just man's face, in shadow, still kind. The sting comes for Dante round Virgil's back. He lets it come.
- **End, one unbroken take.** Dante takes Virgil's shoulders and turns both of them on the fall; the fork goes past, through the throat, and by its own weight through all three: the neck, the pale body that hangs there like a rag, the painted hide that has been falling after them the whole way. One thrust. Nothing in him can lie any more. He gives a groan, folds, and he is again the size he was, with the fork held down under Dante's knee, and he bears them down as he was told to, a hundred circles, sullen. He sets them at the foot of the rock. He doesn't look at them. "He sped away as arrow from the string" (17.136): one crack of air, dust, and the gulf empty. **He is not dead; he is made to do his errand.**

**Losing**, each by its own test: doing nothing (the first noose, then a spur), only swinging (blades on shields, the second body hears every stroke), only fleeing downward (he is always quicker than a fall, and the ring that you reach first is the one that is shut).

**The hand.** One rule for the whole fall: the stick moves him across the shaft, jump spreads, dodge dives, attack cuts, interact holds. It is the same body as on Lucifer's rise; nothing here is a menu of buttons. No hold is asked for with less than 0.8 s to see it.

**The lens.** One take, no cuts, behind and above, so that the fires below are always in the picture and say how far it still is. Up is where he looks from. Dante never smaller than a tenth of the picture's height, except in the one long pull back of IV.

**For the level.** The flight that is played now (`geryon` in `violence.ts`, spiral of 28 m radius) stays until this one is judged better; then this takes its place, from the ledge to the same landing. First it lives in `arena-geryon`.

**Bodies.** `geryon-5` in the bucket (`dante/places/boss2/geryon-5.npz`, views in `look/`): the first, painted hide, single fork. The second body and a length of the third are asked for. The face is seen from the side, from above, in shadow: never close (rule of the house), and never cruel.

## As it stands
Played in `arena-geryon` (guardian `geryon-fall`), about 2 min 15 s for a good player. The flight in `violence.ts` is untouched.

- Rules: `src/sim/guardians/geryon-fall.ts`; numbers and stages `fall/plan.ts`; his spine `fall/snake.ts`; the lens `fall/lens.ts`. Dante stays near the middle of the frame: a thing in the rock at depth `s` stands at `depth - s`, and `floor` says how far the fires are.
- Pictures: `src/render/guardians/geryon-fall.ts` and `fall/`. `body.ts` the painted hide and the great forks, `second.ts` the flayed one (never without its skull, spines and rags), `third.ts` the ring and the neck, `sheet.ts` the hide as a cloth, `place-shaft.ts` the shaft and the fires, `sting.ts` the scorpion's end with two points, `blood.ts` the river (three torn sheets, ropes, drops, mist), `near.ts` what rushes by close (spurs, roots, chains, floors of mist; each draws back while still far below if it would touch Dante, the lens or the beast), `air.ts` what flies, `light.ts` (two lamps go with Dante: warm from under, cold from over his shoulders; it also puts away the game's common sky), `cuts.ts` Dante's poses.
- Made by our own code: the skull (`tools/assets/geryon-skull.py`) and the just man's great face (`geryon-just.py`), carved with half-shut lids and curls.
- Dante is nowhere under 0.18 of the picture's height on the average of a part; `seen.test.ts` holds it.
- Sound: `src/audio/sfx/geryon-fall.ts`; the tune is `hundred` in `battles.ts`.
- A small lean of a normal goes through `lean()` in `fall/kit.ts`: `transformNormalToView` makes everything one long, and a lean of nothing it makes black.
- Tests: `geryon-fall.test.ts` (expert and novice, the three ways of losing in every part, every save taken up again, no leap of the lens) and `fall/seen.test.ts` (Dante in the picture and not covered).

The third body is drawn with one great tile (`tools/assets/geryon-great.py`, 98.3 by 41.5 m): an old hide first, with shields and nooses in bands and heaps, no two alike. It has a light of its own (`deepLit` in `kit.ts`): the fires below reach only what is near them, a little day from above dies going down, and between the two it is dark.
Dante is found before Virgil: `SADDLE.fill` lights Dante alone, Virgil is a greyer copy, falls farther off, and is pushed out of the line from the lens to Dante.
The blood falls in rockets every 70 m: a heavy head, sheets that fold, thin and tear, drops of all sizes, spray.
