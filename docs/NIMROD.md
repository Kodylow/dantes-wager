# Nimrod: the fight, for whoever builds a part of it
The first boss at the new bar. Kody, 29 December 2026: "Like more God of War too especially for the bossfights where it's just insanely impressive artistry and aggression especially having them tied to the specific things they're related to in the Bible and history and stuff", "as cool as the force unleashed or shadow of war or John wick, like wading in to slaughter", finishers that make people watching say "Oh shit!".

He stands sixty metres tall, waist-deep in the well of Inferno 31, and he is also the Tower of Babel. The rules are in `src/sim/guardians/nimrod.ts`, the measures shared by rules and picture in `src/sim/guardians/nimrod/plan.ts`. All coordinates are in his own frame: waist at the origin, facing +Z, his LEFT hand on +X.

## What he is made of, and why
| What we show | Where it comes from |
| --- | --- |
| Towers in the mist that turn out to be giants; a horn; the strap across the breast | Inferno 31.12-75 |
| "Raphael mai amech zabi almi", a tongue nobody shares | Inferno 31.67, 76-81; Genesis 11:7-9 |
| Hunter's hands: he hunts men | Genesis 10:8-9; Augustine, City of God 16.4, "a giant hunter against the Lord" |
| Skin of baked clay over courses of burnt brick, joined with black pitch. Inside, a kiln | Genesis 11:3, "brick for stone, and slime had they for morter"; Genesis Rabbah 38, his furnace |
| Shafts shot at heaven that fall back full of blood | Jasher 9 |
| He crushes his own labourers and does not look down | Pirke de-Rabbi Eliezer 24: a man fell and nobody heeded; a brick fell and they wept |
| The tower rises round him; the ascent goes up its outside | Pirke de-Rabbi Eliezer 24; Josephus, Antiquities 1.113-115 |
| A mighty wind throws it down, and the wind is his own horn | Jubilees 10:26; the Sibyl in Josephus, Antiquities 1.118; Inferno 31.71, "Keep to thy horn" |
| Horned crown, square curled beard, eyes lost under the brim | the stele of Naram-Sin; Assyrian reliefs |

## The fight
1. **rise** (6.5 s). Mist. Towers. One hand comes over the rim, then the other; he hauls himself up out of the well and the horn's note blows the mist away.
2. **hunt**. Fists crack the flags of the court (`g.flags`: 0 whole, 1 cracked, 2 going, 3 gone), and the second blow drops them into the dark. Slam, forearm sweep, horn blast, a hand that seizes Dante. Labourers come and he crushes them with the same blows. Dante cuts a planted hand open, mounts the arm (`ride.id === 'flay'`), and tears the clay off it in strips. The second time, the right hand comes off at the wrist (`g.severed`).
3. **heaven**. The stump of the right wrist pours a stream of kiln fire that swings after Dante (`act.kind === 'spout'`, its angle in `act.tugs`, from (-11, 5, 11)); a standing shaft shelters him. With the hand that is left he hurls shafts at heaven (`g.shafts`). They come down running with blood and stand as pillars. Dante baits his palm onto one (`act.mark === 'pinned'`), goes up through the hand and runs the arm to the shoulder (`pierce`).
4. **babel**. The tower erupts out of the well round him (`g.tower`, 0 to 1). Dante runs the ramp (`RAMP`) while it falls away behind (`g.fallen`, in stones) and a new fist of burning brick punches through the wall.
5. **horn**. The unfinished crown, face to face with him. Dante shelters from the blast, dodges the fist that comes down on the crown (`hornState` 'slap', at `slapAt`), rides the breaking tower down (`pendent`), leaps to the strap and cuts it (`strap`), and hauls the horn into Nimrod's own mouth by the ring of the belt (`ruin`). The blast goes in. Every wound bursts. The tower falls (`g.ruin`, 0 to 1). What is left is buried to the breast, babbling.

`g.frame` is where his body should be this tick (both wrists, breast, gaze, jaw, horn); `g.wounds` how far each wound is open; `g.act` the blow in progress; `g.ride` and `g.carry` (also `sim.guardians.carry`) what Dante is doing on him.
Events (`GuardianEvent.what`) are every `h.cue(...)` in the rules, plus `<ride>-<beat>`, `<act>-tell` and `phase-<name>`.

## Seeing it
- `node tools/film.mjs arena-nimrod --secs 12 --from 60 --w 640 --port 54xx --out shots/<you>/x.mp4` films the bot through the real game.
- `node src/render/guardians/preview/shot.mjs nimrod --port 53xx --out shots/<you> 'slam=g.act?.mark==="stuck"' 'tower=g.phase==="babel"&&g.pt>4@60,40,90>0,20,0,55'` photographs any moment, from the play camera or a fixed one (world coordinates; in the arena they equal his frame).

## Added after a critic tried to break it
- He uses every blow in a fixed order (`HUNT`), and one opening gives at most `K.window` cuts, so an arm takes two openings.
- On the body he fights back: before the second tear and the second cut his other hand comes (`ride.swat`, `carry.id` ends in `-duck`): dodge. Tears take several presses (`ride.n`); each press opens the wound a little further.
- The first time his palm is pinned he rips it free (cue `ripped`) and answers with volleys of up to five shafts. The second time Dante goes up the arrow. A slam on a shaft somebody stands on shatters it.
- On the ramp three punches stay in the wall (`WALLS`, `act.mark === 'wall'`): cut through the brick fist (`g.fist`, 0 to 1, cue `fist-bursts`) while it props the tower and the fall slows. His labourers come down the ramp (`PEOPLE`). The collapse is never more than eight stones behind.
- On the crown the near stone (`g.merlons[0]`) breaks in the first blast and the far one in the third; after six rounds the crown goes. Dying there gives back the crown.

## The last fall, in one take
- The death is three rides that hand on to each other, about 17 s in the bot's hands: `pendent` (the tower breaks at `TOPPLE.from` and goes over; Dante slides down its ramp and leaps), `strap` (he cuts the belt), `ruin` (he swings by its ring, hauls the horn into the mouth, hangs on it, and is blown off with the ring). `toppled(q, t)` in `plan.ts` says where a place on the falling tower is; rules and shader both use it. From the break on nobody is thrown to the start: a slow answer costs blood (cue `slipped`), and the slide leaps by itself.
- `g.trophy` is true from the cue `ring` on, 0.36 s into `ruin-burst`. `raftAt(t)` is the stone he comes down on. `nimrod.won` comes where it always did.
- The tower rises from the fling off the shoulder (`g.tower` over 0 while the phase is still `heaven`), and in the picture only a few strides ahead of him as he climbs.
- `nimrod/lens.ts` gives marks to one `Operator`; `cut` is always 0. A test holds the lens, its turn and Dante's place to what a real move allows in a tick.
- Dante's poses for these beats are in `src/render/guardians/nimrod/cuts.ts`, put into `RIDE_CUTS` from outside. `belt.ts` draws strap and ring.
- The head and the horn are grown (`tools/assets/nimrod-grown.py`, `pack.sh`; `GROWN` in `body-head.ts`): one closed skin of 64,000 triangles with a jaw that opens, and it hangs on the bones of the king. Ephialtes' head is `nimrod-brother.glb`.

## Ephialtes, and what Hell mends
- He stands in the fog beside the court at `N.brother`, five turns of chain round him, and never gets an arm free (31.85-108). `K.shake`: when he shakes himself (`g.shake`, cues `shake` and `rubble`) stones of the rim come down on marked places 2.6 s later. Picture: `brother.ts`.
- The floors the tower broke through close again behind it, flag by flag, while Dante climbs (`heals()`, cue `flag-closes`).

## The lens
- On the crown it stands over Dante's shoulder on the open side of his stone, and the king hauls himself up to look (`K.horn.heave`, `K.horn.lean`).
- In hunt and heaven the hint carries `keep`, so that with his back against a shaft the play camera goes up and round. Beside a fist, `hidden()` looks for a stone, a shaft or an arm in the way and the lens goes round it.
- A pinned hand is a wall three metres high (`lain`): Dante fights beside it, never inside the drawn stone. `lens.ts` (`hidden`, `clear`) looks for the nearest side from which neither hand, shaft nor stone covers him. `seen.test.ts` plays six fights through the real `Rail`: his breast is out of the picture at most 2% of any phase and never longer than 0.4 s.
- What crushes: the first blast of the horn, the rubble of the rim and the shafts that come down kill his own labourers round about (`h.crush`). The weak bot dies 0.81 times on average over 120 seeds.
- An arrow bears a man 2.2 s (`K.cast.bears`), then breaks; one that breaks lets go of whoever hangs on it (`renew`). Nobody stays on the back of the pinned hand: it throws him down beside it.
- The left horn of his crown breaks off at `g.ruin` 0.8, when the fire has cleared, and tumbles down the heap (`snap.ts`: it cuts the grown head at load, both skins of it, and closes the break; no second mesh).
- The torn strap (`belt.ts`) is a chain of links: air beats it in flight, it folds on the ground when he stands.
