# The loop
Kody, 2026-12-29: a game without a loop is a tech demo. This page says what keeps him going down, and what brings him back. Nothing here has been judged by a player yet.

## In one breath
**Strike, parry, spare → grace → prayers and wrath → a harder crowd.** That is the fight, and it was there already.
**Go down a canto → do its deeds → write its lines → choose a gift → fight the next one differently.** That is the canto, and it is what this adds.
**The book of 4,720 lines** is what stays. It is the whole Inferno, and he reads it as he writes it.

| Loop | Lasts | Goal | What he gets | What he decides |
|---|---|---|---|---|
| Fight | seconds | live, and well | grace, health, the streak | spend grace now or keep it; strike or spare |
| Canto | 6 to 15 minutes | its nine deeds | lines of that canto | which Lady's gift; which three to wear |
| Book | the whole descent, and again | all 4,720 lines | the poem itself, and every gift | which canto to go back to, and how to fight it |

## The three who write
Dante the Warrior fights, Dante the Poet meets them, Dante the Teacher understands. Each has three deeds in every canto, and each deed is worth a ninth of the canto's lines (`src/sim/book/deeds.ts`). A part of a deed pays its share, so a bad visit still writes something. Nothing written is ever lost, by dying, by leaving or by spending.
- **Warrior**: the first can be had by whoever gets through. The others ask for skill: running without a wound, many ways to kill, a streak.
- **Poet**: reach the end; meet everyone on the road; find those off it.
- **Teacher**: be there for every scene (one that is skipped counts the same: Kody asked for scenes that can be skipped freely); answer what each canto asks (`src/teach/`, paid by `game.book.learn(canto)`, once for each canto); let the beaten go. Two rules: nothing in a fight stops for a lesson, and a question has one try a visit, so guessing does not pay. The questions are offered at the end of a canto and in the book, and can be left at any point.

## Lines
- **Source**: deeds only, so nothing can be farmed without end. **Sink**: gifts, and techniques of the three weapons (`src/sim/warrior/arts.ts`). A weapon teaches only once he has won it, one technique at a time; what is learned is always his, while gifts have to be worn.
- The first thing costs 27 lines, the second 54, the `n`th 27 × n. Eighteen things come to 4,617 of the 4,720: three Ladies with three gifts, three weapons with three skills. So the whole poem just pays for everything, and nobody can buy all of it without writing nearly all of it.
- Lines spent are still written. He never has to choose between reading and growing.

## The three Ladies (2.94–126)
Each gives hers in order, so there are never more than three to choose between. **Three can be worn at once**, which is the real choice: owning more gives more ways to fight, not more strength. Every one adds something he can do or must decide. Numbers are in `src/sim/book/boons.ts`; what each does is in `gifts.ts`.

## The rules for adding to it
1. A new reward needs something to spend it on. A new upgrade must change a decision, not only a number.
2. The game must be the same with no gift worn: bots and level tests play without them.
3. A deed must be possible for a good player in at most three visits. Check it by playing the level with the bot and counting (`Count` in `src/sim/book/count.ts`).
4. Every canto of the poem belongs to one level in `CANTOS`. Tests hold the sums to the text.
5. The page at the end of a canto is passed with one press.

## Where it is
Rules and saving: `src/sim/book/`. Pages: `src/ui/book.ts`. Joined in `src/game.ts`. Saved in the browser under `inferno.book`. `node tools/book.mjs` uses the pages by keyboard and photographs them.

## Next
- Nine circles of slaughter: the arena as a run, with a choice of one in three after each circle, that ends when he falls.
- The armour's looks on Dante himself (tools thread): a set can be won and chosen, and `book.dress` says which.
- The four prayers, given on the way down.
- The four prayers are written but no story level gives them yet. They go into the table of what is won on the way down.

## Armour
Ten sets (`src/sim/warrior/sets.ts`): three are his from the start, the others come from whoever is beaten. They are won, never bought, and none is stronger than another, so they are a trophy and a look and never a sum. The book keeps them for ever: `book.sets`, `book.dress`, `win`, `don`. The page to choose is in the pause menu and on the title.
