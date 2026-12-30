# Teaching the poem
The game should leave a player knowing the *Inferno*: what is in each canto, why each punishment fits, and what the Ascend podcast hears in it. It does this without ever stopping a fight.

## What the player meets
| When | What | Where it lives |
|---|---|---|
| Crossing into a new canto | Its number and name | `from` in `src/teach/cantos.ts`; `src/teach/where.ts` |
| After a scene, once it is quiet | One line on what it was about: the scene's own `teach.point` | `src/teach/guide.ts` decides when, `src/ui/teach.ts` draws it |
| At the end of a level | One question for each canto he came through | `question()` in `src/ui/teach.ts` |
| In the book | Notes beside the lines they belong to | `NOTES` in `src/teach/notes.ts` |

## Rules
- **Never in a fight**, a chase, a siege or before a guardian. What comes then waits for quiet. A line that has waited 40 seconds goes to the book only. Players can turn the lines off in Settings.
- **`teach.point` is read by players now.** One or two short sentences, true to the text, about what was just seen. Check what has and has not happened yet in the poem at that canto.
- **A question has three answers.** The wrong ones are what the damned would say, or what a hurried reader would. Each is told what it misses. One try a visit; a wrong answer costs nothing, pays nothing and does not give the right one away.
- **Ascend is told in our words**, with the episode and the time. Its talk was written down by a machine, so nothing spoken is ever set in quotation marks: only words the show printed in its own notes are, in `quote`. A test holds every one of them to `docs/research/ascend-inferno-episodes.md`.
- **The poem is Longfellow's, 1867**, out of copyright. Do not quote a modern translation: the repository is public.

## What is there and what is missing
On 2026-12-29 the game first held 905 of the poem's 4,720 lines, and Cantos 19, 22 and 24 had none. Every canto now has a scene on the road.

- `node tools/lab/tale.ts` prints the whole story in the order a player meets it, scene by scene. Read it from end to end before and after moving anything: it shows a person named before they appear, a prophecy with no answer, or a stretch with nobody in it.
- `node tools/lab/cantos.ts` counts the lines and names the scenes of each canto.
- Dante tells his own story: lines the poem gives to no speaker are said by `dante`, never by a narrator.
- One thread runs through the whole descent: his exile is foretold by Ciacco (6.64-66), by Farinata and Virgil (10.79-81, 10.130-132), by Brunetto (15.61-64) and by Vanni Fucci (24.140-151). Keep the four in that order.

| Canto | Worth adding next | Lines |
|---|---|---|
| 18 | Jason, who still walks like a king | 18.83-96 |
| 20 | Manto and the founding of Mantua, told short | 20.52-60 |
| 28 | Pier da Medicina's warning, or Curio with his tongue cut out | 28.70-102 |
