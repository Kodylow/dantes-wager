# The playtest lab
Plays every level as five kinds of person, photographs it, and says where it goes wrong. It reports; it never changes the game, and no number here may be loosened to get a pass.

```
node tools/lab/run.ts lust            # five players, 20 expert seeds and 10 of each other
node tools/lab/pictures.mjs lust      # draw calls four ways at 12 route points, a sheet of pictures, every cutscene shot
node tools/lab/pace.ts lust           # seconds in each beat, the longest quiet stretch, what there is to do
node tools/lab/practice.ts lust       # the walk back after a death, danger on rising, whether new things are met alone
node tools/lab/report.ts lust         # writes shots/lab/index.html, report.md, problems.json
```
Each takes `lust,dis` or `all`. In parallel, give each its own `--out` (and `--port` for pictures), and point `report.ts --in` at the folder.

| Player | How they play |
|---|---|
| expert | the route, cleanly; must finish on every seed |
| novice | misses half the parries, notices a coming blow 0.15 s late |
| sprinter | runs past every fight unless there is nowhere to run (a boat, a place it must hold), and goes back only for one that locks the way |
| wanderer | strays, drops off ledges under 4 m, stands still to look |
| masher | the route, with random buttons |
| leaper | only with `--kind leaper`: strays at a run, over edges and walls, with every leap he has learnt |

**Broken** fails the checks: an expert run that does not finish, a crash, a bad number, a player inside stone or falling for ten seconds, a run that does not repeat exactly, an error in the browser, an exit to a level that does not exist or that fires long before the route ends, a cutscene that is missing, empty or written twice, a checkpoint the expert cannot play on from after dying there, or fewer runs than it takes to prove a level.
**To look at** never fails: other players giving up, places where a fifth of all runs (or a third of one kind, except the masher) die or lose five seconds, triggers and enemies nobody meets, views over 450 draw calls or 4M triangles, blank pictures, points the camera could not reach.

A problem found by a bot carries a command that replays that exact run with a timeline. A level with under five route points is shown as not built. Coordinates are where the player last stood, not where they landed.

On GitHub, a pull request that touches one level plays that level; a shared change plays all of them. The table is in the run's summary, and `playtest-report` holds the page.

When a run ends stuck, the lab goes back to that moment and tries to walk to each nearby route point already passed. "Trapped" means none could be reached, so a person would have to reload. "Could get back" means only the bot was lost.

**Pacing** is for lengthening a level without padding it. A beat is the time spent under one line of objective. "Nothing new" means no scene, objective, hint, first sight of a group of enemies, guardian's beat, power given or taken, siege or chase that this player had not met before. The bots skip scenes, whose length is given apart, and never stop to look, so a person takes longer. A door or a bridge that opens is not counted as new, because the lab cannot tell it from a switch nobody sees.

A run is "lost" after five minutes outside a fight without a new route point or a new beat from a guardian.

Pictures are drawn in software, seconds a frame on GitHub, so after `--minutes 25` the remaining cutscene shots are skipped and the report says which. Draw calls are always counted.

Limits: a level the bot cannot see how to play looks broken; frame rate is not measured, because the browser here draws in software; nothing can say it is fun.

## Can every scene be passed over?
`node tools/lab/skips.mjs [level...]` plays every scene of a level in a real browser and moves it on by key, click, tap and controller: each line at a press, and the whole scene at once. It fails when a prompt is not on the screen or a scene does not give way. Run it after changing `src/ui/input.ts`, the director or a scene. About a minute for five scenes.
