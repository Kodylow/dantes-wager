import { BufferGeometry, DoubleSide, Float32BufferAttribute, MeshStandardNodeMaterial, Uint16BufferAttribute } from 'three/webgpu';
import { T, type Q } from '../nimrod/place-stuff.ts';
import { mx_noise_float } from '../../noise.ts';
import { cl, type Frame, type Grown, hash, V } from './bones.ts';
import { eaten, seen, told } from './skin.ts';

/** Loose hair over the sculpted locks of his head and his tail: some hundreds of thin tresses that hang from it on the same bones, frayed at their ends. */
const SEGS = 7, KINDS = [{ on: 'Hair', n: 420, long: [0.5, 1.2], wide: 0.13 }, { on: 'Tail', n: 300, long: [0.7, 1.6], wide: 0.13 }] as const;
export function tresses(body: Grown, F: Frame): BufferGeometry {
  const G = body.geometry, P = G.getAttribute('position'), N = G.getAttribute('normal'), J = G.getAttribute('skinIndex'), W = G.getAttribute('skinWeight'), p: number[] = [], n: number[] = [], u: number[] = [], id: number[] = [], j: number[] = [], w: number[] = [], ix: number[] = [], a = V(), o = V(), d = V(), side = V(), c = V();
  for (const [q, K] of KINDS.entries()) {
    const bones = F.names.flatMap((m, i) => m.startsWith(K.on) ? [i] : []), knots = [...bones.map(i => F.rest[i]), F.end(F.names[bones.at(-1)!])]; let i = 11, made = 0;
    for (let k = 0; k < P.count * 2 && made < K.n; k++) {
      i = (i + 7919) % P.count; let most = 0, on = -1; for (let e = 0; e < 4; e++) if (W.getComponent(i, e) > most) { most = W.getComponent(i, e); on = J.getComponent(i, e); } if (!bones.includes(on) || most < 0.4 || hash(k + q * 77) > 0.4) continue;
      a.fromBufferAttribute(P, i); o.fromBufferAttribute(N, i).normalize(); if (o.y < -0.5) continue; const h = hash(made + q * 991), h2 = hash(made * 3 + 5 + q), long = K.long[0] + (K.long[1] - K.long[0]) * h, first = p.length / 3, wide = K.wide * (0.6 + 0.8 * h2), wave = 2 + 3 * h2; made++;
      for (let s = 0; s <= SEGS; s++) {
        const v = s / SEGS, y = a.y - 0.02, at = knots.findIndex((_, x) => x < knots.length - 1 && y <= knots[x].y && y > knots[x + 1].y), S = Math.max(0, at < 0 ? (y > knots[0].y ? 0 : knots.length - 2) : at); d.subVectors(knots[S + 1], knots[S]).normalize(); if (s) a.addScaledVector(d, long / SEGS);
        side.crossVectors(d, o).normalize(); c.copy(a).addScaledVector(o, 0.015 + 0.13 * v * (0.4 + h) + 0.03 * Math.sin(v * wave * 2 + h * 9)).addScaledVector(side, 0.07 * Math.sin(v * wave + h * 20) * v);
        const t = cl((knots[S].y - a.y) / Math.max(0.05, knots[S].y - knots[S + 1].y)), b0 = bones[Math.min(S, bones.length - 1)], b1 = bones[Math.min(S + 1, bones.length - 1)], x = cl((t - 0.4) / 0.6) * 0.5;
        for (const e of [-0.5, 0.5]) { p.push(c.x + side.x * wide * e, c.y + side.y * wide * e, c.z + side.z * wide * e); n.push(o.x, o.y, o.z); u.push(e + 0.5, v); id.push(h * 17 + made); j.push(b0, b1, 0, 0); w.push(1 - x, x, 0, 0); }
        if (s) { const f = first + s * 2; ix.push(f - 2, f - 1, f + 1, f - 2, f + 1, f); }
      }
    }
  }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setAttribute('normal', new Float32BufferAttribute(n, 3)); g.setAttribute('uv', new Float32BufferAttribute(u, 2)); g.setAttribute('aTress', new Float32BufferAttribute(id, 1)); g.setAttribute('skinIndex', new Uint16BufferAttribute(j, 4)); g.setAttribute('skinWeight', new Float32BufferAttribute(w, 4)); g.setIndex(ix); g.computeBoundingSphere(); return g;
}
export function tress(): MeshStandardNodeMaterial {
  const { attribute, float, mix, positionGeometry, sin, smoothstep, uv, varying, vec3 } = T, n3 = mx_noise_float as unknown as (p: Q) => Q, m = new MeshStandardNodeMaterial({ side: DoubleSide }), id = varying(attribute('aTress', 'float')) as Q, p = uv(), x = p.x.sub(0.5).mul(2), P = varying(positionGeometry) as Q;
  // Each tress is a dozen locks of hair, thick at the root and drawn to points; no two are as long.
  const bent = p.x.mul(11).add(n3(vec3(p.x.mul(3), p.y.mul(2.6), id)).mul(1.3)).add(id.mul(0.37)), one = T.floor(bent), own = T.fract(sin(one.mul(41.7).add(id.mul(7.3))).mul(4375.5)).toVar(), off = T.fract(bent).sub(0.5).abs().mul(2).toVar(), till = own.mul(0.6).add(0.42), left = smoothstep(till, till.mul(0.35), p.y).mul(0.92).sub(off).sub(x.abs().pow(4).mul(0.3)), strand = own.mul(0.55).add(off.oneMinus().mul(0.45)).toVar(), E = eaten(P, told.ash);
  const pale = smoothstep(0, 0.25, told.ash), dead = smoothstep(0.25, 0.8, told.burn); m.colorNode = mix(mix(vec3(0.016, 0.0115, 0.0088).mul(strand.pow(2).mul(2.2).add(0.2)), vec3(0.012), dead), vec3(0.2, 0.19, 0.185), pale); m.roughnessNode = float(0.86); m.metalnessNode = float(0); m.normalNode = T.normalize(T.normalView.add(T.normalize(T.dFdx(p.x).mul(0).add(vec3(T.fract(bent).sub(0.5).mul(1.5), 0, 0)).add(vec3(0, 0, 1))).mul(0.55)));
  m.emissiveNode = vec3(5, 1.4, 0.2).mul(E.near).add(vec3(3.2, 0.7, 0.08).mul(smoothstep(0.55, 0.75, strand.add(sin(told.time.mul(9).add(id)).mul(0.1)))).mul(told.burn).mul(pale.oneMinus())); m.maskNode = seen().and(E.gone.not()).and(left.greaterThan(0)); m.name = 'cacus:hair'; return m;
}
