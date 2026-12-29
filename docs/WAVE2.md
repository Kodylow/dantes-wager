# Second pass: deeper levels

Every level has a first version. All are short: the expert bot takes 3 to 6 minutes, against 15 to 25 for a person. This pass adds **more to do, not more distance**.

## The bar
- **Expert bot time without scenes: 8 minutes or more** (`lust` 6, `limbo` and `dis` 7, `malebolge` 12). This is a floor for a level with enough in it, never a goal by itself. A longer walk, a repeated fight or a wait does not count.
- **A new idea at least every 90 seconds**: a new use of the rule, a new way to move, a place that changes, a choice, a person from the canto. `node tools/lab/pace.ts <level>` shows the longest stretch without one (from PR 28).
- **The rule grows in four steps**: shown safely, used, combined with another verb, then turned on its head. Say in the PR where each step is.
- **At least two roads** through one large space: a fast high one and a slow low one, each with something the other lacks.
- **Two secrets**, one of them hard. Each leads to a soul from the canto.
- **A place that is not a corridor**: one open space the player reads and solves in their own order.
- **Fights that differ**: never the same group on the same flat ground twice. Use height, wind, mire, movers, archers, the edge.
- Everything the first bar asked still holds, and so does the budget. All twelve levels ship in one page, so share geometry and materials.

## How
1. Merge the integration branch, look at your level's pictures in the new light, play it with the bot, and read the pacing report.
2. Write the new beats as five to ten lines at the top of the PR before building them. Grey boxes first, proved by the bot, then dressing.
3. Have it broken by a critic who built none of it.
4. One PR for each large beat. Do not hold a finished one for the next.

## Priorities for each level
- **wood**: make the three beasts three different games: stealth and balance with the leopard, a duel of nerve in the open with the lion, the flight from the wolf. Show the wolf ahead of the player at least once. An open glade of giant trees to climb in any order.
- **gate**: riding the crowd's current is the best idea here: make a whole region of it, with branches and eddies. The barge should truly cross and change on the way (rocks, a boarding, the lantern going out). An open shore of the waiting dead.
- **limbo**: seven gates, seven different ways of moving: check that no two feel alike. The green meadow (4.111) as an open place where the great shades can be found in any order. After the summit, let the way back show how small the light is.
- **lust**: flying on the wind as a true verb: chain gusts, turn in the air, choose streams. A second storm region ridden from inside. Minos as a presence that notices.
- **gluttony**: healing that makes you heavier should decide something large, not only slow you. A drowned banquet hall as the open place. A second mood of colour, since it is one grey-green throughout. Ease the first shadow and the two carvers by layout and warning.
- **avarice**: the bowl as a machine the player learns to read, then to use: send weights into walls and into each other. Gold carried by choice, with a reason to carry it. Fortune's wheel (7.61–96) as a place to climb, not only a speech.
- **styx**: the most fighting in the game, so the most varied: wrecks that list and sink, a duel on a mast, a fight half under water. Let the boat change course. Keep the siege unwinnable.
- **heresy**: the lids' rhythm as music: a long rooftop run in time with them, first alone, then hunted. Farinata's field as an open place. Something the player does with the heretics' far sight (10.97–108): they see what is far and not what is near.
- **violence**: three lands, so three short games of near equal weight. The wood stays without combat or spectacle. The sand needs its own idea for sheltering and moving on. Geryon should last long enough to be learned.
- **malebolge**: ten ditches, ten looks, ten ideas. List them in the PR and be honest about which two are weakest; rebuild those. Lies that grow cleverer as the player learns to sense them.
- **cocytus**: walking among the giants, one of them climbed. The cold taking verbs one by one needs a puzzle solved without each. Ptolomea and its false promise as play, not only a scene. Antenora's two brutes are never met: give them a place on the road.
- **dis**: one new idea between the hip and the stars, about up and down: gravity that is still settling, or finding the way in the dark by the sound of the little stream (34.129–132). A quieter, longer approach across the ice, with the wind as the only clock.
