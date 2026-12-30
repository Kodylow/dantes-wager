import type { Enemy } from '../../sim/sim.ts';
import { BufferGeometry, CatmullRomCurve3, ConeGeometry, CylinderGeometry, Float32BufferAttribute, Mesh, MeshStandardNodeMaterial, TubeGeometry, Vector3, type Object3D } from 'three/webgpu';
import { output, vec4 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BREED, BREED_MOVES } from '../../sim/breeds/moves.ts';
import { FIGURE } from './sever.ts';
import { Wings } from '../assets/wings.ts';
import type { BodyId } from '../assets/index.ts';
import { Actor } from './actor.ts';
import { CAST } from './cast.ts';

/** "Broad wings have they, and necks and faces human, / And feet with claws, and their great bellies fledged" (13.13-14). A body without arms, and the wings do what arms would. */
export class Harpy extends Actor {
  private wings: Wings;
  constructor(n: number) {
    super({ ...CAST.umbra(), skin: 'harpy' as BodyId, scale: 1.08, glow: 0xffa040 }, n);
    this.wings = new Wings(this.root.getObjectByName('Chest') ?? this.root, 'kite', 2.5, [0, 0.2, 0.1]); this.root.userData.wings = [this.wings];
  }
  override enemy(e: Enemy, dt: number) {
    super.enemy(e, dt); if (!this.root.visible) return; const w = e.wing, A = e.act, k = this.wings; let open = 0.3, beat = 0, lift = 0, sweep = 0, rate = 6;
    if (e.state === 'dead') { /* Spread on the stone she lies on, and not into it. */ open = 0.92; lift = -14; sweep = -21; rate = 6; }
    else if (w?.up && A) { const hit = A.id === 'rake' ? 0.92 : 1.16; if (A.t < BREED.harpy.warn) { open = 1; beat = 1; lift = 24; rate = 9; } else if (A.t < hit - 0.22) { open = 0.45; sweep = 34; lift = 8; rate = 10; } else if (A.t < hit + 0.14) { open = 1; lift = 34; sweep = -24; rate = 18; } else { open = 1; beat = 1; lift = 6; rate = 9; } }
    else if (w?.up && w.mode === 'bear') { open = w.limp ? 0.78 : 1; beat = w.limp ? 0.12 : 1; lift = w.limp ? 38 : 8; rate = 8; }
    else if (w?.up) { const climbs = w.v.y > 0.6; open = 1; beat = climbs ? 0.9 : 0.22; lift = 6; }
    else if (e.state === 'launch' || e.state === 'fall' || e.state === 'held') { open = 0.85; beat = 0.5; lift = 30; rate = 12; }
    else if (e.state === 'chase' || e.state === 'circle') { open = 0.5 + Math.min(0.4, e.speed * 0.12); beat = Math.min(0.7, 0.15 + e.speed * 0.14); }
    else if (e.state !== 'dormant' && e.state !== 'idle') { open = 0.8; lift = 14; beat = 0.7; rate = 11; }
    Object.assign(k, { open, beat, lift, sweep, rate }); k.update(e.still > 0 ? 0 : dt);
  }
}

/** Ash pole, iron socket, a spike and a long backward hook, along -Z as every blade here lies: "With more than a hundred rakes" (21.52). All of them are of one piece. */
let forged: Mesh | null = null;
function gaff(): Mesh {
  if (forged) return forged.clone(); const parts: BufferGeometry[] = [], paint = (g: BufferGeometry, r: number, k: number, b: number) => { const n = g.attributes.position!.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const w = 0.75 + 0.5 * Math.abs(Math.sin(i * 12.9)); c.set([r * w, k * w, b * w], i * 3); } g.setAttribute('color', new Float32BufferAttribute(c, 3)); parts.push(g.index ? g.toNonIndexed() : g); };
  const along = (g: BufferGeometry, z: number, y = 0) => g.rotateX(-Math.PI / 2).translate(0, y, z);
  paint(along(new CylinderGeometry(0.017, 0.021, 1.85, 9, 8), -0.12), 0.034, 0.02, 0.012); paint(along(new CylinderGeometry(0.02, 0.03, 0.2, 9), -1.0), 0.05, 0.048, 0.046); for (const z of [-0.88, -0.6, 0.7]) paint(along(new CylinderGeometry(0.027, 0.027, 0.035, 9), z), 0.045, 0.042, 0.04);
  paint(along(new ConeGeometry(0.018, 0.3, 7), -1.23), 0.09, 0.086, 0.08);
  const bend = new CatmullRomCurve3([[0, 0.01, -1.02], [0, 0.09, -1.12], [0, 0.18, -1.08], [0, 0.215, -0.95], [0, 0.18, -0.82]].map(p => new Vector3(...p as [number, number, number]))), hook = new TubeGeometry(bend, 16, 0.013, 7), q = hook.attributes.position!; for (let i = 0; i < q.count; i++) { const ring = Math.floor(i / 8), u = ring / 16, c = bend.getPointAt(u), k = 1 - 0.85 * u * u; q.setXYZ(i, c.x + (q.getX(i) - c.x) * k, c.y + (q.getY(i) - c.y) * k * 1.7, c.z + (q.getZ(i) - c.z) * k * 1.7); } hook.computeVertexNormals(); paint(hook, 0.085, 0.08, 0.074);
  const m = new MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.35 }); m.outputNode = vec4(output.rgb, FIGURE); for (const g of parts) for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
  forged = new Mesh(mergeGeometries(parts)!, m); forged.castShadow = true; return forged.clone();
}
/** One of the Malebranche of the bridge: "with open wings and light upon his feet" (21.33). His hook is his only weapon. */
export class Claw extends Actor {
  private wings: Wings;
  constructor(n: number) {
    super({ ...CAST.umbra(), skin: 'claw' as BodyId, scale: 1.1, glow: 0xff5a1c }, n);
    this.wings = new Wings(this.root.getObjectByName('Chest') ?? this.root, 'black', 2.15, [0, 0.16, 0.13]); this.root.userData.wings = [this.wings];
    const hand = (this.root.userData.blade as { bone: Object3D } | undefined)?.bone; if (hand) { hand.clear(); hand.add(gaff()); }
  }
  override enemy(e: Enemy, dt: number) {
    super.enemy(e, dt); if (!this.root.visible) return; const w = e.wing, A = e.act, k = this.wings; let open = 0.12, beat = 0, lift = 0, sweep = 0, rate = 7;
    if (e.state === 'dead') { open = 0.9; lift = -14; sweep = -21; rate = 6; }
    else if (w?.up && A) { const hit = BREED_MOVES.claw[A.id]?.hits[0]?.from ?? 1; if (A.t < BREED.claw.warn) { open = 1; beat = 1; lift = 22; rate = 10; } else if (A.t < hit - 0.1) { open = 0.35; sweep = 38; rate = 12; } else if (A.t < hit + 0.2) { open = 1; lift = 30; sweep = -18; rate = 18; } else { open = 1; beat = 1; } }
    else if (w?.up) { open = 1; beat = w.v.y > 0.6 ? 0.95 : 0.4; lift = 8; }
    else if (e.state === 'launch' || e.state === 'fall') { open = 0.8; beat = 0.5; lift = 26; rate = 12; }
    else if (e.state === 'chase' || e.state === 'circle') { open = 0.16 + Math.min(0.3, e.speed * 0.06); beat = Math.min(0.35, e.speed * 0.06); }
    else if (A) { open = 0.5; lift = 18; rate = 10; }
    Object.assign(k, { open, beat, lift, sweep, rate }); k.update(e.still > 0 ? 0 : dt);
  }
}

/** "The heavens expelled them, not to be less fair" (3.39). Hooded, and grey from wing to wing: the light has been taken out of him and nothing put in its place. */
export class Neutral extends Actor {
  private wings: Wings;
  constructor(n: number) {
    super({ ...CAST.umbra(), skin: 'umbra-hood' as BodyId, scale: 1.08, glow: 0xb8c8ff }, n);
    this.wings = new Wings(this.root.getObjectByName('Chest') ?? this.root, 'ash', 2.3, [0, 0.16, 0.13]); this.root.userData.wings = [this.wings]; this.skin!.blade.clear();
  }
  override enemy(e: Enemy, dt: number) {
    super.enemy(e, dt); if (!this.root.visible) return; const w = e.wing, A = e.act, k = this.wings; let open = 0.14, beat = 0, lift = 0, sweep = 0, rate = 6;
    if (e.state === 'dead') { open = 0.9; lift = -14; sweep = -21; }
    else if (w?.up && A) { if (A.t < BREED.neutral.warn) { open = 1; beat = 1; lift = 24; rate = 10; } else if (A.t < 0.98) { open = 0.36; sweep = 36; rate = 12; } else if (A.t < 1.3) { open = 1; lift = 32; sweep = -20; rate = 18; } else { open = 1; beat = 1; } }
    else if (w?.up) { open = 1; beat = w.v.y > 0.6 ? 0.95 : 0.3; lift = 10; }
    else if (e.state === 'launch' || e.state === 'fall') { open = 0.8; beat = 0.5; lift = 26; rate = 12; }
    else if (e.state === 'chase' || e.state === 'circle') open = 0.2 + Math.min(0.2, e.speed * 0.05);
    Object.assign(k, { open, beat, lift, sweep, rate }); k.update(e.still > 0 ? 0 : dt);
  }
}
