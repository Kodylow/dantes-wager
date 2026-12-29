# The first circle: Lust (Canto 5)

The level `lust` is finished to release quality, and played by people, before the other eleven levels are built. This page is its brief. `docs/PLAN.md` holds the whole game; `docs/WORK.md` holds who builds what.

## Why this one
- **It proves the riskiest thing.** Moving like an Assassin is the promise of the game. This circle is mostly movement.
- **Its rule already works.** With the current numbers the bot clears a flat gap of 7 m in still air and fails at 8 m. In a tailwind of strength 12 it clears 11 m and fails at 12 m (5 of 5 seeds each). So a 9 to 10 m gap can only be crossed on the gust.
- **It holds the story's hinge.** Francesca wins Dante over here, and the rest of the game answers it.
- **It is the clearest teaching.** The punished "reason subjugate to appetite" (5.39). The storm is that sentence made physical.

## What the player should leave with
Desire carried these souls because nothing in them held still. Francesca tells it beautifully, and never once says *I chose*.

Sources, both free previews of paid essays, so we cite only what the previews say: [The Saddest Story in Hell](https://www.theascent.io/p/the-saddest-story-in-hell) (the storm as desire not anchored to reason; Francesca taking no responsibility; the reader seduced as Dante is) and [The Spiritual Harm of Lust](https://www.theascent.io/p/the-spiritual-harm-of-lust) (Minos; pity as a test Dante must outgrow). Many readers do pity Francesca. The game should let the player feel that fully before it questions it.

## Beats
About 12 to 15 minutes for a first-time player. Lengths are targets to test, not facts.

| # | Place | Minutes | What the player does | What it teaches |
|---|---|---|---|---|
| 1 | **The broken stair** | 2 | Runs, vaults, climbs and drops down a cliff. No enemies, still air. First gaps 3 to 5 m | The verbs |
| 2 | **The court of Minos** | 2–3 | Crosses above a vast queue of souls, unseen, on beams and ledges. Two umbrae patrol; both can be taken from above | Height is safety. Judgement is exact: the tail coils once per circle |
| 3 | **The precipice** | 3 | The wind begins. Gaps of 9 to 10 m open only on the gust. Hold to stone in the lull, leap when it blows | Being carried is not the same as choosing |
| 4 | **The tower** | 3 | Climbs 40 m or more in the storm, with ledges to rest on. A fight halfway: three umbrae, then a brute, with strikes falling | The storm is the enemy; the parry is the still point |
| 5 | **The silence** | 3 | The wind stops. Francesca speaks | See below |
| 6 | **The fall** | 1 | Dante faints. The wind returns. The way down opens | He was carried too |

Checkpoints at the start of every beat and before the brute. No fall costs more than 20 seconds of replayed ground.

## Minos
- **Minos:** "Look how thou enterest, and in whom thou trustest; / Let not the portal's amplitude deceive thee." (5.19–20)
- **Virgil:** "It is so willed there where is power to do / That which is willed; and ask no further question." (5.23–24)

He is seen from below and behind, as mass and tail. He is not fought.

## Francesca
The scene the whole circle is built toward. The poem supplies the staging: she can speak only "While silent is the wind, as it is now" (5.96). After the tower, sound and motion stop.

1. The two shades come down together, "called onward by desire" (5.82). Seen as one drifting shape, faces turned away.
2. She speaks: "Love, that on gentle heart doth swiftly seize" (5.100), "Love, that exempts no one beloved from loving" (5.103), "Love has conducted us unto one death" (5.106).
3. Dante bows his head. Virgil asks: "What thinkest?" (5.111). **This is the player's choice.** Two or three short answers, written by us and marked `ours`. None is scored as wrong.
4. The book: "That day no farther did we read therein" (5.138).
5. Whatever was chosen, Dante falls, "even as a dead body falls" (5.142). The player cannot prevent it.
6. **Looking again.** Finishing the level unlocks the scene a second time with *sense* held. The three lines that make Love the doer are lit. Nothing is explained in words.

The payoff comes in Malebolge, when Virgil says "Here pity lives when it is wholly dead" (20.28) and the player's own answer is recalled.

## Look and sound
- One light: a cold, bruised violet from far off. One accent: Dante's red.
- Doré's scale: a small figure, a cliff that leaves the frame, a river of bodies in the air.
- The wind is the score. Everything the player needs in order to time a leap must be both seen and heard a full second ahead.
- No close-up faces, for Francesca above all.

## Done means
| Check | Pass | Who |
|---|---|---|
| Completable | Expert bot finishes 20 of 20 seeds | bot |
| Wind matters | Every gust gap fails with the wind removed | bot |
| Not a trap | No spot kills the novice bot more than 3 times on average | bot |
| Faithful | Every quoted line verbatim | test |
| Light enough | At most 300 draw calls and 1.2M triangles in any view | screenshot tool |
| Looks right | A reviewer who built none of it finds no floating feet, clipping or unreadable ledges in 12 fixed views | agent, advisory |
| Smooth | 60 fps at 1080p on Kody's computer | **Kody** |
| Fun | Kody finishes it, and wants to replay the climb or the fight | **Kody** |
| Understood | Kody, or a friend, can say what Francesca leaves out without being told | **Kody** |

The last three cannot be automated, and they decide whether the other circles start.
