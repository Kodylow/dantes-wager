import { Group, IcosahedronGeometry, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, PlaneGeometry } from 'three/webgpu';
import { color, float, mix, positionGeometry, smoothstep, uniform } from 'three/tsl';
import type { Tick } from '../types.ts';
/** "Huge hail" (6.10): each ground strike is seen coming. A shadow closes on the spot, then a load of ice lands in it. */
export function hail(): Group {
  const g = new Group(), ice = new MeshStandardNodeMaterial({ color: 0xc4d6d8, roughness: 0.28, flatShading: true }), lump = new IcosahedronGeometry(1, 1), a = lump.attributes.position, disc = new PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  for (let i = 0; i < a.count; i++) { const k = 0.86 + 0.28 * Math.abs(Math.sin(a.getX(i) * 7.1 + a.getY(i) * 5.3 + a.getZ(i) * 9.7)); a.setXYZ(i, a.getX(i) * k, a.getY(i) * k, a.getZ(i) * k); }
  const pool = Array.from({ length: 5 }, () => {
    const near = uniform(0), m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), r = positionGeometry.xz.length(), rim = smoothstep(0.86, 0.95, r).mul(smoothstep(1, 0.96, r));
    m.colorNode = mix(color(0x020303), color(0xb8d4d6), rim); m.opacityNode = smoothstep(1, float(0.75).sub(near.mul(0.5)), r).mul(near.mul(0.75).add(0.1)).add(rim.mul(0.7));
    const mark = new Mesh(disc, m), load = new Group(); mark.renderOrder = 2;
    for (const [x, y, z, s] of [[0, 0, 0, 0.62], [0.7, 0.8, 0.3, 0.34], [-0.6, 1.3, -0.5, 0.4], [0.2, 2, 0.8, 0.26], [-0.8, 2.6, 0.5, 0.22], [0.9, 3, -0.7, 0.28]]) { const o = new Mesh(lump, ice); o.position.set(x, y, z); o.scale.setScalar(s); o.rotation.set(x * 9, y * 5, z * 7); o.castShadow = true; load.add(o); }
    g.add(mark, load); return { near, mark, load, left: 0 };
  });
  g.userData.tick = ((_t, dt, sim) => pool.forEach((p, i) => {
    const s = sim.strikes[i], cloud = sim.level.strikes.length && s && s.r < 3; p.mark.visible = !!s; if (s) { p.mark.position.set(s.p.x, s.p.y + 0.06, s.p.z); p.mark.scale.setScalar(s.r); p.near.value = Math.min(1, s.t / s.dur); }
    const away = s ? s.dur - s.t : 9; if (cloud && away < 0.75) { p.load.visible = true; p.left = 0.9; p.load.position.set(s.p.x + away * 3, s.p.y + 0.35 + away * 34, s.p.z + away * 2); p.load.scale.setScalar(1); }
    else { p.left -= dt; p.load.visible = p.left > 0; p.load.scale.set(1.25, Math.max(0.05, p.left), 1.25); }
  })) as Tick;
  return g;
}
