# Forms: the set-dressing library
`import * as F from '../forms.ts'` from `src/render/props/<id>.ts`. Everything is seeded by the `rand` your prop receives. Metres, Y up, fronts face -Z. Numbers after `=` are defaults.

```ts
const props: PropSet = {
  'gate.portal': rand => {
    const g = new Group(), put = (o: Object3D, x: number, y: number, z: number, yaw = 0) => { o.position.set(x, y, z); o.rotation.y = yaw; g.add(o); };
    put(F.gate(rand, { w: 7, h: 13 }), 0, 0, 0);
    for (const s of [-1, 1]) { put(F.statue(rand, { h: 9, pose: 'sword' }), s * 9, 0, -8, s * -0.5); put(F.brazier(rand, { light: 60 }), s * 3.4, 0, -8); }
    return F.bake(g); // merges everything still, one draw call per material
  },
};
```

## Rules that keep it fast and good
- **Bake or repeat.** Building a scene of many forms: put them in a Group and return `F.bake(g)`. The same thing more than about four times: `F.repeat(form, matrices)`. Loose forms cost 1 to 5 draw calls each. `bake` consumes its input.
- `bake` merges everything into one bounding volume, so it is always drawn. Bake clusters of 30 m or so, not whole levels.
- **Lights cost every pixel.** `light` is off by default. Use three or four per view; let `flame` and `ember` do the rest.
- **Use the size options, not `scale`.** Surface grain is in local metres; a statue made with `h: 20` keeps stone-sized grain, one scaled by 8 does not.
- Forms are visual only. Anything the player touches needs a `Solid` in the level, and the form should not stick out past it.
- One accent colour per circle. `hangingCloth`, `banner`, `tinted` and `lit` take a colour; keep the rest stone, iron and bark.
- `citySilhouette` has no domes or minarets (Inferno 8.70); do not add any. Banners are blank (Canto 3).
- Souls have no faces. Keep `crowd` at least 10 m from the camera and `soul` out of close-ups.

## Stone and ice
| Signature | Origin, cost |
|---|---|
| `rock(rand, { size = [1, .8, 1], detail = 11, cuts = 13, rough = .5, skin = 'rock' }): Mesh` | bedded in ground; 2.9k tris = 20 (detail+1)². `size` is half extents |
| `rockGeo(rand, RockOpt)` | centred geometry |
| `boulder(rand, { r = 1.5, detail = 14, skin })` / `boulderGeo` | centred, true radius, so it can roll; 4.5k |
| `rubble(rand, { r = 2, count = 22, size = .35, dressed = false, skin })` | disc on the ground; `dressed` mixes in cut blocks; 8k |
| `rubbleGeo(rand, r, size, count)` | gravel, coals |
| `spire(rand, { h = 30, r = h*.16, taper = .85, lean, res = [72, 60], count = 4, skin })` | cluster of pinnacles, base; 20k |
| `spireGeo(rand, SpireOpt)` | one pinnacle; 8.6k at default `res`, use `[30, 20]` far away |
| `cliff(rand, { w = 60, h = 40, depth = h*.22, jag = .5, res = [150, 70], skin })` | wall facing -Z, base centre, open behind; 21k |
| `stalactite(rand, { len = 3, r = len*.13, count = 6, skin })` / `stalagmite` | hangs from / stands on the origin; 4k |
| `dripGeo(rand, len = 3, r)` | one drip |
| `iceShard(rand, { h = 3, count = 9, splay = .5, skin = 'ice' })` | burst from the ground; 4k |
| `crystalGeo(rand, h = 2, r = h*.14)` | one crystal |

## Architecture
| Signature | Origin, cost |
|---|---|
| `column(rand, { h = 9, r = h*.065, style = 'fluted' \| 'round' \| 'cluster', wear = .5, broken?, fallen = true, skin = 'marble' })` | base; 7k. `broken` is the fraction of shaft left; `fallen` strews drums |
| `brokenColumn(rand, ColumnOpt)`, `columnGeo(rand, ColumnOpt)` | the same, snapped at random / as geometry |
| `arch(rand, { span = 5, h = 5, depth = 1.2, thick = span*.16, kind = 'pointed' \| 'round', piers = 'blocks' \| 'columns' \| 'none', ruin = 0, skin = 'masonry' })` | floor, midway between piers; you walk through along Z; `h` is the springing; 17k |
| `archCurve(span, kind = 'pointed', n = 24, sharp = 1.15): [x, y][]` | the curve, springing at y = 0 |
| `vault(rand, { w = 8, d = 8, h = 9, ruin = 0, piers = true, skin })` | bay centre; repeat at `w`, `d`; crown is about `h + .85 w`; 41k, so instance or drop piers |
| `gothicWindow(rand, { w = 3, h = 8, lights = 2 (1, 2, 4), glow = false, wall = 0, ruin = 0, skin }): Group` | sill centre; `wall` adds that margin of wall; 6k |
| `ruinWall(rand, { w = 6, h = 4, d = .8, stone = .55, ruin = .5, skin })` | base centre, along X; 12k |
| `gate(rand, { w = 7, h = 13, open = .25, towers = true, spikes = true }): Group` | threshold centre; 61k, 5 calls. `userData.open(k)` swings the leaves 0..1; `userData.leaves` |
| `tomb(rand, { l = 2.6, w = 1.25, h = 1.05, open = .3, fire = false, effigy?, skin }): Group` | ground centre, long axis Z; 12k. `userData.open(k)` slides the lid 0..1; `userData.lid`; `userData.mouth` is where fire starts |

## Figures and bones
| Signature | Origin, cost |
|---|---|
| `statue(rand, { h = 2.8, pose = 'mourn' \| 'pray' \| 'sword' \| 'point', plinth = h*.22, detail = 1, broken?, skin = 'statuary' })` | hooded, empty-faced, faces -Z; 18k, `detail: 2` 72k. `broken: .7` loses the head and shoulders |
| `hoodedGeo(rand, pose = 'mourn', cell = .034, broken = 9)` | 2.2 m figure as geometry |
| `effigyGeo(rand, l = 2)` | recumbent figure for `tomb({ effigy })` |
| `soul(rand, { pose = 'stand' \| 'reach' \| 'cower' \| 'bowed' \| 'arch' \| 'kneel', h = 1.8, skin = 'rock' })` / `soulGeo(rand, pose, cell = .021)` | gaunt body; 7k |
| `frozenFigure(rand, { pose, sunk = .35, inverted = false, h = 1.8, shards = true }): Group` | ice surface at y = 0; `sunk: 1` leaves the head; 15k |
| `bones(rand, { r = 1, h = r*.35, count = 56, skulls = 6, ribs = 2, skin = 'bone' })` | heap, ground centre; 35k |
| `skull(rand, { s = 1, detail = 1, skin })`, `skullGeo(rand, cell = .0125, jaw = true)`, `boneGeo(rand, l = .42)` along X, `ribcageGeo(rand)` | life size; `s: 40` makes a landmark |

## Wood and rope
| Signature | Origin, cost |
|---|---|
| `deadTree(rand, { h = 8, r = h*.055, twist = .6, depth = 4, wind?: [direction, strength 0..1], thorns, roots = true, skin = 'bark' })` | base; 25k, `depth: 3` 17k, `depth: 2` 12k. For a wood, build three or four and `repeat` them |
| `thornTree(rand, TreeOpt)` | same options, low and thorned; 19k |
| `treeGeo(rand, TreeOpt)` | geometry |
| `root(rand, { spread = 3, r = .18, count = 7, drop = 0, skin })` / `rootGeo` | crawls over the ground, or hangs about `drop` metres; 5k |
| `ropeBridge(rand, { len = 14, w = 1.5, sag = len*.05, rise = 0, gaps = .12, wind = .05 }): Group` | deck starts at the origin, runs to -Z; 12k |
| `plankGeo(rand, l, w, t, wear = .5)` | from the origin along -Z |
| `boat(rand, { l = 7.5, w = 1.9, h = .85, oar = true, lantern = true, bob = false, ruin = 0 }): Group` | keel; bow at -Z; 8k. Set it about .3 m into water |
| `shipRibs(rand, { l = 22, w = 7, h = 6, ribs = 13, skin = 'wood' })` | keel, bow at -Z; 7k |
| `wheel(rand, { r = 1.4, spokes = 10, width = r*.16, spikes, broken, spin = 0 }): Group` | hub, in the XY plane; `spin` rad/s; 2.5k |

## Iron, fire, cloth
| Signature | Origin, cost |
|---|---|
| `chain(rand, { len = 4, link = .22, to?: [x, y, z], sag, hook = false })` / `chainGeo(rand, points, { link, sag = 0, sides = 6 })` | hangs from the origin, or spans to `to`; 170 tris a link |
| `stake(rand, { h = 2.4, r, head = 'spear' \| 'spike' \| 'barb', count = 1, spread = 1.2, lean })` / `stakeGeo` | ground; under 300 each |
| `bell(rand, { h = 1.8, swing = .12, crack = false, frame = false }): Group` | yoke pin; the frame's feet are `2.2 h` below; swings by itself |
| `torch(rand, { mount = 'wall' \| 'stand' \| 'hand', h = 1.9, light? }): Group` | wall plane at z = 0 leaning to -Z, floor, or grip; under 1k |
| `brazier(rand, { r = .55, h = 1.1, hung = false, light? }): Group` | floor, or the hook |
| `fire(rand, { w = 1.2, h = 2, light? }): Group` | ground |
| `flameGeo(rand, { w = .5, h = 1, at = [0, 0, 0], cards = 3 })` | add to material `'flame'`; keep it upright |
| `firelight(rand, power = 30, reach = 14, color = 0xff7a30): PointLight` | flickers by itself |
| `hangingCloth(rand, { w = 2, h = 3.5, color = 0x5a4a3c, fold = .12, rag = .5, sag, hooks = 4, wind = .09 })` / `clothGeo(…, { res, taper })` | middle of the top edge, along X; 3k |
| `banner(rand, { h = 6, w = h*.22, drop = h*.55, color = 0x5e1512, streams = false, rag, wind }): Group` | pole foot; `streams` flies it towards +X; 3k |

## Distance
| Signature | Notes |
|---|---|
| `citySilhouette(rand, { w = 260, h = 70, towers = 34, arc = 0, lights = .5, crag = h*.22 }): Group` | faces -Z; tallest spire is about 1.4 `h`; `arc` in radians curves it round you; 2 calls, 23k. Fog can swallow it: check from the route |
| `crowd(rand, { count = 300, w = 30, d = 16, act = 'wail' \| 'march' \| 'ring' \| 'huddle' \| 'writhe', speed = 1.1, color, h = 1.75, ground?: (x, z) => y, place?: (i, rand) => [x, y, z, yaw], lane = 0 }): Mesh` | one call, 420 tris a soul, animated on the GPU. `march` walks to -Z and wraps over `d` (`ground` should only vary with x); `ring` circles the origin inside `w / 2`; `lane` keeps a path or centre clear. Casts no shadow |

## Making your own
All geometry here shares one layout: non-indexed `position`, `normal` and `form` = (cavity shade, sway in metres, tone 0..1). Library materials read `form`, so **never put a library material on a bare three geometry: pass it through `convert` first.**

```ts
type P3 = [number, number, number]; type Rand = () => number
range(rand, a, b)  mix(a, b, t)  clamp01(x)  smooth(a, b, x)
noise(x, y, z)  fbm(x, y, z, oct = 4)  ridged(x, y, z, oct = 4)            // ridged: 0..1, sharp crests
block(rand, w, h, d, wear = .4, seg = 3)   slab(w, h, d, tone = .5)         // chipped block, plain box; both centred
tube(points, radius | t => radius, sides = 8, { shape(angle, t), crease, tone, caps, flat })
curve(points, n)                                                            // smooth a path for tube
lathe([[radius, y], …], sides = 24, { shape(angle, y), crease, tone })
sheet(nu, nv, (u, v) => P3, { loop, cap0, cap1 }): Soup                     // u along +X, v up: faces -Z
finish(soup, crease = .6, tone = .5, cavity = 1)                            // Soup to geometry, bakes cavity shade
convert(geometry, crease, tone)   weld(geometry): Soup
carve(sdf, lo, hi, cell, { crease, slack = 1.6, tone })                     // mesh a distance field; for anything organic
cap(a, b, ra, rb): Sdf   ball(centre, radii): Sdf   smin(a, b, k)   smax(a, b, k)
place(geo, x, y, z, yaw, pitch, roll, scale | P3)   matrix(…same…): Matrix4  // place edits in place and returns it
bend(geo, (x, y, z) => P3)   shade(geo, (x, y, z) => k)   sway(geo, (x, y, z) => metres)   tone(geo, t)
merge(geometries)   variant(key, n, rand, make)                             // variant: shared pool, clone() before place()
new Build().add(material | name, ...geos).child(...objects).done(): Group   meshOf(geo, material | name): Mesh
bake(group): Group   repeat(form, matrices, tint?: i => brightness): Group
tick(object, (time, dt) => void)   sphere(x, y, z, r)
```

Materials, all shared: `mat(name)`, `tinted(name, colour)` (0x808080 is neutral), `cloth(colour)` (two-sided, windy), `lit(colour, power = 2)` (self-lit).
Names: `rock masonry ice iron earth marble bark flesh sand` (the level skins), `statuary` (marble without cracks across the drapery), `wood pale-wood bone rope snow frosted gilt void silhouette flame ember window`. `sway` moves cloth, rope, wood, pale-wood and iron only.
Moving parts: give the node `userData.tick`, or `userData.live = true` if you drive it yourself, and `bake` leaves it alone.

## Light, ink and sky: what your level gets for free
- **The picture is metered.** Every frame is brought part of the way towards one printing depth (`METER` in `post.ts`), so a very dark or very bright mood comes back towards the middle. Do not raise `mood.sun` to rescue a dark level; look at it first. `?post=off` shows the raw render.
- **Ink follows local tone.** One set of lines carries every shade, and a second crosses it only where the shade is deep compared with what is around it. Flat, evenly lit surfaces therefore look empty: give the eye a shadow, a crack or a broken edge.
- **The key light comes through broken smoke** (`stage/gobo.ts`), in pools about 20 m across, and stands in the air as shafts where solids cut it. Anything with `castShadow` near the player shapes the shafts: arches, trunks and gratings are worth placing between `keyDir` and the route. Shafts reach 58 m, and are thicker with more `fogDensity`.
- **The pit wall is everywhere** except the Dark Wood, which has hills and a dawn. Files of tiny souls walk its terraces, except in Cocytus and Dis. If you build your own cliffs, leave a gap so it shows: it gives the level its size.
- **Scenes** may set `post.figures` (feet and radius, six at most) to keep world-fixed ink off bodies, and `post.focus = { dist, amount }` for depth of field. Set both back to null afterwards.
