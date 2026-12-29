# Powers, weapons, angels and demons
What Dante and his enemies fight with, where each comes from in the poem, and what it asks of the player. Numbers are in `src/sim/arsenal/`; this file never repeats them. Combat applies the blows, the elements thread draws them.

## The frame
**Dante does not kill. He carries out a sentence.** Four rules hold everything else up.
1. **He turns what is there; he never makes it.** Fire, water, ice, stone and wind in each circle are God's justice already at work. Magic is a sin punished in this very Hell: "They wrought their magic spells with herb and image" (20.123). So nothing comes out of his hand that he did not first take up. Taking up is constant, costs nothing, and is most of the fight.
2. **Each foe fights the way it sinned, and is opened by what it lacks.** Read the sin, then answer it: by how he stands, or by an element rightly used (table below). Force still works, slowly.
3. **A beaten foe kneels.** Strike it down for a little health, or hold out his hand to it, open to attack, for **grace**. Grace also comes from every kill, from a parry and from answering a sin in full: it is spent in the fight that earns it, not hoarded.
4. **Prayers are for the great moments.** They cost grace, and in wrath none is answered. Righteous anger lends strength; rage deafens him.
5. **The wrath of God answers him.** One button (G, or both sticks pressed in). What falls is decided by what is nearest: a wall of fire, a wave, a foe in ice hurled through the rest; the hurricane when nothing is near; the ground itself when he calls from the air. After fire or the sea the wind answers next, and takes up what they left: over fire it becomes a whirlwind of fire that draws the crowd in, carries them round and throws them out alight; over the wet it brings down lightning that runs from one to the next (`src/sim/arsenal/meet.ts`; a burning brazier or a man already soaked will do as well). It is not his to make: Heaven's anger at Hell comes down where he stands. It costs 45 grace, or his own wrath if he is in it. Rules in `src/sim/arsenal/doom.ts`, pictures in `src/render/elements/doom.ts`.

And two limits. **Heaven does not struggle:** "He opened it, for there was no resistance" (9.90); nothing angelic trades blows or can be called on. **Force cannot finish Hell:** at the bottom there is no fire, only ice made by the beating of Satan's wings (34.50–52). Dante may take up that ice and turn it like any other thing he finds. He can never call cold or dark, and Lucifer is not beaten with either.

Anything the poem does not say is marked in the data as `ours`.

## The hand: the elements in the fight
Hold Q or LT to take up what is near: a brazier, a pool, a heap, a burning patch, or whatever is flying at him. Keep holding for more, up to three measures. Held too long it turns on him, and it feeds his anger.

| Do | And it |
|---|---|
| Let go | flies at the foe he looks at; two measures or more also catch whoever stands beside it |
| Strike | leaves the blade along the cut; a strong blow splits it in three |
| Parry | is set down before him: burning ground, thin ice, a pool, a stone |
| Press with nothing near | fans the air, which moves fire, steam and thrown things |
| Hold stone when a blow lands | the stone takes it, one measure a blow |
| Hold ice when a blow lands | the ice bursts back at the striker |

| | does | and with the others |
|---|---|---|
| Fire | burns; a burning shade forgets the fight and sets light to what it runs through | runs through pitch; dries what is soaked; melts ice to water |
| Water | throws back and soaks | puts out fire and makes steam, which hides him; a soaked body freezes twice as fast |
| Ice | chills, then freezes; thin ice takes the feet from whoever runs on it | breaks under stone or a strong blow, and its splinters cut everyone near |
| Stone | knocks down, breaks what is frozen, shields him | stays where it falls, to be taken up again |
| Wind | moves all of it | |

The pattern to learn first: **soak, freeze, break**.

## The sins and their answers
In `src/sim/arsenal/sins.ts`, each with its line of the poem. `moved()` there says what each foe shies from in his hand, and what it presses in to have.

| Foe | Sin | Answered with | By |
|---|---|---|---|
| Windborne shade | Lust | Steadfastness | standing under the blow; stone |
| Drenched shade | Gluttony | Temperance | earth, as Virgil filled the jaws of Cerberus (6.27); ice; waiting |
| Gilded shade | Avarice | Liberality | giving its own stone back; letting it spend blows on nothing |
| Mired shade | Wrath | Meekness | not being where it strikes; water |
| Frozen shade | Treachery | Fidelity | fire; light |
| Ember | False counsel | Truth | water; its own flame returned or caught |
| Scourger | Cruelty | Courage | a parry, close in; stone |
| Black Cherub | Despair | Hope | light; its own dark returned |

A plain umbra is his own disorder and has no single answer.

## Try it
`?level=proving`: four fights in the Court of Dis, each asking for a different element, then all of them. `node tools/proving.ts` plays it with and without the hand, `node tools/moments.mjs` photographs it.

## The first set: built
| | | In the poem | What it asks |
|---|---|---|---|
| **Power** | Lucia, light | "Lucia, foe of all that cruel is" (2.100) | Asked as a blow falls, it opens everyone who is striking. Asked early, it only dims their eyes |
| **Power** | The Fire of Limbo | "a fire / That overcame a hemisphere of darkness" (4.68–69) | It burns down whether you strike or not. Press now, or save it for the ice |
| **Power** | Bulwark, earth | "Their bulwarks build to put the sea to flight" (15.6) | A shelter, or a wall to drive a foe against |
| **Power** | The Left Hand, wind | "From off his face he fanned that unctuous air" (9.82) | What stands behind them? An edge, a wall, a fire. It also turns back what is thrown |
| **Weapon** | The sword; the chain of the gate | "Still bears his chin and gullet peeled" (9.99) | See docs/WARRIOR.md |
| **Weapon** | The spear of Achilles | "First of a sad and then a gracious boon" (31.6) | It wounds, and then heals. Go back to the same foe, or wound another? |
| **Enemy** | Ember, fire | "Better extinguished was while it was single" (14.36) | Tread out his small fires before two become one, or go for him |
| **Enemy** | Scourger, horned demon | "horned demons with great scourges" (18.35) | Deadly at the end of the lash, nearly helpless inside it |
| **Enemy** | Black Cherub, fallen angel | "Thou didst not think that I was a logician!" (27.123) | He turns whatever you did last. Never repeat yourself |
| **Angel** | The one sent | "passing o’er the Styx with soles unwet" (9.81) | Nothing. Be still, and let him pass |

### How they answer each other
The answers matter more than the list.
- Wind crossing a fire carries it on to whoever stands behind. Wind sends a thrown brand home.
- A Bulwark stops fire, arrows and the Cherub's beam. `drive` a foe into it for a wall finisher.
- Pull with the chain **through** a fire, or off a ledge.
- Fire undoes chill; water undoes fire but makes cold bite twice as fast. A strong blow shatters a frozen body.
- Light undoes the dark. The Cherub's shadow brings *dread*, and under dread no grace comes and none is answered.
- The same state holds a body for less time each time, so nothing can be locked down.

## Where they are given, and taken
A gift comes after the player has met the need for it. No level gives two things to learn at once. His weapons have a table of their own: `docs/WARRIOR.md`.

| Level | Given | Enemies and their element | What it teaches |
|---|---|---|---|
| wood | Lucia | the beasts | He carries something meant for the panther; help was sent before he asked (2.94–102) |
| gate | | umbrae; the uncommitted angels *(next)* | |
| limbo | the Fire of Limbo | none | Reason's light. A brand can be carried, and goes out |
| lust | | umbrae on the wind | Wind belongs to the enemy first |
| gluttony | Bulwark | drenched umbrae: soaked, cold | Virgil takes up the earth in his hands (6.26) |
| avarice | | gilded umbrae: heavy, armoured *(next)* | |
| styx | the Left Hand | mired umbrae, that hold the feet; the siege | Seen first in the one sent, then given |
| heresy | | Ember | The fires that join |
| violence | | Ember | At the brink Dante unwinds the cord and Virgil casts it down (16.109–114). He no longer fights with it |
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
| Loose fire, water, ice and stone, and how they meet | `src/sim/elements/**` |
| Taking, throwing and setting down: the buttons | `src/sim/combat/grasp.ts` |
| The chain, the spear, the figures of this set | `src/render/arsenal/**` |

**Known limits.** No person has played any of this. Over 96 runs of the proving ground a poor bot gets through unbeaten 49 times with the hand and 32 without, a good one 93 and 87. Stone is still taken up least. Costs, damage and times are first guesses, checked only for fairness (every blow is warned of, and leaves an opening) and not for fun.
