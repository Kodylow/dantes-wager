import { h } from './dom.ts';
import type { Nav } from './nav.ts';
import { TAGS, type Tag } from '../notes/post.ts';

/** What the note asks of the page. */
export interface Desk { /** Stops the game and takes down the moment. False when it cannot be done now. */ open(): boolean; /** The panel has gone; the game may go on. */ close(): void; send(tag: Tag, words: string): void }
/** A small panel over the stopped game: what kind of thing it is, a few words, and on with the game. */
export class NotePad {
  private ui: HTMLElement; private nav: Nav; private desk: Desk; private root: HTMLElement | null = null; private leave: () => void = () => {}; private toast: HTMLElement; private timer: ReturnType<typeof setTimeout> | undefined;
  constructor(ui: HTMLElement, nav: Nav, desk: Desk) { this.ui = ui; this.nav = nav; this.desk = desk; this.toast = h('div', { class: 'noted', role: 'status' }); ui.append(this.toast); }
  get up() { return !!this.root; }
  open() {
    if (this.root || !this.desk.open()) return; let tag: Tag = 'Bug'; this.toast.classList.remove('on');
    const words = h('textarea', { id: 'note-words', rows: 3, maxlength: 4000, 'aria-label': 'What happened', placeholder: 'What happened? A few words will do.' });
    const picks = TAGS.map((t, i) => h('button', { type: 'button', class: 'tag', click: () => { pick(t); words.focus(); } }, h('kbd', {}, String(i + 1)), t)), pick = (t: Tag) => { tag = t; picks.forEach((b, i) => b.setAttribute('aria-pressed', String(TAGS[i] === t))); }; pick(tag);
    const send = () => { this.shut(); this.desk.send(tag, words.value.trim()); };
    // A number before any word picks the kind, and Enter sends. Keys pressed here never reach the game: see Nav.
    words.addEventListener('beforeinput', e => { if (e.inputType === 'insertLineBreak' || e.inputType === 'insertParagraph') { e.preventDefault(); send(); } else { const t = words.value ? undefined : TAGS[+(e.data ?? 0) - 1]; if (t && e.data?.length === 1) { e.preventDefault(); pick(t); } } });
    this.root = h('section', { class: 'note', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Tell us about this' }, h('div', { class: 'tags' }, ...picks), words, h('p', { class: 'foot' }, h('button', { type: 'button', class: 'send', click: send }, h('kbd', {}, 'Enter'), 'Send and play on'), h('button', { type: 'button', click: () => this.shut(true) }, h('kbd', {}, 'Esc'), 'Never mind')));
    this.ui.append(this.root); this.leave = this.nav.enter(this.root, { back: () => this.shut(true), focus: words, guard: 0 });
  }
  private shut(quiet = false) { if (!this.root) return; this.leave(); this.root.remove(); this.root = null; this.desk.close(); if (quiet) this.toast.classList.remove('on'); }
  /** One line at the top of the screen. With `copy`, a button that puts those words on the clipboard. */
  tell(text: string, copy?: () => string) {
    clearTimeout(this.timer); const b = copy && h('button', { type: 'button', click: () => { (navigator.clipboard?.writeText(copy()) ?? Promise.reject()).then(() => { b!.textContent = 'Copied'; }, () => { b!.textContent = 'Could not copy'; }); } }, 'Copy them'); this.toast.replaceChildren(text, ...(b ? [b] : [])); this.toast.classList.add('on'); this.timer = setTimeout(() => this.toast.classList.remove('on'), copy ? 9000 : 2600);
  }
}
