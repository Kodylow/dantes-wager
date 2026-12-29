# Specials: four chosen, one key each, and the second press

Kody: "make it more like assassin's creed's later games where you can select your specials", and then: "I don't want it to be easy I want it to be better and cooler". So nothing was taken out of the fight. It got one thing to choose and one thing to master.

## The rule
1. He carries **four** of the nine on `ask1` to `ask4` (1 to 4, or the cross on a pad). The wrath of God keeps its own key, G. The page to choose is in the pause menu.
2. Each costs a **bar** of grace, of the four he can hold.
3. **The answer.** The same key again, at the moment it lands, is a second and greater blow. The window is 0.17 s, and 0.07 s before (`ANSWER`). Too soon spoils it. Too late does nothing.
4. In time, half a bar comes back (`BACK`), **unless it is the one he answered last**. So nobody lives off one key.

| | Weapon | What it does | Answered |
|---|---|---|---|
| Out of the deep | sword | everyone before him leaves the ground | he brings them down into the stone |
| The star of nine | sword | three strokes, from man to man | three more, then the last three, then the whole circle falls |
| The long cast | spear | through a whole line, giants too | it tears back at once with twice the weight |
| The hook | chain | takes one, and those about him | the ground breaks under them |
| Three circles | chain | three rings, each wider | a ring of fire goes on past it |
| Lucia, Fire of Limbo, Bulwark, Left Hand | none | the prayers of docs/POWERS.md | each has a second half |
| The wrath of God | none | what is nearest falls on them | it falls again |

The table is `src/sim/warrior/specials.ts`, the running of it `calling.ts`. A special draws its weapon by itself and gives back the one he held. Which is won where: `GIVEN` and `WON` in `src/levels/descent.ts`.

## How it is taught
- `src/teach/lessons.ts`: a lesson comes at the moment the thing can be done, and the world slows until he does it. After a few times it never comes again (`Coach.known`). A lesson never helps anyone who knows the move.
- `src/levels/yard.ts`: the training yard, from the title page and the page of moves. Eleven steps against men who strike back. Each goes on when he has done it.
- The page of every move (`movesPage`) lists only what he can do now.

## Is it easier?
Bots, nine standard fights, 20 or more seeds each, health and foes as they were. Share won:

| Player | No special | Walks in empty | Walks in with two bars |
|---|---|---|---|
| Presses attack and never looks | 14% | 15% | 39% |
| Novice, never answers | 76% | 78% | 79% |
| Novice, answers half of them | 76% | 78% | 95% |

The one who mashes stays under the 40% that `tools/combat.ts` allows any exploit. What changes a fight is the answer. Measured with trial scripts; people have not played it.

`node tools/specials.mjs` photographs the pages, the slots and an answer in the running game.
