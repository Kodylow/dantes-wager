import type { Object3D } from 'three/webgpu';
import type { Enemy } from '../../sim/sim.ts';
import { ready } from '../assets/index.ts';
import { cherub } from '../assets/cherub.ts';

type Dress = NonNullable<ReturnType<typeof cherub>>;
/** What the Black Cherub does with four wings while the sim fights. They tell the blow before the sword does: up and wide for the wind-up, thrown forward as it lands. At rest the lower pair covers him (Ezekiel 1:23). */
export class Cherub {
  private dress: Dress; private hot = 0; private root: Object3D;
  static fits(root: Object3D) { return ready('wings') && ready('cherub-faces') && !!root.getObjectByName('Chest') && !!root.getObjectByName('Head'); }
  constructor(root: Object3D) { this.root = root; this.dress = cherub({ bone: n => root.getObjectByName(n)! })!; root.userData.wings = this.dress.wings; /* upper pair, lower pair: a finisher takes one off with `tear` */ }
  update(e: Enemy, dt: number) {
    if (!this.root.visible) return; /* Whoever is spared leaves as light, and his wings with him. The dead keep theirs. */ const left = e.state === 'dead' && e.spared ? Math.max(0, 1 - Math.max(0, e.t - 1.3) / 0.7) : 1; for (const o of [...this.dress.wings.map(w => w.root), this.dress.faces]) { o.visible = left > 0; } if (!left) return; const [hi, lo] = this.dress.wings, id = e.act?.id ?? '', still = e.still > 0; let open = 0.42, low = 0.25, cover = -70, beat = 0, sweep = 0, lift = 0, rate = 4, hot = 0.1;
    switch (e.state) {
      case 'dormant': open = 0; low = 0.1; cover = -118; rate = 2; hot = 0; break;
      case 'chase': { const go = Math.min(1, e.speed / 4); open = 0.55 + 0.3 * go; low = 0.4; cover = -20 * (1 - go); sweep = 26 * go; beat = 0.35 * go; break; }
      case 'windup': open = 1; low = 0.95; cover = 0; lift = id === 'shadow' ? 34 : 22; sweep = 26; rate = 9; hot = 1; break;
      case 'strike': open = id === 'plumes' ? 1 : 0.9; low = 0.8; cover = -40; sweep = id === 'plumes' ? -10 : -46; lift = -14; rate = 17; hot = 0.8; break;
      case 'dead': open = 0.75 * left; low = 0.6 * left; cover = 10; lift = -46; sweep = 20; rate = left < 1 ? 5 : 2.2; hot = left < 1 ? 1.6 * (1 - left) : 0; break;
    }
    if (e.state !== 'dead' && e.state !== 'windup' && e.state !== 'strike' && e.state !== 'chase' && e.state !== 'dormant' && e.state !== 'idle') { open = 0.8; low = 0.7; cover = 0; lift = 10; beat = 0.8; rate = 11; }   // struck: they fling out to keep him on his feet
    Object.assign(hi, { open, sweep, lift, beat, rate }); Object.assign(lo, { open: low, sweep: cover, lift: lift * 0.6, beat: beat * 0.8, rate }); const by = this.root.userData.pinion as [object, object] | undefined; if (by) { Object.assign(hi, by[0], { rate: 16 }); Object.assign(lo, by[1], { rate: 16 }); hot = 1; } const step = still ? 0 : dt; this.hot += (hot - this.hot) * (1 - Math.exp(-step * (hot > this.hot ? 6 : 3))); this.dress.heat(this.hot); this.dress.update(step);
  }
  dispose() { this.dress.dispose(); }
}
