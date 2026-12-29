# Tech stack for a browser, third-person, AC-like Inferno

Checked 2026-12-28. Written for an agent-built, code-first project.

**Evidence tags**
- **[M]** measured or read directly in this session: npm registry, package source, or a test I ran.
- **[P]** primary source: vendor docs, spec, the developer's own post, or a GDC Vault abstract.
- **[S]** secondary source: press or blog. Not cross-checked.
- **[J]** my judgement or proposal. Not a sourced fact.
- **[U]** unverified. Do not build on it without a spike.

Most [P]/[S] pages were read through a fetch tool that summarises pages, so treat quotes as near-verbatim. GDC talks were read as abstracts or write-ups, not watched.

## 1. Decision

| Layer | Pick | Version (npm, [M]) | Runner-up |
|---|---|---|---|
| Renderer | three.js `WebGPURenderer` + TSL | `three` 0.188.0, 2026-12-21 | Babylon.js 9.40.0, 2026-12-14 |
| Language/build | TypeScript + Vite | `vite` 8.4.6, 2026-12-24 | - |
| Physics/queries | Rapier (kinematic controller, casts) | `@dimforge/rapier3d-compat` 0.21.0, 2026-09-25 | `jolt-physics` 1.1.2, 2026-11-21 |
| Navmesh/crowd | recast-navigation-js, baked offline | `recast-navigation` 0.44.0, 2026-10-30 | `navcat` 0.5.0, 2026-12-24 |
| Static-mesh BVH | three-mesh-bvh | 0.10.1, 2026-12-09 | - |
| Animation | Own state machine + inertial blending + root motion + warp targets + IK; optional motion matching for ground locomotion only | custom | - |
| Assets | glTF, meshopt, KTX2 through glTF-Transform | `@gltf-transform/cli` 4.5.1, `meshoptimizer` 1.3.0 (both Sept 2026) | - |
| Splats (vistas only) | three's built-in splat support | in 0.188 | Spark 2.5.0, 2026-12-25 (WebGL2) |
| Audio | Web Audio directly, thin own mixer | platform | howler 2.2.4 (last release 2023-09) |
| Cutscenes | Own JSON timeline, in-engine | custom | `@theatre/core` 0.7.2 (last release 2024-05; studio is AGPL-3.0) |
| Tests | Playwright + Chrome with SwiftShader WebGPU; simulation tests in Node | `@playwright/test` 1.66.1 | - |

Registry URL pattern: https://registry.npmjs.org/three (swap the package name).

**Pin three.js exactly.** r188 removed several add-ons with no deprecation step and changed how ambient light and AO behave. [S] https://app.cinevva.com/news/2026-12-23-threejs-r188-lod-transitions

## 2. Engine comparison

| Option | State in Dec 2026 | Fit |
|---|---|---|
| **three.js r188** | WebGPU backend with automatic WebGL2 fallback [P] https://threejs.org/docs/pages/WebGPURenderer.html . Feature list in 2.1. | **Best.** All text, no editor, runs headless here. No gameplay layer: we write it. |
| **Babylon.js 9** | 9.0 on 2026-03-26: clustered lights, volumetric lighting, animation retargeting, frame graph [P] http://blogs.windows.com/windowsdeveloper/2026/03/26/announcing-babylon-js-9-0/ . Ships a `PhysicsCharacterController` for Havok [P] https://app.unpkg.com/@babylonjs/core@9.18.0/files/Physics/v2/characterController.d.ts | **Runner-up.** More built in. I found no equivalent of three's meshlet pipeline (not searched exhaustively). |
| **PlayCanvas 2.25.0** (2026-12-17 [M]) | WebGPU with WebGL2 fallback; strongest on splat streaming [P] https://blog.playcanvas.com/new-in-supersplat-webgpu-and-streaming-bring-huge-performance-wins | Good engine, but its lead is in splats, not action games. |
| **Unity 6.6/6.7** | WebGPU left experimental in 6.6 (2026-09-01), opt-in, WebGL2 still default [S] https://app.cinevva.com/news/2026-09-01-unity-6-6-webgpu-production . 6.7 limits: baked GI only, no dynamic resolution, no async compute [P] https://docs.unity.com/en-us/engine/current/manual/platform-specific/webgl/develop/graphics/web-gpu/limitations . No C# threads; Burst jobs can thread [P] https://docs.unity.com/en-us/engine/6000.7/manual/platform-specific/webgl/intro/technical-overview.md | Mature gameplay tools. Editor, licensing and slow builds work against an agent swarm [J]. |
| **Unreal 5.9 Web** | **New.** Released about 2026-12-10, *experimental*. Mobile deferred/forward only. No Nanite, virtual shadow maps or hardware ray tracing. 4 GB heap cap. Needs iOS 27 or Chromium 133 [P] https://dev.epicgames.com/documentation/unreal-engine/unreal-engine-5-9-release-notes . Third Person template wasm is ~140 MB, ~26 MB Brotli; C++ project required [P] https://dev.epicgames.com/documentation/unreal-engine/packaging-your-project-for-webassembly | Best animation toolset by far, but weeks old, with binary assets and an editor-centred workflow. Watch it; do not start on it. |
| **Unreal Pixel Streaming** | Real UE5 visuals, but one GPU session per player and added input latency. g5.xlarge listed at $1.006/hr on demand [S] https://calculator.holori.com/aws/ec2/g5.xlarge/us-east-2 . Players per GPU: [U] | Does not "run in the browser". Latency hurts parry timing [J]. |
| **Godot 4.7** | Web is WebGL 2.0 (Compatibility renderer) only, and Godot 4 C# cannot export to web [P] https://raw.githubusercontent.com/godotengine/godot-docs/4.7/tutorials/export/exporting_for_web.rst | Renderer ceiling is too low. |
| **Bevy 0.19** (2026-06-19) | No shipped editor; no first-party `.bsn` asset loader yet [P] https://bevy.org/news/bevy-0-19/ . Its web/WebGPU state is not covered in those notes [U] | Code-first, but slower compile loop and thinner web path [J]. |

### 2.1 What three r188 contains [M: read in the npm package]

All under `three/examples/jsm/`:
- `pipelines/MeshletDrawingPipeline.js`: GPU culling and LOD in 64-triangle clusters, merged indirect draws, impostors. Marked "experimental and its interface might change". Shadow passes and unsupported materials use the regular path.
- `pipelines/VisibilityBufferDrawingPipeline.js`: hybrid software/hardware rasteriser. Also experimental. With MRT (needed for TAA velocity) it falls back to hardware.
- `lighting/ClusteredLighting.js`: defaults to 1,024 point/spot lights, 64 per cluster.
- `lighting/LightProbeGrid.js`: baked or progressive probes.
- `lighting/vxgi/`: voxel GI. WebGPU only; the scene should be static.
- `tsl/display/`: SSGI, SSR, GTAO, TRAA, TAAU (upscaling), FSR1, godrays, depth of field, motion blur.
- `csm/CSMShadowNode.js`, `utils/ImpostorAtlas.js`, splat loaders (PLY, SPZ, KSPLAT, glTF).
- Official examples include `webgpu_meshlets_city`, `webgpu_lights_clustered_city`, `webgpu_volume_lighting`, `webgpu_volume_fire`, `webgpu_skinning_instancing_individual`: https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/files.json (dev branch, may be ahead of r188)

### 2.2 Known three.js weakness

On r183, 4,000 separate meshes cost 9.7 ms CPU with `WebGPURenderer` versus 4.5 ms with `WebGLRenderer`. The first frame took 167 ms versus 32 ms. One user's numbers, RTX 4090 laptop, May 2026, with no maintainer reply in the thread. Status on r188 is [U]. https://discourse.threejs.org/t/webgpurenderer-2x-slower-cpu-and-5-10x-slower-first-frame-than-webglrenderer-on-many-mesh-scenes-r183-same-on-both-backends/91904

Consequence: batch, instance or use meshlets from day one, and gate on draw count.

## 3. Tests I ran here [M]

4 vCPU, 15 GB RAM, no GPU, Chrome for Testing 159, Node 22.

| Test | Result |
|---|---|
| Headless Chrome, default flags | No WebGPU adapter. three **silently** falls back to WebGL2. |
| Same, with the SwiftShader flags below | WebGPU works. Lit, shadowed 1280x720 test scene: ~122 ms/frame. |
| Clustered lighting + meshlets + TAAU, small scene (40 meshes, 32 lights, 960x540) | All run with no errors: 158 ms base, 239 ms meshlet, 279 ms with TAAU |
| Same, heavy scene (400 dense meshes, 64 lights) | TAAU variant ~1 s/frame and rendered correctly. The base and meshlet variants hit the 120 s timeout. |
| Rapier 0.21 in Node, 5,000 box colliders | Character move ~7.5 us; raycast ~2.1 us |
| recast-navigation in Node, flat 100 m navmesh | ~24 us per path (trivial map, so a best case) |
| jolt-physics in Node | Loads; exposes `CharacterVirtual` and `Ragdoll` |

Flags: `--enable-unsafe-webgpu --use-webgpu-adapter=swiftshader --enable-features=Vulkan --use-vulkan=swiftshader --use-angle=swiftshader`

What this means:
- Agents can verify correctness, screenshots, and draw/triangle counts here.
- They **cannot** measure real frame rate here. That needs a machine with a GPU.
- CI must assert the backend is WebGPU, or it will test the wrong renderer.
- Keep CI scenes small. `renderer.info` draw and triangle counters read 0 in my tests, probably because of how I sampled them; confirm the counter before gating on it.

## 4. Browser support and hard limits

- Chromium: WebGPU on Windows x64, Mac and ChromeOS since 113; Android 12+ on ARM/Qualcomm since 121. Linux is partial. [P] https://github.com/gpuweb/gpuweb/wiki/Implementation-Status
- Firefox: Windows since 141, Apple Silicon since 145. Linux Nightly only; Android behind a flag. [P] same page
- Safari: on by default in 26 (macOS, iOS, iPadOS, visionOS). [P] same page
- Can I Use: 86.74% full plus 3.25% partial support, global. [M] https://raw.githubusercontent.com/Fyrd/caniuse/main/features-json/webgpu.json
- Safari has no wasm Memory64, so plan for a 4 GB wasm heap at most. [S] https://caniuse.com/wf-wasm-memory64
- WebKit source caps `maxBufferSize` at 1 GB or lower, by device. [M] https://raw.githubusercontent.com/WebKit/WebKit/main/Source/WebGPU/WebGPU/HardwareCapabilities.mm
- iOS kills and reloads tabs under memory pressure with no error event; open WebKit bug. [P] https://bugs.webkit.org/show_bug.cgi?id=300782 . No official per-tab figure found.
- Storage (OPFS, IndexedDB and Cache share it): Chrome and Safari about 60% of disk, Firefox 10% or 10 GiB by default. Safari can delete it after 7 days without interaction. [P] https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria . Treat OPFS as a cache and make saves exportable.
- Wasm threads need cross-origin isolation headers. itch.io has a SharedArrayBuffer toggle and limits of 500 MB total, 200 MB per file, 1,000 files. [P] https://dev.epicgames.com/documentation/unreal-engine/packaging-your-project-for-webassembly
- CrazyGames: initial download 50 MB or less (20 MB for mobile homepage), 250 MB total, 1,500 files. [P] https://docs.crazygames.com/requirements/technical/ . Poki targets under 8 MB initial. [P] https://sdk.poki.com/new-requirements . Neither suits this game's full build.
- Shader compilation: Firefox has no persistent pipeline cache; the same report says Chrome does. [P] https://bugzilla.mozilla.org/show_bug.cgi?id=2083378 . Warm pipelines with `compileAsync` behind loads and cutscenes.
- Audio needs a user gesture to start.

## 5. Budgets [J, unless tagged]

**Calibration points**
- An unofficial UE 5.8 browser port of the Game Animation Sample, on a 15 W Iris Xe at 1920x1011: 180-370 draws, 400k-650k direct triangles, ~400 MB GPU memory, ~1.2 GB wasm memory. No FPS given for that laptop. [P] https://forums.unrealengine.com/t/running-ue-5-8-natively-in-the-browser-via-webassembly-webgpu-game-animation-sample/2838620
- Cinderwake (three r186, WebGPU): ~130 fps with ~1,100 enemies at 3440x1440, author's hardware unstated. [P] https://discourse.threejs.org/t/cinderwake-a-survivors-style-arpg-in-the-browser-three-js-webgpu-tsl/96133
- Steam, Nov 2026: RTX 5070 3.91%, RTX 3060 3.74%, RTX 4060 Laptop 3.61%. [S] https://www.techpowerup.com/355460/steam-hardware-survey-rtx-5070-retakes-top-spot-as-linux-keeps-climbing

| Budget | Desktop target (RTX 3060 / 4060 Laptop / M-series) | Low (Iris Xe class) |
|---|---|---|
| Frame | 60 fps at 1440p output, ~65% internal scale with TAAU | 30 fps at 1080p output, ~50% scale |
| Draw calls, all passes | 1,500 or fewer | 400 or fewer |
| Visible triangles | 3-5 M | 0.6 M |
| JS main thread | 8 ms or less | 14 ms or less |
| Fully simulated enemies | 12, of which 2-3 attack at once | 8 |
| Mid-detail skinned characters | 80-120 | 30 |
| Instanced crowd | 2,000-5,000 | 500 |
| Shadowed lights | 1 cascaded key + 2-4 local | 1 key |
| Unshadowed clustered lights | 200-400 | 50 |
| GPU memory | 1.5 GB or less | 0.6 GB |
| First playable download | 40 MB or less | same |
| Per circle, streamed | 100-200 MB | 60-100 MB |

These are starting gates. Replace them with measurements from the vertical slice.

**Platform scope:** desktop Chrome, Edge and Safari 26+ first, then Firefox on Windows. Phones are out of scope for v1. The WebGL2 fallback should show an "unsupported" screen or a reduced mode, not promise parity.

## 6. Subsystems

**Physics.** Rapier's controller handles slide, slope limits, autostep, snap-to-ground and moving platforms, but not rotation, and you supply gravity. [P] https://rapier.rs/docs/user_guides/javascript/character_controller/ . That is enough because climbing should be kinematic and data-driven. Rapier also ships a deterministic build. [S] https://docsearch.algolia.com/mcp/docs/repo/dimforge/rapier.js . Jolt's `CharacterVirtual` is richer (stairs, platforms, moving frames). [P] https://jrouwe.github.io/JoltPhysics/index.html . Put physics behind an interface so it can be swapped. No neutral browser benchmark of Rapier, Jolt and Havok was found.

**Animation.**
- No production-ready three.js motion-matching library was found.
- `ai4anim-webgpu` is CC BY-NC, so it is unusable commercially. [S] https://blog.brightcoding.dev/2026/10/26/swerikoai4anim-webgpu-browser-neural-motion-matching-with-webgpu
- Brute force is affordable: 10,000 frames x 24 features at 10 Hz is about 2.4 M operations/s. [S] https://masterallarts.pages.dev/learn/threejs-from-zero/s3-07-motion-matching/
- 100STYLE locomotion mocap: 4 M+ frames, CC BY 4.0. [S, via search summary] https://ianxmason.github.io/100style . Ubisoft's LAFAN1 is CC BY-NC-ND: do not ship it. [P] https://raw.githubusercontent.com/ubisoft/ubisoft-laforge-animation-dataset/master/README.md
- Climbing and paired-combat clips are the real gap. No commercially licensed parkour set was confirmed. Epic's sample animations and Mixamo terms are [U]; check before use.

**Crowds.** Copy AC Unity's tiers: 40 real AIs, 120 high-resolution models, 10,000 NPCs on screen, with pooled swaps. [P] https://www.gdcvault.com/play/1022141/Massive-Crowd-on-Assassin-s . For Hell: near = skinned with AI; mid = instanced skinning with baked animation; far = impostors and flow fields.

**Navigation.** Bake with Recast in the build. Represent jumps, ladders and drops as links. AC1 used a 2.5D navmesh, a waypoint network and "metalinks" for jumps, ladders and beams. [P] https://www.slideshare.net/slideshow/assassins-creed-i/253244281

**Lighting.** Baked probe grid + clustered fire lights + one cascaded key + volumetric fog + GTAO/TAAU. SSGI only on the high preset. Skip VXGI in gameplay until it is profiled.

**Splats.** Use for distant vistas or a cutscene backdrop only: they have no gameplay collision and do not relight with our fires. [J] glTF now has `KHR_gaussian_splatting`. [M] https://raw.githubusercontent.com/KhronosGroup/glTF/main/extensions/README.md

**Assets.** CLI only, reproducible from source: validate -> LOD -> meshopt -> KTX2 -> hash -> manifest. `KHR_meshopt_compression` exists alongside the EXT version. [P] https://raw.githubusercontent.com/zeux/meshoptimizer/master/README.md . Stream by descent zone, keeping at most the previous, current and next zones resident. The Inferno's vertical structure gives natural loading chokepoints.

**Audio.** Web Audio `PannerNode` HRTF for a handful of key sources, equal-power for the rest. Fake occlusion with a raycast and low-pass filter. No official Steam Audio web build was found [U].

**Simulation.** Fixed 60 Hz step, seeded RNG and recorded inputs, with no three.js imports in game logic. That gives headless Node tests and replays.

## 7. Climbing and parkour

Evidence:
- Brink (GDC 2012): offline analysis of level geometry listed all movement options, with no hand-placed hints, plus light runtime ledge detection. [P] https://www.gamedeveloper.com/design/video-building-i-brink-i-s-smart-parkour-traversal-system
- Hand-marking terrain became "dauntingly huge" with free-running. [S] https://www.pcgamer.com/how-to-teach-an-ai-parkour/
- AC Shadows: climbing needs physical handholds. Separate "up" (furthest/highest) and "down" (nearest safe) inputs. High drops first hang the player on the ledge. [P] https://quebec.ubisoft.com/en/?p=16039

**Recommendation: neither purely manual nor purely runtime.** Bake it.
1. Kit pieces carry typed ledge/beam/pole splines in glTF `extras`.
2. A build step also extracts candidate edges from collision geometry, filtered by angle, depth and headroom.
3. It links nodes into a traversal graph (hop, vault, mantle, drop, swing) with reach metrics, and writes JSON.
4. Agents test the graph headlessly: every objective reachable, no dead ends, no link through geometry.
5. At runtime, score graph candidates by input direction, camera and momentum, confirm with 2-3 Rapier casts, then play a root-motion clip warped to hand and foot targets, with IK last.

Feel rules [J unless cited]:
- "Up" and "down" are held intents. Buffer input ~150 ms and allow ~100 ms of coyote time.
- Magnetise to intended targets. Never leap into a lethal void without a second input.
- Climbable surfaces must be obvious and consistent; avoid sudden 180-degree turns; leave camera room; do not repeat a move more than 2-3 times running. [P] https://80.lv/articles/the-principles-of-traversal-gameplay

## 8. Combat and mission structure

- Human visual reaction is ~0.3 s. In Ghost of Tsushima the *first* hit of a string is slow enough to read and follow-ups are fast; one enemy winds up while another strikes. [P] https://blog.playstation.com/?p=332432
- "Lethality contract": cap hits-to-kill. Difficulty raises aggression and timing, not health. Frequent enemy parries frustrated players, so stagger was added. [P] https://blog.playstation.com/?p=344024
- TLOU2: attacks are data: paired animations, start conditions, and timeline events for hit frames, tracking and invincibility. Tells were made longer and clearer. [P] https://www.gamedeveloper.com/design/how-naughty-dog-defined-melee-attacks-and-behaviors-in-i-the-last-of-us-part-ii-i- . This suits JSON and agents well.
- Starting values to tune [J]: opener wind-up 500-700 ms, parry window 180-220 ms, perfect parry 80-100 ms, hitstop 60-100 ms, 2-3 attack tokens, no off-screen openers.
- AC1's own postmortem: players liked parkour and combat, but missions had them sit on benches and pickpocket. AC2 was built on three pillars: fighting, navigation, social stealth. [P] https://news.ubisoft.com/en-us/article/6P2OoMbx17TavKwwHev2eT/looking-back-on-10-years-of-assassins-creed

**Rule for missions:** every objective must use traversal, combat or stealth. No mission that is only walking and listening; put the teaching in cutscenes, encounters and optional talks with shades. [J]

## 9. What has shipped in the browser

- **Messenger** (Abeto, 2025): three.js, three-mesh-bvh, Houdini and Blender. Small stylised planet; praised for polish, not scale. [S] https://80.lv/articles/deliver-mail-on-tiny-colorful-planet-in-this-relaxing-web-game
- **Cinderwake** (Oct 2026): three WebGPU survivors-style ARPG, 1,000+ enemies. [P] link in section 5
- **Highvale** (Oct 2026): WebGPU-only voxel survival, 4 km view distance, multiplayer. [P] https://discourse.threejs.org/t/highvale-a-voxel-survival-game-on-three-js-webgpu-playable-in-the-browser/95701
- **Mycelium Incursion** (2026): three WebGPU arcade shooter, listed as also heading to Steam. [S] https://discourse.threejs.org/t/mycelium-incursion-an-arcade-shooter-inside-a-spinning-space-colony-three-js-webgpu-shipping-on-steam/96256

**I found no shipped browser-native game at AAA third-person action quality.** That is absence in a limited search, not proof.

## 10. Risks

1. **Animation quality and licensing.** Climbing, paired combat and facial clips are the biggest gap to AC. Spike this first.
2. **Traversal feel.** Tests can prove reachability, not fun. Needs human playtests every week.
3. **Experimental rendering.** The meshlet API may change and WebGPU has CPU overhead. Pin versions, wrap the pipeline, keep batching as a fallback.
4. **No GPU in the agent loop.** Performance regressions stay invisible without a GPU test machine.
5. **Memory, downloads and hitching.** Tab kills, long loads and shader stalls. Enforce size gates and pipeline warm-up.

## 11. What "AAA" can honestly mean

AC-level breadth is out of reach: open cities, thousands of bespoke animations and performance capture come from very large teams [J]. A realistic target is **AAA-style craft in a narrow slice**: 60 fps on a mid-range desktop GPU, one excellent character, a small move set that feels superb, stylised painterly lighting inspired by Dore, dense vertical arenas, crowds as spectacle, and strong direction, voice and sound. Closer to a polished 6-8 hour AA or premium indie game than to AC Shadows. Style hides the gaps that photorealism would expose.

**Order of proof:** (1) grey-box climb and parry room, played by humans; (2) one finished circle at budget on a real GPU; (3) only then scale the swarm to all nine.

## 12. Open questions

- Does the r183 CPU overhead persist in r188? Benchmark on a real GPU.
- Meshlet pipeline stability across Safari and Firefox.
- Licences for Mixamo, Epic sample animations and any parkour mocap pack.
- UE 5.9 Web after a few point releases.
