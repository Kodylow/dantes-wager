# Guardian trials

Reach Limbo, then open **Choose a canto → Guardian trials** from the title or pause menu. Your story stays at its last checkpoint. A trial won’t advance your Journey, grant Book rewards or add to its play time.

See [The second descent](SECOND-DESCENT.md) for the additional wagers, full encounter list and replay controls.

## The broken oar

Start on the overturned ferry with a blade. **Turn two fists, take no wound and sheathe the sword.** Each successful parry fills a diamond. Watch the hand as it comes down. Tap guard just before contact and strike while the fist rests on the keel. Jump as the sweeping hand approaches, or dodge through it. On the last blow, stop attacking and use Interact.

The clock counts simulation ticks through the sheathing input. Pausing costs nothing. Combat assistance remains available through Settings before you start. Your fastest clean time and the two stars on the broken oar stay in this browser across Journeys. The time is a local practice record and is not included in Journey exports.

## Twenty changes to try

1. Start the wager directly at the keel after clearing the Gate.
2. Read the two diamonds as Charon’s fists turn. Ordinary guard presses earn no credit.
3. Follow the changing control labels for parrying, striking, jumping and sheathing.
4. Get a result at the first wound and retry directly from the result or pause menu.
5. Finish a clean attempt as the sword goes home, skipping the repeated closing scene.
6. Earn the two-star engraving and try to beat the saved time.
7. Replay the whole Charon fight without restarting the Gate.
8. Replay Cerberus after reaching Avarice.
9. Restart either fight or leave practice from Pause and return to your story.
10. Clear the deck sweep with one well-timed standing jump.
11. Clear the hull swat with a single jump.
12. Clear the keel rake with a single jump. The sweeping hand and oar animations now travel lower.
13. Follow the planted oar, burning eye, inversion and sword objectives as the fight changes.
14. See the four required strikes at the eye and get the prompt again after a missed response.
15. Hear a guardian impact once through a hit stop.
16. Press Start during loading and get immediate acknowledgment while the first scene prepares.
17. Go straight into play without competing with the title movie during startup.
18. Reduce menu graphics work with a 30 fps title orbit, slower paused backgrounds and no embers on reduced-data or reduced-motion titles.
19. Keep the Book queued after a failed storage write, with another save attempt when the tab is hidden.
20. Get specific recovery instructions when a Journey import is too large or unreadable.

## Verification

Run the [friends playtest checks](FRIENDS-PLAYTEST.md) against a fresh build. With Playwright or Playwright Core and Chrome installed, run `INFERNO_BROWSER=chrome node tools/check-wager.mjs dist`. It uses a disposable profile with Limbo progress, loses the wager, retries with the bot, wins, then plays the series and enters and leaves all eight rematches. It compares the checkpoint, Book, rivals, choices and encounters after returning. The simulation tests in `tests/keel-wager.test.ts` exercise both successful and mistimed jumps, the dodge alternative, failure to parry and the full story ending.
