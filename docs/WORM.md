# Cerberus: the fight, for whoever builds a part of it
"When Cerberus perceived us, the great worm! / His mouths he opened, and displayed his tusks; / Not a limb had he that was motionless" (Inferno 6.22-24). The rules are in `src/sim/guardians/worm.ts`, the measures shared by rules and picture in `src/sim/guardians/worm/plan.ts`. Everything is in his own frame: he faces +Z, from where Dante comes, and the field he lies under is y 0. The level to try him in is `arena-worm`; the kind is `worm`, because `cerberus` is the older, smaller fight still in Gluttony.

The rule for bosses holds here: the fight is ours, the ending is the poem's.

## What he is made of, and why
| What we show | Where it comes from |
| --- | --- |
| Three heads, red eyes, a black greasy beard, claws | 6.13-18 |
| He lies under the field of the gluttons, and the field is what has rained on him | ours, from "the great worm" (6.22), a word Dante uses again only of Lucifer (34.108) |
| Behind he is a snake | 6.22; Virgil, Aeneid 6.419; Apollodorus 2.5.12 |
| The heads bite each other, because each wants all of it | 6.14, 6.18, 6.30 |
| Dante is swallowed, among those who swallowed | ours, from 6.18 and 6.53 |
| The chain, and a throat with the hide worn off it | Hercules dragged him up to the day: 9.98-99 |
| Virgil throws earth into his mouths, and Dante the last of it | 6.25-27; that Dante helps is ours |
| He is not killed. He is a dog with something in his mouth | 6.28-32 |

## The fight
1. **field**. The hill is his back. Three necks come up in three places. A bite that Dante leaves late enough goes into a brother; four such, or a parry that holds a head fast for the sword, open the next part. Heads also go under the ground and come up beneath him, and sweep the field.
2. **gulp** (`ride`). What he stands on is lips. He goes down.
3. **throat**. A dark gullet that fills behind him and swallows as he runs. The other two heads bite the neck from outside, and their teeth come through: three holes. The third is wide enough.
4. **burst**. Out through the side of it. Cerberus stands up, and the field with him.
5. **chain**. Ten links of Hercules' chain from the kennel up to his collar. The kennel drags them down one after another; the serpent tail strikes along them.
6. **back**. Two heads still wake. Once more they bite each other.
7. **earth**. {interact}, not the sword: two handfuls. Virgil throws the first and that mouth shuts. Dante leaps, the hail carries him round the last one, he lets its bite go by and comes down on its tongue, and rams the earth home to the shoulder. He sleeps, and the field sinks back over him.

`g.frame` is where his heads, roots and tail should be this tick, `g.ground` and `g.buck` how much of the field there is and how hard it throws, `g.holes` when each hole was bitten, `g.gone` the links that have fallen, `g.fed` the mouth that has Virgil's handful. A save takes the fight up in the part it had come to (`keep`).

## The picture
- `render/guardians/worm/body.ts` his heads and trunk, `necks.ts` the necks and the tail, `shared.ts` what all the parts know. The sculptures are made by `tools/assets/cerberus-worm.py`.
- `field.ts` the sods that tear off him and lie down again, `throat.ts` the inside, `chain.ts` the links and the kennel, `storm.ts` hail, light, marks and the camera's feed, `guide.ts` Virgil and his handful.
- `render/body/wormcuts.ts`: what Dante does on him. `audio/sfx/worm.ts`: his three voices. `story/worm.ts`: what is said.
