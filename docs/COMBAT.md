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
