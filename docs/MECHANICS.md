# Mechanics for level designers

Everything here is data. Build it with `Kit` (`src/levels/kit.ts`); never write simulation code in a level. `src/levels/gym.ts` has a working example of every item, and `src/sim/types.ts` has the exact types.

**Before you report a level as done**
1. `node tools/bot.ts <level> 5` finishes with the expert on every seed.
2. `npx vitest run tests/mechanics.test.ts -t "level data of <level>"` passes. It names bad ids, enemies in mid-air, route points off the floor, sieges nobody starts.

## A short worked example
A lift up to a corridor with a jet, then the exit.
```ts
import { ASHEN, at, Kit, level, zone } from './kit.ts';
const k = new Kit();
k.slab(0, 0, 0, 8, 16, 2);                                   // floor: x, TOP y, z, width x, depth z, thickness
const lift = k.lift(0, 0, -10.5, 4, 4, 6, { speed: 3 });     // rises 6 m, rests 1.5 s at each end
k.ride(lift, 1);                                             // route: board it, stay until path point 1 (the top)
k.slab(0, 6, -23, 6, 20, 2); k.go('run', 0, 6, -15);
k.jet(zone(0, 8, -22, 6, 4, 2));                             // zone: CENTRE x, y, z, then full sizes
k.go('interact', 0, 6, -30);
export default level(k, {
  id: 'example', title: 'Example', canto: '', mood: ASHEN, spawn: at(0, 0, 6), yaw: 0,
  triggers: [
    { id: 'cp', zone: zone(0, 7, -15, 6, 4, 3), actions: [{ do: 'checkpoint' }] },
    { id: 'exit', zone: zone(0, 7, -30, 6, 4, 4), interact: 'Descend', actions: [{ do: 'next', level: 'gate' }] },
  ],
});
```
Units are metres and seconds. Y is up and yaw 0 faces -Z. Solids are placed by their **top** surface, zones by their **centre**.

## Safe metrics
Build to the *safe* column (exported as `SAFE`; tests prove it). The *measured* column is where the bot stops succeeding.

| Move | Safe | Measured limit |
|---|---|---|
| Sprint leap, edge to edge, level | 6 | 7.1 |
| Same, landing 1 m higher | 5.5 | 6.5. Over 1.1 m higher the leap does not aim at all |
| Same, landing 3 m lower | 6 | 8.6 |
| Leap onto a climbable face | 6 | 8.2 |
| Jump with no sprint and no aim (full cold) | 2 | above 2.5 |
| Jump and air dash, edge to edge, level | do not build for it: a secret at most | 8.3. A gap that must stop him needs 9 |
| Walked up without a pause | 0.4 | 0.45 |
| Hopped or vaulted at a sprint | 1.2 | 1.25 |
| Mantled at a sprint | 2.5 | 2.6 |
| Mantled by pressing jump | 3.4 | 3.5 |
| Anything higher | `climb: true` | climbs 2.9 m/s, 3.6 with sprint |
| Fall for free | 6 | 6.5 |
| Fall survived from full health | 13 (costs 55) | 14.2 |
| Leap **down** for free | 5 | a leap adds its own height, so 8 m down costs about 25 |
| Deeper than that | a `leaps` dive, its brink and landing marked by themselves (`docs/WAY.md`) | any height |

- The aimed leap looks 1.8 to 7.4 m ahead, within about 35° of the stick, up to 8 m down. Offer one obvious target, or the player will be sent to the wrong one.
- `node tools/lab/practice.ts <level>` says how long the walk back from each death is, whether anything can hurt whoever has just risen, and whether each new thing is met alone. See `docs/PRACTICE.md`.
- Leave 1.6 m of headroom over every ledge, and make landings at least 1.5 m across.
- Sprinting at a drop deeper than 5 m with nowhere to leap stops the player at the edge. Walking does not. Ice does not.

## Ids, switches, death
- Every solid, mover, hazard, surface, cold, siege, chase and trigger has an `id`. **Ids are unique across the whole level.** The kit invents them if you do not; name the ones you refer to.
- `off: true` on a solid, mover, hazard, surface or cold makes it start absent or stopped. `{ do: 'switch', id, on }` turns any of them, or a siege or chase, on or off. A door is a solid you switch off.
- **Death undoes everything since the last checkpoint**: triggers, switches, movers, taken verbs, timers and the objective. Two things last: enemy groups you wiped out, and cutscenes already watched, which do not play twice.
- A `checkpoint` asked for in mid-air, on a false or burning floor, or sunk in mire waits until the player stands somewhere safe. With no checkpoint, death restarts the level.

## 1. Movers
`k.mover(solid, path, options)`. `path` is offsets from where the solid was built, normally starting `at(0, 0, 0)`.

| Field | Default | Meaning |
|---|---|---|
| `mode` | `pingpong` | `pingpong` there and back; `loop` closes the circuit; `reset` jumps home at the end (streams of boulders: start and end out of sight); `once` stops at the end (doors) |
| `speed` | 2 | Average m/s, at most 15 |
| `pause` | 0 | Rest at each path point |
| `phase` | 0 | Seconds into the schedule at the start: use it to stagger |
| `ease` | true, but false for loop and reset | Slow at each end. Peak speed is then 1.5 × `speed` |
| `hit` | none | `{ damage, knock }` for whoever it runs into |

- `k.lift(x, top, z, w, d, rise, { speed, pause, h, climb, skin })`: a platform that goes up and back.
- `k.weight(x, floor, z, size, width, path, options)`: a rolling weight. Default 5 m/s, 35 damage, knock 9.
- Riders and climbers are carried, on `climb: true` solids too. Leaps are aimed at where a moving platform **will be**.
- Being squeezed between a mover and anything else kills, always, and so does a ceiling that comes within 1.1 m of the feet. Leave 2 m or more under anything that should be harmless.
- Do not let a mover pass through other solids where someone could be standing: they get shoved aside abruptly.
- Tested: ferries from 2 to 12 m/s, platforms crossing at up to 8, weights 2 to 4 m high at up to 12. Give a lane of weights somewhere to stand, or 1.5 m beside a weight that fills the way.

## 2. Hazards
`k.jet(zone, options)` and `k.sand(zone, options)`. The cycle is `rest`, `warn`, `on`.

| Field | Jet | Sand |
|---|---|---|
| `rest`, `warn`, `on` | 1.6, 0.8, 1.2 | 0, 0, 1 (always burning) |
| `phase` | 0 | 0 |
| `dps` | 160: running through 2 m costs about 40, standing in it kills | 14 |
| `ground` | false | true: hurts only feet on the floor, so leaps and stones are safe |

Make the zone tall enough to stop a leap if you mean it to. Keep `warn` at 0.6 or more. Give time to cross: 1 s of rest plus warning for every 6 m, and half a second to spare. Tested up to 8 m deep. Dodging through is allowed.

## 3. Surfaces
Zones that act on feet on the floor. Make them about 3 m high, starting a little below it.
- `k.mire(zone, { slow, sink })`: half speed; standing still for `sink` seconds (4) drowns you; moving frees you in under a second. Past a third sunk you cannot jump or dodge. `sink: 0` only slows.
- `k.ice(zone, { slow })`: weak grip, a long slide, and no catching yourself at edges. Give 6 m of runoff or a low wall.
- `k.river(zone, at(x, 0, z), { slow })`: carries you at that velocity, at 0.65 speed. A sprinter crosses against 3.5 m/s; keep below 2.5 for walkers.

## 4. Enemies
`k.enemy(id, kind, x, y, z, group, { yaw, dormant, patrol })`. `y` is the floor.

| Kind | Health | Its rule | What beats it |
|---|---|---|---|
| `umbra` | 165 | Turns cuts from in front, and answers the second one at once | Parry, then riposte. Or knock twice to draw the answer, and parry that |
| `brute` | 200 | Slow overhead blow that cannot be parried. Takes 30% damage except while it recovers. Under half health it swings twice | Dodge late, then cut. Its blow also fells its own side: stand so that it does |
| `archer` | 36 | Shoots at up to 18 m with a clear line and a 0.95 s draw. No defence up close | Parry the arrow back, break its line, or reach it |
| `hound` | 60 | Slips cuts from in front, circles at 4.6 m, then a low 5 m lunge | Parry it, jump over it, or cut it after it misses |

**What a fight asks for.** An enemy is *open* after a parry, after its blow misses, from behind, and before it has noticed you. It is **not** open after a blow that landed. Cutting a guard fills ire fast and jars the arm; a parry or a last-moment dodge pulls ire back to the righteous band. There, damage is ×1.4, the parry is wider, and the third cut breaks a guard or a blow already begun. Wrath hits ×1.6, but cannot parry, suffers ×1.5, and draws attacks twice as fast. Then it leaves the player sullen (×0.7).

**Group rhythm.** One blow at a time, or two from different enemies 0.5 s apart, then 1 to 1.7 s of quiet. Fighters spread around the player. One behind the player waits 2 s before it may strike. Archers keep their own beat on top of this.

**How hard each fight is.** From `node tools/combat.ts 200`: share of fights won by bots on flat open ground, from full health.

| Fight | Novice | Adept | Median seconds, novice wins |
|---|---|---|---|
| 1 umbra | 98% | 100% | 6 |
| 2 hounds | 95% | 100% | 6 |
| 3 hounds | 89% | 100% | 10 |
| 2 umbrae | 88% | 100% | 12 |
| 1 brute | 78% | 99% | 10 |
| archer, 2 umbrae | 71% | 100% | 12 |
| archer, umbra, 2 hounds | 70% | 99% | 12 |
| 3 umbrae | 47% | 97% | 17 |
| brute, 2 umbrae | 19% | 87% | 19 |

**Building with them**
- Someone who only mashes attack loses even to one umbra. Teach the parry alone, against one umbra, with a `hint` and a checkpoint just before it. Teach the dodge against one brute.
- Introduce one kind at a time. Keep three umbrae for a set piece and a brute with umbrae for late circles.
- Give 12 m or more of clear flat floor. Below 8 m across, enemies cannot spread out and the rhythm turns to mud. This is judgement, not measured.
- Health returns only when nobody is awake (after 5 s). Between two hard fights put a run of 15 s or a `heal`.
- Put archers on ledges in front of the way in, never behind it. One is pressure; two or more are untested.
- A ledge 2 to 9 m above an unaware enemy gives a takedown. Offer one before a hard group: it removes a third of the fight.
- Enemies never leave their ledge. They give up beyond 32 m (archers 36).
- With `ire: false` there are no bands, so the third cut never breaks a guard. Parrying still works.

## 5. False things
- `k.lie(x, top, z, w, d, thickness, { delay, back })`: holds for `delay` (0.7 s), falls, and returns after `back` (6 s).
- `lie: true` on a trigger with `interact`: a false prompt. Its actions are the punishment, for example `{ do: 'hurt', damage: 20 }`.
- While sense is held, the aimed leap refuses false solids and false prompts vanish. Put a true way beside every lie, within a leap.
- The bot holds sense near lies, so keep the `route` off them.

## 6. Cold
`k.cold(zone, warmZones, { secs, max })`. Cold goes from 0 to 1 over `secs` (40). Sprint goes at 0.3, attack at 0.55, the aimed leap at 0.8, and you slow by up to 40%. A warm zone thaws fully in 4 s. `max` caps it: 0.5 can take only sprint. After the leap is gone, no gap may be wider than 2 m until the next warm zone. Put `k.go('warm', x, y, z)` in the route at each fire.

## 7. Siege
`k.siege(id, group, secs, { every, size, max })`: every `every` s (7) up to `size` (2) enemies rise from `group`, never more than `max` (3) alive, and the dead return. The group must be all `dormant: true`; six to eight spawn points around the arena, 8 to 20 m out, read best. It ends when `secs` run out: survivors vanish and `after: id` triggers fire. Death restarts it from the checkpoint.
```ts
{ id: 'go', zone: …, actions: [{ do: 'checkpoint' }, { do: 'switch', id: 'siege', on: true }] },
{ id: 'opened', after: 'siege', actions: [{ do: 'cutscene', id: 'messenger' }] },
```
Route: `k.wait(x, y, z, 'siege', 3)`.

## 8. Triggers and actions
A trigger fires once, when all its conditions hold: `zone`, `cleared` (group dead), `after`, `interact` (prompt text). `after` takes the id of a trigger, a finished cutscene, a survived siege or an escaped chase. `delay` waits that many seconds after the conditions are first met, even if the player walks off; time stops during cutscenes.

| Action | Does |
|---|---|
| `cutscene` `id`, `objective` `text`, `hint` `text`, `checkpoint`, `heal` | as named |
| `spawn` `group` | wakes dormant enemies |
| `strikes` `id`, `on` | the aimed ground strikes |
| `switch` `id`, `on` | see above |
| `verb` `verb`, `on` | takes (`false`) or gives back `sprint`, `attack`, `assist`, `jump`, `parry`, `dodge`, `climb`, `sense` |
| `ire` `to` | sets the meter, 0 to 99 |
| `hurt` `damage` | wounds; can kill |
| `next` `level` | goes to another level |
| `ending` `id` | the story is over |

## 9. Chase
`k.chase(id, path, { kind, speed, lead, slack, reach, width })`. `path` is absolute points along the way the player must run. Start it with a `switch`.
- It starts `lead` m (9) behind and runs at `speed` (5.6). When it falls more than `slack` (lead + 8) behind, it runs at 1.6 ×.
- `beast` (default) kills within `reach` (1.5 m). `wall` kills anyone it has passed within `width` (12) of the path, whatever their height.
- When the player gets within 1 m of the end, it stops and `after: id` fires. A dive cannot be caught.
- Sprint is 7.6. Climbing is about 3, so give 3 s of extra lead for every 6 m of wall. After a death it starts again `lead` behind the checkpoint.
- The bot does not stop to fight during a chase.

## 10. Riding the wind
`k.stream([points], { id, radius: 3, speed: 11, land?, loop?, off? })` is a river of air along a smooth curve. Falling into it takes hold; from the ground it takes a press of jump, up to 1.5 m beyond its edge. In it the stick leans across at up to 7 m/s, dodge is a burst sideways, and jump leaps out, aimed at a ledge within 11 m (3 m up, 10 m down, 45° either way), or else at another stream. Where two streams overlap you are in the nearer one, so leaning takes a branch. Leaning past the edge drops you. Stone met head on costs 18 and throws you off; a climbable wall is caught instead. Leave 5 m of clear air round the curve, and 1 m more than you think at bends. `sim.player.stream` and `.lean` are for the picture. **Draw it**: the game draws nothing.

Route: `go('fly', ...)` for points to pass while flying, then an ordinary point on the ledge to leap out to.

## 11. Light air
`k.gravity(zone, g)`, `g` from 0.25 to 1. Jumps and runs start as fast as ever, so leaps go higher, further and slower, and falls land softer. The lightest zone wins. At 0.35 the bot clears 10 m flat and 8 m while rising 2.5 m (`tests/air.test.ts`). `sim.gravity` gives the value where the player is.

## 12. A gaze
`k.gaze(zone, from, { rest: 2, warn: 1, on: 2, dps: 90 })` keeps time like a jet, but with `from` it hurts only whoever can be seen from that point, so real stone is real cover. It has no fire and no picture of its own.

## 13. Something worth looking at
`k.view(zone, point, after?)`: while the player stands in the zone and is not steering the camera, it turns gently to the point. It never turns to something behind the view, and respects the setting for automatic aiming. Use it for one thing at a time: a boat coming, a lantern across a gulf.

## Route modes
`run`, `climb`, `leap`, `fight`, `interact`, `gust` as before. New: `k.ride(mover, node, r)`, `k.wait(x, y, z, until, r)`, `k.go('warm', …)`. Put a point just before and just after anything difficult.
The bot times jets, reads weights, brakes on ice, leans into rivers, parries arrows and keeps moving in mire. It does **not** find its own way: it goes straight for the next point.

## For rendering, sound and interface
Read these; never write them.

| Read | Gives |
|---|---|
| `sim.movers` | `{ solid, c, prev, vel, travel, on }`: draw solid `solid` at `c`, blending from `prev`. `travel / radius` is a weight's roll. `level.solids` holds only where it was **built** |
| `sim.world.solid(id)` | the live solid |
| `sim.hidden` | ids of solids not there now: doors opened, lies fallen |
| `sim.crumbling` | id to 0–1: a false solid giving way. Shake it |
| `sim.sensing` | sense is held: show solids with `lie`, and `sim.falsePrompt()` |
| `sim.hazards` | `{ id, hazard, phase: 'rest' \| 'warn' \| 'on', left }` |
| `sim.arrows` | `{ id, p, vel, returned }` |
| `sim.sieges`, `sim.chases` | `{ on, t, siege }` and `{ on, p, yaw, s, u, chase }`. Metres of lead are `u - s` |
| `sim.player` | `sink` (draw up to 1.4 m lower), `cold`, `surface`, `on` |
| `sim.can(verb)`, `sim.cause`, `sim.ending` | verb available, why the player died, which ending |
| `enemy.landed`, `enemy.guard`, `enemy.push` | its last blow drew blood; cuts it will still turn; how it is being driven back |
| `sim.surfaceAt(p)`, `sim.isOn(id)`, `sim.foresee(solid, secs)` | queries |

A `hit` has `blocked` (turned by a guard: steel and sparks), `move` and `dmg`; a `kill` has `move` and `dmg`; a `hurt` from an enemy has `by` and `dmg`. `evade` is a last-moment dodge. Wind-ups always last `T.enemy[kind].windup`, so cues can be timed to the blow. Set `input.look` to the camera's yaw, so that enemies off screen hold back.

New events: `shoot`, `burn` (every 0.4 s while burning; there is no `hurt` for it), `knock`, `hazard`, `crumble`, `siege`, `chase`, `verb`, `switch`, `ending` (always followed by `next` to `end`).
