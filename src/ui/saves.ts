import type { Card } from '../journeys/journeys.ts';
import { art, h } from './dom.ts';
import { LOZENGE } from './ornament.ts';

/** What the page of journeys may ask of the game. */
export interface Travels {
  list(): readonly Card[]; /** The one being played. */ now(): string; /** No room for another. */ full(): boolean;
  /** Each returns false when the browser had no room for it, and then nothing has changed. */ go(id: string): boolean; fresh(): boolean;
  erase(id: string): void; /** True once a download was requested. */ save(id: string): boolean; /** Out of a file. Says how it went. */ open(done: (words: string) => void): void;
  told(level: string): { title: string; canto: string };
}
/** Hours and minutes, in words short enough for a card. */
export const span = (s: number) => { const m = Math.floor(s / 60); return m < 1 ? 'Just begun' : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; };
/** The day it was last played, as one would say it. */
export function when(at: number, now = Date.now()) {
  if (!at) return ''; const d = new Date(at), n = new Date(now), day = (x: Date) => Math.round(new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime() / 864e5), ago = day(n) - day(d), clock = `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
  return ago <= 0 ? `Today, ${clock}` : ago === 1 ? `Yesterday, ${clock}` : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', ...d.getFullYear() !== n.getFullYear() && { year: 'numeric' } });
}
type Item = (label: string, act: () => void, note?: string, first?: boolean) => HTMLElement;
/** Every journey there is, with a picture of where it stands. `play` goes on with the one that is being played. */
export function savesPage(T: Travels, play: () => void, item: Item, back: HTMLElement): HTMLElement[] {
  const say = h('p', { class: 'ahead', role: 'status' }, 'Each is kept by itself: its place, its book, its armour, and whoever remembers you.'), grid = h('div', { class: 'journeys' }), NO = 'This browser has no more room. Save one to a file and erase it here, then try again.';
  const draw = (focus = '') => {
    grid.replaceChildren(...T.list().map(c => {
      const here = c.id === T.now(), t = T.told(c.level || 'wood'), begun = !!c.level;
      const go = h('button', { type: 'button', class: `journey${here ? ' here' : ''}`, 'data-key': c.id, 'data-first': here, click: () => { if (here) play(); else if (!T.go(c.id)) say.textContent = NO; } },
        h('span', { class: 'view' }, c.pic ? h('img', { src: c.pic, alt: '' }) : null, here ? h('span', { class: 'badge' }, 'You are here') : null),
        h('span', { class: 'title' }, art('mark', LOZENGE), begun ? t.title : 'Not yet begun'), h('span', { class: 'canto' }, begun ? t.canto : ''), h('span', { class: 'facts' }, [c.lines ? `${c.lines.toLocaleString('en')} lines` : '', span(c.secs), when(c.at)].filter(Boolean).join(' · ')));
      let sure = false; const wipe = h('button', { type: 'button', class: 'small', 'data-key': `${c.id}x`, click: () => { if (sure) { T.erase(c.id); draw(T.now()); say.textContent = 'It is gone.'; } else { sure = true; wipe.textContent = 'Erase it for good?'; wipe.classList.add('sure'); } }, blur: () => { sure = false; wipe.textContent = 'Erase'; wipe.classList.remove('sure'); } }, 'Erase');
      return h('div', { class: 'slot9' }, go, h('div', { class: 'acts' }, h('button', { type: 'button', class: 'small', 'data-key': `${c.id}f`, 'aria-label': `Save ${t.title} to a file`, click: () => {
        say.textContent = T.save(c.id) ? 'Check your downloads for the journey file.' : 'Could not prepare this journey. Keep the page open and try again.';
      } }, 'Save to a file'), here ? null : wipe));
    }), ...T.full() ? [] : [h('div', { class: 'slot9' }, h('button', { type: 'button', class: 'journey new', 'data-key': 'new', click: () => { if (!T.fresh()) say.textContent = NO; } }, h('span', { class: 'view' }, h('span', { class: 'plus', 'aria-hidden': 'true' })), h('span', { class: 'title' }, art('mark', LOZENGE), 'Begin a new journey'), h('span', { class: 'canto' }, 'From the dark wood'), h('span', { class: 'facts' }, 'The others stay as they are')))]);
    if (focus) grid.querySelector<HTMLElement>(`[data-key="${focus}"]`)?.focus();
  };
  draw(); return [say, grid, h('nav', { class: 'foot' }, item('Bring one in from a file', () => T.open(words => { draw(); say.textContent = words; })), back)];
}
