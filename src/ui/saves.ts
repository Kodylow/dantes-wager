import { MOST, NAME_LENGTH, type Card, type Progress } from '../journeys/journeys.ts';
import { circle, ORDER } from '../levels/order.ts';
import './saves.css';
import { art, h } from './dom.ts';
import { LOZENGE } from './ornament.ts';

/** What the page of journeys may ask of the game. */
export interface Travels {
  list(): readonly Card[]; /** The one being played. */ now(): string; /** No room for another. */ full(): boolean;
  /** Each returns false when the browser had no room for it, and then nothing has changed. */ go(id: string): boolean; fresh(): boolean;
  rename(id: string, name: string): boolean; protect(id: string): boolean;
  duplicate(id: string): Card | null; erased(): Card | null; undo(): Card | null;
  progress(id: string): Progress | null;
  erase(id: string): boolean; /** True once a download was requested. */ save(id: string): boolean; /** Out of a file. Says how it went. */ open(done: (words: string) => void): void;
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
  const say = h('p', { class: 'ahead', role: 'status' }), grid = h('div', { class: 'journeys' });
  const no = 'Could not write to this browser. Save to a file before freeing space.';
  const full = 'All nine places are taken. Save a journey to a file before erasing it.';
  const title = (c: Card) => c.name || (c.level ? T.told(c.level).title : 'Untitled journey');
  const undo = item('Undo erase', () => {
    const c = T.undo();
    if (!c) { say.textContent = T.full() ? full : no; return; }
    draw(c.id, `Restored “${title(c)}”.`);
  });
  const bring = item('Bring one in from a file', () => T.open(words => draw('', words)));
  const foot = h('nav', { class: 'foot' });
  let managing = '', editing = '';
  const draw = (focus = '', words = '') => {
    const list = T.list(), erased = T.erased();
    say.textContent = words || `${list.length} of ${MOST} places used. Each journey keeps its own book, armour and rivals.`;
    if (erased) {
      const hint = ` Undo “${title(erased)}” before closing or reloading this tab.`;
      say.append(h('span', { class: 'restore-name' }, hint));
    }
    foot.replaceChildren(bring, ...erased ? [undo] : [], back);
    grid.replaceChildren(...list.map(c => {
      const id = c.id, here = id === T.now(), progress = T.progress(id);
      const level = progress?.level || c.level, t = T.told(circle(level) || 'wood');
      const subtitle = [c.name && level && t.title, level && t.canto].filter(Boolean).join(' · ');
      const at = level === 'arena-charon' ? 'Charon' : level === 'arena-worm' ? 'Cerberus' : '';
      const objective = [at, progress?.objective || (!at && c.place)].filter(Boolean).join(' · ');
      const badge = progress?.finished ? 'Story complete' : progress && (level || progress.unlocked > 1) ? `${progress.unlocked} / ${ORDER.length} open` : '';
      const go = h('button', { type: 'button', class: `journey${here ? ' here' : ''}`, 'data-key': id, 'data-first': here,
        click: () => { if (here) play(); else if (!T.go(id)) say.textContent = no; } },
        h('span', { class: 'view' }, c.pic ? h('img', { src: c.pic, alt: '' }) : null,
          here ? h('span', { class: 'badge' }, 'You are here') : null,
          badge ? h('span', { class: 'reach', 'aria-label': progress?.finished ? badge : `${progress?.unlocked} of ${ORDER.length} chapters open` }, badge) : null,
          c.protected ? h('span', { class: 'protected' }, 'Protected') : null),
        h('span', { class: 'title' }, art('mark', LOZENGE), c.name || (level ? t.title : 'Not yet begun')),
        subtitle && h('span', { class: 'canto' }, subtitle),
        objective && h('span', { class: 'destination', title: objective }, objective),
        h('span', { class: 'facts' }, [c.lines ? `${c.lines.toLocaleString('en')} lines` : '', span(c.secs), when(c.at)].filter(Boolean).join(' · ')));
      const action = (key: string, label: string, click: () => void) =>
        h('button', { type: 'button', class: 'small', 'data-key': id + key, click }, label);
      const download = action('f', 'Save to a file', () => {
        say.textContent = T.save(id) ? 'Check your downloads for the journey file.' : 'Could not prepare this journey. Keep the page open and try again.';
      });
      download.setAttribute('aria-label', `Save ${c.name || t.title} to a file`);
      const open = managing === id, manage = action('m', open ? 'Done' : 'Manage', () => {
        managing = open ? '' : id; editing = ''; draw(id + 'm');
      });
      manage.setAttribute('aria-expanded', String(open));
      const slot = h('div', { class: 'slot9' }, go, h('div', { class: 'acts' }, download, manage));
      if (!open) return slot;
      if (editing === id) {
        const input = h('textarea', { 'data-key': id + 't', 'aria-label': 'Journey name', rows: 1, maxlength: NAME_LENGTH, placeholder: 'Use the chapter title' });
        input.value = c.name ?? '';
        const save = () => {
          if (!T.rename(id, input.value)) { say.textContent = no; return; }
          editing = ''; draw(id + 'n', 'Journey name saved.');
        };
        input.addEventListener('beforeinput', e => {
          if (e.inputType === 'insertLineBreak' && !e.isComposing) { e.preventDefault(); save(); }
        });
        slot.append(input, h('div', { class: 'acts' }, action('s', 'Save name', save), action('c', 'Cancel', () => { editing = ''; draw(id + 'n'); })));
        return slot;
      }
      const group = h('div', { class: 'acts manage' },
        action('n', 'Rename', () => { editing = id; draw(id + 't'); grid.querySelector('textarea')?.select(); }),
        action('d', 'Make a copy', () => {
          if (T.full()) { say.textContent = full; return; }
          const copy = T.duplicate(id);
          if (!copy) { say.textContent = no; return; }
          managing = ''; draw(copy.id, 'Copied the last checkpoint. Choose the copy to play it.');
        }),
        action('p', c.protected ? 'Unprotect' : 'Protect', () => {
          if (!T.protect(id)) { say.textContent = no; return; }
          draw(id + 'p', c.protected ? 'Protection removed.' : 'Protected against erasing. Play still updates this journey.');
        }));
      if (!here && !c.protected) {
        let sure = false;
        const wipe = action('x', 'Erase', () => {
          if (!sure) { sure = true; wipe.textContent = 'Erase this journey?'; wipe.classList.add('sure'); return; }
          if (!T.erase(id)) { say.textContent = 'Could not erase this journey.'; return; }
          managing = ''; draw('', 'Journey erased.'); undo.focus();
        });
        wipe.addEventListener('blur', () => { sure = false; wipe.textContent = 'Erase'; wipe.classList.remove('sure'); });
        group.append(wipe);
      }
      slot.append(group);
      return slot;
    }));
    if (!T.full()) grid.append(h('div', { class: 'slot9' }, h('button', { type: 'button', class: 'journey new', 'data-key': 'new', click: () => { if (!T.fresh()) say.textContent = no; } }, h('span', { class: 'view' }, h('span', { class: 'plus', 'aria-hidden': 'true' })), h('span', { class: 'title' }, art('mark', LOZENGE), 'Begin a new journey'), h('span', { class: 'canto' }, 'From the dark wood'), h('span', { class: 'facts' }, 'The others stay as they are'))));
    if (focus) grid.querySelector<HTMLElement>(`[data-key="${focus}"]`)?.focus();
    if (managing) grid.querySelector('.manage, textarea')?.scrollIntoView({ block: 'nearest' });
  };
  draw();
  return [say, grid, foot];
}
