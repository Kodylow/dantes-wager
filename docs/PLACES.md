# Places built from scans

How the `arena` court is made, and how to make the next one. The old way (boxes dressed by code) stays for greybox and for levels that have no place yet.

1. **Collision first.** `src/levels/<id>.ts` holds boxes, as always. The bot proves them. The drawing must agree with them, never the other way round.
2. **Assemble in Blender, by script.** `tools/places/arena.py` imports CC0 scans, builds what no scan offers (dressed blocks, fluted pillars, bowls, chains), and places everything with a seeded random. `pip install bpy` is all it needs. `render` gives a path-traced picture in under a minute: judge the composition there, before anything touches the game.
3. **Bake the light that does not move.** `bake` works out everything light does *after* its first strike, plus the sky. Tiled surfaces (floor, walls, dressed stone) get a light map; dense scans carry it in their vertices, rgb cold and alpha fire. The first strike stays live in the game, so whoever moves throws a shadow.
4. **Pack.** `pack.py` writes WebP: `-c` colour, `-n` normal (xy) with roughness in blue, `-lm` cold light, `-fire` firelight, both stored as square roots. Then `gltf-transform weld` and `gltf-transform meshopt --level high` on the glb.
5. **Draw.** `src/render/arena/place.ts`: one material per scan. Reflections come from one capture at the middle, bent to the room's box and dimmed where the baked light is low. A thinned double named `shade` casts all shadows.

What made the difference, most first: baked bounce light; wet stone that mirrors the fire; scanned relief on every surface; one warm and one cold light and nothing between; the engraving turned off.

Every source has its line in `public/assets/CREDITS.json`.

## Hooks for effects
- `stage.fires`: push `{ p, colour, power, radius }`; the nearest four light the world.
- `post.warp`: a half-float texture of screen offsets, for heat and shock.
- `post.depth`: the scene's depth node.
