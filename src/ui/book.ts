import type { Book, Won } from '../sim/book/book.ts';
import { CANTOS, DEEDS, lineAt, LINES, pool, worth, type Hand } from '../sim/book/deeds.ts';
import type { WeaponId } from '../sim/arsenal/types.ts';
import { art as technique, BOONS, LADIES, TAUGHT, WORN, type BoonId, type Lady } from '../sim/book/gifts.ts';
import { SETS, type SetId } from '../sim/warrior/sets.ts';
import { canto } from '../teach/cantos.ts';
import { NOTES } from '../teach/notes.ts';
import { poemLine } from '../story/verse.ts';
import { art, h } from './dom.ts';
import { LOZENGE, rule } from './ornament.ts';
import { cite } from './verses.ts';
import { LEAF, lastPage, Reading } from './book-reader.ts';
import { bookIndex, readerButton, readerColumn } from './book-index.ts';
import './book-reader.css';

/** What the pages of the book may ask of the game. */
export interface Shelf { book: Book; title(level: string): string; canto(level: string): string; open(level: string): boolean; /** Nobody is upon him, so what he wears may be changed. */ rest(): boolean; /** Cantos that have had their one try this visit. */ tried: Set<number>; /** He has put something on or taken it off. */ worn(): void; /** He has answered rightly what this canto asks. */ learned(canto: number): void }
type Item = (label: string, act: () => void, note?: string, first?: boolean) => HTMLElement;
const HAND: Record<Hand, string> = { warrior: 'The Warrior', poet: 'The Poet', teacher: 'The Teacher' };
export const lines = (n: number) => `${n.toLocaleString('en')} ${n === 1 ? 'line' : 'lines'}`;
/** A canto's number as it is written over it. */
const over = (n: number) => { let s = ''; for (const [v, r] of [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']] as const) while (n >= v) { s += r; n -= v; } return `Canto ${s}`; };
/** Questions of a level that he may try now. Only of a level he has gone through. */
export const asked = (s: Shelf, level: string) => s.book.ended(level) ? s.book.asks(level).filter(c => !s.tried.has(c)) : [];
/** What stands between him and the next gift. */
export const ahead = (b: Book) => !b.offers.length ? 'You have every gift the three Ladies have to give.' : b.ready ? `A gift is waiting. You have ${lines(b.free)}, and it costs ${b.price}.` : `${lines(b.price - b.free)} more, and the next gift is yours.`;

/** The nine deeds of a canto under the three who write it. `was`: what had been written when he came in, so that what is new can be told from it. */
export function deeds(b: Book, level: string, was?: Record<string, number>) {
  const D = DEEDS[level]!;
  return h('div', { class: 'hands' }, ...b.hands(level).map(x => h('section', { class: x.hand }, h('h2', {}, HAND[x.hand]), h('p', { class: 'sum' }, `${x.lines} of ${x.of}`), h('ul', {}, ...D.flatMap((d, i) => {
    if (d.hand !== x.hand) return []; const n = b.done(level, d), all = n >= d.of, now = b.lines(level, d), more = was ? now - (was[d.id] ?? 0) : 0;
    return [h('li', { class: all ? 'whole' : '' }, h('span', { class: 'says' }, d.says), h('i', { class: 'bar', style: `--u:${Math.min(1, n / d.of)}` }), h('small', {}, d.of > 1 ? `${n} of ${d.of}` : all ? 'Done' : 'Not yet', h('b', {}, more > 0 ? `+${more}` : all ? '' : lines(worth(level, i) - now))))];
  }))))) ;
}
/** What a level had written of each deed, to compare with later. */
export const standing = (b: Book, level: string) => Object.fromEntries((DEEDS[level] ?? []).map(d => [d.id, b.lines(level, d)]));

/** The end of a canto: what he has written of it, and what lies next. */
export function writtenPage(s: Shelf, level: string, was: Record<string, number>, foot: HTMLElement) {
  const b = s.book, now = b.lines(level), new_ = now - Object.values(was).reduce((x, y) => x + y, 0), at = now ? lineAt(level, now - 1) : null, last = at && poemLine(at.canto, at.line);
  return [h('p', { class: 'where' }, `${s.canto(level)}. ${s.title(level)}`), h('p', { class: 'great' }, h('b', {}, String(now)), ` of ${lines(pool(level))} written`, h('span', { class: 'gain' }, new_ > 0 ? `${new_} of them new` : 'Nothing new this time. What was written stays.')),
    last ? h('blockquote', {}, last, h('span', { class: 'ref' }, cite([at.canto, at.line, at.line]))) : null, deeds(b, level, was), h('p', { class: 'ahead' }, ahead(b)), foot];
}

/** The three Ladies and what each has to give. It redraws itself when something is taken or worn. */
export function ladiesPage(s: Shelf, foot: HTMLElement) {
  const b = s.book, top = h('p', { class: 'ahead', role: 'status' }), rows = h('div', { class: 'ladies' }), kept = h('p', { class: 'worn' });
  const draw = (focus = '') => {
    top.textContent = ahead(b); const rest = s.rest(), full = b.worn.length >= WORN; kept.textContent = b.bought.length ? `You wear ${b.worn.length} of ${WORN}. ${rest ? 'Change them whenever nobody is upon you.' : 'They cannot be changed while someone is upon you.'}` : `Three can be worn at once. Each Lady gives hers in order.`;
    rows.replaceChildren(...(Object.keys(LADIES) as Lady[]).map(id => { const L = LADIES[id], next = b.offers.find(o => o.from === id);
      return h('section', { class: id }, h('h2', {}, L.name), h('p', { class: 'line' }, L.line), h('p', { class: 'ref' }, cite(L.ref)), ...BOONS.filter(g => g.from === id).map(g => {
        const has = b.bought.includes(g.id), on = b.worn.includes(g.id), now = next?.id === g.id, able = has ? rest && (on || !full) : now && b.ready;
        const word = has ? on ? 'Worn' : full ? 'Three are worn' : 'Wear it' : now ? `${lines(b.price)}` : 'After the one before';
        return h('button', { type: 'button', class: `boon${has ? ' has' : ''}${on ? ' on' : ''}${now ? ' next' : ''}`, 'data-key': g.id, 'aria-pressed': has ? String(on) : null, 'aria-disabled': able ? null : 'true', click: () => take(g.id, has, able) }, h('span', { class: 'name' }, art('mark', LOZENGE), g.name), h('span', { class: 'says' }, g.says), h('span', { class: 'word' }, word)); })); }));
    if (focus) rows.querySelector<HTMLElement>(`[data-key="${focus}"]`)?.focus();
  };
  const take = (id: BoonId, has: boolean, able: boolean) => { if (!able) return; if (has ? b.wear(id) : b.buy(id)) { s.worn(); draw(id); } };
  draw(); return [top, rows, kept, foot];
}

/** The three weapons and what each has to teach. What is learned is his for good. */
const ARMS: Record<WeaponId, [string, string]> = { blade: ['The sword', ''], spear: ['The spear', 'Won from Achilles'], chain: ['The chain', 'Won at the gate of Dis'] };
export function artsPage(s: Shelf, foot: HTMLElement) {
  const b = s.book, top = h('p', { class: 'ahead', role: 'status' }), rows = h('div', { class: 'ladies' });
  const draw = (focus = '') => {
    const left = b.learned.length < 9; top.textContent = !left ? 'There is nothing more to learn.' : b.free >= b.price ? `You have ${lines(b.free)}, and the next thing costs ${b.price}.` : `${lines(b.price - b.free)} more, and you can learn another.`; const next = b.lessons;
    rows.replaceChildren(...(Object.keys(TAUGHT) as WeaponId[]).map(w => { const mine = b.arms.includes(w);
      return h('section', { class: w }, h('h2', {}, ARMS[w][0]), h('p', { class: 'ref' }, mine ? 'Yours' : ARMS[w][1]), ...TAUGHT[w].map(id => { const a = technique(id)!, [c, l] = a.ref.split('.').map(Number) as [number, number], has = b.bought.includes(id), now = next.includes(id), able = now && b.apt, line = has || now ? poemLine(c, l) : null;
        return h('button', { type: 'button', class: `boon${has ? ' has on' : ''}${now ? ' next' : ''}`, 'data-key': id, 'aria-pressed': String(has), 'aria-disabled': able ? null : 'true', click: () => { if (able && b.buy(id)) { s.worn(); draw(id); } } }, h('span', { class: 'name' }, art('mark', LOZENGE), a.name), h('span', { class: 'says' }, a.says), line ? h('span', { class: 'line' }, line, h('small', {}, ` ${cite([c, l, l])}`)) : null, h('span', { class: 'word' }, has ? 'Learned' : !mine ? 'The weapon is still to be won' : now ? lines(b.price) : 'After the one before')); })); }));
    if (focus) rows.querySelector<HTMLElement>(`[data-key="${focus}"]`)?.focus();
  };
  draw(); return [top, rows, foot];
}

/** The armour he has won and what is still to be won. Whichever is chosen in the list stands beside it; one press puts it on. The pictures are of Dante in the game (tools/suits.mjs): where he stands may be too dark to show him. What is still to be won is a shape with a burning edge. */
export function setsPage(s: Shelf, foot: HTMLElement) {
  const b = s.book, list = h('div', { class: 'wardrobe' }), figure = h('div', { class: 'figure', 'aria-hidden': 'true' }), told = h('div', { class: 'fitting', role: 'status' }), top = h('p', { class: 'ahead' }); let seen = '';
  const show = (id: SetId) => {
    const x = SETS.find(x => x.id === id)!, has = b.sets.includes(id), [c, l] = x.ref.split('.').map(Number) as [number, number], line = poemLine(c, l);
    if (seen !== id) { seen = id; figure.replaceChildren(h('img', { src: `assets/sets/${id}.webp`, alt: '', class: has ? '' : 'unwon' })); }
    told.replaceChildren(h('h2', {}, x.name), h('p', {}, x.says), ...line ? [h('p', { class: 'verse' }, line, h('span', { class: 'ref' }, cite([c, l, l])))] : [], h('p', { class: 'word' }, b.dress === id ? 'Worn' : has ? s.rest() ? 'Wear it' : 'Not while someone is upon you' : `Still to be won: ${x.from}`));
  };
  const draw = (focus = '') => {
    top.textContent = 'None is stronger than another. Wear what you like.';
    list.replaceChildren(...SETS.map(x => { const has = b.sets.includes(x.id), on = b.dress === x.id, B = h('button', { type: 'button', class: `item${has ? ' has' : ' unwon'}${on ? ' on' : ''}`, 'data-key': x.id, 'data-first': on, 'aria-pressed': String(on), 'aria-disabled': has && !on && s.rest() ? null : 'true', click: () => { if (s.rest() && b.don(x.id)) { s.worn(); draw(x.id); } } }, art('mark', LOZENGE), h('span', { class: 'word' }, x.name), h('span', { class: 'aside' }, on ? 'Worn' : has ? '' : x.from)); B.addEventListener('focus', () => show(x.id)); B.addEventListener('pointerenter', () => show(x.id)); return B; }));
    show((focus || b.dress) as SetId); if (focus) list.querySelector<HTMLElement>(`[data-key="${focus}"]`)?.focus();
  };
  draw(); return [top, h('div', { class: 'dressing' }, list, told, figure), foot];
}

/** The book itself. Return to the last page read in each chapter. */
export function bookPage(s: Shelf, from: string, item: Item, ask: (level: string) => void, foot: HTMLElement) {
  const b = s.book, levels = Object.keys(CANTOS).filter(l => s.open(l) || b.lines(l) > 0);
  const reading = new Reading();
  let level = levels.includes(from) ? from : levels[0]!, leaf = reading.resume(level, b.lines(level));
  let ledger = false, highlight = -1;
  const text = h('div', { class: 'leaf', role: 'status' }), margin = h('div', { class: 'margin' }), turn = h('nav', { class: 'turn' });
  const poem = readerColumn(text, 'verse'), notes = readerColumn(margin, 'margin');
  const page = h('span', { class: 'reader-count' });
  const warning = h('span', { role: 'status' });
  const first = readerButton('First', () => go(0));
  const latest = readerButton('Latest', () => go(lastPage(b.lines(level))));
  const mark = readerButton('Bookmark', () => {
    if (!reading.toggle(level, leaf)) localOnly();
    updateMark();
    index.updateMarks();
  });
  const showDeeds = readerButton('Deeds', () => { ledger = !ledger; drawMargin(); });
  const tools = h('nav', { class: 'reader-bar', 'aria-label': 'Reading controls' }, page, first, latest, mark, showDeeds);

  function localOnly() { warning.textContent = ' · Reading changes last only while the Book is open.'; }
  function updateMark() {
    const marked = reading.marked(level, leaf) && b.lines(level) > 0;
    mark.setAttribute('aria-pressed', String(marked));
    mark.textContent = marked ? 'Bookmarked' : 'Bookmark';
  }
  function go(to: number, focus = '', offset = -1) {
    leaf = to;
    highlight = offset;
    if (!reading.remember(level, leaf)) localOnly();
    draw(focus);
  }
  function drawMargin() {
    showDeeds.setAttribute('aria-pressed', String(ledger));
    margin.scrollTop = 0;
    notes.refresh();
    if (ledger) {
      margin.replaceChildren(h('p', { class: 'reader-goal' }, s.title(level) + ' · ' + b.lines(level) + ' of ' + pool(level)), deeds(b, level));
      return;
    }
    // Beside the lines, what was said of them. Every podcast note carries its credit.
    const n = b.lines(level);
    const start = lineAt(level, leaf * LEAF), end = lineAt(level, Math.min(n, (leaf + 1) * LEAF) - 1);
    margin.replaceChildren();
    if (start && end) for (const c of CANTOS[level]!) {
      if (c < start.canto || c > end.canto) continue;
      const C = canto(c);
      if (C && (c > start.canto || start.line === 1)) margin.append(h('p', { class: 'argument' }, C.argument));
      for (const x of NOTES[c] ?? []) {
        if (x.scene && !b.met(x.scene) || c === start.canto && x.ref[1] < start.line || c === end.canto && x.ref[1] > end.line) continue;
        margin.append(h('div', { class: x.source }, h('p', {}, x.note, x.quote ? ' “' + x.quote + '”' : ''),
          h('p', { class: 'ref' }, cite(x.ref) + '. ', x.source === 'ours' ? 'Ours' :
            x.url ? h('a', { href: x.url, target: '_blank', rel: 'noopener' }, x.credit ?? 'Ascend') : x.credit ?? 'Ascend')));
      }
    }
    if (!margin.childElementCount) margin.append(h('p', { class: 'argument' }, 'Choose Deeds to see how to write more of this chapter.'));
  }
  function draw(focus = '') {
    const n = b.lines(level), all = pool(level), most = lastPage(n);
    page.textContent = n ? 'Page ' + (leaf + 1) + ' of ' + (most + 1) : 'Unwritten';
    first.disabled = mark.disabled = latest.disabled = !n;
    updateMark();
    const out: HTMLElement[] = [];
    let verse: HTMLElement | undefined;
    for (let k = leaf * LEAF; k < Math.min(n, (leaf + 1) * LEAF); k++) {
      const at = lineAt(level, k)!;
      if (at.line === 1 || k === leaf * LEAF) {
        const C = canto(at.canto);
        out.push(h('h2', {}, over(at.canto) + (C ? '. ' + C.title : ''), h('small', {}, 'line ' + at.line)));
        verse = undefined;
      }
      if (!verse) { verse = h('p'); out.push(verse); }
      else verse.append('\n');
      const value = poemLine(at.canto, at.line) ?? '';
      verse.append(k === highlight ? h('mark', {}, value) : value);
      if (at.line % 3 === 0 && at.line < LINES[at.canto - 1]! - 1) verse = undefined;
    }
    if (!n) out.push(h('p', { class: 'none' }, 'Nothing is written here yet. What you do in this canto writes it, from its first line.'));
    else if (leaf === most && n < all) out.push(h('p', { class: 'none' }, lines(all - n) + ' still to be written.'));
    text.replaceChildren(...out);
    text.scrollTop = 0;
    poem.refresh();
    drawMargin();
    const next = b.next(level);
    turn.replaceChildren(...[leaf > 0 ? item('Turn back', () => go(leaf - 1, 'Turn back')) : null,
      leaf < most ? item('Turn the page', () => go(leaf + 1, 'Turn the page')) : null,
      asked(s, level).length ? item('What it asks', () => ask(level)) : null].filter(x => !!x),
      h('p', { class: 'ref' }, next ? 'Next: ' + next.says : 'This canto is whole.'));
    if (focus) (turn.querySelector<HTMLElement>('[data-key="' + focus + '"]') ?? turn.querySelector<HTMLElement>('button') ?? mark).focus();
    for (const li of list.querySelectorAll('button')) li.classList.toggle('here', li.dataset.key === level);
    text.querySelector('mark')?.scrollIntoView({ block: 'nearest' });
  }
  const list = h('ol', { class: 'list' }, ...levels.map(l => {
    const n = b.lines(l), all = pool(l);
    const show = () => {
      if (level === l) return;
      level = l;
      leaf = reading.resume(l, n);
      highlight = -1;
      draw();
    };
    return h('li', {}, h('button', { type: 'button', class: 'item', 'data-key': l, 'data-first': l === level, focus: show, click: show },
      art('mark', LOZENGE), h('span', { class: 'word' }, s.title(l)), h('span', { class: 'aside' }, n >= all ? 'Whole' : n + ' of ' + all)));
  }));
  const index = bookIndex(list, levels, l => b.lines(l), reading, p => {
    level = p.level;
    go(Math.floor(p.offset / LEAF), '', p.offset);
  });
  draw();
  return [h('p', { class: 'where' }, b.written.toLocaleString('en') + ' of the ' + lines(b.of) + ' of the Inferno', warning),
    h('div', { class: 'open reader' }, h('div', {}, index.tabs, index.panel, foot),
      h('div', {}, tools, h('div', { class: 'spreadleaf' }, poem.column, notes.column), turn))];
}

/** Seconds that lines go on gathering before they are said, that they stay, and that a deed stays. */
const INK = { gather: 0.9, stay: 2.6, deed: 5 };
/** Lines as he wins them, small and at the edge. In a fight it is only the number; when it is quiet, the line itself. */
export class Ink {
  root = h('div', { class: 'ink', 'aria-hidden': 'true' }); private n = 0; private t = 0; private wait = 0; private end: { level: string; at: number } | null = null; private say: string[] = [];
  won(b: Book, w: Won) { this.n += w.lines; this.end = { level: w.level, at: b.lines(w.level) }; if (w.done) this.say.push(w.deed.says); if (this.wait <= 0) this.wait = INK.gather; }
  update(dt: number, busy: boolean, off: boolean) {
    if (this.wait > 0 && (this.wait -= dt) <= 0) this.write(busy); else if (this.t > 0 && this.wait <= 0) this.t -= dt; this.root.classList.toggle('on', !off && this.t > 0);
  }
  private write(busy: boolean) {
    const at = this.end && this.end.at > 0 ? lineAt(this.end.level, this.end.at - 1) : null, verse = !busy && at ? poemLine(at.canto, at.line) : null, done = this.say.splice(0);
    this.root.replaceChildren(...[...done.map(d => h('p', { class: 'deed' }, art('mark', LOZENGE), d)), this.n ? h('p', { class: 'num' }, `+${lines(this.n)}`) : null, verse ? h('p', { class: 'line' }, verse) : null, verse && at ? h('p', { class: 'ref' }, cite([at.canto, at.line, at.line])) : null, rule_(done.length)].filter(x => !!x)); this.n = 0; this.t = done.length || verse ? INK.deed : INK.stay;
  }
}
const rule_ = (n: number) => n ? art('rule', rule()) : null;
