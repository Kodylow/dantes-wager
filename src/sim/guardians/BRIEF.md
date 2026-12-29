# Brief for whoever builds one guardian
You own exactly these files for your kind `<k>`, and nothing else: `src/sim/guardians/<k>.ts`, `src/sim/guardians/<k>.test.ts` (new), `src/sim/guardians/arenas/<k>.ts`, `src/render/guardians/<k>.ts` (split into `src/render/guardians/<k>/*.ts` if large). Others work in the same tree at the same time. No git, no installs, no watchers.

Read first: `CLAUDE.md`, your section of `docs/GUARDIANS.md` (a contract with the level threads: footprint, flags, right act), `docs/PLAN.md`, `src/sim/guardians/{types,base,index,trial}.ts`, `src/render/guardians/{sculpt,index}.ts`, `src/render/guardians/preview/*`, `src/sim/sim.ts`, `src/sim/world.ts`, and your canto in `content/poem/longfellow.json`.

**The aim** is a guardian people describe to a friend. Kody asked for bolder and more ambitious. Dread, scale, readable tells, an "aha" when the right act is understood, then mastery. Do not settle for a big dog with a hit box.

**Sim.** Deterministic; `h.rand()` only. All your numbers in one `const` at the top. Every attack has a readable tell of at least 0.7 s, and an answer. Any one mistake leaves the player alive from full health. Teach by the world, with at most three short `hint`s in plain words. Escalate: the fight must change at least twice. No soft-locks: whatever the player does, the right act stays possible. `solids` are your collision (`part(...)`, skin 'none'); move them with `h.move` so riders are carried. Expose public read-only fields for the rig (head aim points, jaw 0..1, and so on). Emit `h.cue(what, p, k)` for every beat worth a sound: roars, bites, footfalls. List your cues in your report.

**Bot.** `advise` wins by ordinary input. `skill` 1 is expert; around 0.45 it should be late, miss tells and suffer, but usually still win. It reads, never writes.

**Tests**, in `<k>.test.ts`, using `trial()`: expert wins 20 of 20 seeds with at most 2 deaths each; novice (0.45) finishes at least 8 of 10; replay hash is identical; attacking alone for 120 s never wins; standing still never wins; dying midway then continuing still wins; one test for each clever thing that makes your guardian himself. Never weaken a test to pass.

**Rig.** `sculpt()` is the tool for flesh: limbs as melted capsules, `relief` for muscle, ribs, folds, `tufts` for fur. Proportion and silhouette first (photograph in a side view and three-quarter view and compare with Doré's plate in your memory), then posture and motion, then surface. Animate every bone from sim state: weight, follow-through, breathing, delay down the chain; nothing slides or snaps. Plant feet. Eyes and mouths are small emissive accents, not lamps. No human faces in close-up. Style: Doré engraving, deep blacks, one strong light, huge against a small figure. At most 40 draw calls and 250k triangles for your guardian, load under 1.5 s. Particles you need (dust, drool, breath, embers) may be an instanced mesh in your rig, short and few.

**Look at it.** `node src/render/guardians/preview/shot.mjs <k> --port 53xx --out shots/<k> 'name=expr@eye>look'` (see its header). Give the arena a mood close to its level and a strong key light so that you can judge form. Open the pictures, be harsh, redo what looks like plastic, a balloon or a primitive. At least three rounds. The machine has 4 cores and a software renderer: a few pictures at a time.

**Report**, under 250 words: how it plays minute by minute; test evidence with real numbers (time to win, deaths by skill); cues; the three weakest points; anything needed from the framework. Leave final pictures in `shots/<k>/`.
