# Dante’s Wager · From the Wood to the stars

**Make Charon the fight people describe to a friend.** “I ran up an oar, climbed a giant, put out one of his eyes, fought on the underside of his ship, and won by sheathing my sword.”

Almost every verb in that sentence is already playable. The next milestone is getting a stranger to say it after playing, with no one beside them explaining what to do. Give each of the twelve chapters one moment that memorable.

**Start at the last 14 seconds of player input.** The game asks for a jump across Charon’s hand. In 80 tests from a real keel checkpoint, a single standing jump never cleared it. A second jump did. So did a dodge. Make the first instruction trustworthy, let the player master the move, then turn that exact exchange into the first [wager](#the-first-wager).

This is a proposed direction based on [main at 8a252d4a](https://github.com/Kodylow/dantes-wager/tree/8a252d4a3e1162e9519d45196dcd1f2d09bd4845), the [campaign lab](https://github.com/Kodylow/dantes-wager/actions/runs/52808707834) and local replays. Measurements below describe that build. New features, budgets and playtest thresholds are proposals. The [original design](PLAN.md), [Charon choreography](CHARON.md) and [rival rules](RIVALS.md) are good foundations.

[The ferry](#the-playable-benchmark) · [Fighting](#combat-people-can-recognize-blindfolded) · [Movement](#make-traversal-feel-authored-under-the-hands) · [The Book](#let-the-book-remember-this-descent) · [All twelve chapters](#twelve-chapters-twelve-moments) · [Performance](#make-room-for-the-spectacle) · [Art and sound](#art-sound-and-interface-direction) · [Regressions](#trust-the-run-before-tuning-it) · [Playtest](#the-first-playtest)

## The next five builds

| Order | What the player gets | Evidence that earns the next investment |
| --- | --- | --- |
| 1 · A Journey worth keeping | Try a boss safely, hear every speaker count toward the Book, resume at the right place | Complete, quit, die and reload each launch path. Compare the entire story save before and after a trial. All four affected Poet goals survive a reload. |
| 2 · A responsive opening | An immediate response to Start, and a clear path by the time Dante can run | Keep the current film as a control. Measure input, asset readiness, first movement and the first encounter on a cold cache. Spend the first optimization pass on bytes and warmup. |
| 3 · The ferry | One readable, beautifully animated exchange for every phase, from the lantern through the silence in Limbo | Capture real play and retries. A new player can predict the sweep, find the climb, see the break, and tell us why the sword went away. |
| 4 · A personal fighting style | An opening in the crowd that can be taken three ways, a first rhyme in Limbo, and a chance to try the reward | Watch whether players choose a different response on purpose. In a second fight, can they repeat it without a prompt? |
| 5 · A reason to go back | Replay the crossing from the Book, with an optional challenge and a personal memory of the run | A majority of five fresh players keep exploring or voluntarily replay. A story save survives even if the replay is abandoned halfway. |

Start the performance captures and playtest recruitment alongside build 1. Give the art team the locked ferry poses immediately. Hold the broad chapter rollout until builds 2–4 work together in one production build.

## The playable benchmark

Use two cuts. **The first visit** starts at the title, includes a natural death or interruption and Continue, and goes through the first quiet walk in Limbo. **The repeatable cut** loads a representative checkpoint on the ferry, plays a recorded sequence through Charon and returns control on shore. Keep the equipment, damage, camera inputs, seed and settings with the recording. Never let the faster cut stand in for the time a first visit takes.

### Direct the first visit

1. **The hill promises a way out.** Open a gap between two black trunks. The eye finds light on the hill and a streak of red on Dante. Give the player a safe, gratifying sprint and vault pointed straight at it. When the beasts turn him, let the camera catch a second trail in the same frame. The first lesson is that a place can argue with you.
2. **Make a mistake recoverable.** A missed high branch drops Dante onto a lower running line. It costs the view and a few seconds, and feeds back into the chase. Show the wolf cutting across the trail once before it closes. Make the first death restart close enough to try a different line immediately.
3. **Virgil shows what restraint looks like.** On the road, one broken shadow kneels within reach. Give the player a breath to spare it. Virgil lowers an open palm. Echo that gesture on the upturned keel. Keep the story moving whichever action the player took. The damned are witnesses, never combat rewards.
4. **The current is the map.** At the Gate, stage a gap in the crowd around a column, then a moving gap through it. Let a player see the banner and the wake before committing. Keep a risky moving line and a safer slower line in sight of each other.
5. **The last lantern is a promise.** Show the unlit lantern framed by rigging from the boarding point. When the defense ends, drop the ladder audibly, stop the defense text, and let its shadow cross Dante. When the lamp catches, carry its reflection across the water to the ferryman’s eye. That is where trouble is coming from.
6. **The crossing costs something.** Let the same wet cloak, snapped rope and dying plank creak survive the transition into the arena. Preserve screen direction, movement and the sound of the hull. Preload behind the practical action of lighting the lamp. If loading runs long, stay in a safe, responsive part of the deck.
7. **Give the shore time.** A single ember dies in Dante’s wet cuff. In the same place in the frame, the first light of the castle appears. Keep the crossing itself unseen, as the story intends. Return the camera before bringing up rewards. The first footsteps in Limbo should feel startling after all that noise.

### Charon, pose by pose

The [arena](../src/sim/guardians/charon.ts) already has the following beats. The new work is staging, animation, control and the transitions between them.

| Beat | Player decision | Picture, sound and response |
| --- | --- | --- |
| Sweep or slam | Go over, go around, or wait to cut the lodged blade | Drop the near shoulder for a sweep. Spread both hands and pull back for the slam. A lateral rope scrape and an overhead timber groan distinguish them with eyes shut. Keep the hands and danger edge in frame. |
| The hull gives | Choose a surviving board | Pitch the deck toward the threatening side. Nails lift and water spits through a seam before it opens. Make one adjacent plank safe long enough to read the rule. Tie every break to actual collision time. |
| Run up the stave | Commit to the climb | Move the eye, the hand and the next foothold into one diagonal. Ease the camera up before the jump. Retire “Keep off the holes” when the beard is the destination. Track Dante’s grip against the moving shaft. |
| One eye goes out | Recover from being thrown | Let the wheel collapse inward. Leave its afterimage on the water for one beat. Carry the launch direction through the camera cut so steering feels continuous on landing. |
| The halves rise | Read the alternating wall jumps | Use the rising waterline as the clock. Each handhold catches light on the next viable side. Keep both takeoff and landing visible. On a miss, show how close the hand came. |
| Ride the inversion | Find the new ground and turn the fist | Keep a stable horizon reference through the roll. Let loose boards and bodies cross it. Offer a reduced-roll framing with the same timing, reach and sightline. |
| The last blow | Choose to stop fighting | Frame the raised oar and Dante’s hand. Charon braces for another hit. Virgil opens his palm. Duck the roar to reveal Dante’s breath. Replace “Hold the keel” with **Sheathe your sword** and the bound action. A wrong swing earns a clear recoil and another chance. Let the scabbard click release the entire mix. |

**The first art fix is specific.** In a rendered replay at 96.2 seconds, Charon’s raised sleeves pull into long triangles, the top of the weapon leaves the picture and two instructions compete. Keep the hot eye against the cold figure. Inspect [skin weights](../src/render/guardians/charon/body-bind.ts), the [arm targets](../src/render/guardians/charon/body.ts) and camera framing at contact. Pin both hands on the shaft, bend the elbows, author a corrective shoulder fold, then inspect from behind and from either side at full speed. Keep the mesh fix separate from the camera fix. A crop can conceal a broken pose.

The lab’s four Charon pictures came from one route point. Add state-triggered captures on windup, contact and recovery, including a failed jump and a resumed fight. Record short motion clips spanning the joins. Require the threat, Dante and his escape to be visible together at normal and narrow aspect ratios. Review with HUD off, normal HUD, large captions, reduced motion and sound muted.

### Fix the promise a jump makes

Three attacks exposed the same problem. Across all 309 start times, none of the single jumps cleared the attack. I used a seed-one save at the start of the deck phase and the actual hull and keel checkpoint events, let the expert reach the attack, stopped directional input and tested one held jump at every simulation tick from the windup through first contact. The control stood still and was struck. The next two columns use the same inputs with only that attack’s vertical threshold changed in a temporary simulation.

| Attack | Original clearance | Single jumps that cleared | At 1.00 m | At 0.85 m |
| --- | --- | --- | --- | --- |
| Oar sweeping the deck | 1.35 m | 0 of 159 | 16 | 21 |
| Swat across the hull | 1.40 m | 0 of 70 | 12 | 17 |
| Hand across the keel | 1.30 m | 0 of 80 | 10 | 15 |

These are specific positions and trajectories. A running approach, a second leap, a dodge or getting out of the way changes the result. The ordinary jump on the keel reached 1.25 m. [The hand checks the height of Dante’s feet](../src/sim/guardians/charon.ts), so the player can obey the prompt and still be hit.

**Try 1.00 m locally first.** That produced a window of 10–16 start ticks, about 167–267 ms at 60 Hz. Fit the weapon and hand to the new hit volume. If the art demands a higher arc, cue two jumps explicitly, teach the rhythm in safety, and verify the ability is available on every entry path. Keep early and late failures as test controls. Retest at the side rails, while running, from the story and from a resumed fight. Keep changes local to the attack so a ferry fix cannot alter hundreds of other jumps.

## The first wager

*“I’ll turn his fist twice and take no wound on the keel.”*

After the crossing, put the broken oar in the margin of the Book. Select it to begin on the upturned keel. Dante and the player have made a claim about what they can do. Give them about fourteen seconds to prove it.

The exchange already works. In a replay starting on the keel, the first fist turned at 2.48 seconds. Charon swept the deck at 6.70. The second fist turned at 9.58. Dante sheathed the sword at 13.67. Both a double jump and a timed dodge produced clean victories. The ordinary expert still won the fight, but took a hit on the sweep and lost the wager. Disabling the fist defense was a losing control. All of this used normal inputs and the original encounter rules.

* **Let the player see the promise.** Put two faint knuckle marks in the margin. Each successful turn inks one. A wound cracks the border. Keep the action going. On a miss, offer immediate retry from the keel or show the last warning and contact. On a win, let the player bypass the repeated closing cinematic.
* **Score the right event.** Count Charon’s own `turned` cue, recorded twice in the successful attempt. The general parry counter recorded zero. Track damage, death, the sheathing cue and the guardian win. Keep the state separate from story saves and give assists the same rules.
* **Give the title a stake.** Bind a successful engraving now, or risk the flourish around it on a second and then a third short challenge. Only the unfinished flourish is at risk. Banked illustrations, lines, gear and the story are safe. Three linked beats complete a small illustrated tercet. No grind, calendar or separate currency.
* **Make the next wager personal.** Offer one missed move from the player’s own last attempt. Someone who dodged every fist can try turning one. Someone who mastered defense can try keeping control of ire in Avarice or baiting Cerberus without a wound. Use chapter events and prove that a valid path exists before offering any promise.

The smallest version needs one existing checkpoint, one line of copy, two marks, a retry and an engraving. Test it with the same five players who saw the original ending. If they replay before seeing the reward, we have a reason to build more.

## Combat people can recognize blindfolded

**Spend on the space between moves.** The game already has [buffering, cancels, hit stop and telegraphs](PRACTICE.md), environmental finishers, powers, armor, three weapons with three forms each, and a [rhyme system](../src/sim/warrior/canto.ts). A player can miss much of that work by repeating the same safe answer. Prototype these changes in one small encounter with a rail, a narrow landing, a shield and a second attacker.

* **Three ways out of one parry.** Lean through the attacker to slip behind, steer toward the rail to send him into it, or stand still and take the clean riposte. Each option buys something different, position, room or damage. Make a neutral input safe. Preserve the response window on a dropped render frame. Check that a rail reaction consumes the same enemy opening only once.
* **Give every weapon a signature decision.** The sword turns pressure into a close counter. The spear pins a lane and makes its return path dangerous. The chain moves a threat across the pack or into a hazard. Author one room in which those three solutions are all visible. Let the player keep the weapon they love. Make the next room gently tempt a switch.
* **Make contact exact.** Author ten reference exchanges through anticipation, impact and recovery. Match the leading edge to the simulated contact tick. Plant the support foot, recoil the wrist, let armor deflect the blade and leave the follow-through heavy on a miss. A block rings high, a glancing cut skates, a perfect turn briefly clears the rest of the mix. Show range, guard and invulnerability in a developer replay for disputed misses. Keep production feedback physical.
* **Give the crowd a rhythm.** Stage a readable pair, then let a third prepare the next exchange. A foe behind the camera draws breath or drags iron before committing. Make waiting enemies take useful positions. Allow simultaneous blows when the player can see both risks. Log off-camera damage, overlapping tells and time spent waiting for a target to expose itself.
* **Play ire with your ears and hands.** Sullenness deadens the impact. The righteous band brings the edge of the blade into focus. Wrath makes the grip tighten, the breathing ragged and the parry signal change shape before the response is lost. Give every transition a non-color cue. Ask players to regulate ire with the meter covered.
* **Teach terza rima by echo.** At the second blade unlock, let the poets in Limbo demonstrate the first three sounds on stone. A player answers with two different actions and a return to the first. A–B–A closes the first triangle. Let B open the next in the next real encounter. Reveal the longer A–B–A / B–C–B / C–D–C / D sequence progressively and reserve the full payoff for the third blade as [the rules do today](../src/sim/warrior/index.ts). Judge choices, never musical timing. Offer the same lesson with shapes and touch.
* **Make a rival a person.** Carry one rival’s limping gait, voice, wound and stolen cloth across Avarice, Violence and Cocytus. The existing system remembers blows, answers a repeated finisher and pays back mercy by saving Dante once. Give that rescue a recognizable two-second entrance. Let a player identify who arrived before the name appears. If the rival dies for good, leave his little strip of red caught in the ice.

Test the room with only a light attack available, with the normal move set and with experts optimizing for time. Compare the whole exchange from warning to follow-up. If the same answer wins everywhere, adjust space, enemy commitment and consequence before adding another move.

## Make traversal feel authored under the hands

**One run should flow from a rooftop into a fight and out again.** Let Dante vault a rail, plant a foot on a wall, fall into a spear thrust, redirect the pursuer and leave at a sprint. Keep the player’s original direction across target acquisition and restore it predictably on release.

1. Record an input trace for the last possible jump, an early grab, a diagonal vault, a reversal above a pit and a moving landing. Inspect body alignment, slipping feet, fingertip gaps and camera displacement against the collision path. Limit hand and foot adjustment to presentation. Make bad anchors visible to level authors.
2. Give each major run a low, forgiving route and a fast exposed route. Let the player see where they rejoin. Reward the high line with a sightline, a conversation or a different combat entrance. A missed vault can become a slide and recovery.
3. Lead the camera toward a landing only after there is enough evidence of intent. Pull back on loss of sight, ease back in once clear, and release assistance on player look. Test sudden reversals, low ceilings, lock-on, water, a crowded wall and the rolling deck. Track frames with Dante hidden, unseen takeoffs, horizon roll and unrequested direction changes.
4. Make the guide read **what is possible now**. A defense only outranks navigation while it is active. Ladder down beats “Hold your ground.” The last instruction disappears as soon as its condition ends. If someone stalls, show a physical change first, then a short hint, then offer the existing guide star or map. Keep the explicit guide available immediately for those who want it.

## Let the Book remember this descent

**Give the player a book only their play could have written.** Separate the verified lines of the poem, the guide’s commentary and the player’s own deeds typographically. Leave quoted text untouched. Preserve an uninterrupted real ending.

* **Engrave a moment in the margin.** At the next quiet stop, reveal one small woodcut made from the actual run. A broken oar, the eye still burning, Dante’s sheathed sword. A different choice changes the image. Prototype with layered line art and saved event tags so there is no screenshot readback on a busy frame.
* **Let the image become playable.** Choose that margin to watch the last exchange, retry the phase or try an optional condition such as crossing without falling or finishing a verse with three weapons. Store versioned local inputs and a starting checkpoint. On version mismatch keep the engraving and offer a fresh attempt. Trial rewards and story progress have separate rules.
* **Make a line worth something now.** One complete automated descent earned 3,086 lines. Violence and Malebolge supplied 1,772 of them. Give a player a one-room loan of the first technique they are considering. Show its effect in play, then let them keep it or try another at the next quiet stop. Measure time to first useful purchase and how often a bought move gets used. Reprice only after watching where people actually spend.
* **Give the second descent a twist.** Offer a short sequence of unlocked encounters with one linked condition, such as crossing on high routes, controlling ire through Styx or accepting a spared rival’s aid. Let a second player race a local ghost through the routes. Hide the ghost during a first visit and suppress spoilers past the furthest reached chapter. Keep mastery voluntary and enemy health familiar.
* **Turn failure into a lesson.** From the death screen, allow immediate retry. A secondary action replays the warning, the player’s response and the point of contact at half speed with a succinct reason. Suppress repeated dialogue by default on rapid retries while preserving a way to hear it again. Replays should never delay respawn.

## Twelve chapters, twelve moments

These are experiments on top of the existing chapter rules. Keep the strongest one in each chapter and cut weaker repetitions to give it space.

| Chapter | Moment to prototype | What the player should discover |
| --- | --- | --- |
| Dark Wood | The bright hill holds still in the distance as each beast closes a route. On the return run the wolf takes the high line just shown to the player. | You can read the hunt and turn away from the obvious path. |
| Gate | Follow a lane in the crowd, light the ship, climb the oar and stop the last blow with an empty hand. | The action that ends the fight is the one Virgil showed earlier. |
| Limbo | Seven gates gradually strip the roar of the river away. Footfalls in the castle return as a first three-part rhyme among the poets. | You can learn a fighting language in a place without enemies. |
| Lust | Show two overlapping routes through the gale. One pursues Francesca’s voice. The other reveals where the wind carries everyone who follows her. Let both meet before the choice. | You felt the pull before judging it. |
| Gluttony | Place dry islands so a heavy landing leaves a wake in the mire. A head of Cerberus tracks that disturbance. Give Virgil’s handful of earth the clearest silhouette in the room. | Where you move determines which way the jaws turn. |
| Avarice | Stage one long run atop a rolling weight. Telegraph the collision with an answering rhythm from the opposite side. Let a rival take the parallel route. | Hoarding the high ground too long puts you exactly where the weights meet. |
| Styx | Let the sound from below the surface and the reach of the reflections change with ire. At the siege, allow the strongest attack to leave the gate untouched. Make the messenger’s touch almost silent. | You feel when control is possible and when greater force has ceased to matter. |
| Heresy | Use successive tomb lids as a moving stair. Embers trace the opening order along the wall, visible before committing, and each conversational pause has safe footing. | Reading the room buys time to listen. |
| Violence | The river, forest and burning sand each take away the previous terrain’s surest tactic. Give the forest a long, unscored listening stretch. Compare the current flight and the standalone Geryon fall at the same ledge. | Each landscape changes what strength costs. Choose the ending that best hands the player to Fraud. |
| Malebolge | Group the ten ditches into learning the lie, exploiting it and escaping it. False ledges cast a subtly wrong shadow and give the wrong echo. One marker at a safe overlook lets you verify the trick. | The world can lie. Bindings, accessibility aids, saves and pause always tell the truth. |
| Cocytus | Frost advances from the fingertips a beat before each verb is lost. Show the last place to use it and a route that remains after it goes. Let an immense horn fracture the ice in the distance. | You can plan for the cold and feel what is being taken away. |
| Dis | Orient the climb by breath, falling particles and the last visible strip of red. At the inversion, dust reverses before the camera does. Put the player in control for the first view of the stars. | The final reversal lands in your hands. Leave the Emperor fight in the Book. |

**Decide the six extra arenas individually.** Compare [Geryon](GERYON.md) first against the existing Violence flight using equal entry saves, restart cost, camera comfort, comprehension and the emotional landing. Give Minos and Asterion a rematch through their chapter margins. Treat Nimrod’s horn as a distant invitation. Give Cacus a safe demonstration before the first full attack. Keep the Emperor an explicit alternate challenge after the finale. Charon and Cerberus already occupy story transitions. Preserve the way each returns to the campaign.

## Make room for the spectacle

Start with three separate budgets, **getting to the title, getting into play, and staying smooth once there**. A change that wins one by stalling the next is a regression. Measure shipping builds with diagnostics disabled except for a small recording buffer. Keep the existing [GPU tools](../tools/gpu/README.md) and tag measurements by scene, pass, browser, resolution, settings and hardware.

### 1. Give the first minute its own loading plan

Two clean local production visits recorded **131,128,118 transferred bytes in 171 resource entries** by the ready state. Bodies, places and faces accounted for 79.05 MB together. The film was 16.22 MB. A blood data file was 7.44 MB. These bytes describe traffic seen by that point. Only a critical-path trace can tell us which delayed input. The main JavaScript file was 6.20 MB before transfer compression and contained 607 render modules including later guardians.

1. Let a lightweight title shell paint immediately, respond to input and show usable Journey choices. Give the film a high-quality still, a short seamless first segment and a quiet reduced-motion option. Avoid decoding a hidden movie while the world is animating. Measure the switch to and from live play.
2. Generate a dependency list per entry point from actual level, save, equipment and active scene. Divide it into what must draw now, what is visible around the next corner and what is needed only on entry to a later scene. Test the Wood without Beatrice’s full close-up body and face in the first group. Do the same audit for Virgil, the beasts and combat effects. Check shadows and reflections for accidental dependencies.
3. Use the transition people already perform, choosing a Journey or lighting a lantern, to start the next likely load. Limit concurrent decode and upload work per frame. Cancel obsolete work if the player changes slots. Show honest progress, a usable retry and a way back to the title on failure. Keep an intact save throughout.
4. Split heavy presentation code by chapter and guardian. Start with a rarely seen guardian and prove its module, textures and rig have left the first visit. Preserve the deterministic simulation and registry IDs. Test a cold direct restore into each phase, slow asset arrival, an offline failure and a stale version of a chunk.
5. Compare lighter delivery formats for the largest meshes, clips, face data and data textures. The [existing BC7 path](../src/render/press.ts) reduces GPU residency on supporting devices and leaves the download unchanged. Report bytes, decode time, upload time, peak memory and face or cloth degradation separately.

**The first stretch goal** is under 70 MB transferred at the same ready marker on the same cold route. Track the cumulative total at first movement, first fight, first dialogue and first minute too. A smaller title download that produces a hitch on the first parry fails.

### 2. Make one-time work small and predictable

The lab saw **591 calls** looking back from the start of Malebolge. At the same spawn and facing, nine consecutive renders with simulation held at tick zero gave **3,244 → 591 → 590 → 529 → 154 → 155 → 154 → 155 → 154**. A separate warmed WebGPU run was also 154–155. The camera can settle across those draws. Two distinct pieces of setup work deserve experiments.

| Candidate | Evidence | Smallest useful comparison |
| --- | --- | --- |
| [Flame film](../src/render/elements/hearth.ts) | Once per renderer, 40 lead steps and 144 captured steps, 13 passes each plus 144 writes. About 2,536 submissions in this path. | Compare the existing loop against a precomputed film and against spreading the same work across loading frames. Inspect loop seams, color range, alpha, added transfer, first-use stalls and peak GPU time. Keep live interactive fire. |
| [Damage warmup](../src/render/body/sever.ts) | The first four frames included 343 draws totaling about 1.89M triangles at the below-world warmup position per frame. They disappear afterward. | Compile one representative per required shader and skin configuration in a controlled warmup. Exercise the first actual cut, sever, dodge and finisher on each backend. A late compile spike disqualifies the shortcut. |

**A first experiment narrows the choice.** On Metal WebGPU the hidden work used 174 objects and 14 distinct render pipelines. In a temporary replay, retaining the first hidden draw for each pipeline per frame brought the second frame from 591 to 262 submissions. The other 248 draws were unchanged in count. The experiment still did scene traversal and pipeline lookup. Two unmodified runs differed at the pixel level, so image equivalence remains open. Implement the real change where warmup objects are selected. Never drop ordinary draws based on their world position.

The exact flame atlas occupied 17.69 MB as half-float RGBA. Gzip reduced it to 11.48 MB, and splitting the bytes into planes with horizontal differencing before gzip reduced it to 9.29 MB. Both Wood and Malebolge produced those sizes. Try slicing the existing simulation first, keeping the same number and order of steps, then compare a compact baked alternative against that baseline. Evaluate the full cold start including the last frame under the cover.

Group the lab into first renderer, first chapter, first visible frame, steady play and first use of a rare effect. Record all five. Never clear a warning just by discarding the first frames.

### 3. Spend triangles on faces and silhouettes

| Shot | Measured clue | Next experiment |
| --- | --- | --- |
| Limbo, poets 10 | 4.64M triangles in the warmed direct shot | Attribute main and shadow passes per actor. Replace distant shadow casters with fitted proxies, keep hero faces and hands intact, and compare a moving shot for flicker. |
| Dis, mill 0 | 4.26M even after warmup | Select a cheaper ice fracture mesh by projected size. Cull disconnected chunks by region. Compare the silhouette at the inversion before accepting. |
| Dark Wood, hill 2 | The route lab peaked at 5.25M. Jumping straight to the named shot warm gave 1.54M. | Replay the approach and scene transition with the exact prior actors and camera. Identify surviving geometry and setup work before simplifying the forest. |
| Malebolge, start | Steady submission count at the tested angle sits well below 450 | Address startup first. Record sustained frame time during the chase and overdraw above the ten ditches before cutting world detail. |

For each hot shot, toggle one subsystem at a time in a replay. Compare CPU and GPU milliseconds as well as primitives. Use pass labels for shadows, reflection capture, skinning, transparent water, fire, post effects and UI. A low draw count can still hide a costly screen full of blended particles.

* **Visibility.** Divide long routes at bends, cliffs and doors. Cull clusters against each actual pass. Batch static scenery within a cluster so a single visible stone cannot keep a whole valley active. Keep hero geometry near the eye and use hysteresis on distant detail switches. Verify that a reflection or shadow never loses its subject.
* **Actors.** Profile [per-frame actor work](../src/game.ts) before updating every distant rig. Test cheaper off-camera pose updates, shared poses for distant crowds and a reduced shadow skeleton. Restore a full pose before an actor becomes a near threat. Keep AI, contact, checkpoints, timers and combat on the same simulation ticks.
* **Light and effects.** Reuse the existing staged cube capture, adaptive scale and stable lights. Try static proxy scenery for distant reflections and half-resolution smoke with depth-aware edges when fill cost dominates. Preserve the eye flame, the blade, tell shapes, reticle, captions and interface at clear resolution. Watch settings transitions for pumping and shimmer.
* **Memory.** Run title → Wood → ferry → Limbo → title ten times, including a death, slot change and a retry. Track live textures, geometry, pipelines, decoded audio, video frames, JS heap and peak transition overlap. Require a plateau after caches settle and correct cleanup when a load is interrupted. Test device loss and recovery with a real Journey.
* **Main thread.** Attribute long tasks to parsing, world construction, skinning, UI layout, audio decode, allocations and upload. Move only measured, self-contained CPU work off-thread. Coalesce HUD updates when values are unchanged. Keep an input timestamp from event to simulation tick to visible response.

### 4. Define the quality bar in time

The project already asks for at most 450 draws and 4M triangles per view, steady 40 fps in fights and 30 in scenes on an M4 Max. Keep those gates. The next target is **60 Hz play** on the reference machine, with a tested fallback on a lower-power GPU. Use a fixed resolution for comparisons and a second pass with adaptive quality enabled.

* On an idle machine, record five cold visits and five warm visits per candidate. Use the same route and a 90-second combat tape plus the entire ferry and its transitions. Repeat on WebGPU and the supported WebGL path. Include a long session for heat and memory.
* Report median, 95th and 99th percentile frame intervals, counts over 33 and 50 ms, worst continuous hitch, render scale, CPU/GPU time and input latency. A 60 Hz target gives 16.7 ms per frame. As an aspirational gate aim for 95% of combat frames within 16.7 ms plus display timing tolerance, 99% within 25 ms, and zero repeatable stalls above 50 ms during play.
* Acknowledge input on the next eligible simulation tick. Film jump, dodge and parry at high speed to separate software time from actual display response. Compare keyboard and controller. No adaptive quality setting may change a collision, a jump distance or a timing window.
* Compare identical stills and moving clips at native size, including fast camera pans, the wet cloak, the eyes, blade edges and the silhouettes of handholds. A faster image that hides the next move fails review.

The development machine had substantial competing work during this audit. Byte and submission counts are useful baselines. Sustained frame rate, first-paint times and hardware headroom still need a clean run.

## Art, sound and interface direction

**Make every frame read like an engraving in motion.** Keep the established fire and ice, and let color carry meaning. Dante’s cloth is the persistent small patch of red. Give each chapter one dominant source of light and one material that remembers movement. Save the sharpest edges and local contrast for the thing that matters next. Squint at a moving shot in grayscale before polishing its textures.

* **Three distances.** Across the river, Charon is an oar and a pair of eyes. On the deck, the hands, rope and shift of weight carry the warning. In the final close view, a cheek unclenches when Virgil speaks. Build reference frames for those distances and spend on skin, eyes, cloth and beard deformation where the viewer can read them.
* **Touch leaves a trace.** A wet footprint becomes a line of mud, then a ring of frost in the next circle. The cloak drips when stopped. A near sweep unsettles the wake, and a planted blade scrapes sparks in its true direction. Use a bounded pool, shorten distant lifetimes first and avoid marks that could be mistaken for a platform.
* **A hierarchy for sound.** Keep the imminent attack, jump cue and spoken direction intelligible through the loudest crowd. Place warnings at their source, soften competing ambience briefly and reserve bass for a few physical events. Keep the actual spoken key words clear during combat. Author a quiet-range mix for laptop speakers and test against headphones. Provide a terse directional caption for an important off-screen sound.
* **Act, then score.** Set the crossing to the rowers’ pulse. Break it when the hull gives, let it return unevenly as the halves rise, and remove it completely at the final choice. Reintroduce the rhythm as footsteps in Limbo. Rehearse the timing with the existing audio before commissioning more recordings. Spend performance capture and voice time on Dante reacting, Virgil’s hand and Charon’s last breath first.
* **One action at a time.** Give immediate threats priority over context, context over navigation, and navigation over rewards. Keep subtitles in their own safe area. Retire prompts when their conditions change and render the player’s actual binding. Return focus on resume and controller reconnect. Never ask the player to read a collectible during a jump.
* **Comfort is part of direction.** Make warning shape, position and sound independently legible. Check the crossing with shake and flashes reduced, large subtitles, guide options, remapped controls, camera assistance and a controller alone. Provide hold or toggle alternatives for long inputs. Accept equivalent controls for precision sequences. Preserve the same characterization and ending with assists.

## Trust the run before tuning it

**Start by checking what has already landed locally.** A separate working copy tested on 30 December preserved the Limbo save through the two boss previews and recovered all 43 lines. Protect those fixes when integrating them. The height drift and the guardian instructions deserve their own tests.

| Observation on the reviewed build | Work to do | Regression check |
| --- | --- | --- |
| Preview Minos victory changed a Limbo checkpoint to a finished Journey at Dark Wood. Direct Cerberus selection replaced it on entry. | Carry an explicit story, replay or preview intent through [launch](../src/main.ts), transitions, [save writes](../src/save.ts) and the ending. Give a trial transient state and an explicit return. | Compare every slot and unlock before launch, after victory, after quit, after death and after reload. Check normal Charon and Cerberus transitions, then a real Dis ending. |
| Saving a restored checkpoint adds 0.001 to the stored height each cycle. All twelve chapter starts reproduced it. | Keep [the saved coordinate](../src/sim/keep.ts) stable. Apply any needed clearance to the live spawn once. Preserve compatibility with older coordinates and moving floors. | Serialize, restore and serialize again 250 times without movement. Height stays constant and the actor remains grounded. Repeat packing without restoring as a control. |
| Saving on the first tick of the inverted keel brought back “Climb between the halves.” The normal checkpoint four ticks later restored “Hold the keel.” | Derive instructions from the [restored phase](../src/sim/guardians/charon.ts), including intentional rewinds. Keep the safe position. | Resume the first save after every new objective and the next checkpoint. Across Charon and Cerberus, nine early saves showed a stale or missing cue. All eight automatic saves had the right cue after a second. |
| Eight talk encounters did not reach [meeting credit](../src/sim/book/count.ts). Four Poet goals lost 43 lines in a controlled replay. | Feed both trigger paths into the same idempotent event. Keep hearing a line separate from meeting a speaker. Restore earned credit from older evidence when possible. | Drive actual trigger types, skip, listen, revisit and reload. Check 31 Wood, 6 Limbo, 4 Lust and 2 Gluttony lines, once each. |
| Eight Gate wanderers stopped. All eight could move on with ordinary controls. The last ladder was usable while the guide still advised waiting. | Fix the phase check in [the guide](../src/teach/way.ts) and the bot’s recovery target separately. Recheck after a mid-defense save. | Run all eight starting states without relocation, damage immunity or a reload. Watch people use the ladder before changing the jump. |
| Thirteen Geryon saves flagged for lack of support all completed after restore. Short arenas are labeled unfinished by a [route-length heuristic](../tools/lab/problems.ts). | Validate the restored moving platform and use guardian milestones for arena coverage. Keep negative controls with a missing floor and an unwinnable phase. | Real failure still trips the check. A completed arena has evidence from the whole fight. |
| Identical bot seeds can finish with different world hashes on different runtimes. | Store input tapes, build and runtime IDs, a starting state and hashes every second. Find the first divergent simulation tick before promising portable replays. | Repeat a tape on its source machine, then the other runtime. Compare decisions separately from world state. Preserve the player’s save on any mismatch. |

## The first playtest

Bring in five people who have never seen the route. First give them a fresh Journey and no commentary. The second time, use a checkpoint immediately before a choice they found interesting. Watch their hands, then ask what they thought was happening. Include a keyboard player, a controller player and someone who relies on captions or motion options. Treat this as a small qualitative study.

1. When did they first choose to repeat a move because it felt good? Did they know the hill was unreachable? What did the wolf do before they got caught?
2. Could they explain the first death before reading a tip? Could they return, after closing the game, to the place they expected?
3. At the lantern, did they see the ladder? Did they distinguish a sweep from a slam and the oar from an obstacle? At the last blow, what did they think Virgil wanted?
4. Could they show how to make a rhyme or how to leave wrath? Did they try the thing they bought? Which moment would they tell a friend about?
5. Offer a clean choice to stop, keep exploring or replay. Count what they choose. Ask what they would remove.

**A first pass earns a wider rollout when** all five retain their saves, at least four independently understand the main ferry transitions by their second attempt, and at least three freely continue or replay. Keep the performance gate separate. If people understand the mechanics and still choose to leave, cut a repeated beat and try again before adding rewards.

The work after the ferry is a quieter test of the same craft. Take the first playable rhyme through Limbo into Lust, carry one rival through Avarice and Violence, then prove the camera and sense of scale in the inversion at Dis. Those four sequences cover the game’s range from attack to restraint, from speed to stillness.
