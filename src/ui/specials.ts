import type { Sim } from '../sim/sim.ts';
import type { SimEvent } from '../sim/types.ts';
import { NEEDS } from '../sim/warrior/calling.ts';
import { BAR, SPECIALS, TEN, type SpecialId } from '../sim/warrior/specials.ts';
import { GIVEN, WON } from '../levels/descent.ts';
import { ACTIONS, type ControlAction } from './input.ts';
import { art, h } from './dom.ts';

/** One figure each, all of them drawn with a line: the way it goes. */
export const SIGN: Record<SpecialId, string> = {
  rise: '<path d="M0 9V-8M-6-2L0-9 6-2M-8 9H8"/>', nine: `<path d="${star(9, 4)}"/>`, cast: '<path d="M-10 4L9-4M9-4L3-5M9-4L5 1"/><circle cx="-3" cy="1.200" r="2.600"/><circle cx="3" cy="-1.400" r="2.600"/>',
  hook: '<path d="M8-9V1A6.500 6.500 0 0 1-5 1.500V-1M-5-1L-8 2.500M-5-1L-2 2"/>', mill: '<circle r="3"/><circle r="6.200"/><circle r="9.500"/>', lucia: '<circle r="3.200"/><path d="M0-6V-10M0 6V10M6 0H10M-6 0H-10M4.300-4.300L7.200-7.200M-4.300 4.300L-7.200 7.200M4.300 4.300L7.200 7.200M-4.300-4.300L-7.200-7.200"/>',
  fire: '<path d="M0 10C-7 9-8 2-4-2-3 1-1 1-1-1-2-5 0-8 3-10 2-5 8-2 7 4 6 8 3 10 0 10z"/>', bulwark: '<path d="M-10 9H10M-9 9V-2L-5-6-1-2V9M-1-4L3-9 8-3V9"/>', hand: '<path d="M-10-4H4A3 3 0 1 0 1-8M-10 0H8A3 3 0 1 1 5 4M-10 4H-1A2.800 2.800 0 1 1-3.500 8"/>', wrath: '<path d="M3-10L-5 1H1L-3 10 7-2H1z"/>',
};
function star(n: number, skip: number) { let d = ''; for (let i = 0; i <= n; i++) { const a = i * skip % n / n * Math.PI * 2; d += `${i ? 'L' : 'M'}${(Math.sin(a) * 10).toFixed(1)} ${(-Math.cos(a) * 10).toFixed(1)}`; } return d; }
export const sign = (id: SpecialId | null) => `<svg viewBox="-12 -12 24 24">${id ? SIGN[id] : '<path d="M-3 0H3"/>'}</svg>`;
/** Whose colour it wears: that of its weapon, or that of a prayer. */
export const hue = (id: SpecialId | null) => id ? SPECIALS[id].weapon ?? (id === 'wrath' ? 'wrath' : 'prayer') : 'none';
export const slotKey = (i: number) => `ask${i + 1}` as ControlAction;
/** Words with `{attack}` and the like in them, as the keys in use. */
export const keyed = (text: string, label: (a: ControlAction) => string): (Node | string)[] => text.split(/(\{\w+\})/).filter(Boolean).map(s => { const a = s.slice(1, -1) as ControlAction; return s.startsWith('{') && ACTIONS.includes(a) ? h('kbd', {}, label(a) || a) : s; });
/** The level where it is won, or nothing if it is his from the start. */
export function wonIn(id: SpecialId): string {
  const n = NEEDS[id]; if (n) return Object.keys(WON).find(l => WON[l]!.weapon === n.weapon && WON[l]!.form === n.form) ?? ''; return Object.keys(GIVEN).find(l => GIVEN[l]!.power === id) ?? '';
}

/** The four keys and what is on them, as they lie under the thumb; and a word on how the second press went. */
export class SlotsUi {
  root = h('div', { class: 'slots', 'aria-hidden': 'true' }); /** Under his feet: how he did. */ verdict = h('div', { class: 'timed', 'aria-hidden': 'true' }); private cells: HTMLElement[] = []; private memo = ''; private left = 0; private able = '';
  private at(id: SpecialId, s: Sim | null) { const i = s?.calling.slots.indexOf(id) ?? -1; return i >= 0 ? this.cells[i] : undefined; }
  event(e: SimEvent, s: Sim | null) {
    if (e.t !== 'special') return; const c = this.at(e.id, s), put = (cls: string) => { if (!c) return; c.classList.remove('open', 'answer', 'early', 'refused'); void c.offsetWidth; c.classList.add(cls); };
    if (e.phase === 'call') c?.classList.add('going'); else if (e.phase === 'over') c?.classList.remove('going', 'open'); else put(e.phase); const word = e.phase === 'answer' ? s?.calling.gave ? 'Answered' : 'Answered again' : e.phase === 'early' ? 'Too soon' : e.phase === 'late' ? 'Too late' : '';
    if (word) { this.verdict.textContent = word; this.verdict.className = 'timed'; void this.verdict.offsetWidth; this.verdict.classList.add('on', e.phase); this.left = 0.8; }
  }
  update(s: Sim, dt: number, off: boolean, label: (a: ControlAction) => string) {
    if (this.left > 0 && (this.left -= dt) <= 0) this.verdict.classList.remove('on'); const S = s.calling.slots, any = S.some(x => x), on = any && !off; if (this.root.classList.contains('on') !== on) this.root.classList.toggle('on', on); if (!any) return;
    const key = S.map((id, i) => `${id}${label(slotKey(i))}`).join(); if (key !== this.memo) { this.memo = key; this.able = ''; this.cells = S.map((id, i) => { const d = art(`slot s${i + 1} ${hue(id)}`, sign(id)); d.append(h('kbd', {}, label(slotKey(i)) || String(i + 1))); return d; }); this.root.replaceChildren(...this.cells); }
    const able = S.map(id => id && s.calling.able(id) && !(s.player.wrath > 0 && !SPECIALS[id].weapon) ? 1 : 0).join(''); if (able !== this.able) { this.able = able; this.cells.forEach((c, i) => c.classList.toggle('able', able[i] === '1')); }
  }
}

/** What the page of specials asks of the game. */
export interface Quiver { slots(): (SpecialId | null)[]; has(id: SpecialId): boolean; put(i: number, id: SpecialId): void; title(level: string): string; label(a: ControlAction): string }
type Item = (label: string, act: () => void, note?: string, first?: boolean) => HTMLElement;
/** Choose a key, then what goes on it. */
export function specialsPage(q: Quiver, foot: HTMLElement): HTMLElement[] {
  let at = 0; const keys = h('div', { class: 'four', role: 'radiogroup', 'aria-label': 'The four keys' }), all = h('div', { class: 'nine' }), told = h('div', { class: 'told', role: 'status' });
  const tell = (id: SpecialId) => { const S = SPECIALS[id], has = q.has(id), l = wonIn(id); told.replaceChildren(art(`sign ${hue(id)}`, sign(id)), h('h2', {}, S.name), h('p', { class: 'does' }, S.does), h('p', { class: 'then' }, h('b', {}, 'The second press. '), S.answer), h('p', { class: 'price' }, has ? `${S.bars === 1 ? 'One bar' : 'Two bars'} of grace. Answered in time, half a bar comes back, but never for the same one twice running.` : `To be won in ${q.title(l)}.`), h('p', { class: 'verse' }, S.source.line), h('p', { class: 'ref' }, `Inferno ${S.source.ref}`)); };
  const draw = (focus = '') => {
    const S = q.slots(); keys.replaceChildren(...S.map((id, i) => { const b = h('button', { type: 'button', role: 'radio', 'aria-checked': String(i === at), class: `slot ${hue(id)}${i === at ? ' here' : ''}`, 'data-key': `slot${i}`, 'data-first': i === at, click: () => { at = i; draw(`slot${i}`); } }, h('kbd', {}, q.label(slotKey(i)) || String(i + 1)), art('sign', sign(id)), h('span', { class: 'name' }, id ? SPECIALS[id].name : 'Nothing yet')); if (id) b.addEventListener('focus', () => tell(id)); return b; }));
    all.replaceChildren(...TEN.map(id => { const has = q.has(id), i = S.indexOf(id), last = id === 'wrath', b = h('button', { type: 'button', class: `card1 ${hue(id)}${has ? ' has' : ''}${i >= 0 ? ' on' : ''}`, 'data-key': id, 'aria-disabled': has && !last ? null : 'true', click: () => { if (!has || last) return; q.put(at, id); at = (at + 1) % 4; draw(id); } }, art('sign', sign(id)), h('span', { class: 'name' }, SPECIALS[id].name), h('span', { class: 'word' }, last ? q.label('judge') : i >= 0 ? q.label(slotKey(i)) || String(i + 1) : has ? '' : q.title(wonIn(id)))); b.addEventListener('focus', () => tell(id)); b.addEventListener('pointerenter', () => tell(id)); return b; }));
    if (focus) [...keys.children, ...all.children].find(b => (b as HTMLElement).dataset.key === focus)?.dispatchEvent(new Event('focus')); if (focus) (document.querySelector(`.menu.specials [data-key="${focus}"]`) as HTMLElement | null)?.focus();
  };
  draw(); tell(q.slots()[0] ?? 'rise'); return [h('p', { class: 'ahead' }, 'Choose a key, then what goes on it. The wrath of God keeps its own.'), keys, h('div', { class: 'spread1' }, all, told), foot];
}

/** Every move there is, by what it is for. What takes a weapon he has not won is left out. */
const MOVES: readonly { name: string; needs?: SpecialId; rows: readonly [keys: string, name: string, what: string][] }[] = [
  { name: 'The sword', rows: [
    ['{attack} {attack} {attack} {attack}', 'Four cuts', 'The last has weight'], ['{attack} {heavy}', 'The rising cut', 'He leaves the ground'], ['{attack} {attack} {heavy}', 'The wheel', 'All round you'], ['{attack} {attack} {attack} {heavy}', 'The drive', 'Through him, into the next'],
    ['{heavy} held', 'The gathered stroke', 'Breaks a guard, a man, and the men behind'], ['{sprint} {attack}', 'Out of a run', 'Crosses the gap'], ['{jump} {attack}', 'From above', 'Whoever is under it goes down'], ['{dodge} {attack}', 'Out of a dodge', 'Before he has turned']] },
  { name: 'Their blows', rows: [['{parry} as it lands', 'Turn it', 'White only. He is thrown open'], ['{attack} after a parry or perfect dodge', 'Riposte', 'A quick thrust'], ['{heavy} in that opening', 'Heavy counter', 'A slower blow against their guard'], ['{dodge}', 'Go through it', 'Red cannot be turned. At the last instant, time gives way'], ['{parry} held', 'Guard', 'It wears out'], ['{attack} on one who is broken', 'End him', 'And be healed'], ['{interact} held, on one who kneels', 'Let him go', 'Grace, more than from any death']] },
  { name: 'The spear', needs: 'cast', rows: [['{parry} held, {attack}', 'The cast', 'Keep it held and time waits while you aim'], ['The same again', 'Called home', 'Through whoever stands between'], ['{parry} held, {heavy}', 'The pursuit', 'You go to where it stands'], ['{attack} {heavy}', 'The full circle', 'For those inside the point'], ['{attack} {attack} {heavy} held', 'The rise', 'Off the ground, and you after him. Strong blow up there nails him to the ground']] },
  { name: 'The chain', needs: 'hook', rows: [['{parry} held, {attack}', 'The hook', 'He comes to you. To a giant, you go'], ['{attack} {heavy}', 'The noose', 'Everyone before you, to arm’s length'], ['{attack} {attack} {heavy}', 'Three circles', 'Each wider than the last'], ['{attack} {heavy} {heavy} held', 'The heave', 'Those it brought you go up, and you with them. The hook takes the next']] },
  { name: 'All of them', rows: [['{arm}', 'Change weapons', 'In a fight that is a blow of its own'], ['{hand} held', 'The throat', 'Take one of the many. Strike runs him through; let go and he flies'], ['{hand} near fire, water, ice or stone', 'Take it up', 'Let go to throw it. Strike and it leaves the blade'], ['{dodge} in the air', 'The dash', 'Once, any way you like'], ['{lock}', 'Fix on one', 'And off again'], ['{judge}', 'The wrath of God', 'Two bars. Press again as it falls']] },
  { name: 'Blows that rhyme', needs: 'nine', rows: [['Light, strong, light', 'A tercet', 'Aba, bcb, cdc: each three closes a triangle and strikes all round you'], ['Ten in one breath', 'A canto', 'Change weapons to change the rhyme. The more voices, the harder it falls']] },
];
export function movesPage(q: Quiver, foot: HTMLElement): HTMLElement[] {
  return [h('div', { class: 'moves', tabindex: 0 }, h('div', {}, ...MOVES.filter(g => !g.needs || q.has(g.needs)).map(g => h('section', {}, h('h2', {}, g.name), ...g.rows.map(([k, n, w]) => h('div', { class: 'move' }, h('span', { class: 'keys' }, ...keyed(k, q.label)), h('span', { class: 'name' }, n), h('span', { class: 'what' }, w))))))), foot];
}
/** What a new one is, when it is won. */
export function newCard(id: SpecialId, key: number, label: (a: ControlAction) => string) { const S = SPECIALS[id]; return [art(`figure ${hue(id)}`, sign(id)), h('p', { class: 'big' }, S.name), h('p', { class: 'verse' }, S.source.line), h('p', { class: 'ref' }, `Inferno ${S.source.ref}`), h('p', { class: 'how' }, S.does), h('p', { class: 'how' }, ...(key >= 0 ? [h('kbd', {}, label(slotKey(key)) || String(key + 1)), ' It waits here.'] : ['Your four keys are full. Choose in the pause page.']))]; }
export { BAR }; export type { Item };
