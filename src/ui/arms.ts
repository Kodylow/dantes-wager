import { WAYS } from '../sim/ways.ts';
import type { Sim } from '../sim/sim.ts';
import type { SimEvent } from '../sim/types.ts';
import { WEAPONS } from '../sim/arsenal/weapons.ts';
import { T } from '../sim/tuning.ts';
import { ORDER } from '../sim/warrior/index.ts';
import { SETS } from '../sim/warrior/sets.ts';
import type { Voice } from '../sim/warrior/canto.ts';
import { art, h } from './dom.ts';
import type { ControlAction } from './input.ts';
import { keyed } from './specials.ts';

/** The corners of the measure, as on the ground about him: three to a triangle, each triangle turned forty degrees on. */
const corner = (k: number, i: number, r: number) => { const a = (i % 3) * 2 * Math.PI / 3 + k * 2 * Math.PI / 9; return `${(Math.sin(a) * r).toFixed(2)} ${(-Math.cos(a) * r).toFixed(2)}`; };
const SIDES = Array.from({ length: 9 }, (_, i) => `<path pathLength="1" d="M${corner(Math.floor(i / 3), i % 3, 40)}L${corner(Math.floor(i / 3), i % 3 + 1, 40)}"/>`).join('');
/** Sword, spear, chain: the triangle, the line, the circle. */
export const FIGURE: Record<string, string> = { blade: '<path d="M0-8.500L7.400 4.300H-7.400z"/>', spear: '<path d="M-8 8L8-8M8-8L2.500-6.500M8-8L6.500-2.500"/>', chain: '<circle r="7.500"/>' };
/** What each step with each of them gives. Ours. */
export const STEPS: Record<string, readonly [string, string][]> = {
  blade: [['The edge', 'Four cuts, and a strong blow to end them differently at every step'], ['The tercet', 'Blows that rhyme close a triangle, and it strikes all round you'], ['The whole canto', 'Three triangles and one line more: nine points and the circle about them']],
  spear: [['The cast', 'Guard and strike throws it through a whole line of them; keep strike held and time waits while you aim. The same again calls it home'], ['The pursuit', 'Guard and strong blow, once it is thrown: go to where it stands'], ['What wounds, heals', 'It goes through great ones too, and stops only in the last of them']],
  chain: [['The hook', 'Guard and strike sends it eleven metres. A man comes to you; a giant you go to'], ['Three circles', 'Strike, strike, strong: each circle wider than the last'], ['Three hooks', 'Whoever stands beside him comes too']],
};
const roman = ['', 'I', 'II', 'III'];
/** Which weapon is in his hand, which others he has, and how far the measure has got. */
export class ArmsUi {
  root = h('div', { class: 'arms', 'aria-hidden': 'true' }); private star: HTMLElement; private sides: SVGPathElement[]; private ring: SVGCircleElement; private row = h('div', { class: 'row' }); private marks = new Map<string, HTMLElement>(); private memo = ''; private last = ''; card = h('div', { class: 'won', role: 'status' }); private left = 0;
  constructor() { this.star = art('measure', `<svg viewBox="-50 -50 100 100"><circle class="bed" r="40"/><circle class="whole" r="40" pathLength="1"/>${SIDES}</svg>`); this.sides = [...this.star.querySelectorAll('path')]; this.ring = this.star.querySelector('.whole')!; this.root.append(this.star, this.row); void this.ring; }
  /** Something won, told on the same card. One that comes while another is read waits for it. */
  show(what: HTMLElement[], secs: number) { if (this.left > 0.5) { this.next.push([what, secs]); return; } this.card.replaceChildren(...what); this.left = secs; } private next: [HTMLElement[], number][] = [];
  event(e: SimEvent, label?: (a: ControlAction) => string) {
    if (e.t === 'verse') { const c = e.kind === 'broken' ? 'lost' : e.kind; this.star.classList.remove('lost', 'line', 'tercet', 'canto'); void this.star.offsetWidth; this.star.classList.add(c); }
    if (e.t === 'set') { const S = SETS.find(q => q.id === e.id)!; this.show([h('p', { class: 'big' }, S.name), h('p', { class: 'how' }, S.says)], 6); }
    if (e.t === 'way') { const W = WAYS[e.way]; this.show([h('p', { class: 'big' }, W.name), h('p', { class: 'verse' }, W.line), h('p', { class: 'ref' }, `Inferno ${W.ref[0]}.${W.ref[1]}`), h('p', { class: 'how' }, ...(label ? keyed(W.how, label) : [W.how]))], 7); }
    if (e.t === 'won') { const W = WEAPONS[e.weapon], S = STEPS[e.weapon]![e.form - 1]!; this.show([art('figure', `<svg viewBox="-12 -12 24 24">${FIGURE[e.weapon]}</svg>`), h('p', { class: 'big' }, e.form > 1 ? S[0] : W.name), h('p', { class: 'verse' }, W.source.line), h('p', { class: 'ref' }, `Inferno ${W.source.ref}`), h('p', { class: 'how' }, S[1])], 7); }
  }
  update(s: Sim, dt: number, off: boolean) {
    const W = s.warrior, F = W.forms, L = W.canto.lines, many = W.arms.length > 1, on = !off && (many || F.blade > 1); if (this.root.classList.contains('on') !== on) this.root.classList.toggle('on', on); this.left -= dt; if (this.left < -0.8 && this.next.length) { const [w, n] = this.next.shift()!; this.card.replaceChildren(...w); this.left = n; } const show = this.left > 0 && !off; if (this.card.classList.contains('on') !== show) this.card.classList.toggle('on', show); if (!on) return;
    const key = ORDER.map(w => F[w]).join() + s.player.weapon + W.spear.phase; if (key !== this.memo) { this.memo = key; this.row.replaceChildren(...(many ? W.arms.map(w => { const d = art(`fig ${w}${w === s.player.weapon ? ' now' : ''}${w === 'spear' && W.spear.phase !== 'hand' ? ' away' : ''}`, `<svg viewBox="-12 -12 24 24">${FIGURE[w]}</svg>`); d.append(h('i', {}, roman[F[w]!]!)); this.marks.set(w, d); return d; }) : [])); }
    this.star.hidden = F.blade < 2; const next = W.canto.want, like = next && 'like' in next ? next.like : null, now = L.join() + (like ?? '') + (next ? 'n' : ''); if (now !== this.last) { this.last = now; this.sides.forEach((p, i) => p.setAttribute('class', i < L.length ? cls(L[i]!) + ' done' : i === L.length && L.length ? (like ? cls(like) : 'any') + ' next' : '')); this.star.classList.toggle('ready', L.length === 9); }
    this.star.style.setProperty('--left', L.length ? Math.max(0, W.canto.t / T.canto.hold).toFixed(2) : '1');
  }
}
const cls = (v: Voice) => v.replace(':', ' ');
