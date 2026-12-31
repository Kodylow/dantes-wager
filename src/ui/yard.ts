import { DRILLS, STEPS } from '../levels/yard.ts';
import { art, h } from './dom.ts';
import { LOZENGE, rule } from './ornament.ts';
import { keyed, type Quiver } from './specials.ts';
import './yard.css';

const names: Record<string, string> = {
  rise: 'The rising cut', wheel: 'The wheel', turn: 'Parry', through: 'Dodge', end: 'Finishers',
  call: 'Call a special', answer: 'The second press', cast: 'Spear recall', hook: 'Chain hook',
  judge: 'Wrath', all: 'Hold the court', riposte: 'Riposte', evade: 'Perfect dodge',
  arrow: 'Return an arrow', drive: 'The driving thrust',
};

export function drillsPage(start: (id?: string) => void, label: Quiver['label']): HTMLElement {
  const list = h('div', { class: 'drill-list' }), preview = h('div', { class: 'drill-preview', role: 'status', 'aria-atomic': 'true' });
  function show(i: number) {
    const s = DRILLS[i - 1];
    const section = !s ? 'Full course' : i > STEPS.length ? 'Advanced drill' : 'Single drill';
    const goal = s?.goal ?? 'All eleven lessons';
    const tip = s?.say ?? 'Learn each move against foes who fight back. End with a stand against thirty of them.';
    preview.replaceChildren(h('p', { class: 'drill-kind' }, section), h('h2', {}, goal), art('rule', rule()),
      h('p', { class: 'drill-instruction' }, ...keyed(tip, label)),
      h('p', { class: 'drill-quiet' }, 'Your Journey stays where you left it. Pause to change drills.'));
  }
  for (let i = 0; i <= DRILLS.length; i++) {
    const s = DRILLS[i - 1], id = s?.id ?? 'course';
    const button = h('button', { type: 'button', class: 'item', 'data-key': id, 'data-first': i === 0,
      focus: () => show(i), click: () => start(s?.id) },
      art('mark', LOZENGE), h('span', { class: 'drill-number', 'aria-hidden': 'true' }, i ? String(i).padStart(2, '0') : '✦'),
      h('span', { class: 'word' }, names[id] ?? 'Full course'));
    list.append(button);
  }
  show(0);
  return h('div', { class: 'drill-index' }, list, preview);
}
