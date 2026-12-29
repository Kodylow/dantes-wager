# What good games do for the hand

Twenty habits of games that feel right (Kody's cards, 2026-12-29), and where each one lives here. The numbers are ours: the cards are drawn for a flat platformer, and this is a man with weight wading into a crowd. All of them are in `src/sim/tuning.ts`. Check with `npx vitest run tests/practice.test.ts` and `node tools/combat.ts 60`.

## Moving
| Habit | Here |
|---|---|
| Coyote time | `coyote` 0.12 s after an edge, once |
| Input buffering | `buffer` 0.16 s; a cut pressed during a cut waits `queue` 0.34 s; spent once, emptied at death |
| Variable jump | `hop`: let go early and he comes down early. A tap still clears a hound |
| Faster falling | `hop.fall` 1.5 past the top of a jump judged by hand, over a floor. **Over a gap a jump keeps all its reach**, so no gap in any level changed. Falling damage is counted as if he had fallen plainly |
| Dash resets | `dash`: dodge in the air throws him level, any way he leans, once until his feet or hands find something. It adds 1.3 m to a jump over a gap |
| Camera look-ahead | `lead` and `foresee` in `src/render/camera.ts` |

Leaps that aim themselves are untouched by all of this: same arc, same reach, whatever the button does.

## Fighting
| Habit | Here |
|---|---|
| Hit stop | per body, by weight of blow (`stop` on each hit) |
| Forgiving hurtboxes | `hurtR`, `arrowR`: his body is thinner to a blow (0.3 m) and an arrow (0.35 m) than to a wall (0.35 m). His own blows meet foes at their full width |
| Animation cancels | a parry or a dodge cuts in `landed` 0.05 s after the last hit of a cut that met somebody. The first light cuts were free that soon already; the great ones now are too. A miss stays committed until `guard`. No hit of a chain can be lost by it |
| Telegraphs | white can be parried, red must be dodged; a tell on the body, a ring, a sound |
| Invincibility frames | `iFrom` 0.03 to `iTo` 0.34 of a 0.42 s dodge; pressing it over and over makes it stale |
| Aim help | the hand picks a mark within a narrow cone, never through a wall; "Help with aiming a throw" in the settings turns it off or widens it |
| Last-chance health | `last`: a blow that would kill leaves him at 1 if he had 25, and for 1.5 s nothing else lands. Once in a fight. It comes back after 2 s of peace, at a checkpoint, or after 30 more dead where the fight has no end. The lozenge by the life bar goes dark when it is spent. Falls, fire and the mire are not spared |
| Attack slots | `press`, `rank`: how many may strike grows with the crowd. Those who wait close in and threaten; they do not queue |
| Offscreen attacks | foes behind the view hold back, and a mark at the edge says where from |

The thinner body and the last chance made the test novice win more than the target allows, so a proper foe's blow counts `elite` 1.12 of what its move says. The forgiveness is for near misses; the danger is as it was.

## What he is told
- **Delayed health bars.** On foes and on his own bar the pale part drops at once and the red stays a moment.
- **Layered impacts.** Crack, thump and the room, by level.
- **Pickups.** There is no loot. Grace flows in by itself.
- **Help** in the settings: how hard blows land, the speed of a fight, aim. No level is locked behind them and nothing is said about using them.

## Failing
A press brings him back 0.6 s after death (`again.press`); without one he comes back at 1.6 s. For 1.2 s no foe can hurt him. The whole trial is set back, except groups he had wiped out.

## For levels
`node tools/lab/practice.ts <level|all>` plays a level and prints what is worth a look:
- **The walk back.** From a checkpoint to the trial that kills should be under 12 s, and one checkpoint should not have to serve two hard trials. Put it after the walk, not before.
- **Rising into danger.** It dies at each checkpoint, stands still for four seconds and says what that cost. It should cost nothing.
- **Teach, test, twist.** Each thing that is new is met alone, where a mistake is cheap; then in earnest; then with something he already knows. "Met together with ... (also new)" is two lessons at once.
- A gap that must not be crossed needs 9 m: a jump and a dash carry him 8.3 m, the aimed leap 7.4 m.

### Measured on 2026-12-29
Heresy, Gluttony, Avarice and Malebolge have their lists. For whoever next opens one of the others:
- **Dark Wood.** The archer is first met beside an umbra (84, 10, -323). The air dash is taught at the black pool (z -49 to -56): the last gap is too wide for a leap, and falling short costs a climb.
- **Gate.** The brute, the first in the game, comes while things fall from above (-61, -50, -449), 16 s from the checkpoint before him.
- **Lust.** The gaze is first met with an umbra at his side (-20, -36, -118). One stretch from (9, 36, -288) is 40 s, with the wind at its end.
- **Styx.** The fight at the gate of Dis is 121 s on one checkpoint, and the scourger comes 73 s in: a second checkpoint when half are dead (`slain`).
- **Cocytus.** Whoever rises at (-6, 0, 122) and stands still loses 39 health to an umbra, and at (-17, 0, 113) 14.
- **Limbo, Violence, Dis.** Nothing to report.
