import type { Enemy, Sim } from '../sim/sim.ts';
import { actOf } from '../sim/combat/fight.ts';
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
  const a = z >= 0 ? Math.atan2(-w, x) : Math.atan2(ny, nx); return { x: 0.5 + Math.cos(a) * 0.435, y: 0.5 - Math.sin(a) * 0.39, out: true, turn: -a };
}
/** Metres from the feet to just over the head, and to the middle of the chest. */
const HEAD = { umbra: 2.1, brute: 2.95, archer: 2.05, hound: 1.2, ember: 2.1, scourger: 2.3, cherub: 2.2 } as const, CHEST = { umbra: 1.25, brute: 1.9, archer: 1.25, hound: 0.65, ember: 1.25, scourger: 1.4, cherub: 1.3 } as const;
/** Bodies on the ground or on their knees are lower than bodies on their feet. */
const stoop = (e: Enemy) => e.state === 'down' ? 0.4 : e.state === 'kneel' ? 0.68 : e.state === 'broken' ? 0.75 : 1;
/** The blow a foe is about to land: how near it is, 0 to 1, and whether it can be parried. Null when none is coming. */
export function threat(e: Enemy): { u: number; red: boolean } | null {
  const m = actOf(e); if (!m || e.state !== 'windup') return null; const n = e.act!.n, h = m.hits[n], span = h ? h.from - (n ? m.hits[n - 1].to : 0) : m.casts?.[e.act!.c ?? 0]?.at ?? T.archer.loose;
  return { u: Math.min(1, Math.max(0, 1 - e.t / span)), red: m.tell === 'red' };
}
/** The foe a press of the attack would finish: near, helpless, and not behind the hero. */
export function doomed(s: Sim): Enemy | null {
  const P = s.player; if (P.state === 'finish' || P.state === 'dead' || !s.can('attack')) return null; const e = s.fight.target(0, 0, T.finish.range); return e && s.fight.finishable(e) ? e : null;
}
const put = (el: HTMLElement, x: number, y: number) => { el.style.transform = `translate(${(x * innerWidth).toFixed(1)}px,${(y * innerHeight).toFixed(1)}px)`; };
// Put imminent attacks ahead of awareness markers, even in a crowded fight.
// Reuse the output array. Only one attacker from the common crowd gets a ring.
export function prioritize(enemies: readonly Enemy[], out: Enemy[]) {
  let common: Enemy | undefined;
  for (const e of enemies) {
    if (e.state !== 'windup') continue;
    if (!e.common) out.push(e);
    else if (!common || e.t < common.t) common = e;
  }
  if (common) out.push(common);
  if (out.length > 1) out.sort((a, b) => a.t - b.t);
  if (out.length < 6) for (const e of enemies) {
    if (!e.common && e.state === 'idle' && e.seen > 0.06) out.push(e);
    if (out.length >= 6) break;
  }
}

/** Three still pictures: the mark, the ring that closes on it, and the blade that points off the screen. They are moved, scaled and faded, and never drawn anew: redrawn in every frame, one mark cost a fifth of the frame rate. */
interface Mark { el: HTMLElement; face: SVGElement; ring: SVGElement; way: SVGElement; key: HTMLElement; cls: string }
interface Plate { el: HTMLElement; word: HTMLElement; ring: HTMLElement; id: string; cls: string; text: string; up: number }
/** Everything drawn over a foe.
 *  Whoever is about to strike: a pale ring closing on a lozenge can be turned, so parry as they meet; a red cross cannot, so get out of the way. Shape says it as well as colour. From out of sight the same mark waits at the edge of the picture, with a blade pointing to where the blow comes from.
 *  Once a mark has been taught, one in plain sight is only its small lozenge or cross: the blade itself then tells the time.
 *  Whoever is fixed on: a small lozenge at the chest. Whoever was struck of late: how much life and poise is left, and the word when it is broken. */
export class Cues {
  warnings?: 'always' | 'quiet';
  private sim: Sim | null = null;
  private incoming: Enemy[] = [];
  root = h('div', { class: 'cues', 'aria-hidden': 'true' }); private pool: Mark[] = []; private told = { parry: 0, dodge: 0 }; private was = new Map<string, number>();
  private plates: Plate[] = []; private lock = art('fix', '<svg viewBox="-12 -12 24 24"><path class="rim" d="M0-9L9 0 0 9-9 0z"/><path class="pip" d="M0-2.6L2.6 0 0 2.6-2.6 0z"/></svg>'); private locked: string | null = null; private lockUp = 0;
  /** Whom a throw would meet: four short strokes that close on it as the thing in the hand grows restless. */
  private sight = art('sight', '<svg viewBox="-22 -22 44 44"><path d="M-15-8V-15H-8M15-8V-15H8M-15 8V15H-8M15 8V15H8"/></svg>'); private sightUp = 0; private aimed = '';
  constructor() {
    this.root.append(this.lock, this.sight);
    for (let i = 0; i < 3; i++) {
      const el = art('foe', '<svg viewBox="0 0 92 15" class="bars2"><path class="bed" d="M0 4.5L4 1H88L92 4.5 88 8H4z"/><path class="ghost" d="M1.6 4.5L4.6 2H87.4L90.4 4.5 87.4 7H4.6z"/><path class="blood" d="M1.6 4.5L4.6 2H87.4L90.4 4.5 87.4 7H4.6z"/><path class="rail" d="M12 12H80"/><path class="poise" d="M12 12H80"/></svg>');
      const word = h('span', {}), ring = art('mercy', '<svg viewBox="-16 -16 32 32"><circle class="bed" r="13"/><circle class="run" r="13" pathLength="1" transform="rotate(-90)"/></svg>'); el.append(word); this.root.append(el); this.plates.push({ el, word, ring, id: '', cls: 'foe', text: '', up: 0 });
    }
    for (let i = 0; i < 6; i++) {
      const el = art('cue', '<svg viewBox="-40 -40 80 80" class="face"><circle class="seat" r="13"/><path class="turnable" d="M0-7L5 0 0 7-5 0z"/><path class="never" d="M-9-12L0-3 9-12 12-9 3 0 12 9 9 12 0 3-9 12-12 9-3 0-12-9z"/><path class="eye" d="M-15 0Q0-13 15 0 0 13-15 0zM0-4a4 4 0 1 0 .01 0z"/></svg><svg viewBox="-40 -40 80 80" class="shut"><circle r="20"/></svg><svg viewBox="-40 -40 80 80" class="way"><path d="M16-34Q46 0 16 34 34 0 16-34zM30-5L41 0 30 5z"/></svg>');
      const key = h('span', {}); el.append(key); this.root.append(el); this.pool.push({ el, face: el.querySelector('.face')!, ring: el.querySelector('.shut')!, way: el.querySelector('.way')!, key, cls: '' });
    }
  }
  /** One of each mark, for the browser to draw once before it matters. */
  rehearse(on: boolean) {
    ['good', 'bad', 'good soon', 'bad out', 'wary'].forEach((c, i) => { const m = this.pool[i]!; m.el.className = on ? `cue on ${c}` : 'cue'; m.cls = ''; if (on) { put(m.el, 0.3 + i * 0.1, 0.4); m.key.replaceChildren(h('kbd', {}, 'E'), 'Parry'); } else m.key.replaceChildren(); });
    const p = this.plates[0]!; p.el.className = on ? 'foe on broken' : 'foe'; p.cls = p.id = p.text = ''; p.word.replaceChildren(...(on ? ['Broken'] : [])); if (on) put(p.el, 0.5, 0.6); this.lock.classList.toggle('on', on); this.sight.classList.toggle('on', on);
  }
  /** `seat`: where a foe is drawn, which is between two ticks, so that nothing here trembles against it. */
  update(s: Sim, eye: Eye | null, label: (a: ControlAction) => string, dt = 1 / 60, seat: (id: string) => V3 | null = () => null) {
    let n = 0, taught: boolean = false; const live = !!eye && !s.cutscene && s.player.state !== 'dead', at0 = (e: Enemy) => seat(e.id) ?? e.p;
    // Of the many, only the one whose blow lands next is marked, and small: a crowd under signs is a crowd nobody can see.
    if (s !== this.sim) { this.sim = s; this.was.clear(); this.told = { parry: 0, dodge: 0 }; }
    const incoming = this.incoming;
    incoming.length = 0;
    if (live) prioritize(s.enemies, incoming);
    if (eye && live) for (const e of incoming) {
      if (n >= this.pool.length) break; const near = threat(e), up = !!near, wary = e.state === 'idle' && e.seen > 0.06, bad = !!near && (near.red || !this.parry(s));
      // Counted once a blow, however many hits it has.
      if (near && this.was.get(e.id) !== e.last) { this.told[bad ? 'dodge' : 'parry']++; this.was.set(e.id, e.last); } if (!up && !wary) continue;
      const o = at0(e), m = this.pool[n++], at = place(eye, { x: o.x, y: o.y + HEAD[e.spawn.kind], z: o.z }), u = near ? near.u : e.seen;
      const cls = `cue on ${up ? bad ? 'bad' : 'good' : 'wary'}${at.out ? ' out' : ''}${up && u > 0.72 ? ' soon' : ''}${up && this.warnings !== 'always' && !at.out && (e.common || this.told[bad ? 'dodge' : 'parry'] > 5) ? ' known' : ''}`; if (cls !== m.cls) m.el.className = m.cls = cls;
      put(m.el, at.x, at.out ? at.y : Math.max(at.y, 104 / innerHeight)); const fade = (e: SVGElement, least: number) => { e.style.opacity = (least + (1 - least) * u).toFixed(2); };
      if (!up) fade(m.face, 0.3); else if (cls.endsWith(' known')) fade(m.face, 0.35); else m.face.style.opacity = '1';
      if (at.out) { m.way.style.transform = `rotate(${at.turn.toFixed(2)}rad)`; fade(m.way, 0.45); } else if (up) { m.ring.style.transform = `scale(${((13 + 24 * (1 - u)) / 20).toFixed(3)})`; fade(m.ring, 0.25); }
      const teach: boolean = up && !taught && this.warnings !== 'quiet' && (this.warnings === 'always' || this.told[bad ? 'dodge' : 'parry'] <= 5), does = bad ? 'dodge' : 'parry', key = teach ? label(does) : '', text = teach ? key + (bad ? 'Dodge' : 'Parry') : '';
      taught ||= teach; if (m.key.textContent !== text) m.key.replaceChildren(...(text ? [h('kbd', {}, key), bad ? 'Dodge' : 'Parry'] : []));
    }
    for (; n < this.pool.length; n++) if (this.pool[n].cls) this.pool[n].el.className = 'cue', this.pool[n].cls = '';
    this.fix(s, live ? eye : null, dt, at0); this.read(s, live ? eye : null, label, dt, at0); this.take(s, live ? eye : null, dt, at0);
  }
  private take(s: Sim, eye: Eye | null, dt: number, at0: (e: Enemy) => V3) {
    const H = s.player.hand, e = eye && H && (H.phase === 'hold' || H.phase === 'take') ? s.grasp.aim() : null, at = e && eye ? place(eye, { x: at0(e).x, y: at0(e).y + this.sightUp, z: at0(e).z }) : null, on = !!at && !at.out; this.sight.classList.toggle('on', on); if (!e || !H) { this.aimed = ''; return; }
    const want = CHEST[e.spawn.kind] * stoop(e); this.sightUp = this.aimed === e.id ? this.sightUp + (want - this.sightUp) * (1 - Math.exp(-dt * 12)) : want; this.aimed = e.id; if (!at || !on) return;
    put(this.sight, at.x, at.y); this.sight.style.setProperty('--k', (1.25 - H.heat * 0.45).toFixed(2)); this.sight.classList.toggle('hot', H.heat > 0.7);
  }
  private fix(s: Sim, eye: Eye | null, dt: number, at0: (e: Enemy) => V3) {
    const e = eye && s.player.state !== 'finish' && s.player.lock ? s.enemies.find(o => o.id === s.player.lock) : null, id = e?.id ?? null, want = e ? CHEST[e.spawn.kind] * stoop(e) : 0;
    if (id !== this.locked) { this.locked = id; this.lockUp = want; this.lock.classList.remove('on'); if (id) { void this.lock.offsetWidth; this.lock.classList.add('on'); } } if (!e || !eye) return;
    this.lockUp += (want - this.lockUp) * (1 - Math.exp(-dt * 12)); const o = at0(e), at = place(eye, { x: o.x, y: o.y + this.lockUp, z: o.z }); this.lock.style.visibility = at.out ? 'hidden' : ''; put(this.lock, at.x, at.y);
  }
  /** Life and poise of whoever was struck of late, is fixed on, or lies open to an end. Never more than three. */
  private read(s: Sim, eye: Eye | null, label: (a: ControlAction) => string, dt: number, at0: (e: Enemy) => V3) {
    const P = s.player, last = eye ? doomed(s) : null, end = last?.common ? null : last, judged = eye && P.state !== 'finish' ? s.fight.kneeling() : null, rank = (e: Enemy) => e === end || e === judged ? -2 : e.id === P.lock ? -1 : e.calm;
    const of = !eye ? [] : s.enemies.filter(e => !e.common && e.state !== 'dead' && e.state !== 'dormant' && e.state !== 'held' && e.state !== 'fall' && (e.calm < 3 || e.state === 'broken' || e.state === 'kneel' || e === end || e.id === P.lock)).sort((a, b) => rank(a) - rank(b)).slice(0, this.plates.length);
    // A plate stays with its foe, or the bars would jump between them.
    for (const p of this.plates) if (p.id && !of.some(e => e.id === p.id)) { p.id = ''; p.cls = p.el.className = 'foe'; }
    for (const e of of) {
      let p = this.plates.find(q => q.id === e.id); const K = T.enemy[e.spawn.kind], want = HEAD[e.spawn.kind] * stoop(e); const fresh = !p; if (!p) { p = this.plates.find(q => !q.id)!; p.id = e.id; p.up = want; }
      p.up += (want - p.up) * (1 - Math.exp(-dt * 9)); const o = at0(e), at = place(eye!, { x: o.x, y: o.y + p.up, z: o.z }), kneels = e.state === 'kneel', broken = e.state === 'broken' || kneels, text = e === judged ? 'judge' : e === end ? 'finish' : kneels ? 'kneels' : broken ? 'broken' : '';
      const cls = `foe${at.out ? '' : ' on'}${broken ? ' broken' : ''}${e === end || e === judged ? ' doom' : ''}${e === judged ? ' judged' : ''}${fresh ? ' new' : ''}`; if (cls !== p.cls) p.el.className = p.cls = cls; put(p.el, at.x, Math.max(at.y, 40 / innerHeight));
      const st = p.el.style; st.setProperty('--v', `${(e.hp / (e.rival?.full ?? K.hp) * 100).toFixed(1)}%`); st.setProperty('--p', `${((broken ? 1 - e.t / (kneels ? T.kneel.secs : T.broken) : 1 - Math.max(0, e.poise) / (e.rival?.stance ?? K.poise)) * 50).toFixed(1)}%`);
      const key = text === 'finish' ? label('attack') : text === 'judge' ? `${label('attack')}|${label('interact')}` : ''; if (e === judged) p.ring.style.setProperty('--m', Math.min(1, e.mercy || 0).toFixed(3)); if (p.text !== text + key) { p.text = text + key; p.word.replaceChildren(...(text === 'judge' ? [h('b', {}, h('kbd', {}, label('attack')), 'Strike'), h('b', { class: 'spare' }, h('i', {}, p.ring, h('kbd', {}, label('interact'))), 'Spare')] : text === 'kneels' ? ['Kneels'] : text === 'finish' ? [h('kbd', {}, key), 'Finish'] : text ? ['Broken'] : [])); }
    }
  }
  /** Wrath and cold both take the parry away, so nothing is shown as turnable then. */
  private parry(s: Sim) { return s.player.wrath <= 0 && s.can('parry'); }
}
