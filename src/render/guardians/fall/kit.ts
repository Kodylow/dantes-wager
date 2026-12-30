/** What the whole fall with Geryon is drawn with: one air for all of it, his painted hide as a cloth without an end, and the small tools of the others. Metres, in the frame that falls with Dante (sim/guardians/fall/plan.ts). */
import { BufferAttribute, BufferGeometry, Mesh, MeshStandardNodeMaterial, NoColorSpace, RepeatWrapping, SRGBColorSpace, TextureLoader, Vector3, type Material, type Texture } from 'three/webgpu';
import { cl, dice, fog, mixn, ramp, relief, sides, sm, spin, tri, tsl, V, type N } from '../emperor/body-kit.ts';
export { cl, dice, fog, mixn, ramp, relief, sides, sm, spin, tri, tsl, V, type N };
const { abs, cameraPosition, clamp, dot, exp, float, length, max, mix, normalize, output, positionWorld, smoothstep, texture, uniform, vec2, vec3, vec4 } = tsl;

/** Told to everything each frame. */
export const U = { time: uniform(0), /** Metres fallen, turned back to nought every `TURNS` metres. */ depth: uniform(0), /** 0 rock, 1 it is he. */ wake: uniform(0), /** 0 to 1: how near the fires are. */ heat: uniform(0), fast: uniform(0) };
/** After so many metres the shaft is the same again. */ export const TURN = 40, TURNS = 240, ROUND = 7;
/** Metres that the river has run. */ export const uniformRun = uniform(0) as N;
const pics = new Map<string, Texture>();
export const pic = (path: string, colour = false): Texture => { let t = pics.get(path); if (!t) { t = new TextureLoader().load(`assets/${path}.webp`); t.colorSpace = colour ? SRGBColorSpace : NoColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 8; pics.set(path, t); } return t; };
/** His back, unrolled: colour; and slope with height in blue. */
export const hideC = () => pic('body/geryon/hide-c', true), hideN = () => pic('body/geryon/hide-n');
/** The third body's: whole shields of bronze, and cords as thick as a man (tools/assets/geryon-coil.py). */
export const coilC = () => pic('body/geryon/coil-c', true), coilN = () => pic('body/geryon/coil-n');
/** The great hide, 98.3 metres along him by 41.5 round him to one tile: grey scales, with what is left of the paint (tools/assets/geryon-great.py). */
export const greatC = () => pic('body/geryon/great-c', true), greatN = () => pic('body/geryon/great-n'), LONG = 98.3;
/** Metres it rises to the metre, along and round. */ export const greatSlope = (t: N): N => t.rg.sub(0.5).mul(vec2(4, -4));
/** The third body has a light of its own, for no lamp is so large: the fires under it, which reach only what is near them, and a little cold day from above that dies going down. Between the two it is dark, and so one sees how deep it is. `c`: its colour, `k`: how it is turned. */
export const deepLit = (c: N, k: N): N => { const y = positionWorld.y, fire = exp(y.add(165).div(-42)).min(1.5).mul(U.heat), day = exp(y.sub(14).div(40)).min(1.3), low = k.y.negate().mul(0.6).add(0.4).max(0); return c.mul(vec3(1, 0.36, 0.11).mul(low.pow(1.5)).mul(fire).mul(2.6).add(vec3(0.55, 0.66, 0.86).mul(dot(k, vec3(-0.2, 0.93, 0.3)).mul(0.62).add(0.38).max(0).pow(1.6)).mul(day).mul(1.15)).add(vec3(0.5, 0.42, 0.4).mul(k.y.mul(0.3).add(0.7)).mul(0.05))); };
/** How it rises along the tile's own two ways at a place, by how many metres one square of it is laid over and how high its shields stand. */
export const slope = (t: N, wide: number, high: number): N => t.rg.sub(0.5).mul(vec2(-1, 1)).mul(high * 1024 / 9 / wide);

/** A small lean of the surface, from the thing's own frame to the lens's. (`transformNormalToView` makes whatever it is given one long, and of nothing it makes black.) */
export const lean = (d: N): N => tsl.cameraViewMatrix.mul(vec4(tsl.modelWorldMatrix.mul(vec4(d, 0)).xyz, 0)).xyz;

/** Rope: three strands laid round one another, each of hairs, tarred in patches and worn pale in others. `lay`: how far round the lay, three turns to a strand's. `along`: a place that is nowhere else, for the dirt. */
export const hemp = (lay: N, along: N): { c: N; deep: N } => { const f = tsl.fract(lay.div(Math.PI * 2)), crown = f.mul(f.oneMinus()).mul(4), hair = fog(vec2(lay.mul(0.9).add(along.mul(0.3)), along.mul(0.35))).g, wear = fog(vec2(along.mul(0.09), 0.31)).r, tar = ramp(0.42, 0.62, fog(vec2(along.mul(0.047), lay.mul(0.003).add(0.67))).g); return { c: mix(mix(vec3(0.11, 0.075, 0.043), vec3(0.3, 0.225, 0.135), hair.mul(0.8).add(wear.mul(0.35))), vec3(0.022, 0.015, 0.012), tar.mul(0.82)).mul(crown.mul(0.85).add(0.15)), deep: crown }; };

/** The air: night above, and below the breath of the ten ditches. */
export const airAt = (d: N): N => { const down = ramp(0.35, -0.98, d.y), up = smoothstep(0.1, 1, d.y); return mix(mix(vec3(0.026, 0.03, 0.045), vec3(0.03, 0.045, 0.085), up), mix(vec3(0.085, 0.032, 0.02), vec3(0.62, 0.17, 0.035), U.heat), down.pow(mix(float(2.4), float(1.5), U.heat))); };
export const THICK = uniform(0.0066);
export const inAir = (c: N, keep = 1): N => { const v = positionWorld.sub(cameraPosition), l = length(v), k = exp(l.mul(THICK).mul(keep).pow(2).negate()); return mix(airAt(v.div(l)), c, k); };
export const calm = <M extends MeshStandardNodeMaterial>(m: M, keep = 1): M => { m.fog = false; m.outputNode = vec4(inAir(output.rgb.clamp(0, 4), keep), output.a); return m; };
export const mesh = (g: BufferGeometry, m: Material, name: string, shadow = false, take = false) => { const o = new Mesh(g, m); o.name = `fall-${name}`; o.castShadow = shadow; o.receiveShadow = take; o.frustumCulled = false; return o; };
/** The fires under them light whatever looks down, and the cold day above whatever looks up: painted on, for these are too large for lamps. */
export const lit = (n: N): N => vec3(1, 0.34, 0.09).mul(n.y.negate().mul(0.55).add(0.45).max(0).pow(2)).mul(U.heat.mul(1.5).add(0.22)).add(vec3(0.4, 0.55, 0.85).mul(n.y.mul(0.5).add(0.5).max(0).pow(2)).mul(0.16));
/** An edge of light round what stands against the dark. */
export const rim = (n: N, k = 3): N => dot(normalize(n), normalize(cameraPosition.sub(positionWorld))).abs().oneMinus().pow(k);
export const grid = (nx: number, ny: number, at: (u: number, v: number) => [number, number, number], shut = false): BufferGeometry => {
  const p = new Float32Array((nx + 1) * (ny + 1) * 3), q = new Float32Array((nx + 1) * (ny + 1) * 2), I = new Uint32Array(nx * ny * 6); let k = 0, n = 0; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const a = at(i / nx, j / ny); p.set(a, k * 3); q[k * 2] = i / nx; q[k * 2 + 1] = j / ny; k++; }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; I.set([a, c, b, b, c, d], n); n += 6; } const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(p, 3)); g.setAttribute('uv', new BufferAttribute(q, 2)); g.setAttribute('normal', new BufferAttribute(new Float32Array(p.length), 3)); g.setIndex(new BufferAttribute(I, 1)); void shut; return g;
};
export { abs, clamp, dot, float, max, mix, vec2, vec3, texture, Vector3 };
