# Inferno: the plan

## The game in one paragraph
You are Dante, hooded and lost, descending through Hell behind Virgil. You move like an Assassin: climb anything with a handhold, leap across broken stone, dive from impossible heights, strike from above, turn a blade and answer it. But strength is not what gets you to the bottom. The descent teaches you to see sin clearly, and the game changes as you learn.

## Spine: from pity to sight
| Act | Circles | What Dante does | What the player learns |
|---|---|---|---|
| I. Swayed | Wood, Gate, Limbo, Lust | Weeps, faints with Francesca (5.142) | The damned are persuasive. You were persuaded too. |
| II. Tested | Gluttony, Avarice, Styx, Dis | Learns rightful anger; reason fails at the gate of Dis | Anger is a good, wrath its excess. Reason alone cannot open Dis. |
| III. Deceived | Heresy, Violence, Malebolge | Is rebuked: "Here pity lives when it is wholly dead" (20.28) | Fraud corrupts what is best in us, so it lies lower than force. |
| IV. Stilled | Cocytus, Dis | Climbs down the Emperor's own body and out | Evil is privation: cold, motionless, small. Then, the stars. |

Sources: `docs/research/`. Ascend's framework (Hell as a lesson in the soul; "the corruption of the best is the worst"; bridled anger; Francesca as a test of the reader; Dis needing grace; evil as privation) is quoted and linked there. Where that file says *paid, unread* or *inference*, we do not attribute it to Ascend.

## Three pillars
1. **Freerun.** Hold sprint and the world opens. Movement never asks for pixel precision; it asks for nerve and route-reading.
2. **Ire.** One meter runs combat. Flailing fills it, parrying steadies it. Low is *sullen* (weak), the upper band is *righteous* (strong, wider parry), full is *wrath*: hard-hitting, but you cannot parry. The bridle is the skill.
3. **Contrapasso as mechanics.** Each circle's punishment is the circle's rule of play, so you learn the sin with your hands.

We fight demons, guardians and *umbrae* (shadows of Dante's own disorder, our invention). We do not butcher the damned: they are met, heard and passed. Suicides (Canto 13) are treated with restraint. No depiction of Muhammad or of mosques (Canto 28, 8.70): use Bertran de Born for the ninth bolgia.

## Circles
| Level | Canto | Rule of play (contrapasso) | Set piece | Key scene |
|---|---|---|---|---|
| wood | 1–2 | Learn to move. The bright hill cannot be climbed directly: the beasts always turn you back | Flight from the She-wolf | Virgil appears; "I not Aeneas am" (2.32) |
| gate | 3 | The neutral swarm chases a blank banner; you ride its current | Leap of faith through the Gate; Charon's crossing | The inscription (3.1–9) |
| limbo | 4 | No enemies. Quiet, light, longing: a place with everything except hope | Climb the sevenfold castle | "without hope we live on in desire" (4.42) |
| lust | 5 | Wind carries you: leaps work only with the gust | Storm tower climb; Minos judges with his tail | Francesca (5.100–142) with a choice |
| gluttony | 6 | Mire slows you; stillness sinks you | Cerberus, sated with earth as Virgil does (6.25–27) | Ciacco |
| avarice | 7 | Great weights roll in opposed half-circles; ride and dodge them | Climb through colliding boulders | Plutus collapses (7.13–15) |
| styx | 7–9 | Ire is the level: wrath above the water, sullenness beneath | Siege at Dis you cannot win; the messenger opens it with a wand (9.89–90) | Filippo Argenti; "Now we are sullen" (7.124) |
| heresy | 10–11 | Tombs of fire open and shut on a rhythm | Rooftop run over burning sarcophagi | Farinata, "as if Hell he had in great despite" (10.36) |
| violence | 12–17 | River, thorn, burning sand: three terrains, three rules | Geryon's flight down | Pier della Vigna (13.70–72); Brunetto (15.82–85) |
| malebolge | 18–30 | Things lie: false ledges, false prompts, false allies. Look twice | Ten-ditch bridge run from the Malebranche | Ulysses (26.112–120); "Here pity lives" (20.28) |
| cocytus | 31–33 | Cold takes your verbs one at a time | Descent in Antaeus' hand | Ugolino |
| dis | 34 | Nearly nothing moves. Climb down Satan, then up | No fight: he is the terrain | "Thence we came forth to rebehold the stars" (34.139) |

## How we know it works
| Gate | Pass |
|---|---|
| Types, tests | 0 errors |
| Tester is real | Bot passes a fair gap and fails an impossible one |
| Completable | Expert bot finishes every level on 5 seeds |
| Deterministic | Replayed inputs give an identical world hash |
| Responsive | Jump, attack, parry and dodge answer on the next tick; early presses are buffered |
| Faithful | Every quoted line found verbatim in Longfellow |
| Looks right | Screenshots opened and judged by an agent that did not build it. Advisory: vision review misses things |
| Fast | ≤300 draw calls and ≤1.2M triangles per view; 60 fps on a mid laptop, **measured on a real GPU, which CI does not have** |
| **Fun** | **People only.** Five new players a week; most should choose to replay a fight or keep exploring |

## Phases
1. Core, contracts, tester. *Done.*
2. Systems swarm: mechanics, combat, bodies, materials, sky, effects, camera and image, sound, interface.
3. First circle: `lust`, finished and played by people before any other level starts. See `docs/FIRST-CIRCLE.md`.
4. Circle swarm: for each level, build, then scenes and set dressing, then a fresh critic who plays and files faults. See `docs/WORK.md`.
5. Whole-game pass: continuity, pacing, performance, bugs.
6. Wider human playtests, real-GPU profiling, then art upgrades (rigged characters, motion capture, voices) if we choose to pay for them.

## What "AAA" means here
Assassin's Creed is thousands of person-years. We aim for its *feel* in a narrow, dense game with one strong art direction: Gustave Doré's engravings, lit by fire and ice. Code-only bodies and synthesised sound are the visible ceiling; phase 6 is where that is raised.
