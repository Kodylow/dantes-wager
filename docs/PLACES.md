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

## Hooks for effects
- `stage.fires`: push `{ p, colour, power, radius }`; the nearest four light the world (two in the arena, which has four of its own).
- `post.warp`: a half-float texture of screen offsets, for heat and shock.
- `post.depth`: the scene's depth node.
