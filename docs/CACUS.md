# Cacus
Malebolge, the dike of the seventh ditch, among the thieves (Inferno 25.16-33). After the Malebranche and before the giants: he must top the ten devils and leave room for Nimrod.

*"And I beheld a Centaur full of rage / Come crying out: 'Where is, where is the scoffer?' / I do not think Maremma has so many / Serpents as he had all along his back" (25.17-20). "Upon the shoulders, just behind the nape, / With wings wide open was a dragon lying, / And he sets fire to all that he encounters" (25.22-24).*

**The one idea: he is a thief. Whatever he takes from you, he fights you with.** And it is told backwards, as he drove the cattle.

| What is his | Source | What it is in the fight |
| --- | --- | --- |
| Snakes all along his back, as far as where the man begins | 25.19-21 | The way up him: they bind whoever climbs, and are what binds him at the end |
| The dragon, wings open, on his shoulders | 25.22-24 | A second fighter with a mind of its own: he gallops, it burns the road behind him and strikes over his head |
| "A lake of blood" under the rock of the Aventine | 25.26-27; Aeneid 8.193-197 | The cave: its floor is wet, and lit only when the dragon breathes |
| The herd he stole, dragged in backwards by the tail so that the prints led out | 25.28-30; Aeneid 8.209-212 | **His prints lie.** In the smoke he is where they come from and not where they go |
| Smoke vomited until the cave was night | Aeneid 8.251-255 | The dark half of the cave |
| Hercules tore the top off the hill, and light came in | Aeneid 8.233-246 | The roof goes |
| "The mace of Hercules, who peradventure / Gave him a hundred, and he felt not ten" | 25.32-33 | The end. The count |
| The thief bitten burns to ash, and the ash stands up again as he was | 24.97-111 | After the end |

He is about seven metres to the crown, so that a man's breast is at his knee; he gallops at 15 m/s.

- **I. The road.** A strip of stone 130 m long and 14 m wide between two ditches that boil with serpents. He comes the length of it at a gallop, screaming his question. One pass at a time, like a joust: aside, under him between the hooves, or a cut at the hamstring as he goes by. The dragon looks back and lays fire along his track, so the road that is left gets narrower (it stops where Dante is standing, so that nobody burns for having dodged). When he turns he rears, and that is the opening. The first cut home opens the hamstring to the bone. Both ends of the road are shut by heaps of serpents, which throw back whoever comes within reach; the ditches do the same, and take more.
- **He steals the sword.** The third time Dante cuts deep, the snakes close on the blade and it stays in his flank. He draws it out, looks at it, and from now on he fights with it: Dante's own cuts, at seven metres' height, and it burns: the dragon breathed on it, and four metres of flame stand on a blade that would be a needle in that hand. Dante has his hands, the dodge, the chain and what lies about.
- **II. The cave.** He stamps, and the dike breaks open under both. A hall of rock with a lake of blood, cattle bones to the knee and heads nailed over the door (Aeneid 8.196-197). The dragon breathes smoke. In it there is only sound, embers, and his prints shining wet, and they point the wrong way. Bait his charge into the standing pillars: each he runs into goes, whoever sent him, and brings part of the roof down. Whoever only hides is choked: after 42 seconds without a pillar gone, the smoke bites.
- **III. The roof.** The last pillar goes, and the hill comes off as it did for Hercules. Light falls in, red from the ditches. He bolts up the slide with Dante on his croup. **The ride:** along the whole dike at full gallop, up his back through the snakes, hand over hand; the dragon turns round to burn him off. Take it by the horns and turn its head: it burns the snakes, then the road ahead, then him.
- **End, one unbroken take.** Dante tears the sword out of his hand from behind. They go down together, thirty metres on their side along the stone. There is an old club of olive wood in the rock where he was killed once before. Ten blows that he feels, each worse than the last, the snakes winding round him tighter at every one; and then the picture goes to Dante's back, and the sound of the blows goes on, and he is no longer feeling them. A snake goes through him "there where the neck is knotted to the shoulders" (24.99): "he took fire, and burned; and ashes wholly / Behoved it that in falling he became" (24.101-102).
- **After.** Quiet. "The ashes drew together, and of themselves / Into himself they instantly returned" (24.104-105). He doesn't see Dante. The sword is left standing in the road where he was. He gallops off with his question, along the dike, for ever: "Where is, where is the scoffer?" Nobody in Hell is ever finished with.

**How it is made.** The rules are `src/sim/guardians/cacus.ts` and `cacus/` (`plan.ts` measures and gait, `lens.ts` the operator); the picture is `src/render/guardians/cacus/`: `body.ts` (one skin, laid on bones by `bones.ts`; `gait.ts` keeps every foot where it came down; `poses.ts` what he does), `dragon.ts` and `wings.ts`, `serpents.ts` (all of them bent by the shader), `skin.ts` (cuts, burning, ash), `place.ts` and `stone.ts`, `flames.ts`, `storm.ts`, `light.ts`; and Dante's own part in `cuts.ts` and `hands.ts`. All of it is laid in the fight's own frame. When the road breaks, that frame may turn half round, so that the cave is always under the end he is nearer to. No mesh, material or light is made after loading.

**Losing**, each by its own test: standing still (the pass), only swinging (the sword goes early, and the snakes hold his arm), only running (the fire takes the road).

**For the level.** The scene `malebolge-cacus` is his entrance (thread "Malebolge", trigger `t-malebolge-cacus`). The dike is x -358 to -226, z -299 to -313, top at y -28. The cave is his own room, made by the guardian under it. First it lives in `arena-cacus`.

**Bodies.** Grown on the card, in the bucket under `dante/places/ask2/fig3d/`: `cacus-2.npz` (the centaur, best), `cacus-dragon-1.npz` (used from the shoulders up and the wings our own, spread), `cacus-serpent-1.npz` (one straight serpent, bent by the shader and planted by the hundred). He is never seen naked: the leather and hair at the girdle stay, and the horse has no sex.
