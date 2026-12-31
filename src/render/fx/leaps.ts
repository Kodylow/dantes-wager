import { BufferAttribute, BufferGeometry, DoubleSide, InstancedBufferAttribute, MeshStandardNodeMaterial, RepeatWrapping, SRGBColorSpace, TextureLoader, type Mesh, type Node, type Texture, Vector3 } from 'three/webgpu';
import { attribute, cameraPosition, cross, faceDirection, Fn, float, mix, normalize, positionGeometry, positionWorld, select, sin, texture, transformNormalToView, uniform, uv, varying, vec2, vec3 } from 'three/tsl';
import type { Sim } from '../../sim/sim.ts';
import type { Leap, V3 } from '../../sim/types.ts';
import { across, brink, clearFall, offered } from '../../sim/offer.ts';
import { rng } from '../../sim/math.ts';
import { drawn, type Env, ramp, strip } from './env.ts';

/** Leaves of one leap: lying in the heap, falling the way he will fall, running over the ground to the brink. */
const ORIGIN = { x: 0, y: 0, z: 0 }, N = { heap: 420, fall: 90, run: 40, mark: 30 }, WIDE = 2.8, TALL = 0.95;
/** How far from `o` leaves can lie on this side before the ground ends, up to `most`. */
const lies = (sim: Sim, o: V3, x: number, z: number, most: number, step: number) => { let d = 0; for (; d < most; d += 0.2) { const y = sim.world.ground(o.x + x * (d + 0.2), o.z + z * (d + 0.2), o.y + step + 0.05, 0.05)?.y; if (y === undefined || Math.abs(y - o.y) > step) break; } return Math.min(d, most); };
/** How wide a heap is: a long way down it must be a great one, or it is not seen from where he stands. */ const wideOf = (s: Sign) => Math.min(s.room, WIDE * (1 + Math.min(1, Math.max(0, (s.p.y > -5e3 ? s.p.y - s.leap.to.y : 0) - 18) / 50)));
/** 0 leaves, 1 ash, 2 snow. */ const stuff = (l: Leap) => l.into === 'ash' ? 1 : l.into === 'snow' ? 2 : 0;
const isAsh = (k: Node<'float'>) => k.min(k.sub(2).abs()).clamp(0, 1), isSnow = (k: Node<'float'>) => k.sub(1).clamp(0, 1);
type F = Node<'float'>; type V = Node<'vec3'>;
export interface Sign { /** The middle distance from the heap's heart to the end of its ground. */ room: number; leap: Leap; p: V3; dir: { x: number; z: number }; bend: number }
/** Where every leap of the level begins, and how it bends. A leap from something that moves has no brink to mark, only a landing. */
export function signs(sim: Sim): Sign[] {
  return sim.level.leaps.map(leap => { const b = brink((x, z, y) => sim.world.ground(x, z, y), leap), p = b?.p ?? { ...leap.zone.c, y: leap.zone.c.y - 1e4 }; const room = [...Array(12)].map((_, i) => lies(sim, leap.to, Math.cos(i * Math.PI / 6), Math.sin(i * Math.PI / 6), 6, 0.9)).sort((a, b) => a - b)[4]; return { room: Math.max(1.6, room), leap, p, dir: b?.dir ?? { x: 0, z: -1 }, bend: b ? clearFall(q => sim.world.blocked(q.x, q.y + 0.3, q.z, 0.25, 1.2), p, leap.to) : 1 }; });
}
/** The sign of a leap of faith, one for the whole of Hell: "as in the autumn-time the leaves fall off, first one and then another ... throw themselves from that margin one by one" (Inf. 3.112-116). A drift of leaves at the brink, leaves that run to it and go over, and the heap they have made below, which shows from above.
 *  When a press of jump would take him, they hurry and take the light. Placed once at load; only the shaders move them. */
export class Leaps {
  meshes: Mesh[] = []; private signs: Sign[]; private flow = uniform(0); private live = uniform(0); private which = uniform(-1); private spot = uniform(new Vector3(0, -1e4, 0)); private shown = uniform(0); private n = 0; private to = new Vector3(); private over: V3 | null = null; private env: Env; private pic: Texture; private all: Mesh | null = null;
  dispose() { this.pic.dispose(); }
  constructor(env: Env, sim: Sim) {
    this.env = env; this.pic = this.litter(); this.signs = signs(sim);
    this.all = drawn(this.leaves(), this.leafMaterial(), 0); this.all.receiveShadow = true; this.meshes = [this.all]; if (!this.signs.length) return; const heap = drawn(this.heaps(sim), this.heapMaterial(), 0); heap.receiveShadow = true; heap.frustumCulled = true; // static world-space vertices
    this.meshes = [this.all, heap]; 
  }
  update(sim: Sim, dt: number) {
    // A sign for the hand that plays: a scene has no use for it, and through a scene's long lens its leaves stand as high as a man.
    for (const m of this.meshes) m.visible = !sim.cutscene;
    // An ordinary gap: a few leaves settle on the far side where he would come down, while he stands before it and is let think.
    if (this.n++ % 6 === 0) this.over = sim.inCombat || sim.guardians.active ? null : across(sim); const o = this.over, w = this.spot.value, same = !!o && Math.hypot(o.x - w.x, o.y - w.y, o.z - w.z) < 0.9; if (o && this.shown.value < 0.06) w.set(o.x, o.y, o.z); else if (same) w.lerp(this.to.set(o.x, o.y, o.z), 1 - Math.exp(-dt * 6)); this.shown.value += ((same ? 1 : 0) - this.shown.value) * (1 - Math.exp(-dt * (same ? 6 : 12)));
    const down = sim.player.state === 'dive' ? sim.player.dive : null, l = down ? this.signs.find(s => Math.hypot(s.leap.to.x - down.x, s.leap.to.y - down.y, s.leap.to.z - down.z) < 0.1)?.leap ?? null : offered(sim), i = l ? this.signs.findIndex(s => s.leap === l) : -1;
    if (i >= 0 && i !== this.which.value && this.live.value < 0.15) this.which.value = i; const on = i >= 0 && i === this.which.value ? 1 : 0;
    this.live.value += (on - this.live.value) * (1 - Math.exp(-dt * (on ? 7 : 4))); this.flow.value += dt * (1 + 1.6 * this.live.value);
  }
  private leaves() {
    const g = strip(2, 5), each = N.heap + N.fall + N.run, n = this.signs.length * each + N.mark, from = new Float32Array(n * 4), to = new Float32Array(n * 4), by = new Float32Array(n * 4), seed = new Float32Array(n * 4), made = new Float32Array(n), R = rng(3112); let k = 0;
    const put = (s: Sign, i: number, kind: number) => { const f = s.p, t = s.leap.to, b = s.leap.by; from.set([f.x, f.y, f.z, i], k * 4); to.set([t.x, t.y, t.z, kind], k * 4); by.set(b ? [b.x, b.z, -1, wideOf(s)] : [s.dir.x, s.dir.z, s.bend, wideOf(s)], k * 4); seed.set([R(), R(), R(), R()], k * 4); made[k] = stuff(s.leap); k++; };
    this.signs.forEach((s, i) => { for (let j = 0; j < N.heap; j++) put(s, i, 0); const has = s.p.y > -5e3; for (let j = 0; j < N.fall; j++) put(s, i, has ? 1 : 0); for (let j = 0; j < N.run; j++) put(s, i, has ? 2 : 0); }); const none: Sign = { room: 1, leap: { zone: { c: ORIGIN, h: ORIGIN }, to: ORIGIN }, p: ORIGIN, dir: { x: 0, z: 1 }, bend: 1 }; for (let j = 0; j < N.mark; j++) put(none, -5, 3);
    for (const [name, a] of [['lFrom', from], ['lTo', to], ['lBy', by], ['lSeed', seed]] as const) g.setAttribute(name, new InstancedBufferAttribute(a, 4)); g.setAttribute('lMade', new InstancedBufferAttribute(made, 1)); g.instanceCount = n; return g;
  }
  private leafMaterial() {
    const E = this.env, pic = this.pic, m = new MeshStandardNodeMaterial({ roughness: 0.82, side: DoubleSide }), from = attribute('lFrom', 'vec4'), to = attribute('lTo', 'vec4'), by = attribute('lBy', 'vec4'), s = attribute('lSeed', 'vec4'), made = attribute('lMade', 'float'), ash = varying(isAsh(made), 'vLeafAsh'), snow = varying(isSnow(made), 'vLeafSnow'), kind = to.w, mine = select(from.w.sub(this.which).abs().lessThan(0.5), this.live, float(0));
    const nrm = varying(vec3(0, 1, 0), 'vLeafN'), dry = varying(float(0), 'vLeafDry'), lit = varying(float(0), 'vLeafLit');
    m.positionNode = Fn(() => {
      const a1 = s.x.mul(6.2832), p = vec3(0).toVar(), size = float(0.09).add(s.w.mul(s.w).mul(0.1)).mul(isAsh(made).mul(0.35).add(isSnow(made).mul(select(to.w.lessThan(0.5), 0.5, 0.2))).oneMinus()).toVar(), tilt = float(0).toVar(), roll = float(0).toVar(), yaw = s.y.mul(6.2832).toVar();
      // The path of the fall, as `falling` in the sim has it.
      const path = (u: F): V => {
        const y = from.y.add(to.y.sub(from.y).mul(u.mul(u))).add(sin(u.mul(1.6).min(1).mul(Math.PI)).mul(1.1).mul(u.oneMinus())), w = u.oneMinus().max(0.0001).pow(by.z.max(1)).oneMinus();
        const out = u.mul(2).min(1).oneMinus().pow(2).oneMinus(), back = ramp(0.7, 1, u), round = mix(mix(from.xz, by.xy, out), to.xz, back), flat = select(by.z.lessThan(0), round, mix(from.xz, to.xz, w)); return vec3(flat.x, y, flat.y);
      };
      const heap = (): V => { size.mulAssign(1.35); const r = s.z.sqrt().mul(by.w).mul(1.12), k = r.div(by.w).min(1); return vec3(a1.cos().mul(r), k.mul(k).oneMinus().pow(1.15).mul(by.w.div(WIDE).sqrt()).mul(TALL).add(0.035), a1.sin().mul(r)).add(to.xyz); };
      const u = this.flow.mul(float(0.11).add(s.w.mul(0.05))).add(s.x).fract().toVar(), w = this.flow.mul(float(1.6).add(s.y.mul(1.7))).add(s.z.mul(40)).toVar();
      const air = (): V => { const loose = float(0.35).add(u.mul(1.5)).mul(u.oneMinus().mul(0.7).add(0.3)); return path(u).add(vec3(sin(w).mul(loose).add(s.y.sub(0.5).mul(1.6)), sin(w.mul(1.7)).mul(0.25).add(0.25), w.mul(0.83).cos().mul(loose).add(s.z.sub(0.5).mul(1.6)))); };
      const ahead = select(by.z.lessThan(0), normalize(by.xy.sub(from.xz)), by.xy), run = (): V => { const k = u.mul(2.6).add(s.y).fract(), d = k.mul(k).mul(3.2).sub(2.7), side = s.z.sub(0.5).mul(2.6).mul(k.mul(0.5).oneMinus()); size.mulAssign(ramp(0, 0.12, k).mul(ramp(1, 0.93, k))); return vec3(from.x.add(ahead.x.mul(d)).sub(ahead.y.mul(side)), from.y.add(0.05).add(sin(w.mul(2)).abs().mul(0.16).mul(k)), from.z.add(ahead.y.mul(d)).add(ahead.x.mul(side))); };
      const fly = select(kind.greaterThan(0.5).and(kind.lessThan(2.5)), 1, 0); p.assign(heap()); size.assign(select(kind.lessThan(0.5), size, size.div(1.35))); tilt.assign(s.w.sub(0.5).mul(1.1)); roll.assign(s.x.sub(0.5).mul(1.1));
      const isFall = kind.sub(1).abs().lessThan(0.5), isRun = kind.sub(2).abs().lessThan(0.5), isMark = kind.greaterThan(2.5);
      p.assign(select(isFall, air(), p)); const ends = ramp(0, 0.05, u).mul(ramp(1, 0.96, u)); const sz = size.toVar();
      const q = run(), runSize = size.toVar(); size.assign(select(isRun, runSize, select(isFall, sz.mul(ends), sz))); p.assign(select(isRun, q, p)); const turn3 = a1.add(this.flow.mul(0.5)), wide3 = float(0.45).add(s.z.mul(0.55)).add(this.shown.oneMinus().mul(1.4)); size.assign(select(isMark, sz.mul(this.shown).mul(1.1), size)); p.assign(select(isMark, this.spot.add(vec3(turn3.cos().mul(wide3), sin(w).abs().mul(0.16).add(this.shown.oneMinus().mul(1.2)).add(0.05), turn3.sin().mul(wide3))), p));
      tilt.assign(mix(tilt, w.add(s.x.mul(9)), fly)); roll.assign(mix(roll, w.mul(0.61).add(s.y.mul(9)), fly)); yaw.addAssign(w.mul(0.3).mul(fly));
      // Far off a leaf is smaller than a point of the screen: there each stands for its neighbours, so that a heap seen from ninety metres up is still a heap.
      const far = p.distance(E.eye).min(p.distance(cameraPosition)) /* from whichever is nearer: in a scene the lens may stand far from him and close to a leaf */, grow = far.div(26).clamp(1, 3.4); size.mulAssign(grow.mul(ramp(0.7, 2.2, p.distance(cameraPosition))));
      const q0 = positionGeometry, along = q0.y.add(0.5), wide = sin(along.pow(0.72).mul(Math.PI)).max(0).pow(0.8).mul(0.6), x = q0.x.mul(wide), y = q0.y, lift = x.abs().mul(0.7).add(y.mul(y).mul(0.55));
      const cy = yaw.cos(), sy = yaw.sin(), ct = tilt.cos(), st = tilt.sin(), cr = roll.cos(), sr = roll.sin(), turn = (v: V): V => { const a = vec3(v.x.mul(cr).sub(v.y.mul(sr)), v.x.mul(sr).add(v.y.mul(cr)), v.z), b = vec3(a.x, a.y.mul(ct).sub(a.z.mul(st)), a.y.mul(st).add(a.z.mul(ct))); return vec3(b.x.mul(cy).add(b.z.mul(sy)), b.y, b.z.mul(cy).sub(b.x.mul(sy))); };
      nrm.assign(turn(normalize(cross(vec3(0, y.mul(1.1), 1), vec3(1, q0.x.sign().mul(0.7), 0))))); dry.assign(s.z.mul(0.7).add(s.y.mul(0.3))); lit.assign(select(isMark, this.shown.mul(0.9), mine));
      return p.add(turn(vec3(x, lift, y)).mul(size));
    })();
    /* Half of what it answers to is the open sky: a leaf is thin, and light comes through it. */ m.normalNode = normalize(transformNormalToView(normalize(nrm)).mul(faceDirection).add(transformNormalToView(vec3(0, 0.9, 0))));
    const c = Fn(() => { const vein = ramp(0.06, 0, uv().x.sub(0.5).abs()).mul(0.25), base = mix(vec3(0.2, 0.085, 0.028), vec3(0.62, 0.33, 0.075), ramp(0.1, 0.6, dry)), all = mix(base, vec3(0.8, 0.66, 0.38), ramp(0.7, 1, dry)); const spots = texture(pic, uv().mul(0.05).add(vec2(dry, dry.mul(7.3)))).g.mul(1.6).add(0.55); return mix(mix(all.mul(vein.oneMinus()), mix(vec3(0.06, 0.052, 0.046), vec3(0.32, 0.275, 0.24), dry), ash).mul(spots), mix(vec3(0.62, 0.7, 0.8), vec3(0.9, 0.93, 0.96), dry), snow); })(), coal = ramp(0.86, 0.9, dry).mul(ash); /* flakes of ash, and one in eight still burns */
    m.colorNode = c; m.emissiveNode = c.mul(ramp(0.25, 0.5, uv().x.sub(0.5).abs()).mul(0.12).add(0.05).add(lit.mul(0.55)).add(snow.mul(0.3))).add(vec3(2.6, 0.62, 0.09).mul(coal).mul(lit.mul(0.8).add(0.7))).mul(this.through()); return m;
  }
  private heaps(sim: Sim) {
    const g = new BufferGeometry(), p: number[] = [], t: number[] = [], e: number[] = [], ix: number[] = [], R = rng(116), rings = 7, round = 26;
    for (const s of this.signs) { const o = s.leap.to, wide = wideOf(s), first = p.length / 3, ph = R() * 9; const floor = (x: number, z: number) => { const y = sim.world.ground(x, z, o.y + 0.9)?.y ?? o.y; return Math.abs(y - o.y) < 0.9 ? y : o.y; };
      const far = [...Array(round)].map((_, i) => { const a = i / round * Math.PI * 2, edge = 1 + 0.11 * Math.sin(a * 3 + ph) + 0.07 * Math.sin(a * 5 + ph * 2) + 0.04 * Math.sin(a * 9 + ph * 3); return Math.max(1, lies(sim, o, Math.cos(a), Math.sin(a), wide * edge, 0.9)); });
      for (let j = 0; j <= rings; j++) for (let i = 0; i < round; i++) { const a = i / round * Math.PI * 2, k = j / rings, r = k * far[i], x = o.x + Math.cos(a) * r, z = o.z + Math.sin(a) * r, h = (1 - k * k) ** 1.15 * TALL * Math.sqrt(wide / WIDE) + (j && j < rings ? 0.05 * Math.sin(a * 7 + j * 2 + ph) * (1 - k) : 0); p.push(x, floor(x, z) + h - (j === rings ? 0.05 : 0), z); t.push(x / 2.6, z / 2.6); e.push(k, this.signs.indexOf(s), stuff(s.leap)); }
      for (let j = 0; j < rings; j++) for (let i = 0; i < round; i++) { const a = first + j * round + i, b = first + j * round + (i + 1) % round; ix.push(a, b, a + round, b, b + round, a + round); } }
    // At the brink the wind has laid a thin drift, thickest against the edge and never past it.
    for (const s of this.signs) { if (s.p.y < -5e3) continue; const first = p.length / 3, { x: dx, z: dz } = s.dir, ph = R() * 9; let y0 = s.p.y;
      const m = { x: s.p.x - dx * 0.75, y: s.p.y, z: s.p.z - dz * 0.75 }; m.y = sim.world.ground(m.x, m.z, s.p.y + 0.5, 0.05)?.y ?? s.p.y; if (Math.abs(m.y - s.p.y) > 0.55) m.x = s.p.x, m.z = s.p.z, m.y = s.p.y;
      const far = [...Array(round)].map((_, i) => { const a = i / round * Math.PI * 2, c = Math.cos(a), n = Math.sin(a), edge = 1 + 0.16 * Math.sin(a * 3 + ph) + 0.1 * Math.sin(a * 7 + ph * 2), f = c * 1.5 * edge, w = n * 1.7 * edge, x = dx * f - dz * w, z = dz * f + dx * w, l = Math.hypot(x, z); return { x: x / l, z: z / l, l: lies(sim, m, x / l, z / l, l, 0.5) }; });
      for (let j = 0; j <= rings; j++) for (let i = 0; i < round; i++) { const k = j / rings, q = far[i], x = m.x + q.x * q.l * k, z = m.z + q.z * q.l * k, y = sim.world.ground(x, z, m.y + 0.55, 0.05)?.y ?? y0; y0 = Math.abs(y - m.y) < 0.6 ? y : y0; p.push(x, y0 + 0.14 * (1 - k * k) + 0.012 - (j === rings ? 0.04 : 0), z); t.push(x / 2.6, z / 2.6); e.push(k, -9, stuff(s.leap)); }
      for (let j = 0; j < rings; j++) for (let i = 0; i < round; i++) { const a = first + j * round + i, b = first + j * round + (i + 1) % round; ix.push(a, b, a + round, b, b + round, a + round); } }
    g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(t), 2)); g.setAttribute('hEdge', new BufferAttribute(new Float32Array(e), 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
  }
  /** The level's fog would swallow the light of a heap that lies far down: this much of it is given back. */ private through() { return float(1).div(this.env.clear().max(0.22)); }
  private litter() {
    const pic = new TextureLoader().load(`${import.meta.env.BASE_URL}assets/places/wood/litter-c.webp`); pic.wrapS = pic.wrapT = RepeatWrapping; pic.colorSpace = SRGBColorSpace; pic.anisotropy = 4; return pic;
  }
  private heapMaterial() {
    const m = new MeshStandardNodeMaterial({ roughness: 0.95, side: DoubleSide }), c = texture(this.pic, uv()).rgb, l = c.dot(vec3(0.3, 0.55, 0.15)), rim = attribute('hEdge', 'vec3'), ash = isAsh(rim.z), snow = isSnow(rim.z), foot = ramp(0.62, 0.95, rim.x); /* new snow, and a blue shade where its foot meets the floor, or white would be lost on white */ m.colorNode = mix(mix(mix(vec3(l), c, 0.6).mul(vec3(2.5, 1.45, 0.62)), vec3(0.34, 0.285, 0.24).mul(l.mul(2.2).add(0.3)), ash), mix(vec3(0.6, 0.64, 0.69), vec3(0.16, 0.25, 0.38), foot).mul(l.mul(1.4).add(0.93)), snow); const coal = ramp(0.09, 0.14, texture(this.pic, uv().mul(0.83).add(0.37)).g).mul(ramp(0.02, 0.07, texture(this.pic, uv().mul(3.1)).g)).mul(ash), mine = select(rim.y.sub(this.which).abs().lessThan(0.5), this.live, float(0)), torn = texture(this.pic, uv().mul(1.9)).g;
    m.emissiveNode = c.mul(vec3(0.3, 0.17, 0.06)).add(vec3(1.5, 0.34, 0.05).mul(coal)).add(vec3(0.13, 0.115, 0.085).mul(foot.oneMinus()).mul(snow)).mul(mine.mul(2.2).add(0.5)).mul(this.through()).mul(ramp(20, 90, positionWorld.distance(cameraPosition)).mul(2.2).add(1)); /* and a far one burns brighter */ m.opacityNode = ramp(0.62, 1, rim.x).mul(0.62).oneMinus().add(torn.sub(0.2).mul(1.6)).max(snow); m.alphaTest = 0.5; return m;
  }
}
