import { Color, DirectionalLight, type Light, type Mesh, type MeshStandardNodeMaterial, type Object3D } from 'three/webgpu';
import { lights } from 'three/tsl';
import type { Mood, V3 } from '../../sim/types.ts';
import { clamp, lerp } from '../../sim/math.ts';
import { bodyMaterial } from '../body/material.ts';
import type { Film } from './film.ts';

/**
 * Two lamps that only the cast can feel: a key from the side and a rim from behind, set afresh for every shot as a film crew would.
 * They are never in the scene, so the place keeps its own light and nothing else has to be compiled again. The cast wears a copy of
 * the shared body material that knows the level's lights and these two.
 */
export class CastLights {
  private key = new DirectionalLight(0xffffff, 0); private rim = new DirectionalLight(0xffffff, 0); private all: ReturnType<typeof lights>; private worn: MeshStandardNodeMaterial; private scene: Object3D; private mood: Mood; private known = '';
  constructor(scene: Object3D, mood: Mood) {
    this.scene = scene; this.mood = mood; this.all = lights([]); this.worn = bodyMaterial().clone() as MeshStandardNodeMaterial; this.worn.lightsNode = this.all;
    // Warm stays warm and cold stays cold, but washed toward white, or red cloth would go black under a blue sky.
    this.key.color.copy(new Color(mood.key).lerp(new Color(0xfff1de), 0.45)); this.rim.color.copy(new Color(mood.key).lerp(new Color(mood.accent), 0.35).lerp(new Color(0xffffff), 0.35)); this.refresh();
  }
  /** Props may bring lamps of their own, or hide them: look again before each scene. */
  refresh() {
    const found: Light[] = []; this.scene.traverseVisible(o => { if ((o as Light).isLight) found.push(o as Light); }); const k = found.map(l => l.id).join(); if (k === this.known) return; this.known = k; this.all.setLights([...found, this.key, this.rim]);
  }
  dress(o: Object3D) { const shared = bodyMaterial(); o.traverse(q => { const m = q as Mesh; if (m.isMesh && (m.material as unknown) === shared) m.material = this.worn; }); }
  /** Light the shot from where the camera stands. Fixed for the whole shot: lamps do not walk with the camera. */
  set(eye: V3, look: V3, film: Film = {}) {
    let fx = look.x - eye.x, fz = look.z - eye.z; const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n; const rx = -fz, rz = fx, d = this.mood.keyDir, s = film.side ? (film.side === 'right' ? 1 : -1) : d.x * rx + d.z * rz >= 0 ? 1 : -1;
    const day = clamp((this.mood.sun ?? 3.4) / 3.4, 0.55, 1.15);
    // Three quarters to the side and a little toward the lens: half the figure stays in the dark, as Doré keeps it.
    this.aim(this.key, rx * s - fx * 0.2, 0.6, rz * s - fz * 0.2, 1.65 * day * (film.key ?? 1));
    this.aim(this.rim, -rx * s * 0.5 + fx, 0.75, -rz * s * 0.5 + fz, lerp(3.2, 4, 1 - day) * (film.rim ?? 1));
  }
  private aim(l: DirectionalLight, x: number, y: number, z: number, i: number) { l.position.set(x, y, z); l.intensity = i; l.updateMatrixWorld(); l.target.updateMatrixWorld(); }
  dispose() { this.worn.dispose(); this.key.dispose(); this.rim.dispose(); }
}
