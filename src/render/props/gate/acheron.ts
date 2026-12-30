import { BufferAttribute, BufferGeometry, DataTexture, LinearFilter, MeshPhysicalNodeMaterial, RGFormat, UnsignedByteType } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { mx_noise_float } from '../../noise.ts';
/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
const { cameraPosition, exp, float, Fn, length, max, mix, normalize, positionGeometry, smoothstep, sin, texture, transformNormalToView, varying, vec2, vec3 } = TSL as unknown as Record<string, N>;

/** How fast the river goes by, metres a second. It runs along +X, across the way of whoever is rowed over it. */
export const FLOW = 1.25;

/** What stands in the river: a stump, or a box, seen from above. */
export interface Foot { x: number; z: number; /** Half its width, and half its depth along Z if it is not round. */ r: number; rz?: number }
/** How far each square metre is from the nearest thing that stands in the water, and how torn the water is in the lee of it. Worked out once. */
export interface Lie { x0: number; z0: number; w: number; h: number; map: DataTexture }
const REACH = 8;
export function lie(x0: number, z0: number, w: number, h: number, feet: Foot[]): Lie {
  const d = new Uint8Array(w * h * 2).map((_, i) => i % 2 ? 0 : 255);
  for (const f of feet) {
    const rz = f.rz ?? f.r, long = Math.min(110, rz * 13), a = Math.max(0, Math.floor(f.x - f.r - REACH - x0)), b = Math.min(w, Math.ceil(f.x + f.r + long - x0)), c = Math.max(0, Math.floor(f.z - rz - long * 0.12 - REACH - z0)), e = Math.min(h, Math.ceil(f.z + rz + long * 0.12 + REACH - z0));
    for (let j = c; j < e; j++) for (let i = a; i < b; i++) {
      const X = x0 + i + 0.5 - f.x, Z = z0 + j + 0.5 - f.z, k = (j * w + i) * 2, q = Math.abs(X) - f.r, s = Math.abs(Z) - rz, near = f.rz === undefined ? Math.hypot(X, Z) - f.r : Math.hypot(Math.max(q, 0), Math.max(s, 0)) + Math.min(0, Math.max(q, s));
      d[k] = Math.min(d[k]!, Math.max(0, Math.min(1, near / REACH)) * 255);
      // Two seams of torn water, one from each shoulder, that draw together and die away; slack between them.
      const down = X / long, seam = Math.abs(Math.abs(Z) - rz * (1 - down * 0.7) - 0.5); if (down > 0 && down < 1) d[k + 1] = Math.max(d[k + 1]!, 255 * (1 - down) ** 1.4 * Math.max(Math.exp(-((seam / (0.9 + down * 2.4)) ** 2)), Math.abs(Z) < rz ? 0.35 : 0));
    }
  }
  const map = new DataTexture(d, w, h, RGFormat, UnsignedByteType); map.minFilter = map.magFilter = LinearFilter; map.needsUpdate = true; return { x0, z0, w, h, map };
}
/** Reads it: metres to the nearest thing, and the tearing. */
export const lies = (l: Lie, q: N): { near: N; torn: N } => { const s: N = texture(l.map, q.sub(vec2(l.x0, l.z0)).div(vec2(l.w, l.h)).clamp(0.002, 0.998)).level(0).toVar(); return { near: s.r.mul(REACH), torn: s.g }; };

/** A round sheet, fine where the eye is and coarse out to the dark. Its middle is moved in the shader. */
export function round(rings = 110, spokes = 150, far = 560): BufferGeometry {
  const P: number[] = [], I: number[] = []; for (let j = 0; j <= rings; j++) { const u = j / rings, r = j ? 0.5 + 70 * u + far * u ** 5 : 0; for (let i = 0; i <= spokes; i++) { const a = i / spokes * Math.PI * 2; P.push(Math.cos(a) * r, 0, Math.sin(a) * r); } }
  for (let j = 0; j < rings; j++) for (let i = 0; i < spokes; i++) { const a = j * (spokes + 1) + i, b = a + spokes + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new BufferAttribute(Float32Array.from(P, (_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(I); return g;
}

/** The long slow heave of it at a place and time, metres. The dead who float in it ride on the same. */
export const swell = (q: N, t: N): N => { const x: N = q.x.sub(t.mul(FLOW)); return mx_noise_float(vec3(x.mul(0.055), t.mul(0.1), q.y.mul(0.1))).mul(0.42).add(mx_noise_float(vec3(x.mul(0.17), t.mul(0.17).add(7), q.y.mul(0.27))).mul(0.17)).add(sin(q.y.mul(0.21).add(q.x.mul(0.05)).add(t.mul(0.8))).mul(0.07)); };

export interface Waters {
  time: N; /** The height it lies at. */ level: number | N; /** Where the sheet is centred. */ about: N;
  /** Metres to the nearest thing in it (it breaks white there), and how torn it is, 0 to 1. */ near: (q: N) => { near: N; torn: N };
  /** Anything that lifts it. */ lift?: (q: N) => N; /** Where the sheet is let go. */ hold?: (p: N) => N;
  /** Heave, 1 as a rule. */ heave?: (q: N) => N; /** White besides. */ white?: (q: N, lace: N) => N; /** Its own light, given its normal. */ glow?: (q: N, n: N) => N;
}
/**
 * Acheron, "the livid marsh" (3.98): thick, black and quick. It goes by all the time, piles up against what stands in it, tears into two seams behind it,
 * and carries its scum in long ropes. Used by the Gate and by the ferryman's fight, so that they are one river.
 */
export function acheron(o: Waters): MeshPhysicalNodeMaterial {
  const m = new MeshPhysicalNodeMaterial({ metalness: 0, specularIntensity: 0.85 }), t = o.time, W: N = varying(vec3(0)), heave = o.heave ?? (() => float(1)), lift = o.lift ?? (() => float(0));
  const high = (q: N): N => swell(q, t).mul(heave(q)).add(lift(q)).add(o.level);
  m.positionNode = Fn(() => { let p: N = positionGeometry.add(vec3(o.about.x, 0, o.about.y)); if (o.hold) p = o.hold(p); const y: N = high(p.xz).toVar(); W.assign(vec3(p.x, y, p.z)); return vec3(p.x, y, p.z); })();
  const q: N = W.xz, { near, torn } = o.near(q), rim: N = exp(near.mul(-0.75)).toVar(), wild: N = max(torn, rim.mul(0.8)).toVar(), x: N = q.x.sub(t.mul(FLOW)).toVar();
  // Ripples ride on the water, a little slower the smaller they are, and are thrown about where it is torn.
  const fine = (a: N): N => { const u: N = a.x.sub(t.mul(FLOW)); return mx_noise_float(vec3(u.mul(0.62), t.mul(0.42), a.y.mul(0.95))).mul(0.15).add(mx_noise_float(vec3(u.mul(1.9).add(t.mul(0.4)), t.mul(0.8), a.y.mul(2.5))).mul(0.055)).add(mx_noise_float(vec3(u.mul(5.3).add(t.mul(0.9)), t.mul(1.3), a.y.mul(6.4))).mul(0.016)).mul(wild.mul(2.2).add(1)); };
  const hi = (a: N): N => swell(a, t).mul(heave(a)).add(lift(a)).add(fine(a)), e = 0.11, h0: N = hi(q).toVar(), away: N = length(cameraPosition.sub(W)).toVar(), keep: N = mix(0.22, 1, smoothstep(170, 18, away)), n: N = normalize(vec3(hi(q.add(vec2(e, 0))).sub(h0).div(-e).mul(keep), 1, hi(q.add(vec2(0, e))).sub(h0).div(-e).mul(keep))).toVar();
  const lace: N = mx_noise_float(vec3(x.mul(1.25), t.mul(0.35), q.y.mul(1.45))).add(mx_noise_float(vec3(x.mul(3.7), t.mul(0.6), q.y.mul(4.1))).mul(0.55)).toVar();
  // Scum lies in ropes along the current; behind a pier it is drawn out white.
  const rope: N = mx_noise_float(vec3(x.mul(0.085), t.mul(0.04), q.y.mul(0.62).add(mx_noise_float(vec3(x.mul(0.05), 3, q.y.mul(0.08))).mul(2.2)))).toVar(), scum: N = smoothstep(0.3, 0.62, rope.add(lace.mul(0.22))).mul(0.55), seam: N = smoothstep(0.42, 0.95, torn.add(lace.mul(0.42)).add(rope.mul(0.35)));
  let foam: N = max(smoothstep(1.25, 0.1, near.add(lace.mul(0.95))), seam.mul(0.8)); if (o.white) foam = max(foam, o.white(q, lace)); foam = foam.clamp(0, 1).mul(smoothstep(-0.75, 0.35, lace).mul(0.7).add(0.3)).toVar();
  const deep: N = mix(vec3(0.0025, 0.005, 0.0045), vec3(0.021, 0.034, 0.024), smoothstep(-0.35, 0.5, h0.sub(lift(q)))), eye: N = normalize(cameraPosition.sub(W)), edge: N = n.dot(eye).clamp(0, 1).oneMinus().pow(5).toVar();
  m.colorNode = mix(mix(deep, vec3(0.075, 0.082, 0.058), scum), vec3(0.4, 0.42, 0.38), foam); m.roughnessNode = mix(mix(float(0.12), float(0.5), scum), float(0.85), foam); m.normalNode = transformNormalToView(n);
  // The low sky lies on it at a slant, broken by every ripple.
  const sky: N = vec3(0.05, 0.066, 0.07).mul(edge).mul(smoothstep(-0.05, 0.2, n.x.add(n.z.mul(0.6)))).mul(foam.oneMinus()).mul(keep).mul(0.34); m.emissiveNode = o.glow ? sky.add(o.glow(q, n)) : sky;
m.name = 'acheron'; return m;
}
