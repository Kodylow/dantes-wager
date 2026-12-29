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

## What was missing on 2026-12-29
905 of the poem's 4,720 lines were heard somewhere in the game. Cantos 19, 22 and 24 had none. `node tools/lab/cantos.ts` counts again.

| Canto | Worth adding first | Lines |
|---|---|---|
| 19 | Pope Nicholas takes Dante for Boniface; Dante's answer to him | 19.52–57, 19.90–93 |
| 22 | The grafter who cheats the demons, on the road with the Ten | 22.97–123, 22.133–144 |
| 24 | "Now it behoves thee thus to put off sloth"; the thief who burns to ash and stands up | 24.46–57, 24.97–105 |
| 18 | Jason, who still walks like a king | 18.83–96 |
| 27 | The black Cherub: "Thou didst not think that I was a logician!" | 27.112–123 |
| 29 | Geri del Bello, unavenged, pointing | 29.18–36 |
| 30 | Master Adam and the drop of water | 30.58–69 |
| 14 | The Old Man of Crete, where the rivers come from | 14.103–120 |
| 32 | The hair torn out: better than pity, and still not right (Ascend, episode 7, 0:40:03) | 32.97–105 |
