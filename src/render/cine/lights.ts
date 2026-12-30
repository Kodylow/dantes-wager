import { Color, DirectionalLight, HemisphereLight, type Light, type Material, type Mesh, type MeshStandardNodeMaterial, type Object3D, Vector3 } from 'three/webgpu';
import { float, lights, materialMetalness, mix, uniform } from 'three/tsl';
import type { Mood, V3 } from '../../sim/types.ts';
import { clamp, lerp } from '../../sim/math.ts';
import { FILM, filmed } from '../body/shade.ts';
import { softLamp, type Wide } from '../shadow.ts';
import { MOOD } from '../post/grade.ts';
import type { Film } from './film.ts';

/** How much of the light that comes from everywhere is left on the cast. All of it, and a face has no dark side: that is what a passport picture looks like, and what ours did. */
const LEFT = 0.42;
/** How wide the key is as seen from the face, as a slope: a window and not a bulb. The shadow of the nose has a soft edge, that of the hood a softer one. */
const KEY = 0.1, RIM = 0.05;
/** How far off the lamps hang, and how deep they see. */
const WARM = new Color(0xffd6ac);
const AWAY = 9, DEEP = 18;

/**
 * The lamps that only the cast can feel: a key three quarters to the side, a rim from behind, and a little sky, set afresh for every shot as a film crew would.
 * They stand in for the level's sun and sky on whoever is in the picture, and throw true shadows: brow on eye, nose on cheek, hair and hood on brow. They are never
 * in the scene, so the place keeps its own light and nothing else has to be compiled again. Everything a figure wears is given a copy of its own material that knows them.
 */
export class CastLights {
  private key = new DirectionalLight(0xffffff, 0); private rim = new DirectionalLight(0xffffff, 0); private sky: HemisphereLight; private all = lights([]); private left = uniform(LEFT); private wide: Wide[]; private worn = new Map<Material, Material>(); private scene: Object3D; private mood: Mood; private known = '?';
  private from = { key: new Vector3(0, 1, 0), rim: new Vector3(0, 1, 0) }; private away = 3;
  constructor(scene: Object3D, mood: Mood) {
    this.scene = scene; this.mood = mood;
    this.rim.color.copy(new Color(mood.key).lerp(new Color(mood.accent), 0.35).lerp(new Color(0xffffff), 0.35));
    this.sky = new HemisphereLight(new Color(mood.ambient).lerp(new Color(0xffffff), 0.25), new Color(mood.accent).multiplyScalar(0.35), 0.45); this.sky.updateMatrixWorld();
    this.wide = [this.key, this.rim].map((l, i) => { l.castShadow = true; const s = l.shadow, c = s.camera; s.mapSize.setScalar(i ? 1024 : 2048); s.bias = -0.0002; s.normalBias = 0.0015; c.near = 0.1; c.far = 0.1 + DEEP; c.layers.set(FILM); return softLamp(l, DEEP, i ? RIM : KEY); }); this.refresh();
  }
  /** The hour may have changed since the last shot. Warm stays warm and cold stays cold, but drawn toward the colour of a low sun: under a blue lamp skin is marble, and red cloth is black. */
  private tint(near: number) { this.key.color.set((MOOD.now ?? this.mood).key).lerp(WARM, lerp(0.15, 0.55, near)); this.left.value = lerp(0.65, LEFT, near); }
  /** Props may bring lamps of their own, or hide them: look again before each scene. */
  refresh() {
    const found: Light[] = []; this.scene.traverseVisible(o => { const l = o as Light & { isDirectionalLight?: boolean; isHemisphereLight?: boolean }; if (l.isLight && !l.isHemisphereLight && !(l.isDirectionalLight && l.castShadow)) found.push(l); }); const k = found.map(l => l.id).join(); if (k === this.known) return; this.known = k; this.all.setLights([this.key, this.rim, this.sky, ...found]);
  }
  /** One material as the cast wears it. What is not lit at all, a flame or a glow, stays as it is. */
  private wear(m: Material): Material {
    const n = m as MeshStandardNodeMaterial & { isMeshStandardNodeMaterial?: boolean }; if (!n.isMeshStandardNodeMaterial) return m; let w = this.worn.get(m) as MeshStandardNodeMaterial | undefined;
    if (!w) { w = n.clone() as MeshStandardNodeMaterial; w.lightsNode = this.all; /* Steel is all mirror: it keeps what is round it. */ w.aoNode = (n.aoNode ? float(n.aoNode as never) : float(1)).mul(mix(this.left, 1, materialMetalness)) as never; this.worn.set(m, w); } return w;
  }
  dress(o: Object3D) { const all: Mesh[] = []; o.traverse(q => { if ((q as Mesh).isMesh && q.name !== 'stand-in' && q.name !== 'filmed') all.push(q as Mesh); }); for (const m of all) { if (m.name === 'from-afar') continue; m.material = Array.isArray(m.material) ? m.material.map(x => this.wear(x)) : this.wear(m.material as Material); m.receiveShadow = true; if (m.name !== 'face-eyes' && m.name !== 'face-mouth' && m.layers.isEnabled(0)) filmed(m); } }
  /** Light the shot from where the camera stands. Fixed for the whole shot: lamps do not walk with the camera. `faces`: which way the one we look at is turned, if there is one. */
  set(eye: V3, look: V3, film: Film = {}, far = Math.hypot(look.x - eye.x, look.y - eye.y, look.z - eye.z), fov = 42, faces?: number) {
    const near = clamp((6 - far) / 4, 0, 1); /* A face is lit for itself; a man seen whole belongs to the place he stands in. */ this.tint(near); let fx = look.x - eye.x, fz = look.z - eye.z; const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n; const rx = -fz, rz = fx, d = this.mood.keyDir, sun = d.x * rx + d.z * rz, turn = faces === undefined ? 0 : -Math.sin(faces) * rx - Math.cos(faces) * rz;
    // From the side the sun is on. When it stands ahead or behind, from the side he looks to, so that the dark side of his face is the near one.
    const s = film.side ? (film.side === 'right' ? 1 : -1) : Math.abs(sun) > 0.35 || Math.abs(turn) < 0.15 ? (sun >= 0 ? 1 : -1) : Math.sign(turn), day = clamp((this.mood.sun ?? 3.4) / 3.4, 0.55, 1.15);
    this.away = far; const half = clamp(far * Math.tan(fov * Math.PI / 360) * 1.9, 0.8, 9); this.wide.forEach(w => { w.wide.value = half * 2; }); for (const l of [this.key, this.rim]) { const c = l.shadow.camera; c.left = c.bottom = -half; c.right = c.top = half; c.updateProjectionMatrix(); l.shadow.normalBias = 0.001 + half * 2.5 / l.shadow.mapSize.x; }
    this.from.key.set(rx * s * 0.68 - fx * 0.46, 0.57, rz * s * 0.68 - fz * 0.46).normalize(); this.from.rim.set(-rx * s * 0.42 + fx, 0.8, -rz * s * 0.42 + fz).normalize();
    this.key.intensity = lerp(3, 4.6, near) * day * (film.key ?? 1); this.rim.intensity = lerp(2.4, 3.2, 1 - day) * (film.rim ?? 1); this.follow(eye, look);
  }
  /** They keep their side, and look at whatever the camera does. */
  follow(eye: V3, look: V3) {
    const d = Math.hypot(look.x - eye.x, look.y - eye.y, look.z - eye.z) || 1, k = this.away / d; for (const [l, v] of [[this.key, this.from.key], [this.rim, this.from.rim]] as const) { l.target.position.set(eye.x + (look.x - eye.x) * k, eye.y + (look.y - eye.y) * k, eye.z + (look.z - eye.z) * k); l.position.copy(l.target.position).addScaledVector(v, AWAY); l.updateMatrixWorld(); l.target.updateMatrixWorld(); }
  }
  dispose() { for (const m of this.worn.values()) m.dispose(); this.worn.clear(); this.key.dispose(); this.rim.dispose(); this.sky.dispose(); }
}
