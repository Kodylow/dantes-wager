/** What is said on the screen about the men who come back: who has come, what he has foreseen, and the record of them all. Words marked ours are in sim/rivals/words.ts; lines of the poem carry their place in it. */
import type { Sim } from '../sim/sim.ts';
import type { SimEvent } from '../sim/types.ts';
import { formOf, MARKS, type Verse } from '../sim/rivals/forms.ts';
import type { Cut, Deed, Kind, Rival } from '../sim/rivals/record.ts';
import { BLOWS, nameOf } from '../sim/rivals/words.ts';
import { art, h } from './dom.ts';
import { LOZENGE, rule } from './ornament.ts';
import { cite } from './verses.ts';

export const DONE: Verse = { text: 'Who said, alas! ‘A thing done has an end!’', ref: [28, 107, 107] };
export const epithet = (r: Rival) => r.cut === 'whole' && r.brand ? MARKS[r.brand].epithet.replace(/^who/, r.kind === 'hound' ? 'that' : 'who') : formOf(r).epithet;
const verseOf = (r: Rival) => r.cut === 'whole' && r.brand ? MARKS[r.brand].verse : formOf(r).verse;
const TOOK: Record<Cut, string> = { head: 'You took his head', armL: 'You took his arm', armR: 'You took his arm', leg: 'You took his leg', half: 'You cut him in two', whole: 'You killed him' };
const BY = { fire: 'You burned him', ice: 'You froze him', water: 'You drowned him', earth: 'You broke him on the stone', wind: 'You threw him down' } as const;
/** A dog is not a he. */
const its = (kind: Kind, t: string) => kind === 'hound' ? t.replace(/\b(He|he|him|Him|his|His)\b/g, w => ({ He: 'It', he: 'it', him: 'it', Him: 'It', his: 'its', His: 'Its' })[w]!) : t;
export const deed = (d: Deed, kind: Kind = 'umbra'): string => its(kind, told(d, kind));
const told = (d: Deed, kind: Kind): string => kind === 'hound' && d.what === 'slew' && d.cut === 'head' ? 'You cut its throat' : kind === 'hound' && d.what === 'slew' && d.cut === 'leg' ? 'You lamed it' : d.what === 'slain' ? 'He killed you' : d.what === 'spared' ? 'You let him go' : d.what === 'saved' ? 'He gave you back your life' : d.what === 'ended' ? 'You ended it' : d.brand && (!d.cut || d.cut === 'whole') ? BY[d.brand] : TOOK[d.cut ?? 'whole'];
const NOW: Record<Rival['state'], string> = { abroad: 'He is looking for you', spared: 'He owes you a life', quit: 'His debt is paid', ended: 'He will not get up again' };

export class RivalUi {
  root = h('div', { class: 'rivals' }); private card = h('div', { class: 'come', role: 'status' }); private note = h('div', { class: 'mind' }); private sees = h('div', { class: 'sees' }); private t = { card: 0, note: 0 }; private memo = ''; private kind: Kind = 'umbra';
  constructor() { this.root.append(this.card, this.sees, this.note); }
  private say(text: string, words = '', secs = 3) { text = its(this.kind, text); this.note.replaceChildren(h('p', {}, text), ...(words ? [h('p', { class: 'said' }, `“${words}”`)] : [])); this.t.note = secs; }
  event(e: SimEvent, s: Sim | null) {
    if (e.t !== 'rival' || !s) return; const r = s.rivals.list.find(q => q.id === e.rival); if (!r) return; const name = nameOf(r); this.kind = r.kind;
    switch (e.phase) {
      case 'enter': case 'saves': { const v = verseOf(r), save = e.phase === 'saves'; this.card.replaceChildren(h('p', { class: 'big' }, name), h('p', { class: 'who' }, save ? 'whom you let go' : r.wins ? `${epithet(r)}, and has killed you ${r.wins === 1 ? 'before' : `${r.wins} times`}` : epithet(r)), art('rule', rule()), ...(e.words ? [h('p', { class: 'said' }, `“${e.words}”`)] : []), ...(save ? [] : [h('p', { class: 'verse' }, v.text.replace('\n', ' '), h('span', { class: 'ref' }, cite(v.ref)))])); this.t.card = save ? 4.4 : 5.2; this.t.note = 0; break; }
      case 'marked': this.say(`${name}. ${deed(r.deeds[r.deeds.length - 1]!, r.kind)}. He will remember it.`); break;
      case 'turned': if (e.words) this.say(`${name} saw your ${BLOWS[e.move!] ?? 'blow'} coming`, e.words); break;
      case 'unforeseen': this.say(`He did not foresee the ${BLOWS[e.move!] ?? 'blow'}`, e.words); break;
      case 'deny': this.say(`${name} breaks your hold`, e.words, 2.6); break;
      case 'blind': if (e.words) this.say(`${name} cannot see. Strike him before he finds it.`, e.words); break;
      case 'sent': if (e.words !== undefined && r.kind === 'brute') this.say(`${name} bowls his head at you. He cannot see until he has it back.`, e.words); else if (e.words !== undefined) this.say(`${name} has sent its head at you. The rest of it cannot see.`); break;
      case 'caught': this.say(`${name} catches your arrow`, e.words, 2.4); break;
      case 'through': this.say('A level stroke goes through the gap. Strike down, or thrust.', '', 2.4); break;
      case 'fell': this.t.card = 0; this.say(`${name}. ${deed(r.deeds[r.deeds.length - 1]!, r.kind)}. He will come again.`, e.words, 4); break;
      case 'final': this.t.note = 0; this.card.replaceChildren(h('p', { class: 'big' }, name), h('p', { class: 'who' }, 'will not get up again'), art('rule', rule()), h('p', { class: 'verse' }, DONE.text, h('span', { class: 'ref' }, cite(DONE.ref)))); this.t.card = 5; break;
      case 'spared': this.say(`${name} goes free, and owes you a life.`, '', 4); break;
      case 'slew': this.say(`${name} has killed you.`, e.words, 5); break;
    }
  }
  update(s: Sim, dt: number, off: boolean) {
    this.t.card -= dt; this.t.note -= dt; const B = s.rivals.here?.rival; /* His name is off the screen by the time he fights. */ if (B && B.t > Math.max(B.walk, 1.2)) this.t.card = Math.min(this.t.card, 0.2); this.card.classList.toggle('on', this.t.card > 0 && !off); this.note.classList.toggle('on', this.t.note > 0 && this.t.card <= 0.6);
    // What he has foreseen stays in sight while he lives, so that it can be played against.
    const reads = B?.told ? B.reads.filter(q => q.left > 0) : [], key = B && reads.length ? nameOf(B.r) + reads.map(q => q.move + q.left).join() : ''; if (key !== this.memo) { this.memo = key; if (key) this.sees.replaceChildren(h('span', { class: 'lead' }, `${nameOf(B!.r)} has foreseen`), ...reads.map(q => h('span', { class: 'move' }, `your ${BLOWS[q.move] ?? q.move}`, h('i', {}, ...Array.from({ length: q.left }, () => art('mark', LOZENGE)))))); } this.sees.classList.toggle('on', !!key && !off && this.t.card <= 0);
  }
  clear() { this.t.card = this.t.note = 0; this.memo = ''; this.sees.replaceChildren(); }
}
/** The page of them, for the menu. */
export function roll(list: readonly Rival[], title: (level: string) => string): HTMLElement {
  if (!list.length) return h('p', { class: 'help' }, 'Nobody remembers you yet.');
  return h('ol', { class: 'roll', tabindex: '0' }, ...[...list].reverse().map(r => { const past = Object.entries(r.past).filter(([k]) => BLOWS[k]).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k]) => BLOWS[k]!); return h('li', { class: r.state }, h('p', { class: 'name' }, nameOf(r), h('span', {}, ` ${r.state === 'abroad' ? epithet(r) : ''}`)), h('p', { class: 'state' }, its(r.kind, NOW[r.state])), h('p', { class: 'deeds' }, r.deeds.slice(-5).map(d => `${deed(d, r.kind)} in ${title(d.at)}`).join('. ') + '.'), ...(r.state === 'abroad' ? [h('p', { class: 'reads' }, its(r.kind, (r.brand && r.cut === 'whole' ? MARKS[r.brand] : formOf(r)).reads + (past.length ? ` He knows your ${past.join(' and your ')}.` : '')))] : [])); }));
}
