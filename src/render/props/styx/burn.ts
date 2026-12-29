import { type Node, AdditiveBlending, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshBasicNodeMaterial, PlaneGeometry, PointLight, Float32BufferAttribute } from 'three/webgpu';
import { attribute, cameraPosition, color, mix, positionGeometry, positionWorld, sin, smoothstep, time, uniform, uv, vec3, vec2 } from 'three/tsl';
import level, { BURN, SEA } from '../../../levels/styx.ts';
import { Path } from '../../../sim/path.ts';
import type { Tick } from '../types.ts';
import { mx_fractal_noise_float, mx_noise_float } from '../../noise.ts';

/** The burning under the wall. The simulation owns one number, how far along the road the fire has come, and everything here is lit by it:
 *  each flame knows how far along the road it stands, and wakes, towers and settles as the front goes by. */
const FACE = -322 - SEA, front = uniform(-1e3), power = uniform(0);
const zoneOf = (id: string) => level.hazards.find(h => h.id === id)!.zone;
/** Metres the front has gone past, softened by noise baked into `lag`. */
const past = (s: Node<'float'>) => front.sub(s);

export function burn(r: () => number): Group {
  const g = new Group(), path = new Path(BURN.path), field: { x: number; z: number; s: number }[] = [];
  const along = (x: number, z: number) => { const p = { x, y: 1.6, z }, s = path.near(p), off = path.off(p, s), wall = Math.min(1, Math.max(0, (path.at(s).z - z - 5) / 11)); return s + off * 0.32 - wall * wall * (3 - 2 * wall) * 62; };   // It spreads from the wall, so it is ahead of him on that side and closing.

  // The scum on the moat, alight: a sheet that glows in cracks.
  const W = 124, D = 64, cx = -126, cz = -292 - SEA, sheet = new PlaneGeometry(W, D, 58, 32).rotateX(-Math.PI / 2), pos = sheet.attributes.position, at = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) at[i] = along(pos.getX(i) + cx, pos.getZ(i) + cz);
  sheet.setAttribute('aS', new Float32BufferAttribute(at, 1));
  const glow = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false, blending: AdditiveBlending });
  {
    const p = positionWorld, d = past(attribute<'float'>('aS', 'float')).add(mx_noise_float(p.mul(0.4)).mul(3)), n = mx_fractal_noise_float(vec3(p.x.mul(0.5), time.mul(0.5), p.z.mul(0.5)), 3, 2.2, 0.55, 1), lit = smoothstep(0, 2.5, d), edge = lit.mul(smoothstep(14, 1, d));
    const rim = smoothstep(0, 0.12, uv().x).mul(smoothstep(1, 0.88, uv().x)).mul(smoothstep(0, 0.15, uv().y));
    glow.colorNode = mix(color(0xb81c02), color(0xff9a3a), smoothstep(-0.1, 0.55, n)); glow.opacityNode = smoothstep(-0.35, 0.5, n).mul(lit.mul(0.45).add(edge.mul(0.5))).add(smoothstep(-26, 0, d).mul(0.13).mul(n.mul(0.6).add(0.7))).mul(rim).mul(power);
  }
  const water = new Mesh(sheet, glow); water.position.set(cx, 0.09, cz); water.renderOrder = 2; g.add(water);

  /** Upright quads that turn to the eye about their own height. `a` holds x, y, z, and s; `b` holds width, height, seed. */
  const sprites = (n: number, make: (i: number) => [number, number, number, number, number, number, number]) => {
    const q = new PlaneGeometry(1, 1, 1, 6).translate(0, 0.5, 0), o = new InstancedBufferGeometry(); o.index = q.index; o.setAttribute('position', q.attributes.position); o.setAttribute('uv', q.attributes.uv); o.setAttribute('normal', q.attributes.normal);
    const a = new Float32Array(n * 4), b = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const [x, y, z, s, w, h, k] = make(i); a.set([x, y, z, s], i * 4); b.set([w, h, k], i * 3); }
    o.setAttribute('a', new InstancedBufferAttribute(a, 4)); o.setAttribute('b', new InstancedBufferAttribute(b, 3)); o.instanceCount = n; return o;
  };
  const A = attribute<'vec4'>('a', 'vec4'), B = attribute<'vec3'>('b', 'vec3'), eye = cameraPosition.xz.sub(A.xz).normalize(), side = vec3(eye.y, 0, eye.x.negate());

  // Flames over the water: they leap as the front arrives, twice a man's height and more, then burn low and steady.
  while (field.length < 460) { const x = cx + (r() - 0.5) * (W - 8), z = cz + (r() - 0.5) * (D - 10); const s = along(x, z); if (z < FACE + 1 || x < -164 && z > -284 - SEA) continue; field.push({ x, z, s }); }
  const fire = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false, side: 2, blending: AdditiveBlending });
  {
    const d = past(A.w), up = smoothstep(-0.5, 2, d), tall = up.mul(smoothstep(16, 2, d).mul(0.75).add(0.25)).mul(power), y = positionGeometry.y, t = time.mul(1.5).add(B.z.mul(40));
    const sway = mx_noise_float(vec3(t, y.mul(1.4).sub(t), B.z.mul(9))).mul(y).mul(0.9);
    fire.positionNode = A.xyz.add(side.mul(positionGeometry.x.mul(B.x).add(sway))).add(vec3(0, y.mul(B.y).mul(tall), 0));
    const u = uv(), n = mx_fractal_noise_float(vec3(u.x.mul(2.6).add(B.z.mul(50)), u.y.mul(1.7).sub(t.mul(1.5)), B.z.mul(7)), 3, 2.3, 0.6, 1), body = n.mul(0.75).add(u.y.oneMinus().mul(1.15)).sub(u.x.sub(0.5).abs().mul(u.y.mul(1.7).add(1.3))), k = smoothstep(0.22, 0.85, body);
    fire.colorNode = mix(color(0xc01a02), color(0xffb050), smoothstep(0.35, 1.05, body)).mul(1.15); fire.opacityNode = k.mul(smoothstep(0, 0.08, u.y)).mul(smoothstep(0, 0.15, tall)).mul(0.62);
  }
  const flames = new Mesh(sprites(field.length, i => { const f = field[i]; return [f.x, -0.1, f.z, f.s, 2.6 + r() * 2.6, 4.5 + r() * 5, r()]; }), fire); flames.frustumCulled = false; flames.renderOrder = 4; g.add(flames);

  // The seams of the wall, opening one after another: fire comes down the iron and lands in the moat.
  const mouths = Array.from({ length: 9 }, (_, i) => -72 - i * 11.6), fall = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false, side: 2, blending: AdditiveBlending });
  {
    const d = past(A.w), y = positionGeometry.y, open = smoothstep(-74, -60, d).mul(power), t = time.add(B.z.mul(20)), drop = y.oneMinus(), out = drop.mul(drop).mul(2.4).add(0.3);
    // It pours from the top down as the seam opens.
    fall.positionNode = A.xyz.add(vec3(positionGeometry.x.mul(B.x).mul(drop.mul(0.9).add(0.55)), y.mul(B.y), out));
    const u = uv(), n = mx_fractal_noise_float(vec3(u.x.mul(5), u.y.mul(1.3).add(t.mul(1.7)), B.z.mul(9)), 4, 2.2, 0.58, 1), body = n.mul(0.6).add(0.62).sub(u.x.sub(0.5).abs().mul(1.7));
    fall.colorNode = mix(color(0xb01602), color(0xffc070), smoothstep(0.25, 0.95, body)).mul(1.3); fall.opacityNode = smoothstep(0.12, 0.6, body).mul(smoothstep(open.oneMinus().sub(0.05), open.oneMinus().add(0.12), u.y)).mul(smoothstep(1, 0.95, u.y)).mul(smoothstep(0, 0.05, open)).mul(0.85);
  }
  const falls = new Mesh(sprites(mouths.length, i => [mouths[i], 0, FACE + 0.7, path.near({ x: mouths[i], y: 1.6, z: -299 - SEA }), 5 + r() * 2.5, 15 + r() * 9, r()]), fall); falls.frustumCulled = false; falls.renderOrder = 3; g.add(falls);

  // Sparks, thrown ahead of it on the draught: the first warning.
  const spark = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false, side: 2, blending: AdditiveBlending });
  {
    const t = time.mul(B.z.mul(0.35).add(0.3)).add(B.z.mul(31)).fract(), d = past(A.w).add(9), on = smoothstep(0, 5, d).mul(smoothstep(34, 14, d)).mul(power), sw = vec3(sin(time.mul(2).add(B.z.mul(60))), 0, sin(time.mul(1.6).add(B.z.mul(90)))).mul(t);
    spark.positionNode = A.xyz.add(vec3(t.mul(-7), t.mul(B.y), t.mul(2.5))).add(sw).add(side.mul(positionGeometry.x.mul(B.x))).add(vec3(0, positionGeometry.y.mul(B.x).mul(1.6), 0));
    spark.colorNode = color(0xff8a30).mul(2); spark.opacityNode = smoothstep(0.5, 0.1, uv().sub(vec2(0.5)).length()).mul(on).mul(smoothstep(0, 0.1, t)).mul(t.oneMinus());
  }
  const sparks = new Mesh(sprites(420, () => { const f = field[Math.floor(r() * field.length)]; return [f.x, 0.3, f.z, f.s, 0.07 + r() * 0.08, 5 + r() * 9, r()]; }), spark); sparks.frustumCulled = false; sparks.renderOrder = 5; g.add(sparks);

  // The grate: its joints go from red to white through the warning, then the half that is about to breathe does.
  const lids = ['breath4', 'breath5'].map(id => {
    const z = zoneOf(id), heat = uniform(0), m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false, blending: AdditiveBlending }), p = positionWorld;
    const bar = (v: Node<'float'>) => smoothstep(0.34, 0.47, v.fract().sub(0.5).abs()), n = mx_fractal_noise_float(vec3(p.x.mul(0.7), time.mul(1.2), p.z.mul(0.7)), 2, 2.2, 0.55, 1);
    const net = bar(p.x.mul(1.1)).max(bar(p.z.mul(1.1))); m.colorNode = mix(color(0xc01c02), color(0xffa850), heat); m.opacityNode = net.mul(n.mul(0.5).add(0.75)).mul(heat.mul(0.95).add(0.07)).add(heat.mul(0.16)).mul(smoothstep(0, 0.04, uv().x)).mul(smoothstep(1, 0.96, uv().x)).mul(smoothstep(0, 0.05, uv().y)).mul(smoothstep(1, 0.95, uv().y));
    const o = new Mesh(new PlaneGeometry(z.h.x * 2, z.h.z * 2).rotateX(-Math.PI / 2), m); o.position.set(z.c.x, 11.045, z.c.z); o.renderOrder = 2; g.add(o); return { id, heat, o };
  });

  const light = new PointLight(0xff5a1c, 0, 60, 1.3); g.add(light); let rest = 0;
  g.userData.tick = ((t, dt, sim) => {
    const c = sim.chases.find(q => q.id === 'burn'), done = sim.fired.has('burn');
    for (const l of lids) { const h = sim.hazards.find(q => q.id === l.id); if (h) { const warm = h.phase === 'on' ? 1 : h.phase === 'warn' ? 0.25 + 0.6 * (1 - h.left / h.hazard.warn) : 0; l.heat.value += (warm - l.heat.value) * Math.min(1, dt * (warm > l.heat.value ? 14 : 4)); } l.o.visible = Math.abs(sim.player.p.x + 65) < 60 && sim.player.p.z < -400; }
    if (!c) return;
    // Once he is off the road it burns down, and leaves the moat smouldering.
    rest = c.on ? 0 : done ? rest + dt : 0; power.value = c.on ? 1 : done ? Math.max(0, 1 - rest / 14) : 0; front.value = c.on || done ? c.s + rest * 5 : -1e3;
    const near = power.value > 0.01; water.visible = flames.visible = falls.visible = sparks.visible = near;
    light.intensity = near ? (520 + Math.sin(t * 13) * 60 + Math.sin(t * 7.3) * 50) * power.value : 0; if (near) { const p = path.at(Math.max(-14, front.value - 4)); light.position.set(p.x, 5.5, p.z - 3); }
  }) satisfies Tick;
  return g;
}
