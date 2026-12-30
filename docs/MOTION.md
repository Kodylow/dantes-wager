# How a body moves here

The figures every clip of a man is held to, whoever makes it: Dante's travel, blows, finishers, cutscenes. They live in one place in code, `src/render/body/man.ts`; this page says what they mean and where they come from.

Kody's seven rules (29 December 2026), and where each one is kept:

| Rule | Where |
|---|---|
| 1. Research how people move before making keyframes | This page. Read it before you ask a generator for a take or draw one |
| 2. Cadence, stride and lean for each movement | `GAITS` in `man.ts`; `tests/motion.test.ts` holds every steady take to them |
| 3. Limits for joints, wrists and elbows | `LIMITS`, `BEARING`, `QUICK` in `man.ts`. `tools/assets/man.py` reads the same table and puts takes right when they are packed; `wrist`, `roll` and `ankle` keep to it in the game after the IK |
| 4. IK for planted feet, hips drive the leg that swings | `plant` in `man.py` for the take, `tread` in `skin.ts` for the game. IK holds only the foot with weight on it; the leg that swings is the take's own, turned from the hip |
| 5. Hips against chest, steady head | `carry` in `man.py` |
| 6. Shoulder, then elbow, then wrist | `carry` for running; `order` in `measure.ts` tells it for a blow, and `LAG` says how far apart |
| 7. Automatic checks | `src/render/body/measure.ts`, run by `tests/motion.test.ts` |

## Checking a clip

- `node tools/motion.ts [take ...]` prints how he goes in each steady take, then the worst faults in Dante's book of movement.
- `node tools/moves.mjs run,fight,parkour,climb,height --measure` does the same to the body as the game draws it, blends, IK and all. Always look at the film too: `--view side`.
- For any other clip, make a `Clip` (how each joint is turned at each picture) and call `strained`, `snaps`, `slide`, `seam` and `order`. A clip that must break a rule, such as a neck that is meant to break, keeps its exception beside it with the reason.

## Going

| | speed in the takes | steps a second | step | each foot down | chest leans | hips swing | chest swings |
|---|---|---|---|---|---|---|---|
| walk | 1.6 m/s | 1.6 to 2.3 | 0.60 to 0.95 m | 55 to 68% | up to 12° | 4 to 22° | 4 to 30° |
| run | 4.3 m/s | 2.6 to 3.5 | 1.25 to 1.75 m | 22 to 40% | 4 to 26° | 8 to 32° | 18 to 60° |
| sprint | 6.4 m/s | 3.4 to 4.6 | 1.65 to 2.25 m | 16 to 33% | 8 to 32° | 10 to 40° | 20 to 66° |

The game sprints at 7.6 m/s by playing the sprint up to a third quicker.

What was measured on people:

- Walking at 0.93, 1.32 and 1.78 m/s: 96, 112 and 126 steps a minute, of 0.59, 0.71 and 0.84 m [1].
- Running at 2.5, 3.1 and 3.6 m/s: the foot is down 279, 250 and 228 ms, 38, 35 and 33% of a stride [2].
- Sprinting from 3 to 10 m/s, steps a second rise as 0.31 × speed + 1.58: 3.0 at 4.6 m/s and 3.9 at 7.6 m/s [3].
- A sprinter leans 43° in the first 10 m, 31° in the next, 20° in the third and 14° at speed; people who are not sprinters stay at 20° [4]. So a deep lean belongs to the start and nowhere else.
- In running the hips swing 16 to 21° in a stride and the shoulders 34 to 45°, more as he goes faster [5]. At speed the two spend much of the stride going against each other [6].
- Stopping hard is 4.4 to 6.8 m/s², with braking steps of about 0.2 s and the foot 0.4 m ahead of the body [7]. The game stops him far sooner, because the controls ask for it, so the picture must show the skid and the lean back.
- Up a wall: about 0.37 s on it, which adds about 0.7 m to the jump [8]. Ours is stronger on purpose.
- Landing on the balls of the feet takes 80 ms to the hardest moment against 40 ms flat, and loads the body 40% less [9]. So he lands on his toes and bends.

Read from abstracts or summaries and not in full: [4], the later stages of [5], some of [7] and [9]. No source we could open gave the nod of the head in degrees or the tip of the chest; those bounds are our own judgement from film.

## What joints can do

Degrees, from clinical tables [10] [11], with our margin for a trained man under load. Exactly what is in `LIMITS`; the clinical figure is in brackets.

- Neck: nods 60 each way (45), turns 80 (80), tips 45 (45). Back: bows 90 and arches 35 (90, 30), turns 45 (30), tips 35 (30).
- Upper arm: 65 behind him (40 to 60). Elbow: 0 to 150 (150), and 8 past straight. Forearm: rolls 92 either way from thumb up (80 to 90).
- Wrist: 65 to the palm or the back (60 to 80), 43 to the little finger (30), 25 to the thumb (20). Blows aim for the tighter 60, 38, 20 and 82 of `tools/assets/wrists.py`.
- In the game itself (`arm.ts`, called last of all in `show`): a hand on a hilt is held to 50 to the palm or the back, 38 and 20 sideways, and its forearm to 84. The elbow goes round first and the hand gives way last, so the steel keeps its line. His back stoops no more than 36 degrees on his feet and 48 in a blow. `tests/arms.test.ts` plays the one fight and four minutes of wild pressing and looks at every picture drawn; `node tools/hands.mjs --at 4.2` shows one.
- Struck (`HURT` in `tools/blender/sword.py`, clips `hero/reel*` and `hero/wince*`): the trunk is moved by the blow, a foot goes out under his weight and takes it on the knee, and he is upright over his feet with the point before him as the game hands him back. He folds forward no more than 26 degrees. `tests/arms.test.ts` holds it for a strong and a light blow from each side; `node tools/hands.mjs --struck --at ...` photographs it in the wood and prints when each blow lands.
- Thrown down (`hero/downF`, `hero/downB`, same table; `over` in `tools/blender/act.py` leaves his heading free while he rolls): over his own shoulder, on to a knee and up. The speed limit on his joints is lifted while he rolls, or his neck and hands come late and go under the ground; the test measures that.
- The guard he keeps between blows is the first picture of `hero/stance`: blade out beside him, point low. A chain should begin from it and end in it. `node tools/duel.mjs --black` shows whether he can still be read as a shape.
- The counter (`hero/riposte-cut`) goes on through the man while the game holds him at the hit (`QUICKER` in `flow.ts`): 0.05 s of the blow instead of 0.022. `node tools/cuts.mjs riposte --d 1.5,2.4,3` must stay at 25 cm of steel or more. It has two sisters on the same clock, `riposte-b` (across the collar, drawn out with a turn of the hips) and `riposte-c` (in under the arm, through the belly); `node tools/cuts.mjs riposte=riposte-b` measures one in its place.
- Thigh: 130 ahead (100 to 120), 40 behind (20 to 30), 65 out (40). Knee: 0 to 155 (135 to 150), 8 past straight. Ankle: 38 up (20), 60 down (40 to 50).
- A hand pressed to a wall bends back 92; a foot with weight on it goes 45 up and 70 down.

How fast they turn: in a hard throw the hips reach 430 degrees a second, the chest 650, the elbow 1,730 and the upper arm about its own length 4,050 [12]. `QUICK` allows a little more; above it is a snap and not a movement. The bounds for knee, thigh and foot are our own.

## One part after another

A throw or a blow starts at the feet and ends at the hand: hips, chest, shoulder, elbow, wrist, and last the steel. The chest is already turning before the hips are at their fastest [12], so the parts overlap; they never wait for each other. From elbow at its fastest to the shoulder's end takes about 0.16 s in a full throw [13]. `LAG` holds our own spacing, 0.03 to 0.05 s a part, which comes to about the same.

In running the forearm comes 0.03 s and the hand 0.06 s after the upper arm.

## Sources

1. Lower trunk motion and speed-dependence during walking, table 1. https://jneuroengrehab.biomedcentral.com/articles/10.1186/1743-0003-6-9/tables/1
2. Patoz and others 2022, treadmill running, 115 runners. https://pmc.ncbi.nlm.nih.gov/articles/PMC9760857
3. Clark and others 2020, sprinting, 40 people. https://pmc.ncbi.nlm.nih.gov/articles/PMC7595692
4. 40 m sprint, sprinters and others, 2026. https://pmc.ncbi.nlm.nih.gov/articles/PMC13690675
5. Lang 2023, junior elite runners. https://pmc.ncbi.nlm.nih.gov/articles/PMC10611096/
6. Li and others 2015, trunk and pelvis in treadmill running. https://ojs.ub.uni-konstanz.de/cpa/article/view/6591/5952
7. Harper and others 2022, review of stopping. https://pmc.ncbi.nlm.nih.gov/articles/PMC9474351
8. Lawson 2015, the vertical wall run. https://scholar.colorado.edu/downloads/nv935341f
9. Puddle and Maulder 2013, parkour landings. https://jssm.org/jssm-12-122.xml-Fulltext
10. Average ranges of joint movements, table 3.5.1. https://clik.dva.gov.au/book/export/html/78034
11. Range of motion, normative values. https://www.physio-pedia.com/Range_of_Motion_Normative_Values
12. Owens and others 2024, overhead throws, 36 athletes. https://pmc.ncbi.nlm.nih.gov/articles/PMC11565691
13. Fu and others 2022, baseball throws. https://pmc.ncbi.nlm.nih.gov/articles/PMC9825877
