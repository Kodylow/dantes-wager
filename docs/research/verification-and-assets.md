# Verification loops and assets for a browser Dante's Inferno action-adventure

Researched 28 Dec 2026. Labels:
- **[S]** read on the linked page (through a fetch tool that summarises, so check exact wording before relying on it legally)
- **[s]** seen only in a search-result summary of the linked page
- **[M]** measured in this session
- **[P]** proposal: my engineering judgment, no source; tune it in the vertical slice
- **[U]** unverified

Not legal advice. Get counsel to read the licence flags before commercial launch.

---

## A. Verification

### A1. What the evidence says

**Agents building games**
- GameDevBench (Godot tasks): the best agent solved about half. v1 had 132 tasks and a best of 47.0%; the ICML version had 333 tasks and 53.8%. Success fell from 51.4% on gameplay tasks to 33.0% on 2D graphics tasks. Visual feedback raised one model from 41.1% to 52.0%. Figures vary by paper version. [s] https://arxiv.org/html/2602.11103 , https://proceedings.mlr.press/v306/chi26a.html
- Anthropic's game-maker comparison: a solo agent took 20 min and $9, and gave a game whose entities ignored input. Planner + generator + evaluator took 6 h and $200, and gave a playable one. Even that shipped a wall the character could not jump past. That is the bug class a reachability check catches. [S] https://www.anthropic.com/engineering/harness-design-long-running-apps
- Same source: agents over-praise their own work, and an untuned evaluator finds real issues and then talks itself into approving. Fixes were a separate sceptical evaluator, a hard threshold per criterion, and several rounds of calibration against human judgment. [S]
- Developer who shipped four WebGL2 games with Claude: code that looked right "felt stiff" until a human tuned damping, hitstop and knockback; improvised materials and lighting gave noisy scenes and too many draw calls; broad refactors caused subtle regressions past roughly 10k lines. Separating simulation from renderer, strict schemas and deterministic tests helped. One author's account. [S] https://community.deeplearning.ai/t/lessons-from-shipping-4-production-webgl2-html5-browser-games-with-heavy-claude-ai-assistance/896779
- A failed Godot metroidvania: combat and enemy code broke down, repeated prompting made it worse, and the "state machine" was effectively a global variable. [S] https://forum.godotengine.org/t/post-mortem-of-my-failed-attempt-to-vibe-code-a-metroidvania-game/137567/1.md
- Simon Willison (Oct 2026): current models are noticeably better at game design, three.js is well known to them, and fun is now the hard part. Opinion, from small games. [S] https://simonwillison.net/2026/Oct/28/vibe-game-development/
- I found no published postmortem of an agent swarm shipping a large third-person 3D browser game. Treat that as unproven.

**Vision models as reviewers** (VideoGameQA-Bench; mostly 2025-era models, so newer ones may do better)

| Task | Best accuracy |
|---|---|
| Visual regression | 45.2% |
| Visual unit test | 53.0% |
| UI unit test | 40.0% |
| Image glitch detection | 82.8% |
| Video glitch detection | 78.1% |
| Finding a glitch in long video | 36.0% |

False positives are a stated major problem; hallucinated clipping is the most common for top models. Borderline clipping is missed. The benchmark does not test interactive play. [S] https://arxiv.org/html/2505.15952v2
**Consequence:** a vision model may file tickets and rank candidates. It must never be the only pass gate.

**Bots**
- EA SEED curiosity agents: 320 agents, about 24 h, about 90% of a 500x500x50 m map with jumps and climbable walls. They found missing collision, stuck spots and an unintended climb route. [S] https://ar5iv.labs.arxiv.org/html/2103.13798
- Go-Explore covered a 1.5 x 1.5 km world in 10 h on one machine and beat curiosity-driven RL. It needs no trained policy. [S] https://www.microsoft.com/en-us/research/?p=936006
- **Consequence:** start with scripted bots and Go-Explore-style search from saved states. Skip RL for the first release. [P]
- LLM agents' performance correlated strongly with human-rated difficulty in Wordle and Slay the Spire; the authors warn against reading absolute difficulty. [s] https://arxiv.org/html/2410.02829v1
- PlayCraft uses agent learning gain and slope as engagement proxies. The abstract reports no human fun ratings. [S] https://arxiv.org/abs/2611.26624
- **Consequence:** bots can show a game is completable, fair and not degenerate. I found nothing showing bots can prove it is fun.

### A2. Determinism and replay
- Rapier's JS build documents cross-platform determinism if version, initial conditions and insertion order match. It suggests hashing `world.takeSnapshot()`. `Math.sin`/`Math.cos` may differ between platforms. [S] https://rapier.rs/docs/user_guides/javascript/determinism
- Design [P]:
  - Simulation at fixed 60 Hz, separate from render, able to run headless in Node.
  - Seeded RNG per system; ban `Math.random`, `Date.now`, `performance.now` and raw trig in `sim/` by lint.
  - One `InputFrame` per tick (quantised sticks, button bits). A replay is build hash + seed + initial state + inputs.
  - Hash state every 60 ticks and report the first divergent tick and system.
  - Gameplay events (hit, cancel, grab, death) come from the sim, never from animation callbacks.
  - Test hook: `window.__game.{step(n), loadCheckpoint(id), state(), events()}` in test builds only.

### A3. Headless browser and performance
- **[M]** This container (4 CPU cores, no GPU), Playwright Chromium, three.js r188, 150 shadowed PBR meshes, 178 draw calls, 570k triangles:

| Size | Median frame | p95 |
|---|---|---|
| 1280x720 | 97 ms | 119 ms |
| 640x360 | 67 ms | 83 ms |

  Two separate launches gave byte-identical screenshots at each size. WebGPU returned an adapter reporting `swiftshader`, `isFallbackAdapter: true`. So software CI suits correctness and same-image comparison, and is useless for real FPS.
- Flags used: `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader --enable-unsafe-webgpu`. Automatic SwiftShader fallback is being removed, so opt in explicitly. [s] https://groups.google.com/a/chromium.org/g/Blink-dev/c/yhFguWS_3pM
- Real GPU in headless Linux Chrome: `--headless=new --use-angle=vulkan --enable-features=Vulkan --disable-vulkan-surface --enable-unsafe-webgpu` plus drivers. Some flag sets detect a GPU without using it, so assert the renderer string. [s] https://developer.chrome.com/blog/supercharge-web-ai-testing
- GitHub Linux 4-core GPU runner: $0.052/min. [S] https://docs.github.com/en/billing/reference/actions-runner-pricing . A server GPU is a trend detector, not a stand-in for a player laptop.
- Playwright warns that rendering varies with OS, version, settings, hardware and power source: make baselines in the same environment as the run. Default colour `threshold` 0.2; `maxDiffPixels` unset. [S] https://playwright.dev/docs/test-snapshots
- About 68% of Poki players had WebGPU-capable devices in June 2026, so a WebGL2 path is still needed. Each extra MB before play loses "a couple percent" of players. [S] https://poki.com/blog/building-web-browser-games-2026

### A4. Combat and traversal feel
- Latency: a WPI review cites under 100 ms for first-person shooters, with third-person more tolerant; it reports 243 ms local latency for one popular third-person game. [S, extracted text] https://web.cs.wpi.edu/~claypool/papers/spaz-22/paper-preprint.pdf . A 2023 study found perspective does not necessarily dictate sensitivity. [s] https://epub.uni-regensburg.de/55325/1/3611070.pdf
- Hitstop: Sakurai caps maximum duration and avoids freezing on everything. [s] https://sourcegaming.info/2015/11/11/thoughts-on-hitstop-sakurais-famitsu-column-vol-490-1/ . One blog's bands at 60 fps: light 2-4 frames, medium 5-8. [s] https://gamejuice.pages.dev/articles/hit-stop-frame-trick
- Cancels: a God of War combat designer describes buffered cancels (stored until the window opens, overwritable) and instant ones, and calls cancels a major factor in whether combat feels crisp. Most basic attacks there cancel pre-hit; specials only post-hit. [S] https://www.gamedeveloper.com/game-platforms/combat-canceled-i-god-of-war-i-action-game-design
- Starting data-table values [P]: input buffer 8 frames; coyote time 6; ledge-grab forgiveness 0.35 m; dodge cancels any light attack pre-hit; heavy commits; parry window 10 frames; hitstop 3/6/10 frames light/heavy/finisher, capped at 12.

### A5. Verification ladder and thresholds
All thresholds [P] unless a source is given. Lower rungs run more often and block harder.

| # | Rung | When | Pass threshold |
|---|---|---|---|
| 0 | Static: types, lint, schemas, licence manifest, size budgets | every commit | 0 errors; every asset has source, licence, prompt or author, hash; 0 unlicensed files |
| 1 | Sim unit + invariants (no NaN, HP bounds, no fall-through) | every commit | 100% pass, under 60 s |
| 2 | Replay determinism | every PR | 20 golden replays: identical hashes in Node x2 and Chromium; nightly in Firefox and WebKit |
| 3 | Reachability: graph from measured jump/climb/drop envelope with 10% margin, then a bot walks every critical edge | every level change | 100% critical edges, 20/20 bot runs; 100% collectibles reachable; 0 soft-locks; 0 out-of-bounds |
| 4 | Browser smoke | every PR | boots, plays 60 s script, 0 console errors, 0 failed requests, no WebGL context loss |
| 5 | Feel contract from sim events | every combat/traversal PR | input to first pose change <=2 sim ticks; buffered input honoured 100% in window; hitstop within 1 frame of table; root/foot slide <=3 cm |
| 6 | Visual regression, fixed cameras, frozen time, pinned container | every PR | <=0.5% pixels changed, or an approved baseline; no black, NaN or missing-texture frame |
| 7 | Vision-model review of contact sheets against reference sheet | nightly, art PRs | Advisory. Files tickets. First calibrate: >=80% recall and <=20% false positives on 50 seeded good/bad shots |
| 8 | Performance: deterministic counters in CI, frame time on real devices | counters per PR; devices nightly | Counters: <=300 draw calls, <=1.5M triangles, <=512 MB GPU textures. Mid laptop 1080p: p50 <=16.7 ms, p95 <=22 ms, 0 hitches >100 ms in 5 min. Heap growth <5% over 30 min |
| 9 | Bot population: 5 profiles (masher, cautious, optimal, explorer, random) x 100 seeds | nightly | optimal finishes 100%; cautious >=90%; masher does not beat a boss >20%; no one move >50% of damage in winning runs; no stuck event >20 s on critical path |
| 10 | Human playtest | weekly; gate per milestone | see A6 |

End-to-end input latency, measured with a high-speed camera on the reference laptop: target <=100 ms, fail >130 ms. [P]

Rule: every escaped bug adds a replay or a check to the lowest rung that could have caught it. [P]

### A6. Showing it is fun
Only humans can close this gate.
- RITE (from Microsoft Game Studios, used on the Age of Empires II tutorial): fix as soon as problem and solution are clear, then test the fix on new people. The paper sets no fixed number. [s] https://jpattonassociates.com/wp-content/uploads/2015/04/rite_method.pdf . GitLab's version starts with 3 and adds 2. [s] https://handbook.gitlab.com/handbook/product/ux/ux-research/rite
- miniPXI test-retest: enjoyment item ICC .704, best in the set; challenge .422, mastery .447, immersion .365. A recommend item scored .791. Use enjoyment and recommend; do not steer on the single-item challenge or mastery scores. [S] https://arxiv.org/html/2407.19516v1
- Poki test benchmarks as reported by Defold: 5+ min average playtime (7-10+ very strong), 65%+ conversion to play, under 20 MB. These suit casual portal games. [S] https://defold.com/extension-poki-sdk/best-practices
- Poki returns 10-20 player recordings within minutes of an upload. [S] https://poki.com/blog/building-web-browser-games-2026 (needs an account; user decision)

Protocol [P]: 5 new players per round, silent observation, screen + face + input replay. Ask what they thought they could do, what they would do next, and what they would tell a friend. Gate for the 10-15 min slice, n>=20 cumulative on the same build family:
- >=70% finish; median voluntary session >=12 min
- >=50% replay a fight or keep exploring when told they may stop
- enjoyment mean >=5.5/7; recommend mean >=7/10
- no single spot causes >25% of quits; no non-boss spot averages >3 deaths
- blind A/B on feel changes: ship only if >=65% prefer it. With 20 people that is 13; it is directional, not significant
- teaching goal: >=60% can explain contrapasso and one named sinner's fault unprompted

Telemetry events [P]: tick, build, position, checkpoint, death + cause, stuck (<2 m progress in 20 s with input), quit position, damage by move, dodge/parry success, climb falls, cutscene skip, frame-time histogram, load time. Store the replay with each death. Get consent and collect no identity.

---

## B. Swarm organisation

Evidence
- 27.67% of 107k analysed agent pull requests had textual merge conflicts. [s] https://arxiv.org/html/2604.03551v2
- Git worktrees beat instruction-only separation; on PaperBench a shared workspace fell below a single agent. Going from 4 to 8 engineers lowered scores on Commit0-Lite; past 2 gave minimal gain on PaperBench. [S] https://arxiv.org/html/2603.21489
- Cursor: with a lock-based shared file, 20 agents slowed to the throughput of 1-3. A central integrator became a bottleneck. What worked was recursive planners plus workers owning narrow slices, no global locks, accepting a small steady error rate with a periodic "green" pass. Splitting into self-contained packages gave several times the throughput. [S] https://cursor.com/blog/self-driving-codebases
- Worktrees do not stop semantic conflicts: two branches can merge cleanly and disagree on a contract. Ports and databases also collide. [s] https://flaviocopes.com/parallel-agent-conflicts/

Rules [P, built on the above]
1. One agent proves the slice first: one circle, one enemy, one climb, one boss. No fan-out until rungs 0-6 run and humans like the slice.
2. Packages: `contracts`, `sim-core`, `traversal`, `combat`, `ai`, `render`, `anim`, `audio`, `narrative`, `ui`, `level-<circle>`, `asset-pipeline`, `verify`. One owner each; CODEOWNERS and a CI path check enforce it.
3. `contracts` (types, events, schemas, units, tuning tables) changes only in its own small PR by one owner, merged before dependants start.
4. Levels and content are data files, one per area. No shared registry file: generate indexes from directories.
5. One worktree, one branch and one port range per task. PR under about 400 lines, life under a day, rebase before review. The author of a conflict resolves it.
6. Start with 4-6 workers, then add only while merged-and-green PRs per day rises.
7. Builder never approves own work. The evaluator runs the build and attaches a replay, event log and screenshots. "Looks good" is not evidence.
8. Agents may not edit golden replays, baselines or thresholds in the PR that breaks them.
9. Binary assets go by content hash to object storage or LFS, with a JSON manifest. Never two agents on one `.blend`.
10. A nightly green tag; if main is red for 2 h, feature merging stops.
11. A human owns feel, tone and theological content.

---

## C. Assets

### C1. 3D generators

| Tool | Price | Rights | Verdict |
|---|---|---|---|
| **Meshy** | Free 100 credits; Pro $20/mo, 1,000; Premium $40, 3,000; Ultra $100, 8,000; Studio $70 + $10/seat. Sale annual prices are lower. [S] https://meshy.ai/pricing | Free is CC BY 4.0; paid is private and customer-owned. [S] same page | **Default.** API needs Pro+. Textured model 30 credits, retexture 10, rig 5, animation 3. [S] https://docs.meshy.ai/en/api/pricing . Download at once: API assets are kept 3 days on Pro to Ultra |
| **Tripo** | About $20/mo Pro, third-party figure. [s] https://www.costbench.com/software/ai-3d-generation/tripo-ai/ | Paid: commercial. Free: Tripo's own pages conflict. [s] https://www.tripo3d.ai/help/privacy-policy/how-to-use-tripo-models-commercially , https://marcandrews.com/tripo-commercial-use-2026-can-you-sell-a-game-with-tripo-models/ | Second opinion, paid only. Terms and pricing pages returned 403; **[U]** |
| **Rodin / Hyper3D** | Creator $30/mo, about 60 models, no API; Business $120/mo, about 416, API. Extra credits $1.50. [S] https://hyper3d.ai/pricing . fal.ai about $0.40 per generation [s] https://fal.ai/models/fal-ai/hyper3d/rodin/v2 | Broader rights on paid plans; exact terms **[U]** | Heroes only, if it wins a bake-off |
| **Hunyuan3D 2.1 (open weights)** | GPU cost | Licence excludes the EU, UK and South Korea, and 5(c) bars using, distributing or displaying **outputs** there. Over 1M MAU at release date needs a licence. [S] https://huggingface.co/tencent/Hunyuan3D-2.1/raw/main/LICENSE | **Do not use** for a public web game. Tencent's hosted API terms not checked **[U]** |
| **TRELLIS.2 (Microsoft)** | GPU cost | Model is MIT [s] https://huggingface.co/microsoft/trellis.2-4b ; dependency nvdiffrast is non-commercial [S] https://raw.githubusercontent.com/NVlabs/nvdiffrast/main/LICENSE.txt | Hold until counsel clears it |

Quality: reviewers call Meshy's auto-rig basic, say faces are not rigged, and expect Blender cleanup. Mostly user reviews and competitor blogs. [s] https://www.g2.com/products/meshy/reviews , https://vantaige.io/ai-tool/meshy-ai
**Generators will not give AAA faces.** Choose art direction that hides it: Dore engraving light, hoods, masks, silhouettes, stone-like shades, cutscenes staged as living engravings. [P]

### C2. Rigging and animation
- **Quaternius Universal Animation Library 1 and 2**: 120+ and 130+ clips, CC0. UAL2 has 3- and 4-hit melee combos and parkour. Part is free; full Source kits are paid. **Best legal base.** [S] https://quaternius.com/packs/universalanimationlibrary2.html , [s] https://quaternius.com/packs/universalanimationlibrary.html
- **Mixamo**: royalty-free in commercial games; bipeds only. [s] https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html . Raw files may not be distributed, and content may not be used to train ML models. [S, Adobe forum FAQ] https://community.adobe.com/t5/mixamo-discussions/mixamo-faq-licensing-royalties-ownership-eula-and-tos/td-p/13234775 . **Flag:** a web game serves files anyone can download, and I found no official ruling on that. Merge clips into packed character files, keep FBX out of any public repo, and prefer CC0.
- **CMU mocap**: allowed inside commercial products, no resale of the data. [s] https://paperswithcode.com/dataset/cmu-motion-capture . Needs cleanup.
- **100STYLE**: CC BY 4.0. [s] https://ianxmason.github.io/100style
- **LAFAN1**: CC BY-NC-ND. **Do not use.** [S] https://raw.githubusercontent.com/ubisoft/ubisoft-laforge-animation-dataset/master/license.txt . **AMASS**: commercial use prohibited. [s] https://amass.is.tue.mpg.de/license.html
- **UniRig**: MIT, for non-humanoid beasts. [S] https://raw.githubusercontent.com/VAST-AI-Research/UniRig/main/LICENSE . Needs CUDA, 8 GB+ VRAM. [s] https://github.com/VAST-AI-Research/UniRig
- **Cascadeur** for key-pose combat: Indie about $8/mo annual or $19 monthly, under $100k revenue; free tier is non-commercial. [s] https://cascadeur.com/plans

Assassin's Creed-like movement depends on animation more than models: motion warping to ledges, hand/foot IK, inertialised blends. Budget the best agent and most human time here. [P]

### C3. Environments, sculpture, sound
- Poly Haven HDRIs, textures, models: CC0. [S] https://polyhaven.com/license
- Kenney: CC0; good for greybox. [s] https://kenney.nl/support
- SMK (National Gallery of Denmark) cast scans on Sketchfab: Apollo Belvedere, Discobolus, Doryphoros, Zeus/Poseidon. [S] https://sketchfab.com/smkmuseum . CC0 on at least the Zeus/Poseidon and one Venus scan; **check each page**. [s]
- Scan the World is not one licence; check each file. [s] https://www.thisiscolossal.com/2021/04/scan-the-world/ . I found no confirmed free commercial scan of Rodin's Gates of Hell **[U]**.
- Music recordings carry their own rights even when the composition is old; Musopen does not guarantee uploads. [s] https://musopen.org/faq/

### C4. Pipeline
1. Style bible: 20 reference images from Dore plus palette, scale chart and polycount table.
2. Concept, then Meshy; 4 candidates each. Rank with fixed-camera turntables; a human picks heroes.
3. Headless Blender (`blender -b --python`; glTF export supported [s] https://github.khronos.org/glTF-Tutorials/BlenderGltfConverter/ ): scale, axes, manifold check, retopo or decimate, bake, shared skeleton, sockets, LODs, simple colliders.
4. `gltfpack -cc -tc`: meshopt geometry and KTX2 textures. [s] https://raw.githubusercontent.com/zeux/meshoptimizer/master/gltf/README.md
5. Validate: glTF validator, budgets, licence manifest, animation contact sheet, forward-axis check (a reviewer reports back-to-front rigs).
6. Budgets [P]: hero 40-60k tris; enemies 10-20k; 2K textures; first playable <=20 MB; each circle streamed at <=60 MB.

### C5. Voice and music
- ElevenLabs: Starter $6/mo, Creator $22 (121k credits), Pro $99 (600k). Commercial licence from Starter; none on Free. [S] https://elevenlabs.io/pricing
- **Eleven Music flag:** self-serve plans exclude "Studio Games". An "Indie Game" is outside that term if the game's lifetime revenue is under $500k and the developer's or publisher's games revenue is under $1M a year. On losing that status you have 60 days to move to a permitting plan (Enterprise Music). [S] https://elevenlabs.io/music-terms (updated 9 Oct 2026)
- Open fallback: Kokoro (Apache-2.0), Chatterbox (MIT, reportedly retired Aug 2026). [s] https://www.bitdoze.com/md/best-open-source-tts.md
- Do not clone an identifiable person, including podcast hosts, without written consent. Use human actors for Dante, Virgil and Francesca if any money is available. [P]

### C6. Ownership and disclosure
- US Copyright Office (Jan 2025): prompts alone do not make authorship; human modification and arrangement can. Raw generated assets may be freely copyable, so keep records of human edits. [s] https://www.copyright.gov/newsnet/2025/1060.html
- Steam (Jan 2026) requires disclosure of player-facing generated content, not developer tools. [s] https://www.pcgamer.com/software/ai/steam-updates-ai-disclosure-form-to-specify-that-its-focused-on-ai-generated-content-that-is-consumed-by-players-not-efficiency-tools-used-behind-the-scenes/
- EU AI Act Article 50 transparency duties have applied since 2 Aug 2026: marking of synthetic output and disclosure of deepfakes. [S] https://www.goodwinlaw.com/en/insights/publications/2026/08/alerts-technology-dpc-eu-ai-act-transparency-obligations-now-in-force . How this applies to a fictional game was not established **[U]**. Put an AI credit in the game regardless.

### C7. Text of the Inferno

| Translation | Source | US status |
|---|---|---|
| Longfellow, verse | https://www.gutenberg.org/ebooks/1001 [s] | Public domain in USA per Gutenberg |
| Cary, blank verse, 75 Dore designs | https://www.gutenberg.org/ebooks/8789 [S] | Public domain in USA per Gutenberg |
| Norton, prose | https://www.gutenberg.org/ebooks/1995 [S] | Public domain in USA per Gutenberg |

- US works published in 1930 or earlier are public domain in 2026. [s] https://blogs.loc.gov/copyright/2025/12/lifecycle-of-copyright-1930-works-in-the-public-domain/
- Cary died 1844 and Norton 1908 (Gutenberg pages above); Longfellow died 1882 (my knowledge). All are past life+70. [P]
- Assume protected and do not quote without permission: Ciardi, Mandelbaum, Musa, Pinsky, Hollander, Singleton, Sayers. Individual renewals not checked **[U]**. If a podcast reads from one of these, paraphrase the idea and quote Longfellow.
- Use: Longfellow for spoken lines, Norton to help write plain modern dialogue, Cary for plate captions. CI matches every quoted line to the Gutenberg text and stores canto and line. [P]

**Dore plates**
- Dore died 1883; plates are public domain. Commons search gives 27 files, mostly plates at about 2,300-6,600 px. Charon is 4,696 x 6,458 and carries the Public Domain Mark. [S] https://commons.wikimedia.org/w/index.php?search=Gustave+Dor%C3%A9+Dante+Alighieri+Inferno+Plate&ns6=1&limit=100 , https://commons.wikimedia.org/wiki/File:Gustave_Dor%C3%A9_-_Dante_Alighieri_-_Inferno_-_Plate_9_(Canto_III_-_Charon).jpg
- Gutenberg 8789 fills the rest of the set at an unchecked resolution **[U]**.
- Avoid Bridgeman and similar agency files, which carry contract terms. [s] https://www.bridgemanimages.com/en-US/noartistknown/title/notechnique/asset/230868

### C8. Budget [P, arithmetic from the prices above]
- 60 generated assets x 4 tries x 30 credits = 7,200 credits: one month of Meshy Ultra, $100
- ElevenLabs Creator x 3 months: $66 at list price. Allow one Pro month ($99) if retakes run high
- Quaternius Source kits: about $30-50 (UAL1 Source seen at $14.99+ [s] https://quaternius.itch.io/universal-animation-library )
- Cascadeur Indie x 3 months: about $57
- GPU CI: 30 min nightly at $0.052/min, about $47 a month
- Total for a vertical slice: **about $300-450 plus model usage**, before any human actor, animator or lawyer. A hired combat/traversal animator is the best extra spend.

---

## D. Gaps
- Tripo terms and pricing, Kenney and Adobe's official FAQ blocked direct fetch (403); those rest on search summaries.
- No independent benchmark of 2026 3D generators was found; run a bake-off of 5 briefs across Meshy, Tripo and Rodin.
- No evidence was found that automated agents predict human fun.
- Vision-model accuracy figures are from 2025; recalibrate on your own shots.
