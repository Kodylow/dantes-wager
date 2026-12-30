import type { Enemy } from '../../sim/sim.ts';
import { BREED } from '../../sim/breeds/moves.ts';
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
    if (e.state === 'dead') { open = 0.7; lift = -30; rate = 3; }
    else if (w?.up && A) { const hit = A.id === 'rake' ? 0.92 : 1.16; if (A.t < BREED.harpy.warn) { open = 1; beat = 1; lift = 24; rate = 9; } else if (A.t < hit - 0.22) { open = 0.45; sweep = 34; lift = 8; rate = 10; } else if (A.t < hit + 0.14) { open = 1; lift = 34; sweep = -24; rate = 18; } else { open = 1; beat = 1; lift = 6; rate = 9; } }
    else if (w?.up && w.mode === 'bear') { open = w.limp ? 0.78 : 1; beat = w.limp ? 0.12 : 1; lift = w.limp ? 38 : 8; rate = 8; }
    else if (w?.up) { const climbs = w.v.y > 0.6; open = 1; beat = climbs ? 0.9 : 0.22; lift = 6; }
    else if (e.state === 'launch' || e.state === 'fall' || e.state === 'held') { open = 0.85; beat = 0.5; lift = 30; rate = 12; }
    else if (e.state === 'chase' || e.state === 'circle') { open = 0.5 + Math.min(0.4, e.speed * 0.12); beat = Math.min(0.7, 0.15 + e.speed * 0.14); }
    else if (e.state !== 'dormant' && e.state !== 'idle') { open = 0.8; lift = 14; beat = 0.7; rate = 11; }
    Object.assign(k, { open, beat, lift, sweep, rate }); k.update(e.still > 0 ? 0 : dt);
  }
}
