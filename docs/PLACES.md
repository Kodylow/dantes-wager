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
