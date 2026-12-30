import { AdditiveBlending, Color, DoubleSide, Mesh, MeshBasicNodeMaterial, PlaneGeometry, type Scene } from 'three/webgpu';
import { float, length, mix, positionLocal, smoothstep, time, uniform, vec2, vec3 } from 'three/tsl';
import type { Sim } from '../../sim/sim.ts';
import { executionOf } from '../../sim/combat/executions.ts';
import type { SimEvent } from '../../sim/types.ts';
import type { Voice } from '../../sim/warrior/canto.ts';
import { mx_noise_float } from '../noise.ts';

/** The colours Beatrice wears: a white veil, a green mantle, a dress of living flame (Purg. 30.31-33). Faith the sword, hope the spear, love the chain. The open hand is gold. */
export const HUE: Record<string, number> = { blade: 0xfff2d8, spear: 0x59f0a0, chain: 0xff4326, hand: 0xffb836 };
export const hueOf = (v: Voice) => HUE[v.split(':')[0]!]!;
/** Corners of the figure, by the n-th side: three sides to a triangle, and each triangle turned forty degrees from the last. */
export const cornerOf = (k: number, i: number): [number, number] => { const a = (i % 3) * 2 * Math.PI / 3 + k * 2 * Math.PI / 9; return [Math.sin(a), -Math.cos(a)]; };
const R = 1.9, WIDE = 10;
/** The measure, drawn on the ground about him: one side for each line that rhymes, three triangles, and the circle. */
export class Star {
  private mesh: Mesh; private side = Array.from({ length: 10 }, () => uniform(0)); /** How hot each side still is: struck white, it dies down to an ember that a fight can be read over. */ private heat = Array.from({ length: 10 }, () => uniform(0)); private hue = Array.from({ length: 10 }, () => uniform(new Color(1, 1, 1))); private burst = Array.from({ length: 4 }, () => uniform(0)); private at = Array.from({ length: 4 }, () => 99); private far = [3, 4, 5, 9]; /** Seconds since anybody was left to fight. */ private calm = 0; private dead = 0; private scene: Scene;
  constructor(scene: Scene) {
    this.scene = scene; const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), p = positionLocal.xz, /* Cut into the floor and burning there: broken by the grain of the stone, and never quite still. */ grain = mx_noise_float(vec3(p.x.mul(7), p.y.mul(7), time.mul(0.9))).mul(0.75).add(0.95).mul(mx_noise_float(vec3(p.x.mul(26), p.y.mul(26), time.mul(2.6))).mul(0.5).add(1)).clamp(0.12, 2);
    /* A line drawn with a rule is a beam of light. This one is a crack that burns: it wanders by a finger's breadth, swells and pinches, and is out in places. */ const stray = mx_noise_float(vec3(p.x.mul(6), p.y.mul(6), 3)).mul(0.03).add(mx_noise_float(vec3(p.x.mul(23), p.y.mul(23), 7)).mul(0.014)), alight = smoothstep(-0.55, 0.35, mx_noise_float(vec3(p.x.mul(3.6), p.y.mul(3.6), time.mul(0.35)))).mul(0.9).add(0.1);
    const embers = smoothstep(0.35, 0.75, mx_noise_float(vec3(p.x.mul(5), p.y.mul(5), time.mul(0.6))).mul(0.5).add(0.5)).mul(0.2).add(0.05);
    /** Metres from here to the side between two corners, at this size, and how far along it. */
    const seg = (a: [number, number], b: [number, number], size: ReturnType<typeof float>) => { const A = vec2(a[0], a[1]).mul(size), d = vec2(b[0] - a[0], b[1] - a[1]).mul(size), q = p.sub(A), u = q.dot(d).div(d.dot(d)).clamp(0, 1); return { d: length(q.sub(d.mul(u))), u }; };
    const line = (d: ReturnType<typeof float>, w: number) => smoothstep(w, w * 0.15, d.add(stray).abs()).mul(alight).mul(1.25).add(float(w).div(d.add(w)).pow(2.2).mul(alight.mul(0.35))); let c = vec3(0, 0, 0) as unknown as ReturnType<typeof vec3>;
    for (let i = 0; i < 9; i++) { const k = Math.floor(i / 3), s = seg(cornerOf(k, i % 3), cornerOf(k, i % 3 + 1), float(R) as never); /* It is drawn from one corner to the other, not switched on. */ const drawn = smoothstep(s.u.sub(0.04), s.u.add(0.0), this.side[i]!.clamp(0, 1.05)); c = c.add(vec3(this.hue[i]! as never).mul(line(s.d as never, 0.022)).mul(drawn).mul(smoothstep(0, 0.06, this.side[i]!)).mul(embers.add(this.heat[i]!)).mul(mix(vec3(1, 0.42, 0.16), vec3(1, 1, 1), this.heat[i]!.clamp(0, 1)))) as never; }
    const r = length(p); c = c.add(vec3(1, 0.86, 0.55).mul(line(r.sub(R).abs() as never, 0.03)).mul(this.side[9]!).mul(embers.add(this.heat[9]!))) as never;
    for (let k = 0; k < 3; k++) { const b = this.burst[k]!, size = b.mul(this.far[k]! * 1.25).add(0.2), near = [0, 1, 2].map(i => seg(cornerOf(k, i), cornerOf(k, i + 1), size as never).d).reduce((a, d) => a.min(d) as never), fade = b.mul(12).clamp(0, 1).mul(b.oneMinus().clamp(0, 1).pow(1.3)); c = c.add(vec3(this.hue[k * 3]! as never).mul(line(near as never, 0.07)).mul(fade).mul(2.2)) as never; }
    { const b = this.burst[3]!, fade = b.mul(12).clamp(0, 1).mul(b.oneMinus().clamp(0, 1)); c = c.add(vec3(1, 0.85, 0.5).mul(line(r.sub(b.mul(this.far[3]!)).abs() as never, 0.12)).mul(fade).mul(3)) as never; }
    m.colorNode = c.mul(grain).mul(smoothstep(WIDE, WIDE - 1.5, r)); this.mesh = new Mesh(new PlaneGeometry(WIDE * 2, WIDE * 2).rotateX(-Math.PI / 2), m); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 3; scene.add(this.mesh);
  }
  /** Heard once each, whatever the frame rate. */
  hear(e: SimEvent) { if (e.t === 'verse') { if (e.kind === 'tercet') { this.at[e.n / 3 - 1] = 0; } if (e.kind === 'canto') { this.at[3] = 0; this.dead = 1; for (let k = 0; k < 3; k++) this.at[k] = 0; } if (e.voice && e.n) this.hue[e.n - 1]!.value.setHex(hueOf(e.voice)); } }
  update(sim: Sim, dt: number) {
    this.calm = sim.inCombat || sim.guardians.active ? 0 : this.calm + dt; /* The fight over, what was begun goes out: a line on the floor must not walk about after him. */ const L = this.calm > 1.2 ? [] : sim.warrior.canto.lines, P = sim.player; L.forEach((v, i) => this.hue[i]!.value.setHex(hueOf(v))); this.dead = Math.max(0, this.dead - dt * 1.1); let any = this.dead > 0;
    this.side.forEach((s, i) => { const want = this.dead > 0 ? this.dead : i < L.length ? 1.05 : 0, h = this.heat[i]!; if (want > 0 && s.value <= 0.01) h.value = 1; else h.value *= Math.exp(-dt * 3.2); if (this.dead > 0) h.value = Math.max(h.value, this.dead); s.value = want > s.value ? Math.min(want, s.value + dt * 7) : Math.max(want, s.value - dt * 5); any ||= s.value > 0.01; }); this.burst.forEach((b, i) => { this.at[i]! += dt / (i === 3 ? 0.75 : 0.5); b.value = Math.min(1, 1 - (1 - Math.min(1, this.at[i]!)) ** 2.2); if (b.value >= 1) b.value = 0; else any = true; });
    this.mesh.visible = any && !sim.cutscene && !(P.fin && executionOf(P.fin.id)) /* nothing is written on the floor under a long finisher: it reads as a rod lying there */; if (!this.mesh.visible) return; const k = 1 - Math.exp(-dt * 14), M = this.mesh.position, g = sim.world.ground(P.p.x, P.p.z, P.p.y + 0.3, 0.2)?.y ?? P.p.y; if (Math.hypot(M.x - P.p.x, M.z - P.p.z) > 6) M.set(P.p.x, g + 0.05, P.p.z); M.x += (P.p.x - M.x) * k; M.z += (P.p.z - M.z) * k; M.y = g + 0.05;
  }
  dispose() { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); }
}
