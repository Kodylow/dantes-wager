import type { Guide, Word } from '../teach/guide.ts';
import { credit, EPISODES, type Canto } from '../teach/cantos.ts';
import { linesOf } from '../story/verse.ts';
import { art, h } from './dom.ts';
import { rule } from './ornament.ts';
import { cite } from './verses.ts';
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'], numeral = (n: number) => 'X'.repeat(Math.floor(n / 10)) + ROMAN[n % 10];

/** What the guide says while he plays: the name of a canto as he comes into it, and what a scene was about once it is over. */
export class Gloss {
  root = h('div', { class: 'gloss', role: 'status' }); private was: Word | null = null;
  update(g: Guide, off: boolean) {
    const w = g.now; if (w && w !== this.was) this.root.replaceChildren(...(w.kind === 'canto' ? [h('p', { class: 'canto' }, `Canto ${numeral(w.canto.n)}`), h('p', { class: 'big' }, w.canto.title), art('rule', rule())] : [h('p', {}, w.text), w.ascend && h('p', { class: 'ref' }, 'After Ascend, theascent.io')].filter(x => !!x) as HTMLElement[]));
    if (w !== this.was) { this.was = w; if (w) this.root.classList.toggle('name', w.kind === 'canto'); } const on = !!w && !off; if (this.root.classList.contains('on') !== on) this.root.classList.toggle('on', on);
  }
}

/** The question of a canto: one try each time. A wrong answer is told what it misses, and the question stays open for another day.
 *  `done` hears the answer once; `next` is pressed when he has read enough. */
export function question(c: Canto, done: (right: boolean) => void, next: () => void, last = true): HTMLElement {
  const { ask, ascend: a } = c, n = h('section', { class: 'ask1', 'aria-label': `Canto ${c.n}` }), list = h('div', { class: 'answers' }), after = h('div', { class: 'after1', role: 'status' }); let given = false;
  const on = h('button', { type: 'button', class: 'item', 'data-key': 'next', click: next }, h('span', { class: 'word' }, last ? 'Go on' : 'The next question'));
  ask.options.forEach((o, i) => { const b = h('button', { type: 'button', 'data-key': `answer${i}`, 'data-first': i === 0, click: () => {
    if (given) return; given = true; const right = i === ask.right; for (const x of list.children) { x.setAttribute('aria-disabled', 'true'); if (x !== b) x.classList.add('not'); } b.classList.add(right ? 'right' : 'wrong');
    after.append(h('p', { class: 'why' }, o.why), h('p', { class: 'verse' }, linesOf(ask.proof).slice(0, 6).join('\n')), h('p', { class: 'ref' }, cite(ask.proof)));
    if (right) after.append(h('p', { class: 'heard' }, a.say, a.quote ? ` “${a.quote}”` : ''), h('p', { class: 'ref' }, h('a', { href: EPISODES[a.ep].url, target: '_blank', rel: 'noopener' }, credit(a)))); else after.append(h('p', { class: 'ref' }, 'It will be asked again when you come back.'));
    after.append(h('nav', { class: 'foot' }, on)); done(right); on.focus();
  } }, h('span', { class: 'num', 'aria-hidden': 'true' }, ['i', 'ii', 'iii'][i]), h('span', {}, o.text)); list.append(b); });
  n.append(h('p', { class: 'canto' }, `Canto ${numeral(c.n)}. ${c.title}`), h('p', { class: 'q' }, ask.q), list, after); return n;
}
