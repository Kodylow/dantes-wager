# Wave 1 handover: shared systems
Built by eleven agents, joined in `src/game.ts` and `src/render/moving.ts`. Guides: `MECHANICS.md`, `FORMS.md`. Research: `research/ascend-inferno-episodes.md` covers all seven podcast episodes. Lines marked [AUDIO] are machine transcription: check them against the recording before quoting.

## Checked
Types; 214 tests; bot finishes the gym on 20 seeds, expert and novice; production build; title screen, menu and keyboard play in Chromium on WebGL2, no console errors.

## Not checked by anyone
- WebGPU on a real screen, and any frame rate: these machines have no graphics card. If WebGPU misbehaves, add `?gl`.
- Sound and music. They were tuned by measurement; nobody has heard them.
- Feel. No person has played it.

## Open
- **Combat:** an expert bot ends a three-umbra fight in 12.1 s (target 15). A button-masher loses even to one umbra. Umbrae have 165 health: check they are not spongy. Constant rolling survives for minutes.
- **Movers:** one that passes through other solids can shove a player about 1.5 m in a tick.
- **HUD:** the "Click to look around" hint overlaps the level title card.
- **Body fade:** the body only hides when the camera is right against it (`rail.fade`); there is no gradual fade.
- **Music:** the ascent theme starts when the game ends, not when Dante turns upward in Dis. Call `music.level('ascend')` there.
- **Image:** hatching was tuned on the gym's mood only, and can blur far climbing holds.
- **Rolling weights** slide without turning (`mover.travel` is there for it).
- **`shot.mjs --webgpu`** loses the device here.
- **Needs Kody's yes:** the end screen credits Dcn. Harrison Garlick and theascent.io.
