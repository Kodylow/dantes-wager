/** The hide of a man who has come back: the sculptor's own, with what he died of in it and a line of fire where each older wound has closed. */
import { Color, DoubleSide, MeshStandardNodeMaterial, Vector3, Vector4, type MeshStandardMaterial, type Node, type Object3D } from 'three/webgpu';
import { attribute, float, mix, normalView, positionLocal, positionViewDirection, smoothstep, texture, time, uniform, uv, vec3 } from 'three/tsl';
import type { Brand } from '../../sim/rivals/record.ts';
import type { SkinLook } from '../body/skin.ts';
import { mx_noise_float } from '../noise.ts';

/** Hung on every mesh of his as `userData.hide`. */
export interface Hide { /** Which scars burn: head, left arm, right arm, leg. */ scars: Vector4; half: number; /** Metres this mesh is drawn away from where its bones put it. */ off: Vector3; eyes: number; fire: number; ice: number; wet: number; stone: number; air: number; /** 0 to 1: how much of his own colour death has taken. */ pale: number }
export const hide = (pale = 0.8): Hide => ({ pale, scars: new Vector4(), half: 0, off: new Vector3(), eyes: 1, fire: 0, ice: 0, wet: 0, stone: 0, air: 0 });
export function paint(h: Hide, b: Brand | null, k = 1) { h.fire = b === 'fire' ? k : 0; h.ice = b === 'ice' ? k : 0; h.wet = b === 'water' ? k : 0; h.stone = b === 'earth' ? k : 0; h.air = b === 'wind' ? k : 0; }

export function surface(src: MeshStandardMaterial): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial({ side: DoubleSide }), of = (o: Object3D | null | undefined) => o?.userData.hide as Hide | undefined, look = (o: Object3D | null | undefined) => o?.userData.look as SkinLook | undefined;
  const n = (f: (h: Hide) => number) => uniform(0).onObjectUpdate(({ object }) => { const h = of(object); return h ? f(h) : 0; }), fire = n(h => h.fire), ice = n(h => h.ice), wet = n(h => h.wet), stone = n(h => h.stone), air = n(h => h.air), eyes = n(h => h.eyes), wan = n(h => h.pale), half = n(h => h.half);
  const scars = uniform(new Vector4()).onObjectUpdate(({ object }, self) => { const h = of(object); if (h) self.value.copy(h.scars); }), off = uniform(new Vector3()).onObjectUpdate(({ object }, self) => { const h = of(object); if (h) self.value.copy(h.off); else self.value.set(0, 0, 0); });
  const flash = uniform(0).onObjectUpdate(({ object }) => look(object)?.flash ?? 0), glow = uniform(new Color()).onObjectUpdate(({ object }, self) => { const l = look(object); if (l) self.value.copy(l.glow); }), dis = uniform(0).onObjectUpdate(({ object }) => look(object)?.dissolve ?? 0);
  m.positionNode = positionLocal.add(off);
  const grain = attribute<'vec3'>('grain', 'vec3'), torn = attribute<'vec2'>('gore', 'vec2'), gore = torn.x, scar = attribute<'vec4'>('scar', 'vec4'), scarHalf = torn.y, n1 = mx_noise_float(grain.mul(11)).mul(0.5).add(0.5), n2 = mx_noise_float(grain.mul(37)).mul(0.5).add(0.5), n3 = mx_noise_float(grain.mul(19).add(vec3(0, time.mul(-0.7), 0))).mul(0.5).add(0.5);
  const base = src.map ? texture(src.map, uv()).rgb : vec3(0.3), rim = float(1).sub(normalView.dot(positionViewDirection).abs()), raw = smoothstep(0.02, 0.4, gore), grey = base.dot(vec3(0.3, 0.6, 0.1));
  /* Pale, as something that has been dead: he has to be found at a glance among a hundred dark ones. */ const pale = mix(vec3(0.2, 0.175, 0.155), vec3(0.62, 0.57, 0.5), n2.mul(0.5).add(grey.mul(1.6)).min(1));
  let c = mix(mix(base.mul(wan.oneMinus().mul(1.1).add(1)), pale, wan), vec3(0.02, 0.014, 0.012), fire.mul(0.93)); c = mix(c, mix(vec3(0.3, 0.46, 0.6), vec3(0.86, 0.94, 1), n2), ice.mul(smoothstep(0.25, 0.7, n1.add(rim.mul(0.4))).mul(0.75).add(0.2))); c = mix(c, base.mul(vec3(0.26, 0.4, 0.38)), wet.mul(0.85)); c = mix(c, mix(vec3(0.16, 0.14, 0.12), vec3(0.42, 0.39, 0.34), n2).mul(grey.mul(1.5).add(0.5)), stone.mul(smoothstep(0.3, 0.5, n1)));
  c = mix(c, vec3(grey.mul(0.9).add(0.16)), air.mul(0.7)); m.colorNode = mix(c, mix(vec3(0.05, 0.002, 0.002), vec3(0.2, 0.012, 0.008), n2), raw);
  const rough = src.roughnessMap ? texture(src.roughnessMap, uv()).g.mul(src.roughness) : float(src.roughness); m.roughnessNode = mix(mix(mix(rough, float(0.16), ice.mul(0.7)), float(0.12), wet.mul(0.8)), float(0.3), raw); m.metalnessNode = src.metalnessMap ? texture(src.metalnessMap, uv()).b.mul(src.metalness) : float(src.metalness); if (src.normalMap) { m.normalMap = src.normalMap; m.normalScale.copy(src.normalScale); }
  // A closed wound is a crack with the light of what is under it.
  const line = (d: Node<'float'>, on: Node<'float'>) => smoothstep(0.05, 0.0, d.add(n2.sub(0.5).mul(0.05))).mul(on), seams = line(scar.x, scars.x).add(line(scar.y, scars.y)).add(line(scar.z, scars.z)).add(line(scar.w, scars.w)).add(line(scarHalf, half)), beat = time.mul(2.3).sin().mul(0.25).add(0.75);
  const eye = smoothstep(0.25, 0.5, base.r.sub(base.g.max(base.b).mul(2.2))), /* Charcoal: thin cracks that glow, and here and there a coal that comes and goes. */ crack = float(1).sub(mx_noise_float(grain.mul(16)).abs().mul(9)).max(0).pow(1.5).mul(n2.mul(0.8).add(0.3)), coal = crack.mul(0.55).add(smoothstep(0.6, 0.95, n3).mul(n2).mul(0.35)).mul(fire);
  m.emissiveNode = vec3(3.6, 0.5, 0.1).mul(eye).mul(eyes).add(vec3(2.6, 0.5, 0.07).mul(seams.min(1)).mul(beat)).add(mix(vec3(1.5, 0.16, 0.02), vec3(3, 0.95, 0.16), coal).mul(coal)).add(vec3(0.9, 0.1, 0.02).mul(raw).mul(smoothstep(0.55, 0.9, n3)).mul(0.9)).add(vec3(1, 0.82, 0.62).mul(flash).mul(rim.mul(rim).mul(0.3).add(0.02)))
    .add(mix(vec3(0.1, 0.12, 0.18), vec3(0.3, 0.55, 0.8), ice.max(air.mul(0.6))).mul(rim.pow(3))).add(glow.mul(smoothstep(0.12, 0, n1.mul(0.6).add(n2.mul(0.3)).sub(dis.mul(1.05))).mul(smoothstep(0, 0.05, dis)).mul(1.6)));
  m.maskNode = n1.mul(0.62).add(n2.mul(0.3)).add(0.05).sub(dis.mul(1.1)).greaterThan(0); return m;
}
