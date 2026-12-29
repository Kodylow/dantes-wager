import { MeshStandardNodeMaterial, type Material } from 'three/webgpu';
const COLORS: Record<string, [number, number]> = { rock: [0x4a3d3f, 0.95], masonry: [0x6b5a52, 0.85], ice: [0x8fb4c8, 0.2], iron: [0x2d2a2c, 0.5], earth: [0x3a2c22, 1], marble: [0xb8ab9c, 0.5], bark: [0x2b211c, 1], flesh: [0x6d4a42, 0.8], sand: [0x7a5a3a, 1] };
const cache = new Map<string, Material>();
/** Material for a Solid.skin. Always shared. Climbable faces must read as climbable at a glance. */
export function skin(name = 'rock', climb = false): Material {
  const key = name + climb; let m = cache.get(key);
  if (!m) { const [color, roughness] = COLORS[name] ?? COLORS.rock; const s = new MeshStandardNodeMaterial({ color, roughness }); if (climb) s.color.lerpColors(s.color, s.color.clone().setHex(0xc0a080), 0.35); cache.set(key, m = s); }
  return m;
}
