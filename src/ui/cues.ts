import type { Sim } from '../sim/sim.ts';
import type { ControlAction } from './input.ts';
import type { V3 } from '../sim/types.ts';
import { T } from '../sim/tuning.ts';
import { art, h } from './dom.ts';
/** The two matrices of a three.js camera, without depending on it. */
export interface Eye { matrixWorldInverse: { elements: ArrayLike<number> }; projectionMatrix: { elements: ArrayLike<number> } }
/** Where a point falls on the screen, 0 to 1 from the top left. Points outside the frame are moved to an oval near its edge, with `turn` the direction they lie in. */
export function place(eye: Eye, p: V3): { x: number; y: number; out: boolean; turn: number } {
  const m = eye.matrixWorldInverse.elements, q = eye.projectionMatrix.elements, x = m[0] * p.x + m[4] * p.y + m[8] * p.z + m[12], y = m[1] * p.x + m[5] * p.y + m[9] * p.z + m[13], z = m[2] * p.x + m[6] * p.y + m[10] * p.z + m[14];
  const w = Math.max(0.05, Math.abs(z)), nx = (q[0] * x - q[8] * w) / w, ny = (q[5] * y - q[9] * w) / w;
  if (z < 0 && Math.abs(nx) < 0.92 && Math.abs(ny) < 0.86) return { x: 0.5 + nx / 2, y: 0.5 - ny / 2, out: false, turn: 0 };
  // Behind you reads as the foot of the screen, whatever the camera's pitch.
  const a = z >= 0 ? Math.atan2(-w, x) : Math.atan2(ny, nx); return { x: 0.5 + Math.cos(a) * 0.41, y: 0.5 - Math.sin(a) * 0.36, out: true, turn: -a };
}
const HEAD = { umbra: 2.35, brute: 3.25, archer: 2.3, hound: 1.45 } as const;
interface Mark { el: HTMLElement; ring: SVGElement; key: HTMLElement; cls: string }
/** Marks over whoever is about to strike. A pale ring closing on a lozenge can be turned: parry as they meet. A red cross cannot: get out of the way. Shape says it as well as colour. */
export class Cues {
  root = h('div', { class: 'cues', 'aria-hidden': 'true' }); private pool: Mark[] = []; private told = { parry: 0, dodge: 0 }; private was = new Map<string, string>();
  constructor() {
    for (let i = 0; i < 6; i++) {
      const el = art('cue', '<svg viewBox="-40 -40 80 80"><circle class="shut" r="13"/><circle class="seat" r="13"/><path class="turnable" d="M0-7L5 0 0 7-5 0z"/><path class="never" d="M-9-12L0-3 9-12 12-9 3 0 12 9 9 12 0 3-9 12-12 9-3 0-12-9z"/><path class="way" d="M21-8L34 0 21 8 25 0z"/><path class="eye" d="M-15 0Q0-13 15 0 0 13-15 0zM0-4a4 4 0 1 0 .01 0z"/></svg>');
      const key = h('span', {}); el.append(key); this.root.append(el); this.pool.push({ el, ring: el.querySelector('.shut')!, key, cls: '' });
    }
  }
  update(s: Sim, eye: Eye | null, label: (a: ControlAction) => string) {
    let n = 0, taught: boolean = false;
    if (eye && !s.cutscene && s.player.state !== 'dead') for (const e of s.enemies) {
      if (n >= this.pool.length) break; const K = T.enemy[e.spawn.kind], up = e.state === 'windup', wary = e.state === 'idle' && e.seen > 0.06;
      if (up && this.was.get(e.id) !== 'windup') this.told[K.unblockable || !this.parry(s) ? 'dodge' : 'parry']++; this.was.set(e.id, e.state); if (!up && !wary) continue;
      const m = this.pool[n++], at = place(eye, { x: e.p.x, y: e.p.y + HEAD[e.spawn.kind], z: e.p.z }), bad = K.unblockable || !this.parry(s), u = up ? 1 - Math.max(0, e.t) / K.windup : e.seen;
      const cls = `cue on ${up ? bad ? 'bad' : 'good' : 'wary'}${at.out ? ' out' : ''}${up && u > 0.72 ? ' now' : ''}`; if (cls !== m.cls) m.el.className = m.cls = cls;
      m.el.style.transform = `translate(${(at.x * innerWidth).toFixed(1)}px,${(at.y * innerHeight).toFixed(1)}px)`; m.el.style.setProperty('--turn', `${at.turn.toFixed(2)}rad`); m.el.style.setProperty('--u', u.toFixed(2)); m.ring.setAttribute('r', (13 + 24 * (1 - u)).toFixed(1));
      const teach: boolean = up && !taught && this.told[bad ? 'dodge' : 'parry'] <= 5, does = bad ? 'dodge' : 'parry', key = teach ? label(does) : '', text = teach ? key + (bad ? 'Dodge' : 'Parry') : '';
      taught ||= teach; if (m.key.textContent !== text) m.key.replaceChildren(...(text ? [h('kbd', {}, key), bad ? 'Dodge' : 'Parry'] : []));
    }
    for (; n < this.pool.length; n++) if (this.pool[n].cls) this.pool[n].el.className = 'cue', this.pool[n].cls = '';
  }
  /** Wrath and cold both take the parry away, so nothing is shown as turnable then. */
  private parry(s: Sim) { return s.player.wrath <= 0 && s.can('parry'); }
}
