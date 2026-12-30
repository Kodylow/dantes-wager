import { BufferAttribute, BufferGeometry, AdditiveBlending, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, Vector3 } from 'three/webgpu';
import { attribute, cameraPosition, color, float, max, min, mix, normalGeometry, positionGeometry, smoothstep, transformNormalToView, uniform, vec3, vertexColor } from 'three/tsl';
import { mx_fractal_noise_float } from '../../noise.ts';
import { ID, Soup, V } from './build.ts';

type P2 = [number, number];
/** Keeps the part of `poly` nearer to `a` than to `b`. */
function nearer(poly: P2[], a: P2, b: P2): P2[] { const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, nx = b[0] - a[0], ny = b[1] - a[1], f = (p: P2) => (p[0] - mx) * nx + (p[1] - my) * ny, out: P2[] = []; poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length]!, s = f(p), e = f(q); if (s <= 0) out.push(p); if (s < 0 !== e < 0) { const k = s / (s - e); out.push([p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]); } }); return out; }

/** Fourteen metres of iron gate, broken along lines that run out from where the rod touched it. Each piece knows from the first how it will fly, turn, strike the floor and lie, so the whole of it is one draw and one number: seconds since the touch.
 *  It covers the opening `wide` to each side of `x`, `high` metres up from `floor`, with its face at `z`. `mouth`: half the width inside, that pieces thrown inward must keep to. */
export function shatter(r: () => number, o: { x: number; z: number; floor: number; wide: number; high: number; touch: Vector3; mouth: number; deep: number; reach: number }) {
  const age = uniform(-1), split = uniform(0), G = 9.8, seam: number[] = [], run: number[] = [], pos: number[] = [], col: number[] = [], hot: number[] = [], C: number[] = [], S: number[] = [], W: number[] = [];
  const piece = (s: Soup, c: Vector3, raw: number, v: Vector3, spin: number, lie: number, wait: number, stays: boolean) => {
    // When it reaches the floor, and how many whole turns and a quarter bring it down on its flat side.
    const drop = c.y - lie, t1 = (v.y + Math.sqrt(Math.max(0, v.y * v.y + 2 * G * drop))) / G, turns = (Math.PI / 2) * (v.z < 0 ? -1 : 1) + Math.PI * Math.round(spin * t1 / Math.PI), inward = v.z < 0, slide = 0.22;
    if (inward) { const x = c.x + v.x * (t1 + slide) - o.x, far = o.z - (c.z + v.z * (t1 + slide)); if (Math.abs(x) > o.mouth) v.x *= o.mouth * (0.55 + 0.45 * r()) / Math.abs(x) * 0.8; if (far > o.deep) v.z *= o.deep / far * (0.75 + 0.25 * r()); }
    else { const far = c.z + v.z * (t1 + slide) - o.z; if (far > o.reach) v.z *= o.reach / far * (0.6 + 0.4 * r()); }
    // Some along the edge hold to the frame, bent the way the rest went.
    if (stays) { v.set(0, 0, 0); const q = s.pos, bend = 0.15 + r() * 0.7, sx = c.x - o.x < 0 ? -1 : 1, w = o.wide; for (let i = 0; i < q.length; i += 3) { const from = Math.min(Math.abs(q[i]! - (o.x + sx * w)), o.floor + o.high - q[i + 1]!); q[i + 2]! -= from * bend; } }
    const T = stays ? 0 : t1, turned = stays ? 0 : turns;
    for (let i = 0; i < s.pos.length; i += 3) { pos.push(s.pos[i]! - c.x, s.pos[i + 1]! - c.y, s.pos[i + 2]! - c.z); col.push(s.col[i]!, s.col[i + 1]!, s.col[i + 2]!); hot.push(raw); C.push(c.x, c.y, c.z, T); S.push(v.x, v.y, v.z, wait); W.push(turned, 0, slide, 0); }
    // The spin in its own plane is one number for the piece, so it is written after the loop.
    const yaw = (r() - 0.5) * 7; for (let i = W.length - s.pos.length / 3 * 4; i < W.length; i += 4) W[i + 1] = yaw;
  };
  const fling = (c: Vector3): [Vector3, number] => {
    const d = c.clone().sub(o.touch), far = d.length(), k = 1 / (1 + far * 0.09), out = r() < 0.36, v = V(d.x * (0.7 + r() * 0.9) + (r() - 0.5) * 5, Math.min(9, d.y * 0.45 + r() * 6), 0);
    v.z = out ? 5 + r() * 13 * k : -(9 + r() * 24 * k); if (out && Math.abs(c.x - o.x) < 2.4 && c.y < o.floor + 9) v.x = Math.sign(c.x - o.x || r() - 0.5) * (4.5 + r() * 5); /* They part round him. */ return [v, far / 80];
  };
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? o.x - o.wide : o.x + 0.02, x1 = s < 0 ? o.x - 0.02 : o.x + o.wide, y0 = o.floor, y1 = o.floor + o.high, seeds: P2[] = [];
    // Small near the touch, great slabs near the top.
    for (let n = 0; seeds.length < 190 && n < 9000; n++) { const p: P2 = [x0 + r() * (x1 - x0), y0 + r() * (y1 - y0)], far = Math.hypot(p[0] - o.touch.x, p[1] - o.touch.y), gap = 0.2 + far * 0.055; if (seeds.every(q => Math.hypot(q[0] - p[0], q[1] - p[1]) > gap * (0.8 + 0.4 * r()))) seeds.push(p); }
    for (const p of seeds) {
      let poly: P2[] = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; for (const q of seeds) if (q !== p) poly = nearer(poly, p, q); if (poly.length < 3) continue;
      // The line along which it will part from its neighbours, for the light to come through before anything moves.
      poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length]!; if (a[0] * 7.1 + a[1] > b[0] * 7.1 + b[1]) return; const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L, z = o.z + 0.24, N = Math.max(2, Math.round(L / 0.16)), wide = 0.003 + r() ** 2 * 0.016;
        const at = Array.from({ length: N + 1 }, (_, j) => { const k = j / N, off = j && j < N ? (r() - 0.5) * 0.09 : 0; return { x: a[0] + (b[0] - a[0]) * k + nx * off, y: a[1] + (b[1] - a[1]) * k + ny * off, w: wide * (0.4 + r() * 1.2) }; });
        for (let j = 0; j < N; j++) { const p0 = at[j]!, p1 = at[j + 1]!, q = [[p0.x + nx * p0.w, p0.y + ny * p0.w], [p0.x - nx * p0.w, p0.y - ny * p0.w], [p1.x - nx * p1.w, p1.y - ny * p1.w], [p1.x + nx * p1.w, p1.y + ny * p1.w]] as const; for (const i of [0, 1, 2, 0, 2, 3]) { const [x, y] = q[i]!; seam.push(x!, y!, z); run.push(Math.hypot(x! - o.touch.x, (y! - o.touch.y) * 0.8) * (0.85 + 0.3 * Math.abs(Math.sin(p[0] * 3 + p[1] * 5)))); } } });
      const cx = poly.reduce((a, q) => a + q[0], 0) / poly.length, cy = poly.reduce((a, q) => a + q[1], 0) / poly.length, front = new Soup(), rim = new Soup(), zf = o.z, zb = o.z - 0.13, k = 0.55 + r() * 0.45;
      const at = (q: P2, z: number) => V(q[0], q[1], z); poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length]!; front.tri(V(cx, cy, zf), at(a, zf), at(b, zf), 0x4c484f, k); front.tri(V(cx, cy, zb), at(b, zb), at(a, zb), 0x2a272d, k); rim.tri(at(a, zf), at(a, zb), at(b, zb), 0x5f5a62, k); rim.tri(at(a, zf), at(b, zb), at(b, zf), 0x5f5a62, k); });
      const room = Math.min(...poly.map(q => Math.hypot(q[0] - cx, q[1] - cy))); if (room > 0.3) for (let i = 0; i < 2; i++) front.stud(ID, cx + (r() - 0.5) * room, cy + (r() - 0.5) * room, zf + 0.04, 0.07, 0.07, 0.05, 0x77727b, 0.9);
      if (room > 0.45 && r() < 0.5) front.box(ID, cx, cy, zf + 0.05, room * 0.8, 0.13, 0.05, 0x6a656d, 0.9);
      const c = V(cx, cy, o.z - 0.065), rag = Math.min(cx - o.x + o.wide, o.x + o.wide - cx, (o.floor + o.high - cy) * 1.2), stays = cy > o.floor + 1.2 && r() < 1.15 - rag * 0.85, [v, wait] = fling(c), lie = o.floor + 0.07 + r() * 0.12, spin = (r() - 0.5) * 15 / (0.6 + room);
      const both = new Soup(); both.pos = [...front.pos, ...rim.pos]; both.col = [...front.col, ...rim.col]; const n0 = hot.length; piece(both, c, 0, v, spin, lie, wait, stays); for (let i = n0 + front.pos.length / 3; i < hot.length; i++) hot[i] = 1;
    }
  }
  const g = new BufferGeometry(), put = (k: string, a: number[], n: number) => g.setAttribute(k, new BufferAttribute(new Float32Array(a), n)); put('position', pos, 3); put('color', col, 3); g.computeVertexNormals(); put('hot', hot, 1); put('home', C, 4); put('flung', S, 4); put('turn', W, 4);
  const m = new MeshStandardNodeMaterial({ roughness: 0.6, metalness: 0.35, vertexColors: true, side: 2, fog: false }), home = attribute<'vec4'>('home', 'vec4'), flung = attribute<'vec4'>('flung', 'vec4'), turn = attribute<'vec4'>('turn', 'vec4'), t = max(age.sub(flung.w), 0), fly = min(t, home.w), after = t.sub(home.w).max(0), slid = after.mul(-4).exp().oneMinus().mul(turn.z);
  const done = home.w.greaterThan(0.001).select(fly.div(home.w.max(0.001)), float(0)), a = turn.x.mul(done), b = turn.y.mul(done), ca = a.cos(), sa = a.sin(), cb = b.cos(), sb = b.sin();
  // Its own plane first, then over and over about the level line, and so it always comes down flat.
  const swing = (p: typeof positionGeometry | typeof normalGeometry) => { const x = p.x.mul(cb).sub(p.y.mul(sb)), y = p.x.mul(sb).add(p.y.mul(cb)); return vec3(x, y.mul(ca).sub(p.z.mul(sa)), y.mul(sa).add(p.z.mul(ca))); };
  const drift = vec3(flung.x, 0, flung.z).mul(fly.add(slid)), rise = flung.y.mul(fly).sub(fly.mul(fly).mul(G / 2)); 
  // A piece in the air goes round the lens and never through it; once it lies, it lies.
  const mid = home.xyz.add(drift).add(vec3(0, rise, 0)), off = mid.sub(cameraPosition), near = off.length().max(0.05), clear = off.div(near).mul(max(0, float(3.2).sub(near))).mul(smoothstep(0, 0.35, home.w.sub(fly)));
  m.positionNode = swing(positionGeometry).add(mid).add(clear); m.normalNode = transformNormalToView(swing(normalGeometry)).normalize();
  const n = mx_fractal_noise_float(positionGeometry.add(home.xyz).mul(1.7), 3, 2.3, 0.55, 1); m.colorNode = vertexColor().rgb.mul(n.mul(0.6).add(0.9)); const glow = attribute<'float'>('hot', 'float'), cool = home.w.greaterThan(0.001).select(smoothstep(6, 0, age), smoothstep(26, 0, age)), bright = smoothstep(0.7, 0, age);
  m.emissiveNode = mix(color(0xff5a18), color(0xffb765), bright).mul(glow.mul(cool.mul(cool).mul(0.8).add(bright.mul(0.9)).mul(n.add(0.7).clamp(0.15, 1.2))).add(bright.mul(smoothstep(0.45, 0.8, n.add(0.5))).mul(0.8)));
  const mesh = new Mesh(g, m); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.visible = false; 
  // Before it goes, the light runs out through it from the tip of the rod.
  const lines = new BufferGeometry(); lines.setAttribute('position', new BufferAttribute(new Float32Array(seam), 3)); lines.setAttribute('run', new BufferAttribute(new Float32Array(run), 1)); const lit = new MeshBasicNodeMaterial({ fog: false, side: 2, transparent: true, depthWrite: false, blending: AdditiveBlending }), far = attribute<'float'>('run', 'float'), front = split.sub(far);
  lit.colorNode = mix(color(0xff7a22), color(0xffe9bd), smoothstep(4, 0, front)).mul(smoothstep(3, 0, front).mul(3).add(smoothstep(4, 14, front).mul(3)).add(1.8)); lit.opacityNode = smoothstep(0, 0.35, front); const cracks = new Mesh(lines, lit); cracks.frustumCulled = false; cracks.visible = false; cracks.renderOrder = 3;
  return { mesh, age, cracks, split };
}
