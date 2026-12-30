# Minos: the fight, for whoever builds a part of it
"There standeth Minos horribly, and snarls; / Examines the transgressions at the entrance; / Judges, and sends according as he girds him" (Inferno 5.4-6). The rules are in `src/sim/guardians/minos.ts`, the measures shared by rules and picture in `src/sim/guardians/minos/plan.ts`. All coordinates are in his own frame: waist at the origin, facing +Z, his LEFT hand on +X. The level to try him in is `arena-minos`.

The rule for bosses holds here: the fight is ours, the ending is the poem's.

## What he is made of, and why
| What we show | Where it comes from |
| --- | --- |
| He judges with his tail, and girds himself once for every circle a soul must go down | 5.7-12 |
| His hall is his body: the pillars are lengths of his tail that have stood so long they have turned to stone | ours, from 5.11 |
| Nine turns, nine sentences: in his hall each circle's own punishment is carried out on Dante | 5.11-12, and cantos 4 to 34 for what they are |
| A king to the waist, an old man's body, no eyes under the crown: he hears and smells what a man has done | "that discerner of transgressions" (5.9); the blindness is ours |
| The hail, the marsh, the tombs, the rain of fire, the ditches, the ice | 6.10-12, 7.109-114, 9.121-123, 14.28-30, 18.1-9, 32.22-24 |
| "He bit himself for very rage", his tail wound eight times | 27.124-126 |
| He is left alive in the ruin, and the line of the dead goes on coming | 5.13-15 |

## The fight
1. **court**. The pillars move. Nooses, lashes, the gavel of his fist, a pillar that comes down like a tree. What is stuck fast can be cut. When it is cut enough Dante drives the sword in and is dragged with it up through the vault, and slits the tail from the roof to the floor (`ride.id === 'seam'`).
2. **judge**. Nine sentences, each with one thing to do, and one length of tail drawn in for each (`g.posts`). In the ninth he is frozen, caught and lifted to be smelt (`weigh`), and cuts himself loose.
3. **coils**. He has bound himself. Dante climbs the coils while they slide and the vault falls; where one hangs away he runs along the wall of the one above.
4. **duel**. Before his face, on the knot of his own tail: its point, his two palms, his voice.
5. **gorge**. Dante hauls the end of the tail up the beard and jams it between his teeth. He bites; the ninth coil closes; the hall comes down. Minos stays where he was, and snarls, and judges.

`g.frame` is where his body should be this tick; `g.hall` how much of the hall stands, 1 to 0; `g.sin` the sentence being carried out; `g.act` the blow; `g.ride` and `g.carry` what Dante is doing on him. A save takes the fight up in the part it had come to (`keep`).

## The picture
- `render/guardians/minos/hall.ts`: every stone of the hall in one instanced draw; it falls by the seconds since it let go.
- `tail.ts`: every length of tail in one draw, bent along lines of points written each frame. Only lengths that are there are drawn.
- `body.ts` moves him, `body-bind.ts` gives his sculpture its bones, `body-skin.ts` is his skin. The sculpture is grown in three pieces: `tools/assets/minos-king.py`.
- `storm.ts`: the nine sentences, the weather, the marks on the floor, the light.
- `render/body/minoscuts.ts`: what Dante does on him. `audio/sfx/minos.ts`: his sounds. His music is `minos` and `verdict`, nine beats to the bar.

## Seeing it
- `node tools/lab/boss.mjs arena-minos --when "g.act?.kind==='gavel'&&g.act.hit;;g.sin==='hail'" --out shots/<you>` photographs any moment. Conditions are met in order.
- `node tools/film.mjs arena-minos --from 1 --secs 215 --w 640 --out shots/<you>/x.mp4` films the bot.
