import type { readField } from './field.ts';
import { rules, titles, type Contest, type available } from './trials.ts';
import { TRIALS, type Trial } from '../sim/trials.ts';
import { drillsPage } from './yard.ts';
import type { Caption } from './transcript.ts';
import { CREDITS } from './credits.ts';
import { ACTION_NAMES, ACTIONS, codeName, type ControlAction } from './input.ts';
import { art, h } from './dom.ts';
import type { Nav } from './nav.ts';
import { brokenOar, corner, LOZENGE, pit, rule } from './ornament.ts';
import { Home } from './home/home.ts';
import { stars } from './stars.ts';
import { cite, EPIGRAPH, LAST } from './verses.ts';
import { question } from './teach.ts';
import { canto } from '../teach/cantos.ts';
import { asked, bookPage, ladiesPage, artsPage, setsPage, writtenPage, type Shelf } from './book.ts';
import { savesPage, type Travels } from './saves.ts';
import { movesPage, specialsPage, type Quiver } from './specials.ts';
import { pool } from '../sim/book/deeds.ts';

/** One line of the settings page. The page that owns the systems supplies these, so a missing system simply has no line. */
export type Row = { label: string; note?: string } & (
  | { kind: 'range'; min: number; max: number; step: number; get(): number; set(v: number): void; show(v: number): string }
  | { kind: 'toggle'; get(): boolean; set(v: boolean): void }
  | { kind: 'pick'; options: [string, string][]; get(): string; set(v: string): void });
export interface Group { name: string; rows: Row[] }
export interface Binder { codes(a: ControlAction): string[]; listen(): Promise<string | null>; bind(a: ControlAction, code: string, replace?: string): void; unbind(a: ControlAction, code: string): void; reset(): void }
export interface Canto { id: string; /** Which ring of the pit it is, or -1. */ tier: number; title: string; canto: string; open: boolean }
export interface Noting { key: string; open(): void; /** Kept in the browser, and how many of those are in no file yet. */ waiting: number; unfiled: number; save(): void; /** Called when those numbers change. */ watch(f: () => void): void }
/** What the menus may ask of the game. */
export interface Host {
  replay?(id: string): void;
  field?(): ReturnType<typeof readField>;
  guide?(): void;
  practice?: { active(): boolean; restart(): void; leave(): void; list(): ReturnType<typeof available> };
  wager?: { unlocked(): boolean; active(): boolean; best(id?: Contest): string; current(): Contest; leg(): Trial; start(id: Contest): void; leave(): void };
  cantos(): Canto[]; here(): string; objective(): string; started(): boolean; finished(): boolean; still(): boolean; settings(): Group[]; /** The men who remember him, written out, or null where there are none. */ rivals(): HTMLElement | null; binder: Binder | null;
  /** The book he writes, and what it buys. */ shelf: Shelf; /** What he can call on, and the four keys he keeps it on. */ quiver: Quiver; /** The yard, where every move is taught. */ yard(drill?: string): void;
  dialogue?(): readonly Caption[];
  /** All the journeys there are. */ journeys: Travels; retryOnly?(): boolean;
  resume(): void; /** Wakes him at the last checkpoint. */ giveUp(): void; begin(id: string): void; /** Plays by itself for a while and tells how fast. */ gauge(): void; /** Back to the title, and the canto that was open there. */ home(): void; /** Write down what is wrong. What could not be sent waits in the browser, to be saved to a file. */ note?: Noting | null;
  /** The ground covered so far, drawn `lift` metres above or below where he stands, to fit. Null before there is any. */ map(lift: number, w: number, h: number): HTMLElement | null; /** The key that opens it. */ mapKey(): string;
  /** The canto the story stands in, if another one is open now, and the way back to it. */ story(): string | null; follow(): void;
  /** The title: show the game itself behind it or not, let sound begin, and be silent while the trailer plays. */ front: { live(on: boolean): void; woke(): void; hush(on: boolean): void };
}
const THANKS = ['After Dante Alighieri, in the translation of Henry Wadsworth Longfellow, and in the manner of Gustave Doré.', 'Its reading of the sins is indebted to the essays of Dcn. Harrison Garlick at theascent.io, who had no part in making it.'];
type Page = 'drills' | 'dialogue' | 'chapter' | 'field' | 'rematch' | 'wager' | 'title' | 'pause' | 'saves' | 'settings' | 'controls' | 'cantos' | 'credits' | 'end' | 'rivals' | 'speed' | 'written' | 'book' | 'ladies' | 'asks' | 'sets' | 'arts' | 'specials' | 'moves' | 'map';

/** Pages with nothing behind them. */
const ROOTS: readonly Page[] = ['title', 'end', 'written', 'speed', 'wager'];
/** The pages that lie side by side, in the order they are turned. */
const TABS: readonly [Page, string][] = [['pause', 'Paused'], ['map', 'Map'], ['specials', 'Specials'], ['arts', 'Techniques'], ['sets', 'Armour'], ['ladies', 'Gifts'], ['book', 'The book'], ['saves', 'Journeys'], ['settings', 'Settings']];
/** Pages that belong to one of those. */
const UNDER: Partial<Record<Page, Page>> = { field: 'pause', dialogue: 'pause', moves: 'specials', controls: 'settings', credits: 'settings', cantos: 'pause', rivals: 'pause' };

/** Every full-screen page: title, pause, settings, controls, choice of canto, and the end. */
export class Menus {
  page: Page | null = null; private ui: HTMLElement; private host: Host; private nav: Nav; private trail: { page: Page; focus: string }[] = []; private leave: (() => void) | null = null; private node: HTMLElement | null = null; private stop: (() => void) | null = null; private ended = false;
  /** Called with true when a page covers the game and false when the last one closes. */
  onCover: (open: boolean) => void = () => {};
  constructor(ui: HTMLElement, host: Host, nav: Nav) { this.ui = ui; this.host = host; this.nav = nav; }

  title() { this.trail = []; this.show('title'); }
  /** The home screen while it is up. */ home: Home | null = null; private shut = false;
  /** The first thing a player sees: the name alone, while the way is being opened. `home.arrived()` lets them in. */
  splash() { this.shut = true; this.title(); }
  /** What the speed test found: a line for each way of drawing, and all of it in words to be copied. */
  speed(machine: string, rows: [string, string, string][], words: string) { this.trail = []; this.told = { machine, rows, words }; this.show('speed'); }
  private told = { machine: '', rows: [] as [string, string, string][], words: '' };
  private rematchPage(n: HTMLElement) {
    const H = this.host, w = H.wager!;
    const fights = H.practice?.list() ?? [], worm = fights.some(([id]) => id === 'arena-worm');
    const trials: Contest[] = worm ? [...TRIALS, 'crossing'] : ['keel'];
    const notes = { keel: 'Turn two fists without a wound', field: 'Set the heads against each other',
      throat: 'Escape through three bites', chain: 'Climb to the collar', crossing: 'One wound ends the series' };
    n.append(this.sheet('Guardian trials',
      h('p', { class: 'where' }, 'Your Journey stays at its last checkpoint.'),
      h('div', { class: 'trial-grid' },
        h('nav', {}, h('h2', {}, 'Without a wound'),
          ...trials.map(id => this.item(titles[id], () => w.start(id), w.best(id) || notes[id], id === 'keel')),
          this.item('Back', () => this.back())),
        h('nav', {}, h('h2', {}, 'Full encounters'),
          ...fights.map(([id, name]) => this.item(name, () => H.begin(id)))))));
  }
  private outcome = '';
  verdict(text: string) { this.outcome = text; this.trail = []; this.show('wager'); }
  private wagerPage(n: HTMLElement) {
    const w = this.host.wager!, done = !!this.outcome;
    n.append(this.sheet(titles[w.current()], w.current() === 'keel' ? art('oar-print', brokenOar(!!w.best())) : null,
      h('p', { class: 'where' }, this.outcome || rules[w.leg()] + ' Take no wound.'),
      h('p', { class: 'ahead' }, w.best(w.current()) || 'Your story stays where you left it.'),
      h('nav', {}, done ? null : this.item('Return', () => this.host.resume(), '', true),
        this.item('Retry the wager', () => w.start(w.current()), '', done), this.item('Return to the story', w.leave))));
  }
  pause() { if (this.host.wager?.active()) { this.outcome = ''; } this.trail = []; this.show('pause'); }
  /** Straight from play, and straight back to it. */ map() { this.trail = []; this.lift = 0; this.show('map'); }
  private lift = 0;
  /** The end of a canto. `next`: where the road goes on. The first press goes there. */
  written(level: string, was: Record<string, number>, next: string) { this.trail = []; this.canto = { level, was, next }; this.show('written'); }
  private canto = { level: '', was: {} as Record<string, number>, next: '' };
  end() { this.trail = []; this.ended = false; this.show('end'); }
  open(p: 'drills' | 'dialogue' | 'chapter' | 'field' | 'rematch' | 'saves' | 'settings' | 'controls' | 'cantos' | 'credits' | 'rivals' | 'book' | 'ladies' | 'sets' | 'arts' | 'specials' | 'moves' | 'map') { if (this.page) this.trail.push({ page: this.page, focus: (document.activeElement as HTMLElement | null)?.dataset.key ?? '' }); this.show(p); }
  close() { this.clear(); this.page = null; this.trail = []; this.ui.classList.remove('covered'); this.onCover(false); }
  back() { const t = this.trail.pop(); if (t) this.show(t.page, t.focus); else if (this.page && !ROOTS.includes(this.page)) this.host.resume(); }
  /** The tabs over this page, or none where it stands alone. From the title there is no pause and no map. */
  private tabs(p: Page): Page[] { if (this.host.wager?.active()) return [];
    if (this.host.here() === 'yard' && (this.trail[0]?.page ?? p) !== 'title') return ['pause', 'specials', 'settings'];
    if (this.host.practice?.active() && p !== 'title') return ['pause', 'settings'];
    const from = this.trail[0]?.page ?? p, title = from === 'title'; return p === 'title' || ROOTS.includes(from) && !title ? [] : TABS.map(t => t[0]).filter(t => !title || t !== 'pause' && t !== 'map'); }
  /** To a page that lies beside this one. Back still goes to where the first of them was opened. */
  private turnTo(p: Page) { const root = this.trail[0]?.page ?? this.page; this.trail = (root === 'title' || root === 'pause') && root !== p ? [{ page: root, focus: '' }] : []; if (p === 'map') this.lift = 0; this.show(p); }
  private strip(p: Page) {
    const T = this.tabs(p); if (!T.length) return null; const at = UNDER[p] ?? p, key = (k: string, b: string) => [h('kbd', { class: 'k' }, k), h('kbd', { class: 'b' }, b)];
    return h('div', { class: 'tabs' }, ...key('Q', 'LB'), ...T.map(t => h('button', { type: 'button', class: `tab${t === at ? ' at' : ''}`, 'data-key': `tab-${t}`, 'aria-current': t === at ? 'page' : null, click: () => this.turnTo(t) }, TABS.find(x => x[0] === t)![1])), ...key('E', 'RB'));
  }
  private build: Record<Page, (n: HTMLElement) => void> = {
    drills: n => n.append(this.sheet('Training yard', drillsPage(this.host.yard, this.host.quiver.label), h('nav', { class: 'foot' }, this.item('Back', () => this.back())))),
    dialogue: n => this.dialoguePage(n),
    chapter: n => this.chapterPage(n), field: n => this.fieldPage(n), rematch: n => this.rematchPage(n), wager: n => this.wagerPage(n), title: n => this.titlePage(n), pause: n => this.pausePage(n), settings: n => this.settingsPage(n), controls: n => this.controlsPage(n), cantos: n => this.cantosPage(n), credits: n => this.creditsPage(n), end: n => this.endPage(n), speed: n => this.speedPage(n), written: n => this.writtenPage(n), asks: n => this.asksPage(n), map: n => this.mapPage(n), arts: n => { n.append(this.sheet('Techniques', ...artsPage(this.host.shelf, h('nav', { class: 'foot' }, this.item('Back', () => this.back()))))); }, saves: n => { n.append(this.sheet('Your journeys', ...savesPage(this.host.journeys, () => this.host.story() ? this.host.follow() : this.host.resume(), (l, a) => this.item(l, a), this.item('Back', () => this.back())))); }, sets: n => { n.append(this.sheet('What he wears', ...setsPage(this.host.shelf, h('nav', { class: 'foot' }, this.item('Back', () => this.back()))))); },
    book: n => { n.append(this.sheet('The book', ...bookPage(this.host.shelf, this.page === 'book' && this.canto.level && this.trail.at(-1)?.page === 'written' ? this.canto.level : this.host.here(), (l, a) => this.item(l, a), l => this.asks(l), h('nav', { class: 'foot' }, this.item('Back', () => this.back()))))); },
    specials: n => { n.append(this.sheet('Specials', ...specialsPage(this.host.quiver, h('nav', { class: 'foot' }, this.item('Every move', () => this.open('moves')), this.item('Back', () => this.back()))))); },
    moves: n => { n.append(this.sheet('Every move', ...movesPage(this.host.quiver, h('nav', { class: 'foot' }, this.item('Learn them in the yard', () => this.open('drills')), this.item('Back', () => this.back(), '', true))))); },
    ladies: n => { n.append(this.sheet('The three Ladies', ...ladiesPage(this.host.shelf, h('nav', { class: 'foot' }, this.item('Back', () => this.back()))))); n.querySelector('.boon.next:not([aria-disabled])')?.setAttribute('data-first', ''); }, rivals: n => { n.append(this.sheet('Those who remember you', this.host.rivals(), h('nav', { class: 'foot' }, this.item('Back', () => this.back(), '', true)))); } };
  private clear() { this.stop?.(); this.stop = null; this.leave?.(); this.leave = null; this.node?.remove(); this.node = null; }

  private show(p: Page, focus = '') {
    this.clear(); this.page = p; const n = this.node = h('div', { class: `menu ${p}`, role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'menu-name' }); this.build[p](n); const T = this.tabs(p), strip = this.strip(p); if (p !== 'title' && p !== 'end') n.classList.add('framed'); if (strip) n.prepend(strip); this.ui.append(n); this.ui.classList.add('covered'); this.onCover(true);
    const at = focus ? n.querySelector<HTMLElement>(`[data-key="${CSS.escape(focus)}"]`) : n.querySelector<HTMLElement>('[data-first]') ?? n.querySelector<HTMLElement>('.sheet button, .sheet input'); strip?.querySelector('.at')?.scrollIntoView({ block: 'nearest', inline: 'center' }); this.leave = this.nav.enter(n, { back: p === 'title' || p === 'end' || p === 'written' ? undefined : () => this.back(), turn: T.length ? d => { const i = T.indexOf(UNDER[p] ?? p); this.turnTo(T[(i + d + T.length) % T.length]!); } : undefined, guard: p === 'pause' ? 350 : 150, focus: at }); at?.scrollIntoView({ block: 'nearest' });
  }
  private item(label: string, act: () => void, note = '', first = false) { return h('button', { type: 'button', class: 'item', 'data-key': label, 'data-first': first, click: act }, art('mark', LOZENGE), h('span', { class: 'word' }, label), note ? h('span', { class: 'aside' }, note) : null); }
  private noting() {
    const n = this.host.note; if (!n) return []; const save = this.item('Save my notes to a file', () => n.save(), ' '), draw = () => { save.style.display = n.waiting ? '' : 'none'; save.querySelector('.aside')!.textContent = n.unfiled ? `${n.unfiled} not saved yet` : 'All saved. Again?'; }; draw(); n.watch(draw);
    return [this.item('Report something', () => n.open(), n.key ? `Or press ${n.key} at any time` : ''), save];
  }
  /** Asks once more before it does it. */
  private sure(label: string, ask: string, act: () => void) { let sure = false; const b = this.item(label, () => { if (sure) return act(); sure = true; b.querySelector('.word')!.textContent = ask; b.classList.add('sure'); b.addEventListener('blur', () => { sure = false; b.classList.remove('sure'); b.querySelector('.word')!.textContent = label; }, { once: true }); }); return b; }
  private sheet(name: string, ...kids: (HTMLElement | null)[]) { return h('section', { class: 'sheet' }, ...[0, 1, 2, 3].map(i => art(`corner c${i}`, corner())), h('h1', { id: 'menu-name' }, name), art('rule', rule()), ...kids); }

  private titlePage(n: HTMLElement) {
    const H = this.host, shut = this.shut; this.shut = false; const home = this.home = new Home({
      still: H.still(), nav: this.nav, live: H.front.live, woke: H.front.woke, hush: H.front.hush, watch: act => this.item('Watch the trailer', act), told: level => { const c = H.cantos().find(c => c.id === (level || H.here())); return { title: c?.title ?? '', canto: c?.canto ?? '' }; },
      opened: () => { const first = n.querySelector<HTMLElement>('[data-first]'); if (shut) { this.leave?.(); this.leave = this.nav.enter(n, { guard: 300, focus: first }); } }, items: watch => this.titleItems(watch),
    }, !shut); n.append(home.root); this.stop = () => { this.home = null; home.stop(); };
  }
  private titleItems(watch: HTMLElement) {
    const H = this.host, here = H.cantos().find(c => c.id === H.here()), going = H.started() && !!here, tale = H.cantos().find(c => c.id === H.story()); watch.classList.add('watch');
    const completed = H.finished() && !going && (!tale || tale.id === 'wood');
    const b = H.shelf.book, gift = (b.ready && b.offers.length) || b.apt;
    return [going ? this.item('Continue', () => H.resume(), `${here!.canto}. ${here!.title}`, true) : this.item(completed ? 'Descend again' : 'Descend', () => H.begin('wood'), '', true),
      completed ? this.item('Read the book', () => this.open('book')) : tale ? this.item('Go on with the story', () => H.follow(), `${tale.canto}. ${tale.title}`) : null, this.item('Journeys', () => this.open('saves'), H.journeys.list().length > 1 ? String(H.journeys.list().length) : ''), H.cantos().filter(c => c.open).length > 1 ? this.item('Choose a canto', () => this.open('cantos')) : null, watch,
      this.item('The warrior', () => this.open('sets'), gift ? 'Something to learn is waiting' : ''), this.item('The training yard', () => this.open('drills')), this.item('Settings', () => this.open('settings'))];
  }
  /** What the cantos of a level ask, one after another. He can leave whenever he likes, and what is left stays in the book. */
  asks(level: string) { this.asking = asked(this.host.shelf, level); if (this.asking.length) { if (this.page) this.trail.push({ page: this.page, focus: '' }); this.show('asks'); } }
  private asking: number[] = [];
  private asksPage(n: HTMLElement) {
    const S = this.host.shelf, c = this.asking[0]!; n.append(this.sheet('What it asks', question(canto(c)!, right => { S.tried.add(c); if (right) S.learned(c); }, () => { this.asking.shift(); if (this.asking.length) this.show('asks'); else this.back(); }, this.asking.length < 2), h('nav', { class: 'foot' }, this.item('Leave it for now', () => this.back()))));
  }
  private writtenPage(n: HTMLElement) {
    const { level, was, next } = this.canto, S = this.host.shelf;
    n.append(this.sheet('The canto is written', ...writtenPage(S, level, was, h('nav', { class: 'foot' }, this.item('Descend', () => this.host.begin(next), S.title(next), true), asked(S, level).length ? this.item('What it asks', () => this.asks(level), 'Answers are worth lines') : null, this.item('The three Ladies', () => this.open('ladies'), S.book.ready && S.book.offers.length ? 'A gift is waiting' : ''), this.item('Techniques', () => this.open('arts'), `${S.book.learned.length} of 9`), this.item('Read it', () => this.open('book')), S.book.whole(level) ? null : this.item('Go through it again', () => this.host.begin(level))))));
  }
  private speedPage(n: HTMLElement) {
    const t = this.told, copy = this.item('Copy the figures', () => { const say = (s: string) => { copy.querySelector('.word')!.textContent = s; }; (navigator.clipboard?.writeText(t.words) ?? Promise.reject()).then(() => say('Copied'), () => { getSelection()?.selectAllChildren(all); say('Selected. Copy them with your keyboard'); }); }), all = h('div', { class: 'speeds' }, h('p', { class: 'where' }, t.machine), ...t.rows.map(r => h('div', { class: 'row' }, h('span', { class: 'name' }, r[0]), h('span', { class: 'field' }, h('b', {}, r[1]), h('small', {}, r[2])))));
    n.append(this.sheet('Frames a second', all, h('nav', { class: 'foot' }, this.item('Return to the title', () => this.host.home(), '', true), copy)));
  }
  private dialoguePage(n: HTMLElement) {
    const lines = this.host.dialogue?.() ?? [];
    const list = h('ol', { class: 'transcript', tabindex: 0, 'aria-label': 'Recent dialogue' },
      ...lines.map(l => h('li', {}, h('strong', {}, l.speaker), h('p', {}, l.words), l.source ? h('small', {}, l.source) : null)));
    const turn = (dir: number) => { list.scrollTop += dir * list.clientHeight * 0.8; };
    n.append(this.sheet('Recent dialogue',
      h('p', { class: 'where' }, 'This visit · newest first'),
      list, h('nav', { class: 'foot' },
        this.item('Older', () => turn(1)), this.item('Newer', () => turn(-1)),
        this.item('Back', () => this.back(), '', true))));
  }
  private fieldPage(n: HTMLElement) {
    const H = this.host, f = H.field!();
    n.append(this.sheet('Field notes',
      h('p', { class: 'where' }, 'This visit · ' + f.elapsed + ' · ' + (H.retryOnly?.() ? 'Retry point' : 'Checkpoint') + ' ' + f.checkpoint + ' away'),
      f.path ? h('p', { class: 'now' }, f.path) : null,
      f.tip ? h('p', { class: 'ahead' }, f.tip) : null,
      h('dl', { class: 'field-counts' }, ...f.rows.map(([label, count]) => h('div', {}, h('dt', {}, label), h('dd', {}, String(count))))),
      h('nav', { class: 'foot' }, f.path && H.guide ? this.item('Show the way', H.guide, '12 seconds') : null,
        H.dialogue?.().length ? this.item('Recent dialogue', () => this.open('dialogue')) : null,
        this.item('Back', () => this.back(), '', true))));
  }
  private pausePage(n: HTMLElement) {
    if (this.host.wager?.active()) return this.wagerPage(n);
    const practice = this.host.practice;
    if (practice?.active()) {
      n.append(this.sheet('Practice paused',
        h('p', { class: 'where' }, 'Your story is safe. Practice progress lasts until you leave.'),
        h('nav', {}, this.item('Return', () => this.host.resume(), '', true),
          this.host.field ? this.item('Field notes', () => this.open('field')) : null, ...this.noting(), this.item('Restart practice', practice.restart),
          this.item('Return to the story', practice.leave))));
      return;
    }
    const H = this.host, c = H.cantos().find(x => x.id === H.here()), o = H.objective();
    if (H.here() === 'yard' && H.practice) {
      n.append(this.sheet('Training yard', o ? h('p', { class: 'now' }, o) : null,
        h('nav', {}, this.item('Return', () => H.resume(), '', true),
          this.item('Choose a drill', () => this.open('drills')), this.item('Restart training', H.practice.restart),
          H.field ? this.item('Field notes', () => this.open('field')) : null,
          ...this.noting(), this.item('Return to the story', H.practice.leave))));
      return;
    }
    const fire = this.sure('Back to the last checkpoint', 'Lose what you did since?', () => H.giveUp()), again = this.sure('Restart this canto', 'Lose this canto’s progress?', () => H.begin(H.here()));
    const retry = H.retryOnly?.() ? h('p', { class: 'ahead', role: 'status' }, 'This retry point lasts for this visit. Wait for “Your place is kept” before leaving.') : null;
    n.append(this.sheet('Paused', h('p', { class: 'where' }, c ? [c.canto, c.title].filter(Boolean).join('. ') : ''), o ? h('p', { class: 'now' }, h('span', {}, 'Now'), o) : null, retry, h('nav', {}, this.item('Return', () => H.resume(), '', true), H.field ? this.item('Field notes', () => this.open('field')) : null, H.rivals() ? this.item('Those who remember you', () => this.open('rivals')) : null, ...this.noting(), this.item('Choose a canto', () => this.open('cantos')), fire, again, this.item('Leave to the title', () => this.title()))));
  }
  /** What he has walked, floor by floor. */
  private mapPage(n: HTMLElement) {
    const H = this.host, c = H.cantos().find(x => x.id === H.here()), field = h('div', { class: 'field-map' }), where = h('p', { class: 'where', role: 'status' }), draw = () => { const m = H.map(this.lift, Math.min(1060, innerWidth - 90), Math.min(innerHeight * 0.62, 640)); field.replaceChildren(m ?? h('p', {}, 'You have not gone anywhere yet.')); where.textContent = this.lift ? `${Math.abs(this.lift)} metres ${this.lift > 0 ? 'above' : 'below'} you` : 'The floor you stand on';
      const goal = H.field?.().path;
      if (goal) where.textContent += ' · ' + goal;
    };
    const step = (d: number) => () => { this.lift = Math.max(-90, Math.min(90, this.lift + d)); draw(); }, key = (cls: string, words: string, svg = '') => h('span', {}, svg ? art('aim', svg) : h('i', { class: cls }), words); draw(); const star = key('', 'What is next', LOZENGE); star.style.cssText = 'display:flex;align-items:center;gap:.4em;'; (star.firstElementChild as HTMLElement).style.color = '#f3c969';
    n.append(this.sheet(c?.title ?? 'The map', where, field, h('div', { class: 'key' }, key('floor', 'Ground'), key('hand', 'A wall you can climb'), key('checkpoint-pin', H.retryOnly?.() ? 'Retry point' : 'Checkpoint'), ...(H.field?.().path ? [key('road', 'The way on'), star] : [])), h('nav', { class: 'foot' }, this.item('Higher', step(6)), this.item('Lower', step(-6)), this.item('My floor', () => { this.lift = 0; draw(); }), this.item('Back', () => this.back(), '', true))));
  }
  private settingsPage(n: HTMLElement) {
    const wrap = h('div', { class: 'groups' }); let k = 0;
    for (const g of this.host.settings()) if (g.rows.length) wrap.append(h('fieldset', {}, h('legend', {}, g.name), ...g.rows.map(r => this.row(r, `set${k++}`))));
    n.append(this.sheet('Settings', wrap, h('nav', { class: 'foot' }, this.host.binder ? this.item('Keys and buttons', () => this.open('controls')) : null, ...this.trail[0]?.page === 'title' ? [...this.noting(), this.item('Test the speed', () => this.host.gauge()), this.item('Credits', () => this.open('credits'))] : [], this.item('Back', () => this.back())))); n.querySelector('input')?.setAttribute('data-first', '');
  }
  private row(r: Row, id: string): HTMLElement {
    const note = r.note ? h('small', { id: `${id}n` }, r.note) : null, by = note ? `${id}n` : null;
    if (r.kind === 'toggle') { const i = h('input', { type: 'checkbox', role: 'switch', id, 'aria-describedby': by, 'data-key': id, change: () => r.set(i.checked) }); i.checked = r.get(); return h('label', { class: 'row', for: id }, h('span', { class: 'name' }, r.label, note), h('span', { class: 'field' }, i)); }
    if (r.kind === 'range') {
      const out = h('output', { for: id }), i = h('input', { type: 'range', id, min: r.min, max: r.max, step: r.step, 'aria-describedby': by, 'data-key': id, input: () => { r.set(+i.value); draw(); } }), draw = () => { const v = +i.value; out.textContent = r.show(v); i.setAttribute('aria-valuetext', r.show(v)); i.style.setProperty('--at', `${(v - r.min) / (r.max - r.min) * 100}%`); };
      i.value = String(r.get()); draw(); return h('div', { class: 'row' }, h('label', { class: 'name', for: id }, r.label, note), h('span', { class: 'field' }, i, out));
    }
    const now = r.get(), set = h('span', { class: 'field picks' }); for (const [v, label] of r.options) { const i = h('input', { type: 'radio', name: id, value: v, 'data-key': v === now ? id : null, change: () => r.set(v) }); i.checked = v === now; set.append(h('label', {}, i, h('span', {}, label))); }
    return h('div', { class: 'row', role: 'radiogroup', 'aria-labelledby': `${id}l`, 'aria-describedby': by }, h('span', { class: 'name', id: `${id}l` }, r.label, note), set);
  }
  private controlsPage(n: HTMLElement) {
    const B = this.host.binder!, table = h('div', { class: 'binds' }), help = h('p', { class: 'help', role: 'status' }), HELP = 'Choose one to change it. Delete removes it.'; help.textContent = HELP;
    const draw = (focus = '') => {
      table.replaceChildren(h('div', { class: 'row head', 'aria-hidden': 'true' }, h('span', {}, ''), h('span', {}, 'Keyboard and mouse'), h('span', {}, 'Gamepad')), ...ACTIONS.map(a => h('div', { class: 'row', role: 'group', 'aria-label': ACTION_NAMES[a] }, h('span', { class: 'name' }, ACTION_NAMES[a]), ...[false, true].map(pad => h('span', { class: 'keys' }, ...B.codes(a).filter(c => c.startsWith('Pad') === pad).map(c => this.keycap(a, c, codeName(c), ask, drop)), this.keycap(a, pad ? '+pad' : '+', '+', ask, drop))))));
      if (focus) table.querySelector<HTMLElement>(`[data-key="${CSS.escape(focus)}"]`)?.focus();
    };
    const ask = async (a: ControlAction, code: string, b: HTMLElement) => {
      if (this.nav.idle) return; const pad = code.startsWith('Pad') || code === '+pad'; this.nav.idle = true; b.classList.add('wait'); b.textContent = '…'; help.textContent = `${ACTION_NAMES[a]}: press a ${pad ? 'gamepad button' : 'key or mouse button'}. Escape cancels.`;
      const got = await B.listen(); if (got) B.bind(a, got, code.startsWith('+') ? undefined : code); help.textContent = got ? `${ACTION_NAMES[a]} is now ${codeName(got)}.` : HELP; if (n.isConnected) draw(`${a}:${got && B.codes(a).includes(got) ? got : code}`); setTimeout(() => { this.nav.idle = false; }, 60);
    };
    const drop = (a: ControlAction, code: string) => { if (code.startsWith('+')) return; if (B.codes(a).length < 2) { help.textContent = `${ACTION_NAMES[a]} needs at least one key.`; return; } B.unbind(a, code); help.textContent = `Removed ${codeName(code)} from ${ACTION_NAMES[a]}.`; draw(`${a}:${code.startsWith('Pad') ? '+pad' : '+'}`); };
    draw(); n.append(this.sheet('Keys and buttons', help, table, h('nav', { class: 'foot' }, this.item('Restore the defaults', () => { B.reset(); draw(); help.textContent = 'Controls and their settings are back to the defaults.'; }), this.item('Back', () => this.back())))); table.querySelector('button')?.setAttribute('data-first', '');
  }
  private keycap(a: ControlAction, code: string, text: string, ask: (a: ControlAction, c: string, b: HTMLElement) => void, drop: (a: ControlAction, c: string) => void) {
    const plus = code.startsWith('+'), b = h('button', { type: 'button', class: plus ? 'cap plus' : 'cap', 'data-key': `${a}:${code}`, 'aria-label': plus ? `Add a ${code === '+pad' ? 'gamepad button' : 'key'} for ${ACTION_NAMES[a]}` : `${text}. Change it`, click: () => ask(a, code, b), keyup: e => { const k = (e as KeyboardEvent).code; if (k === 'Delete' || k === 'Backspace') drop(a, code); } }, text); return b;
  }
  private chapter!: Canto;
  private chapterPage(n: HTMLElement) {
    const c = this.chapter, H = this.host;
    n.append(this.sheet(c.title,
      h('p', { class: 'where' }, 'A replay keeps your Journey at its last checkpoint. New progress lasts until you leave.'),
      h('nav', {}, this.item('Replay this canto', () => H.replay!(c.id), 'Keep my checkpoint', true),
        this.sure('Move my Journey here', 'Replace my checkpoint and start here?', () => H.begin(c.id)),
        this.item('Back', () => this.back()))));
  }
  private cantosPage(n: HTMLElement) {
    const l = this.host.cantos(), verse = h('p', { class: 'verse' }), ref = h('p', { class: 'ref' }), look = (i: number) => { this.light(n, l[i].tier); const v = l[i].open ? EPIGRAPH[l[i].id] : undefined; verse.textContent = v?.text ?? ''; ref.textContent = v ? cite(v.ref) : ''; };
    const list = h('ol', { class: 'list' }, ...l.map((c, i) => h('li', {}, h('button', { type: 'button', class: 'item', 'aria-disabled': c.open ? null : 'true', 'data-key': c.id, 'data-first': c.id === this.host.here(), focus: () => look(i), click: () => {
      if (!c.open) return;
      if (this.host.replay && c.tier >= 0) { this.chapter = c; this.open('chapter'); }
      else this.host.begin(c.id);
    } }, art('mark', LOZENGE), h('span', { class: 'roman' }, c.canto.replace(/^Cantos? /, '')), h('span', { class: 'word' }, c.open ? c.title : 'Not yet reached'), c.open && c.tier >= 0 && this.host.shelf.book.lines(c.id) ? h('span', { class: 'aside' }, `${this.host.shelf.book.lines(c.id)} of ${pool(c.id)}`) : null))));
    n.append(h('div', { class: 'spread' }, this.sheet('Choose a canto', list, h('nav', { class: 'foot' },
      this.host.wager?.unlocked() ? this.item('Guardian trials', () => this.open('rematch'), this.host.wager.best() || 'Practice without saving') : null,
      this.item('Back', () => this.back()))), h('div', { class: 'chart' }, art('pit', pit()), verse, ref))); look(Math.max(0, l.findIndex(c => c.id === this.host.here())));
  }
  private light(n: HTMLElement, i: number) { for (const t of n.querySelectorAll('.tier')) t.classList.toggle('on', +(t as SVGElement).dataset.i! === i); }
  private creditsPage(n: HTMLElement) {
    n.append(this.sheet('Credits', h('div', { class: 'makers', tabindex: '0' }, h('p', {}, THANKS[0]), h('p', {}, THANKS[1]), h('h2', {}, 'Made with the work of'),
      ...CREDITS.map(c => h('p', {}, h('span', { class: 'who' }, c.author), `${c.title}. ${c.licence.replace(/^(CC-BY|CC0)-/, '$1 ')}`, h('span', { class: 'from' }, c.source.replace(/^https?:\/\//, ''))))), h('nav', { class: 'foot' }, this.item('Back', () => this.back(), '', true))));
  }
  private endPage(n: HTMLElement) {
    const sky = h('canvas', { 'aria-hidden': 'true' }), lines = LAST.text.split('\n'), H = this.host; let timer = 0;
    const foot = h('div', { class: 'close' }, h('p', { class: 'ref' }, cite(LAST.ref)), h('div', { class: 'thanks' }, ...THANKS.map(t => h('p', {}, t))), h('nav', {}, this.item('Return to the title', () => this.title(), '', true), this.item('Read the book', () => this.open('book')), this.item('Choose a canto', () => this.open('cantos')), this.item('Credits', () => this.open('credits'))));
    n.append(h('div', { class: 'aperture' }, sky), h('div', { class: 'words' }, h('h1', { id: 'menu-name', class: 'unseen' }, 'The end'), ...lines.map((t, i) => h('p', { class: i === lines.length - 1 ? 'last' : '', style: `--n:${i}` }, t)), foot));
    // Any key or button brings the words at once; nobody is made to wait. The press that does so chooses nothing.
    const t0 = performance.now(); let done = false;
    const all = () => { if (done || !n.isConnected) return; done = this.ended = true; n.classList.add('all'); this.leave?.(); setTimeout(() => { if (this.node === n) this.leave = this.nav.enter(n, { guard: 400 }); }, 40); }, press = () => { if (performance.now() - t0 > 700) all(); };
    timer = window.setTimeout(all, this.ended || H.still() ? 60 : 27000); n.addEventListener('pointerdown', press); n.addEventListener('padpress', press); addEventListener('keydown', press, true); const halt = stars(sky, H.still());
    this.stop = () => { clearTimeout(timer); removeEventListener('keydown', press, true); halt(); };
  }
}
