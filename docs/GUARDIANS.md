# Guardians

> The bar changed on 29 December 2026: see [BOSSES.md](BOSSES.md) for the great fights, and [NIMROD.md](NIMROD.md) for the first. What follows describes the five as they stand now; their rules hold until each is remade.

Five beings met as the poem meets them. None has a health bar. Each is won by **the right act**, and each asks the player to unlearn hitting things.

| Guardian | Level | Hitting him | The right act | Length |
|---|---|---|---|---|
| Cerberus | gluttony | does nothing | Fill all three throats with earth, as Virgil does (6.25–27) | bots: 50–150 s |
| The Minotaur | violence | calms him, and angers you | Keep your head until he loses his; then "Run to the passage" (12.26) | bots: 70 s to 7 min |
| The Malebranche | malebolge | breaks the truce early | Walk among them without fear, run, then let yourself be carried (23.37–51) | about 1 min without a mistake |
| Geryon | violence, into malebolge | impossible | Hold on; trust the tail and not the face (17.1–27, 79–136) | about 90 s |
| Lucifer | dis | meaningless | Hold fast in the wind, and at the centre turn round (34.70–81) | the whole level |

Lengths are what the bots take, expert to novice. No person has played these yet; expect someone learning the trick to take longer than the expert bot. Do not count on a guardian to fill a level's running time. Not here: Plutus (7.1–15) is a scene and falls to a word, and the siege of Dis is waves you cannot beat. Both belong to their levels.

## Putting one in a level
Add `guardians` to the level. That is all: he brings his own body, collision, attacks, prompts, bot policy and look. (Lucifer is the exception: see his section.)

```ts
import type {} from '../sim/guardians/types.ts'; // gives Level its `guardians` field

export default level(k, {
  /* ... */
  guardians: [{ kind: 'cerberus', id: 'cerberus', wake: 'enter-ruins', p: at(0, 0, -60), yaw: Math.PI,
    arena: zone(0, 2, -60, 40, 6, 40), earth: [at(-15, 0, -48), at(15, 0, -48), at(-15, 0, -72), at(15, 0, -72)] }],
  triggers: [
    { id: 'enter-ruins', zone: zone(0, 2, -38, 12, 5, 4), actions: [{ do: 'checkpoint' }, { do: 'cutscene', id: 'cerberus-wakes' }] },
    { id: 'after', after: 'cerberus.won', actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Go on through the rain' }] },
  ],
});
```

- **Waking.** `wake` is the id of any trigger or cutscene. Until then he is there and asleep. Put a `checkpoint` in the same trigger: it is where the player returns after dying to him.
- **Flags.** He raises `<id>.awake`, `<id>.won` and the beats below. Use them in a trigger's `after`, exactly like a scene id. This is how you hang cutscenes, checkpoints and doors on a fight.
- **Dying.** The player returns to the checkpoint. What was honestly won is kept, unless the table says otherwise.
- **Route.** Put one route point where the player meets him and the next where they stand after winning. In between, the guardian steers the bot.
- **Company.** No other enemies within 30 m while he is awake, unless his section says so.
- **Leave his ground bare.** Do not put solids inside the room he needs, except where his section asks for them.
- **Numbers you may rely on** are on this page. Everything else may be tuned.

## The five

### Cerberus
*"With his three gullets like a dog is barking" (6.14). "Not a limb had he that was motionless" (6.24).*

As big as a house: 9 m long, back 3.4 m high. One body, three minds.
- **The ear** (left) hunts sound. Sprinting, landing and swinging are loud. It bites where the noise was.
- **The eye** (right) hunts sight. Break its line with a ruin.
- **The nose** (middle) follows your trail, slowly and always.

Whichever is surest steers the body. No place beside him is safe for long: his tail lashes whoever keeps to his flank. A head that bites and misses lies open-mouthed for a breath. Take earth from a mound (*interact*), get to that mouth, throw it in (*interact*). The first throat takes two handfuls, the second three. Striking with your hands full throws the earth away, as a noise for the ear to chase. A fed head gnaws and hangs quiet, and he turns slowly toward that side. The last head has learned: it rears out of reach and howls, and the howl knocks down anyone in the open. Climb his haunch, hold fast when he shakes, and feed it one handful from his own shoulders.

| Needs | |
|---|---|
| `arena` | Flat, 40 × 40 m is right, 34 × 34 the least. Nothing overhead below 12 m. He can throw a player over a low wall: close it with walls of 9 m or a drop he is allowed to throw them into |
| Ruins | 4 to 7 pillars or wall stubs in the arena, 1.5 to 3 m wide, at least 3 m high, at least 8 m apart. They break sight and shelter from the howl |
| `earth` | 4 or more mounds, 10 m or more from `p`, spread out. He draws them himself. A used one fills again in 22 s |
| `p`, `yaw` | Centre of his body, at ground level |

Flags: `.fed1`, `.fed2`, `.won` (all three quiet; he lies down, 1.85 m high at the back, and can be passed or climbed over).

Cues: `awake` `rise` `roar` `step` `snuffle` `lead` `rear` `lock` `bite` `stone` `caught` `wrench` `take` `spill` `cast` `thud` `steel` `throw` `gulp` `fed` `rage` `quiet` `heave` `slam` `inhale` `howl` `sheltered` `floored` `slump` `mounted` `gather` `shake` `held` `thrown` `turns` `settle` `fall` `won`.

### The Minotaur
*"He bit himself, / Even as one whom anger racks within" (12.14–15).*

He stands before the passage. He is a mirror of the ire meter: he feeds on calm. Your blows do not hurt him; they **satisfy** him, and raise your own ire. What maddens him is a player who will not fight: name the Duke of Athens to him (*interact*, from a distance), turn his horns with a parry, step aside from a sweep. When his fury is full he bites himself, lowers his head and charges in a straight line. Let the line end at a **bar**, a stone slab across the passage: it shatters and he reels. When the last bar is down, make him charge once more, and while he staggers "like a bull that has received the mortal blow" (12.22–24), **run to the passage**. Go while he is steady and he is there before you. Each slab changes him: after the first he feints and chains his charges, after the second he hurls stones and stamps a wave through the ground that must be jumped, and after the last he plants himself in the gap.

| Needs | |
|---|---|
| `arena` | Flat, 30 × 30 m, with solid walls at least 3 m high or a drop at its edges |
| `bars` | 3 slabs, each about 5 w × 4 h × 0.8 d, on the edges of the arena, facing in. The last must be the one across the passage, and is best thicker, about 1.5 m. It splits but does not fall while others stand. He draws them all |
| `passage` | A zone just beyond the last bar, 5 m wide |
| After | A steep way down: the landslide is the level's, and starts on `.won` |

Flags: `.bar1`, `.bar2`, `.bar3` (one per bar, in the order they fall), `.won`.

Cues: `awake` `bite` `paw` `charge` `feint` `step` `lower` `gore` `parried` `draw` `sweep` `whiff` `rear` `stamp` `tear` `hurl` `stone` `shove` `throw` `named` `bellow` `laugh` `calmed` `trample` `skid` `wall` `crack` `shatter` `split` `stagger` `steady` `wroth` `plant` `won`.

### The Malebranche
*"Let them gnash on" (21.133). "We have them now behind us" (23.23).*

Ten, by name (21.118–123). Three movements:
1. **The false escort.** Malacoda gives you ten guides. Walk with them along the dike. They crowd, jab and gnash. Flinch (strike, or run) and they turn at once. Holding *sense* shows what they mean.
2. **The chase.** At `betray` the signal comes. They drop on your path with hooks and the pack closes behind. Dodge between two and they gaff each other: Alichino and Calcabrina go into the pitch together (22.133–141).
3. **The bank.** At the last edge there is no leap. Stop. Virgil takes you up "as his own son, and not as a companion" (23.51) and you go down the rock on his breast. They cannot leave their ditch (23.55–57).

| Needs | |
|---|---|
| `path` | Points on the ground, 6 to 14 m apart, joined by ground the bot can already run: gaps to 5 m, vaults, hops up to 1.1 m. No climbs. 40 to 60 m before `betray`, 150 to 350 m after. A clean runner covers 7 m a second, so length is time |
| Width | 5 m or more before `betray`, 3 m or more after. Pitch or a drop on one side |
| `ledge` | At the end of `path`, 6 × 6 m, with a drop beyond of 15 to 35 m |
| `foot` | The floor of the next ditch, 10 to 30 m out from the ledge, with nothing between but sloping rock below the line |

Leave the last 13 m or so before the bank open at the sides: a cliff beside it hides the bank until the player is on it.

Checkpoints: put one on a trigger with `after: '<id>.betrayed'` and another with `after: '<id>.bank'`. If the player dies in the chase it starts again from the respawn, with a head start. Flags: `.betrayed`, `.grappled` (two fell in), `.bank`, `.won` (at `foot`).

Falling into the pitch costs 35 health: Graffiacane hooks you out and throws you onward (22.34–36). Do not kill the player for it with `killY` or a trigger.

Cues: `awake` `form` `halt` `march` `gnash` `jab` `jeer` `growl` `signal` `horn` `turn` `hunt` `breath` `squeeze` `crescendo` `hoof` `wingbeat` `overhead` `drop` `slam` `bar` `leapt` `ducked` `hook` `hooked` `pinch` `flash` `clash` `snatch` `caught` `miss` `grapple` `splash` `hoist` `thrown` `bank` `still` `stab` `taken` `slide` `balk` `foot` `won`.

### Geryon
*"The face was as the face of a just man" (17.10). "His tail was wholly quivering in the void" (17.25).*

Mount him where he lies on the brink (*interact*). Virgil sits behind you, against the tail. From then on he carries you down in circles and you only **lean**, left, right, up and down, and **hold fast** (*parry* held). Spurs of rock, falling water and rising fires stand in the way. Before each he looks toward one side. **His face lies; his tail points the true way.** Trusting the face costs you. Twice he stoops like the tired falcon (17.127–132): hold fast or lose your seat. Hold only then: hands that never let go tire after 7 s and the seat goes. Wounds do not close in the air, but each circle finished gives 35 health back.

| Needs | |
|---|---|
| `p`, `yaw` | Where he lies, just off the brink, his back level with it. `yaw` faces the shore |
| `mount` | Zone on the brink beside him, 5 × 3 × 5 m |
| `centre` | The spiral's axis, with `y` at the bottom |
| `radius`, `turns` | 28 and 4 to 5. `p` should lie close to `radius` from `centre`. He always wheels left |
| Drop | 80 to 130 m from `p` to `land` |
| Empty air | A cylinder of `radius` + 14 m around `centre`, all the way down. He brings his own obstacles, and the waterfall. The brink may reach into the cylinder at the very top, no more than 5 m thick |
| `land` | Flat ground within `radius` of `centre`, 6 m clear all round |

Set the level's `killY` at least 20 m below `land`. A lost seat puts the player back on his back at the last whole circle, not at the checkpoint. Flags: `.mounted`, `.circle1`…, `.won` (set down).

Cues: `awake` `quiver` `mount` `shove` `afloat` `stroke` `sign` `flick` `break-` and `hit-` with `rock`, `water` or `fire`, `pass` `stoop-tell` `stoop` `slip` `lost` `caught` `circle` `whirlpool` `laments` `sting` `turned` `landing` `setdown` `away` `won`.

### Lucifer
*"The Emperor of the kingdom dolorous / From his mid-breast forth issued from the ice" (34.28–29).*

He never looks at you. The `dis` level builds all of him: body, collision and look, at its own scale. This guardian is only his rule, and has no body and no sizes.

- **The clock.** His wings are the only one: *still, opening, wind*, over and over.
- **On foot in the wind** you are swept along, unless a solid stands within 5 m upwind of you at chest height. Holding *parry* makes it about a third as strong.
- **On the wall in the wind** you must hold fast: do not move. Move for about a third of a second and you are thrown.
- **The turn.** At the hip, *interact* ("Turn round"). The picture rolls half over in 3.6 s while control is held. When it is exactly upside down the player changes place to `to`, takes hold of the wall there, and now climbs up.

| Needs | |
|---|---|
| `clock` | Seconds of `still`, `opening` (the warning: 1.5 s or more) and `wind` |
| `gusts` | Zones with `dir` (unit vector) and `strength` in m/s. 11 carries off a sprinter |
| `turn` | `zone` at the hip, reachable on the wall; `to`, the feet's place against the second wall, 0.42 m out from its face; `yaw`, facing that wall |
| `turn.world` | Optional. The level rolls the visible world itself, following `rolled`. The camera stays level and the player stays where they stood; `to` and `yaw` are not used |
| `turn.seconds`, `turn.dist` | Optional. Length of the roll, 3.6 if left out, and a camera distance to draw back to at its height |
| `turn.hold` | Optional. The turn is a labour: it goes on only while *interact* is held ("Hold to turn round") and sinks back a third as fast when it is let go. At 0 the player is free. `rolled` goes up and down |
| `turn.bar` | Optional. A box `{ c, h }`, or a list, solid until the turn is complete, and again if a death undoes it. It is not drawn |
| `end` | Zone on solid ground where he is behind you |

**Making the turn seamless** (without `turn.world`). The camera rolls about its own view axis, so build the second place as the first one turned half over about the horizontal line running into the wall at the hip. Then the picture before the change and the picture after it are the same picture.

For the rig: read `phase`, `spread` (0 folded, 1 wide), `wind` (0 to 1), `slip` (0 to 1, hands giving way), `rolled` (0 to 1) and `untilWind` from `sim.guardians.all`. Checkpoint: use `after: 'lucifer.turned'` together with a zone on the first ledge above the turn. A player sent back to a checkpoint from before the turn must turn again. Cues: `still`, `opening`, `wind`, `turn`, `heave` and `sink` (with `hold`), `turned`, `torn`. Flags: `.turned`, `.won`.

## What each costs to draw
Measured in the proving grounds, shadows counted, one view in the middle of the fight. Take it off the level's 300 calls and 1.2M triangles.

| | Draw calls | Triangles |
|---|---|---|
| Cerberus | 28 | 0.35M |
| Minotaur | 19 | 0.58M |
| Malebranche | 23 | 0.34M |
| Geryon, with his course | 57 | 0.39M |

## How it is joined
Every `Sim` has `sim.guardians`; the bot, the picture and every tool know them, so a level only lists its `guardians`. What still matters to whoever changes the shared code:

- **Events.** After each sim step, `sim.guardians.events` goes to `GuardianRigs.event`, to effects and to sound.
- **Camera.** `sim.guardians.camera` is a request: distance, height, field of view, roll, a point to favour. Lucifer's turn needs `roll`. While `sim.guardians.riding` is true, the camera's yaw must follow the player's. Cast `dist` against the world like any other camera distance: it does not know about walls. Ignore `look` when the point is behind the player, or the camera tips at the ground.
- **Hiding one.** Each guardian's picture is an object in the scene named `guardian:<kind>`. A level that stages him itself in a cutscene may turn its `visible` off and on; nothing here turns it back on.
- **Mercy.** From the third death blows hurt less, so a guardian must not be winnable by standing still and being hit. The tests try that.

`Host` in `src/sim/guardians/types.ts` is everything a guardian may touch.
