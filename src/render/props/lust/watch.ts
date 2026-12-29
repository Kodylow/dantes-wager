import { AdditiveBlending, BufferAttribute, BufferGeometry, CircleGeometry, CatmullRomCurve3, ConeGeometry, DoubleSide, Group, Mesh, MeshBasicNodeMaterial, PlaneGeometry, Vector3, type Node } from 'three/webgpu';
import { color, normalView, positionViewDirection, positionWorld, smoothstep, time, uniform, uv, vec3 } from 'three/tsl';
import { mx_noise_float } from '../../noise.ts';
import level from '../../../levels/lust.ts';
import { MINOS, PILLAR } from '../../../levels/lust/plan.ts';
import type { Tick } from '../types.ts';
import { hide } from './matter.ts';
import { tint } from './sculpt.ts';
/** Where his sight comes from: the dark under the crown. */
const EYE = new Vector3(MINOS.x, MINOS.y + 36.2, MINOS.z + 9.5), UP = new Vector3(0, 1, 0);
type F = Node<'float'>;
const pale = (gain: F, shape: F) => { const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, fog: false }); m.colorNode = color(0xd2dcf4).mul(gain).mul(shape); return m; };
/** His glance: a shaft of pale light that comes up dimly a second before it can hurt. */
export function gaze(): Group {
  const g = new Group(), marks = level.hazards.filter(h => h.id.startsWith('gaze'));
  const shaft = (to: Vector3, wide: number) => { const gain = uniform(0), d = to.clone().sub(EYE), l = d.length(), geo = new ConeGeometry(wide, l, 40, 1, true).translate(0, -l / 2, 0), m = new Mesh(geo, pale(gain, smoothstep(0, 1, uv().y).mul(0.6).add(0.12).mul(normalView.dot(positionViewDirection).abs().pow(2.6)).mul(mx_noise_float(positionWorld.mul(vec3(0.22, 0.1, 0.22)).add(vec3(0, time.mul(0.25), 0))).mul(0.55).add(0.8)))); m.quaternion.setFromUnitVectors(UP, d.clone().negate().normalize()); m.position.copy(EYE); m.renderOrder = 4; g.add(m); return { m, gain }; };
  const rays = marks.map(h => { const c = h.zone.c, r = shaft(new Vector3(c.x, c.y - h.zone.h.y, c.z), h.zone.h.x * 0.95), glow = uniform(0), pool = new Mesh(new PlaneGeometry(h.zone.h.x * 2, h.zone.h.z * 2).rotateX(-Math.PI / 2), pale(glow, smoothstep(0.5, 0.1, uv().sub(0.5).length()))); pool.position.set(c.x, c.y - h.zone.h.y + 0.95, c.z); g.add(pool); return { id: h.id, ...r, pool, glow }; });
  const follow = shaft(new Vector3(MINOS.x, MINOS.y + 30, MINOS.z + 30), 1.3), q = new Vector3();
  const tick: Tick = (_t, dt, sim, scene) => {
    for (const r of rays) { const h = sim.hazards.find(x => x.id === r.id), want = scene || !h ? 0 : h.phase === 'on' ? 0.55 : h.phase === 'warn' ? 0.05 + 0.12 * (1 - h.left / h.hazard.warn) : 0; r.gain.value += (want - r.gain.value) * (1 - Math.exp(-dt * (want > r.gain.value ? 16 : 7))); const lit = scene || !h ? 0 : h.phase === 'on' ? 0.7 : h.phase === 'warn' ? 0.12 + 0.3 * (1 - h.left / h.hazard.warn) : 0; r.glow.value += (lit - r.glow.value) * (1 - Math.exp(-dt * 12)); r.pool.visible = r.glow.value > 0.004; r.m.visible = r.gain.value > 0.004; }
    // Carried past him, the player is looked at, and let go by.
    const P = sim.player.p, seen = !scene && sim.player.on?.id === 'tail-tip' && P.z > MINOS.z + 12; q.set(P.x, P.y + 0.6, P.z).sub(EYE); const l = q.length(); follow.m.scale.setScalar(l / 21.3); follow.m.quaternion.setFromUnitVectors(UP, q.negate().normalize()); follow.gain.value += ((seen ? 0.1 : 0) - follow.gain.value) * (1 - Math.exp(-dt * 3)); follow.m.visible = follow.gain.value > 0.004;
  }; g.userData.tick = tick; return g;
}
/** A length of living tail, laid again each frame through a few points. */
class Bight {
  mesh: Mesh; private pos: BufferAttribute; private nor: BufferAttribute; private curve = new CatmullRomCurve3([]); private n = 96; private r = 18; private wide: (u: number) => number;
  constructor(wide: (u: number) => number) {
    this.wide = wide; const { n, r } = this, geo = new BufferGeometry(), idx: number[] = []; geo.setAttribute('position', new BufferAttribute(new Float32Array((n + 1) * r * 3), 3)); geo.setAttribute('normal', new BufferAttribute(new Float32Array((n + 1) * r * 3), 3));
    for (let i = 0; i < n; i++) for (let j = 0; j < r; j++) { const o = i * r, k = (j + 1) % r; idx.push(o + j, o + r + j, o + k, o + k, o + r + j, o + r + k); } geo.setIndex(idx);
    const lie: number[] = [], way: number[] = [], open: number[] = []; for (let i = 0; i <= n; i++) for (let j = 0; j < r; j++) { const b = j / r * Math.PI * 2, w = wide(i / n); lie.push(Math.cos(b) * w * 1.3, Math.sin(b) * w * 0.62, i * 0.75); way.push(Math.cos(b), Math.sin(b), 0); open.push(0.45 + 0.55 * Math.abs(Math.sin(i * 0.9)) ** 0.5, 0); }
    geo.setAttribute('aRest', new BufferAttribute(new Float32Array(lie), 3)); geo.setAttribute('aWay', new BufferAttribute(new Float32Array(way), 3)); geo.setAttribute('aSkin', new BufferAttribute(new Float32Array(open), 2)); this.mesh = new Mesh(tint(geo, 0xffffff, 0), hide(true)); this.pos = this.mesh.geometry.getAttribute('position') as BufferAttribute; this.nor = this.mesh.geometry.getAttribute('normal') as BufferAttribute; this.mesh.frustumCulled = false; this.mesh.castShadow = true;
  }
  lay(pts: Vector3[]) {
    const { n, r, curve } = this, T = new Vector3(), S = new Vector3(), U = new Vector3(), q = new Vector3(); curve.points = pts;
    for (let i = 0; i <= n; i++) {
      const u = i / n, w = this.wide(u) * (0.9 + 0.1 * Math.abs(Math.sin(i * 0.9)) ** 0.45); curve.getPoint(u, q); curve.getTangent(u, T); S.crossVectors(T, UP).normalize(); U.crossVectors(S, T);
      for (let j = 0; j < r; j++) { const b = j / r * Math.PI * 2, c = Math.cos(b), s = Math.sin(b), k = i * r + j; this.nor.setXYZ(k, S.x * c + U.x * s, S.y * c + U.y * s, S.z * c + U.z * s); this.pos.setXYZ(k, q.x + S.x * c * w * 1.3 + U.x * s * w * 0.62, q.y + S.y * c * w * 1.3 + U.y * s * w * 0.62, q.z + S.z * c * w * 1.3 + U.z * s * w * 0.62); }
    }
    this.pos.needsUpdate = this.nor.needsUpdate = true;
  }
}
/** The loose end that carries the player, and the bight that falls on his shoulders. */
export function restless(): Group {
  const g = new Group(), end = new Bight(u => u < 0.86 ? 1.55 : 1.55 * Math.sqrt(Math.max(0.0004, (1 - u) / 0.14))), solid = level.solids.find(s => s.id === 'tail-tip')!, root = new Vector3(PILLAR.x + 7.6, PILLAR.y + 10.4, PILLAR.z - 1), a = new Vector3(), b = new Vector3(), c = new Vector3(), d = new Vector3();
  const lashes = level.hazards.filter(h => h.id.startsWith('lash')).map(h => { const t = new Bight(u => 0.5 + 1.15 * Math.sin(Math.min(1, u * 1.15) * Math.PI * 0.5) * Math.min(1, Math.sqrt(Math.max(0.0004, (1 - u) / 0.16)))); g.add(t.mesh);
    // Its shadow gathers on the stone before it falls, for a player whose camera is looking down.
    const m = new MeshBasicNodeMaterial({ color: 0x05030a, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), shade = new Mesh(new CircleGeometry(1, 28).rotateX(-Math.PI / 2), m); shade.position.set(h.zone.c.x, h.zone.c.y - 1.2 + 0.03, h.zone.c.z); shade.visible = false; g.add(shade);
    return { id: h.id, t, c: h.zone.c, k: 0, shade, m, dark: 0 }; }); g.add(end.mesh);
  const tick: Tick = (now, dt, sim, scene) => {
    end.mesh.visible = !scene; for (const q of lashes) q.t.mesh.visible = !scene;
    const m = sim.movers.find(x => x.solid === 'tail-tip'), p = m?.c ?? solid.c, v = m?.vel ?? { x: 0, z: 0 }; d.set(p.x, p.y - 0.1, p.z); const far = root.distanceTo(d), slack = Math.max(0, 46 - far) * 0.24;
    const run = Math.hypot(v.x, v.z), fx = run > 0.3 ? v.x / run : 0, fz = run > 0.3 ? v.z / run : 0; b.copy(d).add(new Vector3(8 - fx * 4, -1.2, 6 - fz * 4)); a.lerpVectors(root, d, 0.45); a.y += slack + 1 + Math.sin(now * 0.8) * 0.4; a.z += 9;
    end.lay([root, a, b, d.clone(), d.clone().add(new Vector3(-3.4 + fx, 0.1, -1.6 + fz)), d.clone().add(new Vector3(-5.4 + fx, 1.1 + Math.sin(now * 1.7) * 0.3, -1.2 + fz))]);
    for (const q of lashes) {
      const h = sim.hazards.find(x => x.id === q.id), want = !h ? 0 : h.phase === 'on' ? 1 : h.phase === 'warn' ? -0.25 : 0; q.k += (want - q.k) * (1 - Math.exp(-dt * (h?.phase === 'on' ? 26 : 4))); q.dark += ((h?.phase === 'warn' || h?.phase === 'on' ? 1 : 0) - q.dark) * (1 - Math.exp(-dt * 3.2)); q.shade.visible = !scene && q.dark > 0.02; q.m.opacity = q.dark * 0.8; q.shade.scale.set(0.5 + 1.2 * q.dark, 1, 0.8 + 1.9 * q.dark); const lift = 5.4 * (1 - q.k), s = Math.sign(q.c.x - MINOS.x);
      const back = new Vector3(q.c.x + s * 4, MINOS.y + 12, MINOS.z - 17), arch = new Vector3(q.c.x + s * 3, q.c.y + 5 + lift * 0.7, q.c.z - 8), hit = new Vector3(q.c.x, q.c.y - 0.4 + lift, q.c.z - 0.6); c.copy(hit).add(new Vector3(-s * 1.4, -0.3 + lift * 0.25, 3.2)); q.t.lay([back, new Vector3(q.c.x + s * 6, q.c.y - 5, MINOS.z - 15), arch, hit, c.clone()]);
    }
  }; g.userData.tick = tick; return g;
}
