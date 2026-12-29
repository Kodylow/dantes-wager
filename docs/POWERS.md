# Powers, weapons, angels and demons
What Dante and his enemies fight with, where each comes from in the poem, and what it asks of the player. Numbers are in `src/sim/arsenal/`; this file never repeats them. Combat applies the blows, the elements thread draws them.

## The frame
1. **Dante asks; he does not cast.** Magic is a sin punished in this very Hell: "They wrought their magic spells with herb and image" (20.123). So every power is a prayer, and it is answered or it is not.
2. **Grace is given, not earned by killing.** It comes when he stands (a parry), and most of all when he **spares**: a foe that is broken can be ended at once, which gives a little health, or he can hold out his hand to it for a moment, open to attack, which gives grace. The umbrae are his own disorder, so to spare one is to own it. *Ours.*
3. **In wrath no prayer is answered.** The ire meter already teaches the bridle. This gives it teeth.
4. **Dante never wields cold or dark.** At the bottom of Hell there is no fire, only ice, made by the beating of Satan's own wings (34.50–52). Cold is what is left when love is gone. Only enemies use it.
5. **Heaven does not struggle.** "He opened it, for there was no resistance" (9.90). Nothing angelic ever trades blows, has a health bar, or can be called on.
6. **The damned are not butchered.** Enemies are devils, fallen angels, and umbrae that have taken on the punishment of the circle they haunt.

Anything the poem does not say is marked in the data as `ours`.

## The first set: built
| | | In the poem | What it asks |
|---|---|---|---|
| **Power** | Lucia, light | "Lucia, foe of all that cruel is" (2.100) | Asked as a blow falls, it opens everyone who is striking. Asked early, it only dims their eyes |
| **Power** | The Fire of Limbo | "a fire / That overcame a hemisphere of darkness" (4.68–69) | It burns down whether you strike or not. Press now, or save it for the ice |
| **Power** | Bulwark, earth | "Their bulwarks build to put the sea to flight" (15.6) | A shelter, or a wall to drive a foe against |
| **Power** | The Left Hand, wind | "From off his face he fanned that unctuous air" (9.82) | What stands behind them? An edge, a wall, a fire. It also turns back what is thrown |
| **Weapon** | The cord | "I had a cord around about me girt" (16.106) | Whom do you bring close? |
| **Weapon** | The spear of Achilles | "First of a sad and then a gracious boon" (31.6) | It wounds, and then heals. Go back to the same foe, or wound another? |
| **Enemy** | Ember, fire | "Better extinguished was while it was single" (14.36) | Tread out his small fires before two become one, or go for him |
| **Enemy** | Scourger, horned demon | "horned demons with great scourges" (18.35) | Deadly at the end of the lash, nearly helpless inside it |
| **Enemy** | Black Cherub, fallen angel | "Thou didst not think that I was a logician!" (27.123) | He turns whatever you did last. Never repeat yourself |
| **Angel** | The one sent | "passing o’er the Styx with soles unwet" (9.81) | Nothing. Be still, and let him pass |

### How they answer each other
The answers matter more than the list.
- Wind crossing a fire carries it on to whoever stands behind. Wind sends a thrown brand home.
- A Bulwark stops fire, arrows and the Cherub's beam. `drive` a foe into it for a wall finisher.
- Pull with the cord **through** a fire, or off a ledge.
- Fire undoes chill; water undoes fire but makes cold bite twice as fast. A strong blow shatters a frozen body.
- Light undoes the dark. The Cherub's shadow brings *dread*, and under dread no grace comes and none is answered.
- The same state holds a body for less time each time, so nothing can be locked down.

## Where they are given, and taken
A gift comes after the player has met the need for it. No level gives two things to learn at once, so where the wood has two, the cord comes with the leopard and Lucia only at the end.

| Level | Given | Enemies and their element | What it teaches |
|---|---|---|---|
| wood | the cord, then Lucia | the beasts | He carries something meant for the panther; help was sent before he asked (2.94–102) |
| gate | | umbrae; the uncommitted angels *(next)* | |
| limbo | the Fire of Limbo | none | Reason's light. A brand can be carried, and goes out |
| lust | | umbrae on the wind | Wind belongs to the enemy first |
| gluttony | Bulwark | drenched umbrae: soaked, cold | Virgil takes up the earth in his hands (6.26) |
| avarice | | gilded umbrae: heavy, armoured *(next)* | |
| styx | the Left Hand | mired umbrae, that hold the feet; the siege | Seen first in the one sent, then given |
| heresy | | Ember | The fires that join |
| violence | the spear, from Chiron; then **the cord is given up** | Ember | At the brink Dante unwinds the cord and Virgil casts it down (16.109–114). The player loses a weapon they rely on |
| malebolge | the stolen book *(next)* | Scourger; Black Cherub | A power that is taken and not given |
| cocytus | | frozen umbrae; bodies ruled by devils (33.130–132) *(next)* | The cold takes the prayers one by one. Lucia is the last to go |
| dis | nothing | none | No power and no weapon. He holds on |

## The one sent
Met once, at Dis, where the styx level already stages him. `Sent` is the rule for anywhere he walks through a fight:
- The sound comes first, "of a wind / Impetuous" (9.67–68), before anyone is seen.
- He walks slowly. All that is foul within reach goes out. Enemies flee "as the frogs before the hostile serpent" (9.76).
- He never looks at the player. His one weariness is the air he fans from his face (9.82–84).
- If the player stops and is still, Dante bows (9.87). Nothing rewards it. *That there is no reward is the point.*
- The light is white-gold and has no flicker, smoke or spark.

## Next, in this order
1. **Umbrae of each circle** are written as data in `guises.ts` and wait for the combat to use them. Same body and blows, one borrowed cast, a new answer to the elements: windborne in lust (moves you), drenched in gluttony (puts your fire out), gilded in avarice (only poise gets in), mired in styx (holds your feet for the others), frost in cocytus (two touches and you are ice, unless you carry the fire).
2. **The uncommitted** (3.37–42), angels who "were for self". In a fight they stand aside, then join whoever is winning. Hold your own and they strike your enemies; falter and they turn on you.
3. **The book of Michael Scott**, who "of magical illusions knew the game" (20.117). In the fourth ditch it lies there to be taken. It shows every blow before it comes, costs no grace, and works in wrath. While he carries it, no prayer is answered, and he must fight as the diviners walk: the camera sees only what is behind. It can be put down at any time.
4. **The thief** (25): takes the shape, the weapon and the last power of whoever it bites, and must be beaten with what is left.
5. **The Brooklet's mist**, water: "From fire it saves the water and the dikes" (15.3). A place to stand on the burning sand.

## Who owns what
| | |
|---|---|
| What each thing is; the runtime for casts, states and grace | `src/sim/arsenal/**`, this file, `tests/arsenal.test.ts` |
| Being hit: damage, poise, parry, reaction, death | `src/sim/combat/**`, `src/sim/sim.ts` |
| How fire, wind, earth, light and frost look | `src/render/elements/**` |
| The cord, the spear, the figures of this set | `src/render/arsenal/**` |

**Known limits.** No person has played any of this. Costs, damage and times are first guesses, checked only for fairness (every blow is warned of, and leaves an opening) and not for fun.
