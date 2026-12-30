# Charon: the fight, for whoever builds a part of it
"Charon the demon, with the eyes of glede, / Beckoning to them, collects them all together, / Beats with his oar whoever lags behind" (Inferno 3.109-111). The rules are in `src/sim/guardians/charon.ts`, the measures shared by rules and picture in `src/sim/guardians/charon/plan.ts`. Everything is in the frame of his ship: she lies along Z with her deck at y 0, Dante comes aboard over the stern at +Z, Charon has the bow. The level to try him in is `arena-charon`.

The rule for bosses holds here: the fight is ours, the ending is the poem's.

## What he is made of, and why
| What we show | Where it comes from |
| --- | --- |
| An old man white with ancient hair, eyes like embers, wheels of flame round them | 3.83, 3.99, 3.109 |
| He strikes with the oar whoever is slow | 3.111 |
| The dead crowd the deck, naked, weeping, and are swept away by him as if they were nothing | 3.100-111 |
| He is far larger than his boat: he stands on the bed of the river | ours |
| He breaks his own ship to be rid of one living man | ours, from "withdraw thee from these people" (3.89) |
| Dante does not finish him. Virgil speaks, and "quieted were the fleecy cheeks" | 3.94-99 |
| Earthquake, wind, red lightning, and Dante falls as if asleep | 3.130-136 |
| How he got across is never shown; the next crowd is on the shore already | 3.119-120 |

## The fight
1. **deck**. It begins in mid-river, where the Gate leaves off (`PART` in `src/levels/order.ts`): he is on the deck of the ship he crossed in, with her carvings and rigging and the same water (`acheron()` in `src/render/props/gate/acheron.ts`). Without `aboard` in the level's guardian she lies at a jetty with her stern let down. The oar comes along the deck or down on it, his hand takes the dead by the dozen and throws them. When the blade is stuck it can be cut, and in the end it breaks off.
2. **rise, hull**. He gets up, higher than the mast, and drives the stave through the hull. The deck goes plank by plank; he pikes, swats, and leans on her side till she stands on it.
3. **stave** (`ride`). Up the oar as it stands in the hull, over his fist, into the beard; Dante puts out one wheel of fire. Charon throws him the length of the ship, and pulls her in two.
4. **halves**. Both ends stand up out of the water with their thwarts sticking out. Dante goes up between them by second leaps while the river comes after him.
5. **over, keel**. The bow goes over; he rides it round and fights along the keel. A fist can be turned.
6. **vex**. The last oar is raised, and the button asked for is not the attack: he puts up the sword. Virgil's words (`src/story/charon.ts`, in the voices of the crossing); the cheeks fall still; the plain shakes; Dante falls.

`g.frame` is where his body should be this tick, `g.tip` the end of the oar, `g.holes` the planks that are gone, `g.broken`, `g.over`, `g.flood` how the ship lies, `g.stilled`, `g.quake`, `g.sleep` the ending. A save takes the fight up in the part it had come to (`keep`).

## The picture
- `render/guardians/charon/ship.ts`: every board of her in one draw, moved in the shader by what `SHIP` says. `river.ts`: the water, the shore, the sky and the dead. `oar.ts`: the oar, and the wheels of flame.
- `body.ts` moves him, `body-bind.ts` gives his sculpture its bones, `body-skin.ts` is his skin. The sculpture is one closed skin, robe and hair together (`tools/assets/charon.py`). Cutting the hair from the robe by colour was tried and came out as lace.
- `storm.ts`: water, splinters, the arms in the river, the marks, the light. `render/body/charoncuts.ts`: what Dante does on him. `audio/sfx/charon.ts`: his voice, and hers.
