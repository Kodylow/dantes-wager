# Dante the Warrior
Beside Dante the poet, who wrote it, and Dante the teacher, who explains it, there is the one who had to walk it. "I the only one made myself ready to sustain the war" (2.3-5). He has seen horsemen move camp and begin the storming (22.1). Here he fights. That he fights is ours; what he fights with, and the shape of it, is the poem's.

## Three weapons, three figures
| | Sword | Spear of Achilles | Chain of the gate |
|---|---|---|---|
| Figure | triangle | line | circle |
| In the poem | "sustain the war" (2.4) | what wounds then heals (31.4-6) | Cerberus dragged, chin and throat still peeled (9.98-99) |
| It is for | one man at arm's length | everyone on one line | everyone round you |
| Strike | the four cuts | two thrusts | half a circle, half a circle, a whole one |
| Strong | a different ending at every step | the long lunge | straight down; or `noose`, which brings them all in; or `mill`, three circles each wider |
| **At a distance** | throws nothing | **guard + strike** throws it through the whole line, 22 m. Again: it comes home, and wounds them on the way back. **Guard + strong**: he goes to where it stands | **guard + strike** hooks a man at 11 m and brings him. A giant does not come: Dante goes to him |
| Colour | white | green | red |

White, green and living flame are what Beatrice wears when he sees her again (Purgatorio 30.31-33): faith, hope, love. Healing: each man the spear went through on the way out gives a little life when it comes back to the hand.
While the spear stands in somebody, the sword is in his hand: he is never without something to fight with.
A riposte always wins over a far blow: guard must have been up for 0.12 s, with no riposte owed and nobody in reach staggered or kneeling. A press that comes too soon waits. One made while the spear is in the air waits for it to land.
**Next weapon**: X, the wheel, or the pad's View button. **Weapon before**: Z, or the wheel the other way. In a fight the swap is itself a blow with the new weapon.

## Won on the way down
`src/levels/descent.ts` is the only table. `level()` in kit.ts turns it into triggers and gives each later level what was won before it, so starting at any canto gives the right arms, and no save is needed.

| Level | Wins | What it adds |
|---|---|---|
| wood | the sword | |
| limbo | sword II, once the five poets make him the sixth of their company | blows that rhyme close a triangle |
| lust | **the spear**, from Achilles on his island; or when the last keeper falls, for whoever never found it | |
| gluttony | spear II | he can go after it |
| avarice | sword III, when Fortune turns her sphere | the whole canto |
| styx | **the chain**, lying broken when the gate is shut in their faces, just before the great fight there | |
| heresy | chain II | its whole circles set men alight |
| violence | spear III, from Chiron, who reared Achilles | it goes through great ones, and stops in the last |
| malebolge | chain III, the devils' own hooks | whoever stands beside the hooked man comes too |
| cocytus | everything: three times three | |
| dis | nothing but what he came with | |

## The measure
Dante built the poem out of threes: rhymes that overlap (aba bcb cdc), three books of thirty-three cantos and one more, nine circles. So Dante's blows are lines of verse (`src/sim/warrior/canto.ts`, pure arithmetic, no sim).
- Every blow that lands is a **line**. Its **sound** is what it was struck with. There are nine: sword strike and strong; spear strike, strong and thrown; chain strike, strong and thrown; and the open hand when it throws an element.
- Lines rhyme as his do: the first with the third, and the one between opens the next three. `aba bcb cdc d`.
- Three lines close a **triangle**, which strikes everyone within 3 m, then 4, then 5. Each triangle is turned forty degrees on from the last, so three make a star of nine points.
- The tenth line is the **circle** about the star: everyone within 9 m. Three times three, and one.
- The more different sounds in it, the harder it strikes. Two buttons turn about is a canto, and the weakest. One button never rhymes: hammering gets nothing.
- A wrong sound does not end it. It begins again from as much of the end as still rhymes.
- A wound breaks the tercet he is in the middle of, not the ones he has finished.
- The nine sounds have nine notes, tuned in pure fifths as Pythagoras did. A closed triangle is a chord.

The star is drawn on the ground about him and in the corner of the screen, where the next side shows, in its colour, what would rhyme. Someone who never looks at it loses nothing: it is a reward for fighting well.

## Holding a throw back
Guard and strike, and keep strike held: with the arm drawn back he waits, the world goes at a fifth of its speed, and the weapon's line lies on the floor with a ring round everyone it will meet. He turns with the lens. Let go and it flies; a spear held back wounds half as much again. It lasts about three real seconds (`T.far.aim`). A quick press throws at once, exactly as before.

## Off the ground
The frame is the combat thread's (docs/COMBAT.md, "Up there"); the rows are in `SKYSETS`, the numbers in `arsenal/weapons.ts`. Each weapon goes up by its own blow, held, and fights up there by its own figure.
| | Sword | Spear | Chain |
|---|---|---|---|
| Goes up by | `rise`: light, strong | `vault`: light, light, strong | `heave`: light, strong, strong, after the noose has brought them |
| Light | three cuts | `skewer1` holds him; `skewer2` goes through him and whoever is behind | `airring1`, `airring2` hold all of them; `airring3` throws them out |
| Strong | `smash` | `pin`: the spear goes down with him and stands there; it is in Dante's hand again when he lands | `aircrash`: whoever it catches goes down |
| To the next man | he leaps | he leaps | the hook takes him, up to 9 m off, and they meet half way; it speaks `chain:far` |

Blows in the air rhyme like those on the ground. The clips are the sword's (standin.ts) until their own are made: the spear's by the combat thread, the chain's by the thread that animates in Blender.

## Who he is
Heaven sent him down, he knows it, and Hell is in his way. He stands upright with the blade loose, goes toward them, and never looks back at the dead. His sign is a cross whose lower arm is a sword, on his cloak and over his heart; `src/render/warrior/aura.ts` heats it with his streak and darkens it when he is hurt.

## What he may learn
Nine techniques, three to a weapon, in `src/sim/warrior/arts.ts` with their lines. Each changes what a press already does; none adds a button. `sim.warrior.arts` holds the ones he has, and the book of lines fills it.

## What he wears
His own armour, the Hawk, and ten besides: three from the start, six from what he beats, the last for the stars. `src/sim/warrior/sets.ts` lists them with their lines and what gives each. None is stronger than another. A win emits `{ t: 'set', id }`; the player's book keeps it for ever and says which is worn. Each is one body on the same bones, so every blow fits every set. `src/render/assets/suits.ts` says which hood and cloak go over which and in what colour; `Game.change` puts another set on him in the middle of a level. `tools/assets/sets.py` fits a grown figure to his bones, `trophies.py` hangs the wolf, the wings, the horns, the tail and the nine rings on it.

## Other numbers
The chain reaches 11 m, for the eleven miles across of the ninth ditch (30.86); the spear 22, for the two and twenty round (29.9).

## Where it is
`src/sim/warrior/` the arms, what they do at a distance, the measure. `src/sim/arsenal/weapons.ts` the moves. `T.far` and `T.canto` in tuning.ts every number. `src/render/warrior/` the spear, the links, the star. `src/ui/arms.ts` the corner of the screen and the card when he wins one. `src/audio/sfx/hand.ts` how it sounds.

## See it
- `node tools/warrior.mjs --want hurl,follow,hook,mill,noose,star`: each thing by itself, photographed.
- `node tools/film.mjs slaughter --who poet --seed 34 --from 11 --secs 8`: a real fight by a player who rhymes (`tools/lab/poet.ts`), a whole canto in six seconds.
- `node tools/warrior.ts slaughter 40 6`: the bot with a sword and the poet with all three, side by side in numbers.

## Owed
- Clips of its own for the chain, the throw and the catch. `src/render/arsenal/strokes.py` has the lengths, contacts and sentences; until then standin.ts lends a sword's.
- An aimed throw at one part of a body: a hand, a knee.
- Nobody has played it by hand.
