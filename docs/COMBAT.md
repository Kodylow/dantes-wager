# Combat
How fighting works, why, and what art and sound must supply. The blows themselves are data in `src/sim/combat/moves.ts`; this file never repeats their numbers.

## What makes a fight worth replaying
1. **A chain is a choice.** Four cuts flow; a heavy pressed at any point ends the chain differently: launch one foe, clear a circle, or drive a foe into a wall or off an edge.
2. **Every foe has a rhythm to read.** One blow comes at once, one waits, one comes twice. White can be parried or blocked, red must be dodged. After each there is an opening.
3. **Two bars, two plans.** Health falls to cuts. Poise falls to heavies, parries and walls. A foe with no poise is broken, and a finisher ends it.
4. **The place is a weapon.** Walls, ledges, other foes and the brute's own hammer.
5. **The body answers.** Every hit shows where it came from and how hard it was.

## Borrowed, and from where
| Idea | Source |
|---|---|
| Attacker and target are held at the hit pose together, for a time set per move | [Developers on God of War (2018)](https://blog.playstation.com/2022/10/04/game-developers-explain-what-makes-god-of-war-2018s-combat-tick/), [Avowed](https://pcgamer.com/games/rpg/if-youve-been-worried-about-avowed-not-looking-punchy-enough-obsidians-combat-designer-has-a-hitstop-animation-superpower-that-might-reassure-you) |
| At most two foes press at once; an interrupted one keeps its turn for a moment | [Summary of the God of War GDC talk](https://videohighlight.com/v/hE5tWF-Ou2k) (machine summary, so checked by feel) |
| Those pressing stand in a crescent before the hero, the rest in a wider ring where the camera sees them | same |
| Pull towards a target shrinks as it lies further off the stick's line; a struck foe is driven towards the middle of the view | same |
| A struck foe knocks into its friends | same |
| Blows may overlap if each lands at its own moment | [Notes on the Ghost of Tsushima GDC talk](https://lilys.ai/notes/298111) (machine notes) |
| A hard limit on blows to kill, at every difficulty | [Sucker Punch on lethality](https://blog.playstation.com/?p=344024) |
| Opening pose, signal, blow, end pose, return; the return is the opening | [Anatomy of an attack in Dark Souls 3](https://www.gamedeveloper.com/game-platforms/anatomy-of-an-enemy-attack-in-dark-souls-3) |
| Few frames before the cut, many after, and an early way out of them | [The Amalur problem](https://aztez.com/blog/2012/05/24/the-amalur-problem/) |

No source gives hitstop lengths. Ours are guesses, tuned in motion.

## Clips
A clip is named `<who>/<id>` with the ids of `moves.ts`: `hero/light1`, `umbra/lunge`, `finish/wall/hero` and `finish/wall/foe`. Marks give the contact moment; the renderer stretches time before and after it so that contact on screen is contact in the sim. Travel comes from the sim, so a clip's own root motion is only a guide.

Beyond the blows: `walk8`, `run8`, `start`, `stop`, `turn90`, `turn180`, `dodge4`, `roll`, `guard`, `guardHit`, `parryL`, `parryR`; `flinch`, `stagger` from four sides; `launch`, `fall`, `down`, `getup`, `broken`, `death` from four sides.

A sword arm has limits, and every recorded blow is held to them: 60 degrees of bend at the wrist and what the forearm can turn, the edge towards the way the blade goes, the left hand on the hilt when it is a blow for two. `tools/assets/rewrist.py` solves packed clips again, `tools/swings.mjs --measure` says what the game really shows (wrist, edge, and how fast the point goes: a man's cut is 20 to 30 m/s, and much over 45 is a flick and not a blow), and without `--measure` it films them slowed. A blow is drawn back through all the time there is before it lands.

## The hand and the sentence
Dante never makes fire. He takes up what is already there and turns it (`src/sim/combat/grasp.ts`). Hold `hand` to draw a thing in, let go to throw it, cut to send it off the blade (a strong blow splits it in three), parry to set it down between you; the parry is still a parry. It can be taken in the same gap as the next cut, so blade and hand are one chain. It takes, in this order: an arrow coming at him, a foe in the air, then whatever `sim.matter` says lies in reach. Held too long, it turns on him; anger makes that sooner.

A foe whose poise breaks with under 40% of its health left kneels. A blow carries out the sentence and heals; holding `interact` beside it for a second names its sin and lets it go, and leaves him open while he does it. `fight.answer(foe, how)` is called when a foe is parried, evaded, borne on the guard, or has its shot caught; `fight.virtue` says whether that answers its sin, and the right answer breaks it at a stroke.

## The group
`fight.omen` names who strikes next in the last 0.45 s before it begins, and the body shows it. Umbrae and hounds follow him up a ledge of 3.2 m or down one of 5 m (state `vault`, after half a second of looking at it), so no height is a refuge from them; brutes stay where they are. Whoever fears what he holds in his hand waits further off and gives up its turn; whoever craves it presses in and goes first (`rites.minds`). In a siege, fewer come at once at whoever keeps falling there.

## The slaughter
A foe is one of the many (`common`: one to three blows) or stands out (`common: false`: guards, kneels, has to be read). A level says which by `foes: 'common'`; a group can say otherwise.
- **Flow.** Every blow at the many finds its man: `T.flow` says how far and how wide, `T.streak.range` adds to it. A light blow from one of them hurts and doesn't stop him. A press made too early is remembered, and a parry or a dodge always takes it back. A cut that has landed lets a dodge or a parry in as soon as its last hit is over; a miss holds him (`docs/PRACTICE.md`).
- **Streak.** Each death adds one and holds the count (`T.streak`). Three tiers: longer reach, a harder bite, a little life back, and those who see it start back. A blow from a great foe costs a tier.
- **Quick kills** (`QUICK` in moves.ts). After 4, 3, 2 or 1 plain deaths, by tier, the next cut takes a man apart in under a second. Any press breaks off after it.
- **Long finishers** (`executions/`, docs/FINISHERS.md). The last of a fight gets one, unless there was one within 45 s. Among the many they crown a streak: tier 1 or more, 10 to 14 s apart. A row says what it needs: a wall, a drop, a back, a man on the ground, a second foe. The sim moves the foe up to 0.8 m so that it fits. He can break off half a second after the man is dead. Meanwhile the many stand off at `HORDE.floor` and watch.
- **The throat.** Held, a man is a shield; let go, he is a missile, and takes down whoever he meets.
- Who owns what: the crowd's steering, fear and surges are in `src/sim/horde`; what a blow does to one of them is in `combat/fight.ts`.

## Up there
A rising cut (`rise`) that meets somebody, with the button still held or a jump, takes Dante up with him (`src/sim/combat/sky.ts`; `player.sky`). All numbers are in `T.sky` and `T.crash`.
- **Light, light, light**: two cuts hold them both up; the third goes all round and sends everybody off. After it, or with the stick toward another man in the air, the next cut leaps to him, up to `T.sky.leaps` times.
- **Heavy**: he drives his man into the ground, follows him down, and the crater throws whoever stands round it.
- Dodge and parry always end a cut up there. One that meets gives him his dash back.
- `airborne(e)` says whom he can fight in the air; flying foes are added there. Each weapon has its own four moves, in `SKYSETS`.

**Struck dead, he has weight.** Where a level has no horde, a demon who dies of an ordinary blow is let go in that moment (`src/render/body/doll.ts`): his bones fall by `src/render/horde/wreck.ts`, from the pose he was drawn in, the way the blade went, and what was cut off him falls by the same rules. It is picture only. How hard he is thrown, how far a severed piece goes and what a boot does to him are in `FALL`. Finishers end by their own recording. One who lives gives way to the steel (`GIVE` in `src/render/body/wound.ts`): he folds over the cut towards the side it came in on, hips driven back, head after, deepest about 0.15 s after contact and never by a jerk, or he would leap off the blade. Dante himself still answers a wound in two frames. `node tools/deaths.mjs light1,heavy` photographs a death of each blow, `--live` the same for one who lives.

**Struck as a stuntman was.** Where a level has no horde, the armoured dead reel and fall by the filmed takes `man/...`; `src/render/body/struck.ts` says which take answers which cut, by the way the blade went and the side it came in on. While the steel holds him (`still`) he stays as it found him, and the take has him from the tick it lets go. Near the ground, or when his breast or head meets something that stands, the ragdoll takes over with every part going as fast as it was going (`goingOn` in `src/render/horde/wreck.ts`, `LET_GO`), and his hand lets the sword fall flat. Struck from behind, cut in two or off his legs, he falls by his own weight at once. `node tools/deaths.mjs heavy,light1,riposte --whole` shows the falls with nothing cut off.

**Struck and still standing.** While the blow holds them both (`still`), he only shivers. When it lets go his spine and neck give way over the cut, deepest 0.15 s later (`GIVE` in `src/render/body/wound.ts`). Beaten aside by a parry he is thrown open and backwards instead. A recorded stagger may spring; his feet may not: one always stands (`stepsOn`). `node tools/deaths.mjs parried-left,light1 --live` prints how far both feet leave the ground, and it should say 0.

**Open wounds.** A cut opens the trunk where the steel passed (`src/render/body/gash.ts`, `Severed.gash`): inside a small ellipsoid the skin's own shader follows the eye's line to the far wall and draws fat, muscle and rib there. No mesh and no draw call is added. At most two on a man; crowds have none.

**Five men, not one five times.** `src/render/body/wear.ts` gives each his height (within 5%, so that steel meets him where the rules say), metal, cloth and mud, by his place in his group. None wears red, which is Dante's.

**Cut where the steel passes.** `LINES` in moves.ts gives the height at which each blow enters and leaves a man; `sever` in fight.ts takes off what lies on that line, the nearest arm first. A clip whose path changes needs its line measured again. Stone and blasts tear instead (`tear`). A blow's `fling` throws the many upward, so one swing opens a way through them.
