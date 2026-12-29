# Guardians

Five beings met as the poem meets them. None has a health bar. Each is won by **the right act**, and each asks the player to unlearn hitting things.

| Guardian | Level | Hitting him | The right act | Length |
|---|---|---|---|---|
| Cerberus | gluttony | does nothing | Fill all three throats with earth, as Virgil does (6.25–27) | 4–6 min |
| The Minotaur | violence | calms him, and angers you | Keep your head until he loses his; then "Run to the passage" (12.26) | 3–4 min |
| The Malebranche | malebolge | breaks the truce early | Walk among them without fear, run, then let yourself be carried (23.37–51) | 4–5 min |
| Geryon | violence, into malebolge | impossible | Hold on; trust the tail and not the face (17.1–27, 79–136) | about 90 s |
| Lucifer | dis | meaningless | Climb down him, and at the centre turn round (34.70–81) | 5–6 min |

Lengths are targets, not measurements. Not here: Plutus (7.1–15) is a scene and falls to a word, and the siege of Dis is waves you cannot beat. Both belong to their levels.

## Putting one in a level
Add `guardians` to the level. That is all: he brings his own body, collision, attacks, prompts, bot policy and look.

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

Whichever is surest steers the body. A head that bites and misses lies open-mouthed for a breath. Take earth from a mound (*interact*), get to that mouth, throw it in (*interact*). A fed head gnaws and hangs quiet. The last head has learned: it rears out of reach and howls, and the howl knocks down anyone in the open. Climb his haunch, hold fast when he shakes, and feed it from his own shoulders.

| Needs | |
|---|---|
| `arena` | Flat, 40 × 40 m is right, 34 × 34 the least. Nothing overhead below 12 m |
| Ruins | 4 to 7 pillars or wall stubs in the arena, 1.5 to 3 m wide, at least 3 m high, at least 8 m apart. They break sight and shelter from the howl |
| `earth` | 4 or more mounds, 10 m or more from `p`, spread out |
| `p`, `yaw` | Centre of his body, at ground level |

Flags: `.fed1`, `.fed2`, `.won` (all three quiet; he lies down and can be walked past or over).

### The Minotaur
*"He bit himself, / Even as one whom anger racks within" (12.14–15).*

He stands before the passage. He is a mirror of the ire meter: he feeds on calm. Your blows do not hurt him; they **satisfy** him, and raise your own ire. What maddens him is a player who will not fight: name the Duke of Athens to him (*interact*, from a distance), turn his horns with a parry, step aside from a sweep. When his fury is full he bites himself, lowers his head and charges in a straight line. Let the line end at a **bar**, a stone slab across the passage: it shatters and he reels. When the last bar is down, make him charge once more, and while he staggers "like a bull that has received the mortal blow" (12.22–24), **run to the passage**. Go while he is steady and he is there before you.

| Needs | |
|---|---|
| `arena` | Flat, 30 × 30 m, with solid walls at least 3 m high or a drop at its edges |
| `bars` | 3 slabs, each about 5 w × 4 h × 0.8 d, on the edges of the arena, facing in. The last must be the one across the passage |
| `passage` | A zone just beyond the last bar, 5 m wide |
| After | A steep way down: the landslide is the level's, and starts on `.won` |

Flags: `.bar1`, `.bar2`, `.bar3` (one per bar), `.won`.

### The Malebranche
*"Let them gnash on" (21.133). "We have them now behind us" (23.23).*

Ten, by name (21.118–123). Three movements:
1. **The false escort.** Malacoda gives you ten guides. Walk with them along the dike. They crowd, jab and gnash. Flinch (strike, or run) and they turn at once. Holding *sense* shows what they mean.
2. **The chase.** At `betray` the signal comes. They drop on your path with hooks and the pack closes behind. Dodge between two and they gaff each other: Alichino and Calcabrina go into the pitch together (22.133–141).
3. **The bank.** At the last edge there is no leap. Stop. Virgil takes you up "as his own son, and not as a companion" (23.51) and you go down the rock on his breast. They cannot leave their ditch (23.55–57).

| Needs | |
|---|---|
| `path` | Points on the ground, 6 to 14 m apart, joined by ground the bot can already run: gaps to 5 m, vaults, hops up to 1.1 m. No climbs. 40 to 60 m before `betray`, 150 to 260 m after |
| Width | 5 m or more before `betray`, 3 m or more after. Pitch or a drop on one side |
| `ledge` | At the end of `path`, 6 × 6 m, with a drop beyond of 15 to 35 m |
| `foot` | The floor of the next ditch, 10 to 30 m out from the ledge, with nothing between |

Checkpoint: put one on a trigger with `after: '<id>.betrayed'`. If the player dies in the chase it starts again from the respawn, with a head start. Flags: `.betrayed`, `.grappled` (two fell in), `.bank`, `.won` (at `foot`).

### Geryon
*"The face was as the face of a just man" (17.10). "His tail was wholly quivering in the void" (17.25).*

Mount him where he lies on the brink (*interact*). Virgil sits behind you, against the tail. From then on he carries you down in circles and you only **lean**, left, right, up and down, and **hold fast** (*parry* held). Spurs of rock, falling water and rising fires stand in the way. Before each he looks toward one side. **His face lies; his tail points the true way.** Trusting the face costs you. Twice he stoops like the tired falcon (17.127–132): hold fast or lose your seat.

| Needs | |
|---|---|
| `p`, `yaw` | Where he lies, just off the brink, his back level with it |
| `mount` | Zone on the brink beside him, 5 × 3 × 5 m |
| `centre` | The spiral's axis, with `y` at the bottom |
| `radius`, `turns` | 28 and 4 to 5. `p` should lie close to `radius` from `centre` |
| Drop | 80 to 130 m from `p` to `land` |
| Empty air | A cylinder of `radius` + 14 m around `centre`, all the way down. He brings his own obstacles |
| `land` | Flat ground within `radius` of `centre`, 6 m clear all round |

Set the level's `killY` at least 20 m below `land`. A lost seat puts the player back on his back at the last whole circle, not at the checkpoint. Flags: `.mounted`, `.circle1`…, `.won` (set down).

### Lucifer
*"The Emperor of the kingdom dolorous / From his mid-breast forth issued from the ice" (34.28–29).*

He never looks at you. His three wings beat, and that is the only clock: **still, opening, wind, still**.
1. **The lake.** Cross to him from shelter to shelter. The wind carries off whoever stands in the open.
2. **The hold.** "When the wings were opened wide apart, / He laid fast hold upon the shaggy sides" (34.72–73). Only then can the gap to his flank be crossed.
3. **Down the fell**, "between the thick hair and the frozen crust" (34.75). Hold fast in the wind: do not move.
4. **The centre.** At the haunch, down stops working. Pressing on goes nowhere. **Turn round** (*interact*). The picture rolls over, and you are climbing up.
5. **Up his legs**, out through the rock, to the margin where Virgil sits you down.

| Needs | |
|---|---|
| `p`, `yaw` | Where his breast leaves the ice, at ice level. He faces `yaw`; the player comes from in front |
| The hole | Leave ice out of a rectangle 16 m (his width) × 14 m (his depth) centred on `p`. He brings the walls of the shaft |
| Room | He stands 32 m above the ice with wings 70 m across. Keep 40 m of open air above `p`. Below, nothing within 12 m of `p` for 40 m down |
| `lake` | The windy zone in front of him, 40 to 60 m deep, as wide as the ice |
| Shelters | Blocks of ice in `lake`, 2.5 m or more wide and 2.2 m or more high, no more than 12 m apart, the last within 10 m of the hole |
| `up` | Centre of a second chamber, anywhere at least 100 m from `p`, with a 24 × 24 m floor at `up.y` and nothing above it for 34 m |
| Exit | His legs rise 24 m from `up`. He brings a rock margin at `up.y + 24`, 6 × 6 m, centred 9 m behind him (local +Z). Join your way out there |

Set `killY` at least 45 m below `p.y` and at least 5 m below `up.y`. Checkpoints: use `after: '<id>.hold'` and `after: '<id>.turned'`. Flags: `.hold`, `.centre`, `.turned`, `.won` (on the margin).

## For the integration thread
Nothing in `src/sim/sim.ts` has to change for these to run: `GuardedSim` in `src/sim/guardians/index.ts` is `Sim` with the guardians joined on. Use it in place of `Sim`, or make the join yourself:

1. **sim.ts**: a field `guardians = new Guardians(this, seed)`; last thing in `step`, on every path out, `this.guardians.tick(inp)`; first thing in `prompt()`, `this.guardians.prompt() ??`. Add `guardians.hash()` to `hash()`.
2. **bot.ts**: at the top of `think()`, `const g = s.guardians.advise(this.pr.skill, this.n); if (g) return g;`
3. **game.ts**: `new GuardianRigs(scene, sim)` on load, `.update(sim, dt)` each frame, `.dispose()`, all from `src/render/guardians/index.ts`. Pass `sim.guardians.events` to effects and sound.
4. **camera**: `sim.guardians.camera` is a request: distance, height, field of view, roll, a point to favour. Lucifer's turn needs `roll`.

When moving solids arrive in `World`, only `Guardians.move` and `rebuild` need to change. `Host` in `types.ts` is everything a guardian may touch.

## Trying one
Each guardian has a small proving ground in `src/sim/guardians/arenas.ts`, which is also the reference for placing it. `node src/render/guardians/preview/shot.mjs <kind>` photographs it. `npx vitest run src/sim/guardians` has the bot win each one.
