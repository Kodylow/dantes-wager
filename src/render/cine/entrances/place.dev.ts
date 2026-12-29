import type { Game } from '../../../game.ts';
import { type Entrances, typeOf } from './index.ts';

/** For films and photographs: puts Dante before the first foe of this kind that a camera can see well, and begins the meeting. The scene's id, or null. */
export function meet(game: Game, type: string): string | null {
  const g = game as unknown as { sim: Game['sim']; bot: unknown; meets: Entrances; rail: { snap(p: object, yaw: number): void } }, s = g.sim; g.bot = null;
  for (const e of s.enemies) {
    if (typeOf(e.spawn) !== type || e.common) continue; if (e.state === 'dormant') e.state = 'idle';
    for (const a of [0, 0.6, -0.6, 1.2, -1.2, 2, -2, 3]) for (const r of [9, 7, 5.5]) {
      const y = e.yaw + a, p = { x: e.p.x - Math.sin(y) * r, y: e.p.y, z: e.p.z - Math.cos(y) * r }, up = { ...p, y: p.y + 1.5 }, floor = s.world.ray(up, { ...p, y: p.y - 1 });
      if (s.world.ray(up, { ...e.p, y: e.p.y + 1.5 }, 0.3) < 0.99 || floor > 0.75 || floor < 0.4) continue;
      Object.assign(s.player.p, p); s.player.yaw = Math.atan2(p.x - e.p.x, p.z - e.p.z); const scene = g.meets.stage(e); if (!scene) continue; g.rail.snap(s.player.p, s.player.yaw); s.cutscene = scene.id; return scene.id;
    }
  }
  return null;
}
