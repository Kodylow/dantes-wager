import { DoubleSide, MeshStandardNodeMaterial, Vector4, type Matrix4, type Texture } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { readScan } from '../../skins/scans.ts';
import { STAGED } from '../../camera.ts';
import { mx_noise_float } from '../../noise.ts';
import { gap } from './place-stuff.ts';
// TSL's published types do not follow long chains; see post/nodes.ts.
type N = any; const { abs, attribute, clamp, cos, cross, dot, exp, faceDirection, float, Fn, fract, max, min, mix, normalGeometry, positionGeometry, pow, sin, smoothstep, step, texture, transformNormalToView, uniform, uniformArray, varying, vec2, vec3, vec4 } = TSL as unknown as Record<keyof typeof TSL, N>;

/** What the shaders are told each frame. */
export interface Told {
  time: { value: number }; /** 0 to 1 while he falls apart, and how fiercely the kiln burns out of him meanwhile. */ ruin: { value: number }; burst: { value: number }; /** Seconds since he began to fall. */ fall: { value: number };
  /** For each wound (1 to 9; 0 is unused): how far open, seconds since, heat. */ open: Vector4[];
  /** How far the strap is parted. */ cut: { value: number }; /** The fist of babel, 0 loose to 1 whole. */ fist: { value: number }; /** The horn's fire, 0 to 1. */ blast: { value: number }; /** Seconds since his crown broke, or 0. */ broken: { value: number }; mouth: { value: number };
  /** The fist that props the wall: seconds since each of its six bites went, and since it burst; whether it is in the wall; how it shudders; where the ramp is under it, or far below when it is not. */ bite: Vector4[]; wall: { value: number }; shake: { value: number }; ground: { value: number };
  /** The torn strips: places and outward sides of their links, 12 to a strip; how many links are loose is in the fourth number of the first. */ link: Vector4[]; side: Vector4[];
}
export const LINKS = 12;
export const told = (): Told => ({ time: uniform(0), ruin: uniform(0), burst: uniform(0), fall: uniform(0), open: Array.from({ length: 10 }, () => new Vector4()), cut: uniform(0), fist: uniform(0), blast: uniform(0), broken: uniform(0), mouth: uniform(0), bite: Array.from({ length: 7 }, () => new Vector4()), wall: uniform(0), shake: uniform(0), ground: uniform(-999), link: Array.from({ length: LINKS * 2 }, () => new Vector4()), side: Array.from({ length: LINKS * 2 }, () => new Vector4()) } as unknown as Told);

const HOT = vec3(1, 0.235, 0.035), WHITE = vec3(1, 0.62, 0.22);
/** Fire by heat, 0 to 1 and over: dull red, orange, near white. */
const fire = (h: N): N => mix(vec3(0.55, 0.035, 0.004), HOT, smoothstep(0.1, 0.55, h)).mul(1).add(WHITE.mul(smoothstep(0.55, 1.15, h)).mul(1.6)).mul(h.mul(h).mul(4.2));
/** A turn by `a` about the unit axis `k`. */
const turn = (v: N, k: N, a: N): N => { const c = cos(a), s = sin(a); return v.mul(c).add(cross(k, v).mul(s)).add(k.mul(dot(k, v).mul(float(1).sub(c)))); };
const axisOf = (r: N): N => vec3(sin(r.mul(91.7)), cos(r.mul(57.3)), sin(r.mul(33.1).add(1))).normalize();
/** When a piece of him goes in the ruin, 0 first to 1 last, over 1 never. Hands first, then in to the shoulders; the breast and head stay. */
const goes = (c: N, r: N): N => { const arm = smoothstep(9.5, 14, abs(c.x)); return mix(float(0.42).add(r.mul(0.7)).add(smoothstep(6, 13, c.y).mul(0.47)).add(smoothstep(19, 22, c.y)).add(step(14, c.y).mul(step(5.6, c.z))), float(1.02).sub(abs(c.x).sub(9).div(38)).mul(0.62).add(r.mul(0.12)), arm); };

/** Seconds a piece has been gone, or below 0. What has not gone by the end stays. */
const since = (u: N, c: N, r: N): N => { const g = goes(c, r); return mix(float(-1), u.fall.sub(g.mul(4.6)), step(g, 1.02).mul(step(0.001, u.fall))); };

export type Part = 'skin' | 'hand' | 'plates' | 'brick' | 'bricks' | 'fist' | 'crown' | 'horn' | 'strap' | 'shade';
/** One material for one share of him. `bones` are the frame matrices of rest-to-posed (body-rig.ts), shared by all that hangs on the same skeleton. */
export function dress(part: Part, bones: Matrix4[], T: Told, marks: Texture, relief: Texture): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial({ side: DoubleSide }), B = uniformArray(bones, 'mat4') as N, open = uniformArray(T.open, 'vec4') as N, link = uniformArray(T.link, 'vec4') as N, sides = uniformArray(T.side, 'vec4') as N, bite = uniformArray(T.bite, 'vec4') as N, u = T as unknown as Record<keyof Told, N>;
  const J = attribute('kJoint', 'uvec4') as N, W = attribute('kWeight', 'vec4') as N, info = attribute('kInfo', 'vec4') as N, loose = part === 'plates' || part === 'brick' || part === 'bricks' || part === 'fist', piece = loose ? attribute('kPiece', 'vec4') as N : vec4(0);
  const put = (v: N): N => B.element(J.x).mul(v).mul(W.x).add(B.element(J.y).mul(v).mul(W.y)).add(B.element(J.z).mul(v).mul(W.z)).add(B.element(J.w).mul(v).mul(W.w)).xyz;
  const wound = (part === 'plates' || part === 'brick' || part === 'fist' ? info.y.mul(10).add(0.5).floor() : float(0)).toInt(), kind = varying(info.w.mul(10)) as N, vOpen = varying(vec4(0)) as N, vNorm = varying(vec3(0, 1, 0)) as N, P = varying(positionGeometry) as N, NN = varying(normalGeometry) as N, vInfo = varying(info) as N, vPiece = varying(piece) as N, vGone = varying(float(0)) as N;

  m.positionNode = Fn(() => {
    const p = (positionGeometry as N).toVar(), n = (normalGeometry as N).toVar(), c = piece.xyz, r = piece.w, o = open.element(wound).toVar(), add = vec3(0).toVar(), size = float(1).toVar(), gone = float(0).toVar();
    if (part === 'plates') {
      // Lift, tear, fly. The rim keeps its flaps; the middle goes first.
      const d = info.z, mine = clamp(o.x.mul(1.35).sub(float(1).sub(d).mul(0.55)).mul(2.2), 0, 1).toVar(), rim = smoothstep(0.1, 0.3, d.add(r.mul(0.12))), strip = step(2.5, info.y.mul(10)).mul(step(info.y.mul(10), 4.5)).toVar(), t = max(0, o.y.sub(float(1).sub(d).mul(0.5)).sub(r.mul(0.35))).mul(rim).mul(step(0.5, o.x)).toVar(); t.assign(max(t, since(u, c, r)).mul(float(1).sub(strip)));
      const up = normalGeometry as N; void up; const k = axisOf(r), a = mine.mul(0.35).mul(r.sub(0.3)).add(t.mul(r.mul(5).add(1.5))); const q = turn(p.sub(c), k, a).toVar(); n.assign(turn(n, k, a)); const out = c.sub(vec3(clamp(c.x, -60, 60).mul(step(11, abs(c.x))), mix(c.y.sub(2), float(17), step(11, abs(c.x))), 0)).normalize(); p.assign(c.add(q).add(out.mul(mine.mul(0.32).mul(rim.mul(0.6).add(0.4)).mul(float(1).sub(strip)))));
      const outNow = put(vec4(out, 0)).normalize(); add.assign(outNow.mul(t.mul(r.mul(7).add(5))).add(vec3(sin(r.mul(77)).mul(t).mul(3), t.mul(4).sub(t.mul(t).mul(10)), cos(r.mul(51)).mul(t).mul(3)))); size.assign(float(1).sub(smoothstep(2.6, 3.2, t))); gone.assign(mine);
      // The two strips of his forearm hang together: they ride on a chain that body.ts swings.
      const s = clamp(float(33.6).sub(c.x).div(9).mul(LINKS - 1), 0, LINKS - 1.01).toVar(), which = step(3.5, info.y.mul(10)), at = s.floor().add(which.mul(LINKS)).toInt().toVar(), f = fract(s), A = link.element(at), C = link.element(at.add(1)), tan = C.xyz.sub(A.xyz).normalize(), nor = mix(sides.element(at).xyz, sides.element(at.add(1)).xyz, f).normalize().toVar(), bi = cross(tan, nor).normalize(); nor.assign(cross(bi, tan));
      const ph = mix(float(0.65), float(-0.65), which), N0 = vec3(0, cos(ph), sin(ph)), B0 = cross(vec3(-1, 0, 0), N0), off = positionGeometry.sub(vec3(c.x, float(17).add(N0.y.mul(2.25)), N0.z.mul(2.25))), ln = positionGeometry.x.sub(c.x).mul(-1.2), deep = dot(off, N0), thick = deep.mul(mix(float(2.1), float(1), step(0, deep))); const hang = mix(A.xyz, C.xyz, f).add(tan.mul(ln)).add(nor.mul(thick)).add(bi.mul(dot(off, B0))), nn = normalGeometry, hn = tan.mul(nn.x.negate()).add(nor.mul(dot(nn, N0))).add(bi.mul(dot(nn, B0)));
      const free = smoothstep(0, 1, link.element(which.mul(LINKS).toInt()).w.sub(s)).mul(strip).toVar(), sk = put(vec4(p, 1)).add(add), sn = put(vec4(n, 0)); vNorm.assign(mix(sn, hn, free)); vOpen.assign(vec4(o.x, max(gone, free), o.z, o.y)); const w = mix(sk, hang, free); size.mulAssign(float(1).sub(step(0.5, sides.element(which.mul(LINKS).toInt()).w).mul(strip))); return mix(vec3(0, -40, 0), w, size);
    }
    if (part === 'brick' || part === 'bricks') {
      if (part === 'brick') size.assign(mix(float(1), smoothstep(0.35, 0.6, o.x), step(7.5, info.w.mul(10))));
      const core = step(4.5, info.w.mul(10)).mul(step(info.w.mul(10), 5.5)), t = max(0, since(u, c, r)).mul(float(1).sub(core)).toVar(), a = t.mul(r.mul(4).add(0.6)), k = axisOf(r); p.assign(c.add(turn(p.sub(c), k, a))); n.assign(turn(n, k, a));
      const away = put(vec4(vec3(0, c.y.sub(12).mul(0.05), c.z).normalize(), 0)); add.assign(away.mul(t.mul(r.mul(9).add(1))).add(vec3(sin(r.mul(71)).mul(t).mul(3), t.mul(r.mul(5)).sub(t.mul(t).mul(8)), cos(r.mul(43)).mul(t).mul(4)))); size.mulAssign(float(1).sub(smoothstep(2.6, 3, t)));
      vGone.assign(t);
    }
    if (part === 'fist') {
      // It comes together out of the air, brick by brick, and goes bite by bite: out, down on the ramp, and lying there.
      const slot = r.mul(12).floor(), q = fract(r.mul(12)), h = fract(q.mul(7.77).add(slot.mul(0.31))), kd = info.w.mul(10), core = step(4.5, kd).mul(step(kd, 5.5)), dead = step(6.5, kd), last = bite.element(6).x, whole = u.fist.mul(1.7).sub(mix(h, float(1), core).mul(0.7)), back = float(1).sub(clamp(whole, 0, 1)).toVar(), e = back.mul(back);
      const t0 = mix(last, max(last, bite.element(slot.min(5).toInt()).x), step(slot, 5.5)), t = max(0, t0.sub(h.mul(0.1))).mul(float(1).sub(core)).toVar(), all = step(0.0001, last).mul(step(5.5, slot)), at = put(vec4(c, 1)).toVar(), out = put(vec4(c.sub(vec3(-41.8, 16.6, 0)), 0)).normalize(), vel = out.mul(mix(h.mul(4).add(2.5), h.mul(12).add(6), all)).add(vec3(0, q.mul(4.5).add(mix(float(1), float(3), all)), 0)).toVar();
      const high = max(0, at.y.sub(u.ground).sub(0.15)), tl = vel.y.add(vel.y.mul(vel.y).add(high.mul(18)).sqrt()).div(9), land = at.add(vel.mul(tl)), rad = land.xz.length(), on = step(27.3, rad).mul(step(rad, 34.6)).mul(step(-500, u.ground)), tt = mix(t, min(t, tl), on).toVar();
      const k = axisOf(h), a = e.mul(9).add(tt.mul(q.mul(7).add(3))).add(sin(u.time.mul(h.mul(2).add(1.2)).add(h.mul(40))).mul(0.03)).add(sin(u.time.mul(47).add(h.mul(90))).mul(u.shake).mul(0.07)); p.assign(c.add(turn(p.sub(c), k, a)).add(c.sub(vec3(-41.5, 17, 0)).normalize().mul(u.shake.mul(h).mul(0.22)).mul(float(1).sub(core)))); n.assign(turn(n, k, a));
      add.assign(vec3(sin(h.mul(71)).mul(9), float(-14).mul(h.add(0.3)), cos(h.mul(43)).mul(9)).mul(e).add(vel.mul(tt)).sub(vec3(0, tt.mul(tt).mul(4.5), 0))); size.assign(smoothstep(0.02, 0.3, whole).mul(float(1).sub(smoothstep(4.6, 5.6, t))).mul(mix(float(1), u.wall, dead)).mul(float(1).sub(step(0.02, last).mul(core)))); gone.assign(t);
    }
    if (part === 'strap') { const s = info.z.sub(0.36), d = exp(abs(s).mul(-7)), k = u.cut; add.assign(vec3(s.sign().mul(1.5), float(-6), 2.5).mul(d.mul(k.mul(k))).add(vec3(sin(u.time.mul(2.1)).mul(0.5), 0, sin(u.time.mul(1.6)).mul(0.3)).mul(d.mul(k)))); const t = max(0, u.fall.sub(1.6)); add.assign(add.add(vec3(0, t.mul(t).mul(-7), t.mul(2.5)))); size.assign(float(1).sub(step(3, t))); }
    if (part === 'crown') { const horn = step(0, p.x).mul(step(0.3, info.z)).mul(step(info.z, 0.7)), t = u.broken.mul(horn), c0 = vec3(6.2, 29.5, 3.6), k = vec3(0.42, 0.2, -0.88); p.assign(c0.add(turn(p.sub(c0), k, t.mul(1.7)))); n.assign(turn(n, k, t.mul(1.7))); add.assign(vec3(t.mul(6), t.mul(2).sub(t.mul(t).mul(9)), t.mul(3))); size.assign(float(1).sub(horn.mul(step(3, t)))); const ring = step(11, abs(p.x)).mul(step(p.y, 22)), t2 = max(0, u.fall.sub(float(1.02).sub(abs(p.x).sub(9).div(38)).mul(0.62).mul(4.6))).mul(ring); add.assign(add.add(vec3(p.x.sign().mul(t2).mul(4), t2.mul(3).sub(t2.mul(t2).mul(9)), t2.mul(3)))); size.mulAssign(float(1).sub(step(2.5, t2))); }
    vNorm.assign(put(vec4(n, 0))); if (part !== 'brick' && part !== 'bricks') vGone.assign(0); vOpen.assign(vec4(o.x, gone, o.z, o.y)); return mix(vec3(0, -40, 0), put(vec4(p, 1)).add(add), size);
  })();

  if (part === 'shade') return m;
  // Whatever of him comes between the lens and the fight thins out, grain by grain, instead of walling up the picture.
  // In a staged shot the lens has been put where he is not in the way.
  const staged = (uniform(0) as N).onRenderUpdate(() => STAGED.k) as N, clear = smoothstep(part === 'fist' ? 0.5 : 2.2, part === 'fist' ? 1.6 : 5.5, (TSL.positionView as N).z.negate()).greaterThan((TSL.interleavedGradientNoise as N)((TSL.screenCoordinate as N).xy).mul(0.98).add(0.01)).or(staged.greaterThan(0.5));
  // The pattern belongs to the clay, so it is read where the clay was before he moved.
  const w3 = (() => { const q = pow(abs(NN), vec3(5)); return q.div(q.x.add(q.y).add(q.z).max(1e-4)); })(), S = P.div(7), read = (t: Texture, q: N): N[] => [(texture(t) as N).sample(q.zy), (texture(t) as N).sample(q.xz), (texture(t) as N).sample(q.xy)], sum = (a: N[]): N => a[0].mul(w3.x).add(a[1].mul(w3.y)).add(a[2].mul(w3.z));
  const tilt = (a: N[]): N => { const s = (t: N) => t.xy.mul(2).sub(1); const x = s(a[0]), y = s(a[1]), z = s(a[2]); return vec3(0, x.y, x.x).mul(w3.x).add(vec3(y.x, 0, y.y).mul(w3.y)).add(vec3(z.x, z.y, 0).mul(w3.z)); };
  const ao = vInfo.x, bend = (g: N): N => transformNormalToView(vNorm.normalize().sub(g.sub(NN.mul(dot(g, NN))))).normalize().mul(faceDirection), slow = mx_noise_float(P.mul(0.16)).mul(0.5).add(0.5).toVar(), pulse = sin(u.time.mul(1.1).add(slow.mul(9))).mul(0.5).add(0.5);
  if (part === 'skin' || part === 'hand' || part === 'plates') {
    const M = sum(read(marks, S)).toVar(), R = read(relief, S), H = sum(R).z, grain = readScan('rock', P, w3, slow, 4.6), lum = dot(grain.c, vec3(0.3, 0.59, 0.11)), edge = smoothstep(0.5, 1.5, kind).mul(float(1).sub(smoothstep(1.5, 2.5, kind))), mouth = smoothstep(2.5, 3, kind);
    const crack = smoothstep(0.3, 0.7, M.x), fine = M.y.mul(0.8), hair = part === 'skin' ? smoothstep(1.5, 1.9, kind).mul(float(1).sub(smoothstep(2.1, 2.5, kind))) : float(0), scar = part === 'plates' ? float(0) : smoothstep(0.35, 0.75, vInfo.z).mul(float(1).sub(smoothstep(0.2, 0.6, kind))), pale = part === 'plates' ? float(0.55) : vInfo.y.mul(1.11);
    // Grey clay, chalky where weather and light have worn it, black where smoke has lain: his fire is the only warm thing about him.
    const v = pale.mul(0.95).add(M.z.sub(0.5).mul(0.34)).add(H.sub(0.5).mul(0.3)).add(slow.sub(0.5).mul(0.5)).toVar(), soot = smoothstep(0.3, 0.78, float(1).sub(ao).mul(1.25).add(slow.sub(0.5).mul(0.7)).add(max(NN.y.negate(), 0).mul(0.22)).sub(pale.sub(0.5).mul(0.35))).toVar();
    const grey = mix(mix(vec3(0.085, 0.077, 0.071), vec3(0.225, 0.205, 0.182), smoothstep(0.1, 0.5, v)), vec3(0.47, 0.44, 0.39), smoothstep(0.5, 1.05, v)), rust = smoothstep(0.62, 0.8, mx_noise_float(P.mul(0.31).add(7)).mul(0.5).add(0.5)).mul(0.5);
    const bald = mix(mix(grey, vec3(0.17, 0.1, 0.066), rust), vec3(0.021, 0.019, 0.018), soot.mul(0.93)).mul(H.mul(0.6).add(0.68)).mul(mix(float(1), lum, 0.75)).mul(0.82), dust = smoothstep(0.55, 0.95, NN.y).mul(0.3).mul(float(1).sub(soot)), black = mix(vec3(0.011, 0.0095, 0.009), vec3(0.34, 0.31, 0.265), pow(clamp(vInfo.z, 0.001, 1), 2.2).mul(lum).mul(ao)), clay = mix(bald, black, hair);
    const heat = vOpen.z, wake = vOpen.x, torn = vOpen.y;
    m.colorNode = mix(clay.add(vec3(0.12, 0.112, 0.1).mul(dust).mul(float(1).sub(hair))), vec3(0.006, 0.005, 0.005), max(max(crack, fine).mul(float(1).sub(hair.mul(0.6))), max(mouth, scar.mul(0.94)))).mul(ao.mul(ao).mul(0.75).add(0.25)).mul(mix(float(1), float(0.45), edge));
    const line = max(crack, scar.mul(0.6)).mul(smoothstep(0.52, 0.8, slow.add(u.burst.mul(0.9)).add(u.blast.mul(0.2)).add(heat.mul(0.6)))).mul(pulse.mul(0.35).add(0.35)), last = u.burst;
    const deep = edge.mul(max(torn, last)).mul(smoothstep(0.95, 0.2, H)).mul(0.6), hot = max(line, max(crack.mul(heat), max(crack.add(fine.mul(0.7)).mul(last), deep.mul(max(wake, last)).mul(exp(max(vOpen.w, 0).mul(-0.2)))))).add(mouth.mul(smoothstep(6.2, 3.8, P.z)).mul(0.12));
    m.emissiveNode = fire(hot).add(fire(clamp(mouth.mul(smoothstep(6.6, 5, P.z)).mul(smoothstep(0.3, 1.1, u.mouth)).mul(H.mul(0.5).add(0.45)), 0, 0.72))); m.roughnessNode = clamp(mix(float(0.95), float(0.7), soot).sub(max(crack, scar).mul(0.45)).mul(mix(float(1), grain.r, 0.3)), 0.35, 1); m.metalnessNode = float(0); m.normalNode = bend(tilt(R).mul(1.25).add(grain.g.mul(0.42)));
    if (part !== 'plates') { m.maskNode = since(u, P, M.z).lessThan(-0.45).or(u.fall.lessThan(0.001)); }
  } else if (part === 'brick' || part === 'bricks' || part === 'fist') {
    const grain = readScan('masonry', P, w3, slow, 3.1), lum = dot(grain.c, vec3(0.3, 0.59, 0.11)), core = step(4.5, kind).mul(step(kind, 5.5)), up = vInfo.z, r = vPiece.w, dead = part === 'fist' ? step(6.5, kind) : float(0), char = part === 'brick' ? step(7.5, kind) : float(0), inner = part === 'fist' ? step(2.5, kind).mul(step(kind, 3.5)) : float(0), lit = part === 'fist' ? exp(vOpen.y.mul(-0.7)).mul(u.shake.mul(0.5).add(0.72).add(inner.mul(0.75))) : max(vOpen.z, vOpen.x.mul(0.55)), bare = part === 'brick' ? step(2.5, vInfo.y.mul(10)).mul(step(vInfo.y.mul(10), 4.5)).mul(vOpen.x) : float(0), ruin = u.burst.mul(1.1).mul(exp(vGone.mul(-0.55)));
    // Pitch runs between the courses and over them, and the kiln shows wherever it has burnt away.
    const flow = mx_noise_float(vec3(P.x.mul(1.3), P.y.mul(0.45).add(u.time.mul(0.12)), P.z.mul(1.3))), pitch = smoothstep(0.12, 0.3, flow.add(float(1).sub(up).mul(0.75)).sub(part === 'fist' ? dead.mul(0.5).add(0.1) : 0)), kiln = mx_noise_float(P.mul(0.7).add(vec3(0, u.time.mul(-0.5), 0))).mul(0.5).add(0.5);
    const burnt = mix(vec3(0.15, 0.058, 0.036), vec3(0.06, 0.036, 0.03), fract(r.mul(7.3))).mul(mix(float(1), lum, 0.8)); m.colorNode = mix(mix(mix(burnt, vec3(0.19, 0.155, 0.125).mul(lum.mul(0.8).add(0.35)), dead), vec3(0.009, 0.0075, 0.007), max(pitch, char.mul(0.8))), vec3(0.01), core);
    const seam = part === 'fist' ? smoothstep(0.7, 0, up.sub(inner.mul(0.2)).add(mx_noise_float(P.mul(3.7)).mul(0.28)).add(lum.sub(0.4).mul(0.5))) : smoothstep(0.75, 0.1, up), glow = max(seam.mul(lit.mul(1.0).add(0.16).add(ruin)).mul(pulse.mul(0.3).add(0.7)), smoothstep(0.62, 0.95, fract(r.mul(13.7))).mul(lit.mul(0.42).add(ruin.mul(0.5))).mul(lum.mul(0.5).add(0.4))).add(bare.mul(kiln.mul(0.5).add(0.22)).mul(float(1).sub(pitch.mul(0.85)))).mul(float(1).sub(dead)).add(char.mul(kiln.mul(0.75).add(seam.mul(0.5)).add(0.12)));
    const ember = kiln.mul(kiln).mul(0.55).add(0.18).add(u.shake.mul(0.15));
    m.emissiveNode = fire(mix(glow.mul(kiln.mul(0.7).add(0.6)).mul(part === 'fist' ? 0.72 : 1), part === 'fist' ? ember : kiln.mul(kiln).mul(0.5).add(smoothstep(0.1, 0.8, sum(read(marks, P.div(4.2))).x).mul(0.55)).mul(lit.mul(0.7).add(0.4).add(ruin)), core)); m.maskNode = max(core.mul(step(12, abs(P.x))).mul(step(0.5, u.ruin)), part === 'brick' ? core.mul(step(38, P.x)).mul(step(vec2(P.x.sub(41.3), P.z).length(), 1.22)).mul(step(0.5, open.element(1).x)) : float(0)).lessThan(0.5); m.roughnessNode = mix(clamp(grain.r.add(0.1), 0.6, 1), float(0.16), pitch.mul(float(1).sub(core))); m.metalnessNode = float(0); m.normalNode = bend(grain.g.mul(mix(float(0.75), float(0.2), pitch)));
  } else {
    // Bronze gone green in the wet of the pit; horn; hide.
    const grain = readScan(part === 'strap' ? 'cloth' : 'iron', P, w3, slow, part === 'strap' ? 1.4 : 3), lum = dot(grain.c, vec3(0.3, 0.59, 0.11)), horn = part === 'horn' || part === 'crown' ? step(0.5, kind).mul(step(kind, 3.5)) : float(0), hide = part === 'strap' ? float(1).sub(step(0.5, kind)) : float(0), throat = part === 'horn' ? step(2.5, kind).mul(step(kind, 3.5)) : float(0), metal = float(1).sub(max(horn, hide));
    const rub = part === 'crown' ? pow(clamp(vInfo.y.mul(1.11), 0.001, 1), 5).mul(smoothstep(0.35, 0.65, lum.mul(0.5).add(slow.mul(0.4)))) : part === 'horn' ? smoothstep(0.9, 1, ao).mul(0.35) : float(0), green = smoothstep(0.45, 0.75, mx_noise_float(P.mul(0.8)).mul(0.5).add(0.5).add(float(1).sub(ao).mul(0.5)).add(NN.y.mul(0.12))), bronze = mix(mix(vec3(0.05, 0.036, 0.024), vec3(0.03, 0.062, 0.052), green.mul(0.8)), vec3(0.62, 0.42, 0.2), rub), along = vInfo.z, bone = mix(part === 'crown' ? vec3(0.27, 0.235, 0.18) : vec3(0.115, 0.088, 0.06), vec3(0.03, 0.024, 0.02), part === 'horn' ? smoothstep(0.75, 0.1, along).mul(0.8).add(mx_noise_float(vec3(P.x, P.y, P.z.mul(0.3)).mul(2.2)).mul(0.3)) : mix(float(0.9), float(0), smoothstep(0.6, 0.98, ao)));
    m.colorNode = mix(mix(bronze, vec3(0.045, 0.028, 0.019), hide), mix(bone, vec3(0.02), throat), horn).mul(mix(float(1), lum, 0.85)).mul(ao.mul(0.8).add(0.2)); m.metalnessNode = metal.mul(float(1).sub(green.mul(0.7))).mul(0.9); m.roughnessNode = clamp(mix(mix(float(0.38), float(0.85), green), float(0.6), max(horn, hide)).add(grain.r.sub(0.5).mul(0.3)), 0.25, 1); m.normalNode = bend(grain.g.mul(0.6));
    m.emissiveNode = fire(throat.mul(u.blast).mul(smoothstep(1, 0.5, along)).mul(0.95)).add(part === 'crown' ? fire(u.burst.mul(0.6).mul(smoothstep(0.55, 0.75, slow))).mul(0.4) : vec3(0));
  }
  // And where Dante is behind him, in play, there is a gap round Dante to see him through.
  const seen = clear.and((gap(0.9, 1.9) as N).or(staged.greaterThan(0.5))); m.maskShadowNode = m.maskNode ? (m.maskNode as N).and(clear) : clear; m.maskNode = m.maskNode ? (m.maskNode as N).and(seen) : seen; return m;
}
