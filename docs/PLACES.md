# Places built from scans

How the `arena` court is made, and how to make the next one. The old way (boxes dressed by code) stays for greybox and for levels that have no place yet.

1. **Collision first.** `src/levels/<id>.ts` holds boxes, as always. The bot proves them. The drawing must agree with them, never the other way round.
2. **Assemble in Blender, by script.** `tools/places/arena.py` imports CC0 scans, builds what no scan offers (dressed blocks, fluted pillars, bowls, chains), and places everything with a seeded random. `pip install bpy` is all it needs. `render` gives a path-traced picture in under a minute: judge the composition there, before anything touches the game.
3. **Bake the light that does not move.** `bake` works out everything light does *after* its first strike, plus the sky. Tiled surfaces (floor, walls, dressed stone) get a light map; dense scans carry it in their vertices, rgb cold and alpha fire. The first strike stays live in the game, so whoever moves throws a shadow.
4. **Pack.** `pack.py` writes WebP: `-c` colour, `-n` normal (xy) with roughness in blue, `-lm` cold light, `-fire` firelight, both stored as square roots. Then `gltf-transform weld` and `gltf-transform meshopt --level high` on the glb.
5. **Draw.** `src/render/arena/place.ts`: one material per scan. Reflections come from one capture at the middle, bent to the room's box and dimmed where the baked light is low. A thinned double named `shade` casts all shadows.

What made the difference, most first: baked bounce light; wet stone that mirrors the fire; scanned relief on every surface; one warm and one cold light and nothing between; the engraving turned off.

Every source has its line in `public/assets/CREDITS.json`.

## Scanned skins for every level
Nine scans in `public/assets/skins` (rock, masonry, earth, sand, bark, marble, iron, wood, cloth), 6.3 MB in all, load once behind the loading screen. `skin()` in `materials.ts` already uses them. A material of your own takes one line from `src/render/skins/scans.ts`:

`overlay(material, 'masonry', { size, deep, strong, travels })`

It keeps your colours and lays the scan's light and dark, relief and roughness over them. `size` is metres a tile, `deep` how much of the colour, `strong` how much relief, `travels: true` for a mesh that moves or is instanced (it reads object space). `tools/places/skins.py` makes the files.

## Wear: rubbed edges, dirt in the hollows, fine scratches
`src/render/skins/wear.ts`. Everything that uses `skin()` or `overlay()` has it already; `worn` and `dirt` (0 to 1) in `overlay`'s options turn it down.
- **Where it comes from.** `tools/places/wear.py <folder>` reads each scan's relief and writes into the fourth channel of its colour what stands proud and what lies low (128 low, 191 level, 255 proud). It costs no further read. Run it last, on freshly packed pictures.
- **In a material of your own:** `worn(base, rough, metal, { mark, slow, metal, shape })` returns colour, roughness, metal and `open`. `mark` is that fourth channel, `slow` any noise that changes over metres. Multiply baked light and reflections by `open`. Do this before water, ash or snow, which lie over rubbed stone as over any other.
- **On the shape itself:** one vertex attribute, `wear`, four normalised bytes: x a sharp edge, y a deep hollow, z how much open air it sees, the last free. Bake it in Blender, or call `bakeWear(geometry)` once at load for things built in code (it needs a bevel to find an edge). Then `shaped: true` in `overlay`, or `shape: baked()` in `worn`.
- **`scratches(uv in metres)`** gives a slope and a change of roughness that fade out eight metres away. One read. Iron takes it best; keep it faint on stone.
- **Every mark needs a cause.** `marked(base, rough, { fires, irons, ground, runs })`, after `worn`, on upright stone: soot climbs from each fire, rust runs down from each iron, damp rises from the ground and leaves a pale line of salt. Name the real places of the level's own fires and chains. Floors are worn where feet go and burnt under fires: the court draws both into a spare channel of its slow noises (`gather` in `arena/place.ts`) and lets them steer `rubbed` and the ash.
- **Sixteen pictures and no more.** WebGPU promises a material sixteen textures, shadows and surroundings included. One more and the whole place goes missing on a real card, while photographs, which are drawn in WebGL, look right. `node tools/gpu/reads.mjs <level>` counts them and needs no card.

Contact shadows, motion blur and the soft distance are in the shared picture (`post/ao.ts`, `post/lens.ts`) and need nothing from a level. `?without=wear,contact,blur,depth` leaves parts out; `node tools/worth.mjs` photographs and times them, and so does the label `worth` on a pull request.

## Ground and mist
- `src/render/ground/` heaps dirt against every wall that stands on a floor and strews stones, from the collision alone, so a level gets it without asking. Colours and amounts for each circle are the `KINDS` table in its `index.ts`. Decks, plates and flesh stay bare; so does whatever moves.
- `src/render/post/mist.ts` lays mist on the floor the traveller stands on. It follows the level's `fogDensity`.

## A whole level (`avarice`), and what it taught
`tools/places/avarice.py` builds 300 m of level from the level's own boxes: `node tools/places/avarice-level.ts > level.json`, then `render`, then `bake`. The full bake takes three minutes on four processor cores, so bake often.
- **Do not place scans by hand; dress the boxes.** Every still box gets a chipped shell, set stones, holds and copings by its `skin`, inside 8 cm of the box. UVs are in metres, so one tiled scan fits any size. Then mark those boxes `hidden`, and the shared renderer stops drawing them.
- **Bake into vertices, four numbers each:** cold light after its first strike, where the first strike lands, how blue the cold is, and all firelight. No light maps, no second UV set. 7 MB for 490k triangles, packed.
- **The sun's shadow reaches 36 m.** Past 26 to 33 m the material fades from the live shadow to the baked one with `receivedShadowNode`. Without it everything far away stands in full sun.
- **Hand the material its lights** (`lightsNode`): the sun, and the lamps that hang from the scene itself. Lamps carried by props are already in the bake; counted twice they turn everything orange.
- **Break the tile three ways:** the same scan nine times larger as a slow tint, a shifted copy in patches, and streaks where water ran down, darker and more polished. This costs three more samples and is worth more than another scan.
- **Check which way faces point.** A box built inside out looks right in Blender and bakes black.
- **Cut what surrounds the player into four**, by index and with its own bounds, or a ring-shaped mesh is always drawn whole.
- **Small things in patches of 26 m** (`scatter` in `props/avarice/geo.ts`): coins vanish beyond 46 m, chests cast shadows only within 32 m. 17,000 coins cost nothing where nobody stands.
- **Moving solids** keep their shared shape but can take your stone: find the meshes named `solids:<skin>` once the scene stands and give them a three-sided material (`scanned`).
- **A creature can be modelled in code:** `tools/places/avarice_plutus.py` blends rounded shapes into one skin, adds folds, hair, teeth and claws, and bakes how open each fold is. 25 seconds a try.

## Hooks for effects
- `stage.fires`: push `{ p, colour, power, radius }`; the nearest four light the world (two in the arena, which has four of its own).
- `post.warp`: a half-float texture of screen offsets, for heat and shock.
- `post.depth`: the scene's depth node.

## Pieces sculpted from a picture (the Dark Wood)
Roots, trunks, stumps, boulders, and next columns, carts and buttresses: a picture drawn by Z-Image, turned to a shape by TRELLIS.2 on a rented card, then made fit for the game here.
1. **Shape.** `tools/places/figure.py` takes the raw `.npz`, fills it as a solid (what comes back is a hollow shell with a second skin inside, and will not thin until that is gone), thins it to a near and a far shape, and bakes colour, shadow, relief and roughness into two pictures. Then `gltf-transform meshopt`.
2. **Place.** `figure('name', 1)` in `props/wood/kit.ts` gives its matter; `Beds.plant` draws near and far by distance, all copies in one call. What a player stands on or climbs keeps its box: measure the figure and set its top to the box's top.
3. **Far off, use pictures.** `tools/places/cards.py` packs cut-out trees into one sheet; a turned card is two triangles.
4. **Light from every side.** `around(normal)` reads the place's own capture, so the side away from the sun has a shape too.
5. **White glare** has three causes: normals of no length (`plain`), mirror shine at a low angle on rough matter (`dull`), and the sun's own spot in water, which clouds would hide.
6. **Mountains** are real ones: `tools/places/mountain.py` takes survey heights, shapes them into one hill and works out its sun, shadow and open sky once.
7. **Light thrown from thing to thing** is worked out ahead: `node tools/places/bounce.mjs` opens the level, reads its real shapes, traces rays from a lattice of points (`props/wood/lattice.ts`) and writes `bounce-<place>.bin`, in about ten seconds. Run it again whenever a large thing in the first clearing moves, or the sun does.

## Solved blood, dust and mist
Kody asked for the elements to be done with compute. What a processor or a browser cannot work out in a sixtieth of a second is worked out once on a rented card and played back.
- **Blood** `tools/solve/blood.py CUT OUT.npz`: particles with surface tension. `raw.py` and `pack.mjs` turn the frames into `public/assets/solved/blood.bin`; `src/render/fight/solved.ts` shows them, one draw a splash. Particles must be let in on an exact lattice, and what follows must never be faster than what went before, or the stream bursts into dots. Viscosity 2 to 6 gives skins that tear into strings.
- **Dust, breath, spray** `tools/solve/puff.py KIND OUT`: smoke on a grid, photographed under six lamps; `sheet.py` puts four on two sheets; `src/render/fight/air.ts` lights them by the place's own lamp.
- **Mist on the ground** is live: `src/render/elements/stir.ts`, a sheet of air 96 cells square that all who move push about, read by `src/render/post/mist.ts`. A place has it while `STIR.follow` is called; so far that is the Dark Wood.
- Only Dante breathes in the cold: "He by the action of his throat seems living" (Inferno 23.88).
- To look: `node tools/spill.mjs light1,heavy,land --spot 7,-3 --eye play|side|near --at 3,8,60`.
