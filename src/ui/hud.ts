import { airOptions, FieldNotes } from './field.ts';
import { POWERS } from '../sim/arsenal/powers.ts';
import { circle } from '../levels/order.ts';
import { SINS } from '../sim/arsenal/sins.ts';
import { offered } from '../sim/offer.ts';
import type { Sim } from '../sim/sim.ts';
import type { DeathCause, SimEvent, Verb } from '../sim/types.ts';
import { DOOM, DOOMS } from '../sim/arsenal/doom.ts';
import { BAR } from '../sim/warrior/specials.ts';
import { WEAPONS } from '../sim/arsenal/weapons.ts';
import { guiseOf } from '../sim/arsenal/guises.ts';
import { T } from '../sim/tuning.ts';
import { clamp } from '../sim/math.ts';
import type { Choice, Line } from '../story/types.ts';
import { ACTION_NAMES, ACTIONS, type ControlAction } from './input.ts';
import type { V3 } from '../sim/types.ts';
import { Cues, type Eye } from './cues.ts';
import { Transcript } from './transcript.ts';
import { asVerse } from '../story/verse.ts';
import { plain } from '../story/plain.ts';
import { art, h } from './dom.ts';
import { Flame } from './flame.ts';
import { Nav } from './nav.ts';
import { corner, LOZENGE, rule } from './ornament.ts';
import { cite, EPIGRAPH } from './verses.ts';
import { RivalUi } from './rivals.ts';
import { Ink } from './book.ts';
import { Gloss } from './teach.ts';
import { Guide, momentOf } from '../teach/guide.ts';
import { SCENES } from '../story/index.ts';
import { ArmsUi } from './arms.ts';
import { Chart } from './chart.ts';
import { Way } from '../teach/way.ts';
import { Coach } from '../teach/coach.ts';
import { Lessons } from '../teach/lessons.ts';
import { keyed, newCard, SlotsUi } from './specials.ts';
const el = (cls: string, p: HTMLElement, attrs: Record<string, string> = {}) => { const d = h('div', { class: cls, ...attrs }); p.append(d); return d; };
const DEATH: Record<DeathCause, [string, string]> = {
  '': ['You fell', ''], script: ['You fell', ''], fall: ['The fall took you', 'Hold sprint to leap far. If you fall short, dodge in the air.'], blow: ['Struck down', 'Parry as the pale ring closes, or hold to guard. Dodge the red.'], crush: ['Crushed', 'Watch which way the weight rolls.'],
  burn: ['Burned', 'The fire gives warning before it comes.'], mire: ['The mire closed over you', 'Never stand still in it.'], gaze: ['You were seen', 'Keep stone between you and those eyes.'], caught: ['Overtaken', 'Do not look back. Run.'],
};
/** The key for a leap of faith is shown for so many leaps, and after that only to one who stands at the brink so many seconds and does not go. */ const LEAPS = { shown: 3, slow: 2.5 };
const LOST: Record<Verb, [string, string]> = { sprint: ['You can no longer run.', 'You can run again.'], attack: ['Your sword arm is taken from you.', 'You can strike again.'], assist: ['Your sure leap is gone. Judge the gap yourself.', 'Your leap is sure again.'], jump: ['You can no longer jump.', 'You can jump again.'], parry: ['You can no longer parry.', 'You can parry again.'], dodge: ['You can no longer dodge.', 'You can dodge again.'], climb: ['Your hands will not hold.', 'You can climb again.'], sense: ['Your sight is clouded.', 'Your sight is clear again.'] };
/** What can be held, drawn small and named. */
const HELD: Record<string, [string, string]> = {
  fire: ['Fire', 'M0-15C3-8 10-4 10 4A10 10 0 0 1-10 4C-10-1-6-3-5-8-2-6-1-4 0-1 2-5 2-10 0-15z'], water: ['Water', 'M0-15C6-6 10-1 10 5A10 10 0 0 1-10 5C-10-1-6-6 0-15z'], ice: ['Ice', 'M0-15L8-4 5 12-5 12-8-4zM0-15V12M-8-4L0 1 8-4'], stone: ['Stone', 'M-6-11L6-12 13-2 9 10-7 12-13 1zM-6-11L-1-1 13-2M-1-1L-7 12'],
  wind: ['Wind', 'M-13-4H4A5 5 0 1 0-1-9M-13 2H9A4.500 4.500 0 1 1 5 8M-10 8H-1'], light: ['Light', 'M0-6L6 0 0 6-6 0zM0-15V-10M0 15V10M-15 0H-10M15 0H10M-10-10L-7-7M10-10L7-7M-10 10L-7 7M10 10L7 7'], arrow: ['Arrow', 'M-12 12L11-11M4-12L12-12 12-4M-12 5V12H-5'], foe: ['Foe', 'M0-14A5 5 0 1 0 .01-14M-10 13L-6 0H6L10 13'],
};
/** What a foe is let go of. A shadow of a circle carries that circle's sin; the rest carry his own, by where he has come to. */
const SIN: Record<string, string> = { wood: 'Despair', gate: 'Cowardice', limbo: 'Want of hope', lust: 'Lust', gluttony: 'Gluttony', avarice: 'Avarice', styx: 'Anger', dis: 'Pride', heresy: 'Heresy', violence: 'Violence', malebolge: 'Fraud', cocytus: 'Treachery', gym: 'Fear' };
/** The killing streak, in the numerals that are cut over gates. */
export const roman = (n: number) => { let s = ''; for (const [v, r] of [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']] as const) while (n >= v) { s += r; n -= v; } return s; };
/** What each step of the streak is called. Ours, not Dante's. */
const STEP = ['', 'Unbowed', 'Unsparing', 'Unstoppable'];
/** Seconds each passing thing stays. */
const HOLD = { word: 1.9, sin: 3.2,  hint: 7, objective: 6, card: 7, saved: 2.6, idle: 3.5 };

/** Seconds of quiet before a fight counts as over. */
const CALM = 1.5;

/** Everything drawn over the game while it is being played. It shows itself when it has something to say and fades when it has not. */
export class Hud {
  notes = new FieldNotes();
  transcript = new Transcript();
  airKeys = false;
  private air = h('div', { class: 'air-options', 'aria-hidden': 'true' });
  private recover = false;
  root: HTMLElement; nav = new Nav();
  /** Given by the page: the game's camera, and what to print for a control on the device in use. */
  eye: Eye | null = null; label: (a: ControlAction) => string = a => a === 'interact' ? 'E' : '';
  /** Given by the game: where a foe is drawn, between ticks. */ seat: (id: string) => V3 | null = () => null;
  /** Title, death and checkpoint cards. Off for automated photographs. */
  cards = true; always = false; /** A menu is over the game: nothing here counts down. */ halted = false; choosing = false;
  /** How long he has stood where a leap of faith would take him. */ private poised = 0;
  private flame = new Flame(); readonly cues = new Cues(); private status; private life; /** The one blow in a fight that will not kill him: lit while he has it. */ private last: HTMLElement; private state; private obj; private objText; private objNote = h('span', { class: 'count1' }); private hint; private prompt; private ward; private sub; private skip; private pick; private card; private death; private saved; private curtain; private say; private held; private heldPath: SVGElement; private heldName: HTMLElement; private sin; private gifts; private grace: HTMLElement; private bars: HTMLElement[] = []; private toll; private count: HTMLElement; private blood: HTMLElement; private vein: HTMLElement; private shade: HTMLElement; private flash: HTMLElement; private drip: HTMLElement; private word: HTMLElement; private lesson; private taught = { seize: 0, use: 0 }; private near = ''; private won = 0;
  private named = new Set<string>(); private rivals = new RivalUi(); /** Lines of the poem as he writes them. */ readonly ink = new Ink();
  /** What there is to learn, said when it is quiet. */ readonly guide = new Guide(SCENES); private gloss = new Gloss();
  /** The map, where he is on the way, and help with both. */ readonly chart = new Chart(); way: Way | null = null; coach = new Coach(); /** The last thing the level told him. Holding the sight brings it back. */ private recall = ''; private looked = 0; private slots = new SlotsUi(); /** What is taught in the fight itself. */ lessons = new Lessons(); private saying = '';
  private t = { word: 0, sin: 0, hint: 0, obj: 0, card: 0, saved: 0, idle: 0, note: 0 }; private memo = new Map<HTMLElement, string>(); private sim: Sim | null = null; private wantCard = false; private objective = ''; private scene = false; private cold = 0; private leave: (() => void) | null = null;

  constructor(root: HTMLElement) {
    this.root = root; el('bars', root); this.cues.root.className = 'cues'; root.append(this.air, this.chart.star, this.cues.root, this.gloss.root, this.chart.root);
    this.status = el('status', root, { 'aria-hidden': 'true' }); this.status.append(this.flame.root); this.life = art('life', '<svg viewBox="0 0 220 12" preserveAspectRatio="none"><path class="bed" d="M0 6L6 2H214L220 6 214 10H6z"/><path class="ghost" d="M2 6L7 3.2H213L218 6 213 8.8H7z"/><path class="blood" d="M2 6L7 3.2H213L218 6 213 8.8H7z"/></svg>'); this.last = art('last', LOZENGE); this.life.append(this.last); this.status.append(this.life); this.gifts = el('gifts', this.status); this.bars = [0, 1, 2, 3].map(() => h('i')); this.grace = h('div', { class: 'grace' }, ...this.bars.map(b => h('b', {}, b))); this.state = el('state', this.status);
    this.held = art('held', '<svg viewBox="-30 -30 60 60"><circle class="disc" r="26"/><circle class="bed" r="26"/><circle class="heat" r="26" pathLength="1" transform="rotate(-90)"/><path class="what"/></svg>'); this.heldPath = this.held.querySelector('.what')!; this.heldName = h('span'); this.held.append(this.heldName); root.append(this.held, this.rivals.root, this.ink.root, this.arms.root, this.arms.card, this.slots.root, this.slots.verdict); this.sin = el('sin', root, { role: 'status' }); this.lesson = el('lesson', root);
    this.count = h('span', { class: 'cut' }); this.blood = h('b', {}); this.word = h('p', {}); this.toll = el('toll', root, { 'aria-hidden': 'true' }); this.shade = h('span', { class: 'shade' }); this.flash = h('span', { class: 'flash' }); this.vein = h('span', { class: 'blood' }, this.blood); this.drip = h('i', { class: 'drip' }); this.toll.append(h('div', { class: 'num' }, this.shade, this.count, this.vein, this.flash), this.drip, this.word);
    this.obj = el('obj', root); this.obj.append(art('mark', LOZENGE)); this.objText = h('span'); this.obj.append(this.objText, this.objNote);
    this.hint = el('hint', root, { role: 'status' }); this.prompt = el('prompt', root); this.ward = art('ward', '<svg viewBox="-90 -8 180 16"><path class="bed" d="M-88 0L-82-3.5H82L88 0 82 3.5H-82z"/><path class="fill" d="M-85 0L-81-2H81L85 0 81 2H-81z"/><path class="boss" d="M0-7L7 0 0 7-7 0z"/></svg>'); root.append(this.ward); this.saved = el('saved', root, { 'aria-hidden': 'true' }); this.saved.append(art('mark', LOZENGE), this.saveLabel);
    this.card = el('card', root); this.death = el('death', root, { role: 'status' }); this.sub = el('sub', root, { 'aria-live': 'polite', 'aria-atomic': 'true' }); this.skip = el('skip', root); this.pick = el('pick', root); this.curtain = el('curtain', root); this.say = el('unseen', root, { 'aria-live': 'polite' });
    this.fit(); addEventListener('resize', this.fit);
  }
  /** The size of the interface goes by the height of the picture, so that a small window shows what a full screen shows and no more of it is covered. Under a thumb it keeps its size. */
  private fit = () => { const thumb = innerWidth <= 760 || matchMedia('(pointer: coarse)').matches; this.root.style.setProperty('--u', (thumb ? 1 : clamp(Math.min(innerHeight / 1000, innerWidth / 1600), 0.66, 1.4)).toFixed(3)); };
  /** Seconds a fight is still counted as one after the last of it. While it is above nought the map, the star and all talk of the way are gone. */ private heat = 0;
  /** A foe is awake, or a guardian not yet beaten; and a guardian. The page shows both as `fray` and `boss` on the interface. */ fray = false; boss = false;
  get still() { return this.flame.still; }
  /** No flicker, drift or slow fades. */
  set still(v: boolean) { this.flame.still = v; this.root.classList.toggle('still', v); }

  private saveLabel = h('span');
  checkpoint(stored: boolean) {
    if (!this.cards || (this.sim?.time ?? 0) <= 1) return;
    this.t.saved = HOLD.saved;
    this.saveLabel.textContent = this.say.textContent = stored ? 'Your place is kept' : 'Retry point · this visit only';
  }
  event(e: SimEvent) {
    if (this.sim) this.notes.read(e, this.sim);
    this.arms.event(e, a => this.label(a));
    this.rivals.event(e, this.sim); if (this.sim) { this.coach.event(e, this.sim); this.lessons.event(e, this.sim); } this.slots.event(e, this.sim); if (e.t === 'given') this.arms.show(newCard(e.id, e.key, a => this.label(a)), 7);
    switch (e.t) {
      case 'hint': this.recall = e.text; this.tell(e.text); break;
      case 'objective': this.t.obj = HOLD.objective; this.recall = ''; this.chart.show(); break;
      case 'switch': case 'crumble': this.chart.redraw(); break;
      case 'parry': this.flame.tug(); break;
      case 'last': this.again(this.last, 'burst'); this.tell('Grace holds you up. It will not do so twice in this fight.', 3.4); break;
      case 'guardbreak': this.ward.classList.remove('burst'); void this.ward.offsetWidth; this.ward.classList.add('burst'); break;
      case 'checkpoint': this.checkpoint(false); break;
      case 'kill': if (e.streak && this.sim && this.sim.player.streak.n > 0) this.strike(this.sim.player.streak.n); break;
      case 'streak': if (e.n > e.was && e.tier) { this.word.textContent = STEP[e.tier] ?? ''; this.t.word = HOLD.word; this.again(this.toll, 'step'); this.say.textContent = `${STEP[e.tier]}: ${e.n}`; } else if (e.n < e.was) { this.t.word = 0; if (e.n) this.strike(e.n); else this.again(this.toll, 'lost'); } break;
      case 'grasp': if (e.element === 'foe') this.taught.seize++; break;
      case 'spare': { const o = this.sim?.enemies.find(x => x.id === e.target), at = (o?.spawn.guise && guiseOf(o.spawn.guise)?.level) || circle(this.sim?.level.id ?? ''); this.sin.replaceChildren(h('p', { class: 'big' }, SIN[at] ?? 'Fear'), art('rule', rule()), h('p', {}, 'Named, and let go')); this.t.sin = HOLD.sin; break; }
      // Its sin, and what has just opened it. Said once for each sin: the fight is behind the words.
      case 'answered': if (e.left <= 0 && !this.named.has(e.sin)) { this.named.add(e.sin); const S = SINS[e.sin]; this.sin.replaceChildren(h('p', { class: 'big' }, S.name), art('rule', rule()), h('p', {}, `Answered with ${S.virtue.toLowerCase()}`)); this.t.sin = HOLD.sin; } break;
      case 'special': if (e.phase === 'refused') this.t.idle = HOLD.idle; break;
      case 'ask':
        if (e.answer === 'short') this.shortOf(POWERS[e.power].cost);
        if (e.answer === 'wrath') this.tell('Let your wrath subside before you pray.', 2.6);
        if (e.answer === 'dread') this.tell('Step out of the fallen angels’ shadow to pray.', 2.6);
        break;
      case 'unheard': this.shortOf(DOOM.cost); if (this.doom) { this.doom.classList.remove('refused'); void this.doom.offsetWidth; this.doom.classList.add('refused'); } this.t.idle = HOLD.idle; break;
      case 'arm': this.tell(WEAPONS[e.weapon].name, 1.6); break;
      case 'verb': this.tell(LOST[e.verb][e.on ? 1 : 0], 5); break;
      case 'respawn': this.recover = true; this.t.hint = 0; this.recall = ''; this.t.obj = HOLD.objective; this.chart.redraw(); break;
    }
  }
  /** Show a hint. `{jump}`, `{sprint}` and the other action names become the key or button in use. */
  tell(text: string, secs = HOLD.hint) {
    this.hint.replaceChildren(...text.split(/(\{\w+\})/).map(s => { const a = s.slice(1, -1) as ControlAction; if (!s.startsWith('{') || !ACTIONS.includes(a)) return document.createTextNode(s); return this.key(a, a); })); this.t.hint = this.fray ? Math.min(secs, 5) : secs;
  }
  private again(e: HTMLElement, cls: string) { e.classList.remove(cls); void e.offsetWidth; e.classList.add(cls); }
  /** One more: the numeral is cut again, a little harder than it was. */
  private strike(n: number) { const r = roman(n); for (const e of [this.shade, this.count, this.blood, this.flash]) e.textContent = r; this.toll.style.setProperty('--n', String(r.length)); this.toll.classList.remove('lost'); this.again(this.toll, 'struck'); }
  /** The count, and the blood that runs out of it while nobody dies. */
  private arms = new ArmsUi();
  private streak(s: Sim, off: boolean) {
    const S = s.player.streak, on = !off && S.n > 1; if (on) { const left = clamp(S.t / T.streak.hold, 0, 1); const gone = (1 - left) * 68 + 9; this.vein.style.transform = `translateY(${gone.toFixed(1)}%)`; this.blood.style.transform = `translateY(${(-gone).toFixed(1)}%)`; this.drip.style.transform = `scaleX(${left.toFixed(3)})`; this.toll.classList.toggle('ebb', left < 0.35); if (this.toll.dataset.tier !== String(S.tier)) this.toll.dataset.tier = String(S.tier); if (this.count.textContent !== roman(S.n)) this.strike(S.n); }
    this.on(this.toll, on); this.word.classList.toggle('on', on && this.t.word > 0);
  }
  /** Taught where it can be done, and only until it has been: the throat, the blade, the throw. */
  private taught1(s: Sim, off: boolean, run: number) {
    // A lesson of the fight comes before the throat: it is over in a moment.
    const say = this.cards ? this.lessons.update(s, !off, run) : ''; if (say !== this.saying) { this.saying = say; if (say && [...say.matchAll(/\{(\w+)\}/g)].every(m => this.label(m[1] as ControlAction))) { const [head, tail] = say.split(' | '); this.memo.delete(this.lesson); this.near = ''; this.lesson.replaceChildren(h('p', { class: 'do' }, ...keyed(head!, a => this.label(a))), ...(tail ? [h('p', { class: 'why' }, tail)] : [])); } this.lesson.classList.toggle('now', !!say); } if (say) { this.on(this.lesson, true); return; }
    const P = s.player, H = P.hand, foe = H?.element === 'foe' && H.phase !== 'throw' ? s.enemies.find(e => e.id === H.foe) : null; let what = '';
    if (!off && foe?.common) { if (this.taught.seize <= 4) what = 'use'; }
    else if (!off && !H && this.taught.seize < 2 && (P.state === 'ground' || P.state === 'guard') && s.fight.many(3) > 0) { const f = { x: -Math.sin(P.yaw), z: -Math.cos(P.yaw) }; if (s.fight.live().some(e => { const x = e.p.x - P.p.x, z = e.p.z - P.p.z, d = Math.hypot(x, z); return e.common && e.spawn.kind !== 'hound' && d < T.shield.reach && (x * f.x + z * f.z) / (d || 1) > 0.2; })) what = 'seize'; }
    if (what) this.won = 0.9; else this.won -= 1 / 60; const show = what || (this.won > 0 && !off && this.near === 'seize' && !H ? 'seize' : '');
    const key = show && `${show}|${this.label('hand')}|${this.label('attack')}`; if (key && this.memo.get(this.lesson) !== key) { this.memo.set(this.lesson, key); this.near = show; this.lesson.replaceChildren(...(show === 'use' ? [this.key('attack', 'Strike'), h('span', {}, 'Run him through'), h('em', {}, 'Let go'), this.key('hand', 'Hand'), h('span', {}, 'Throw him')] : [h('em', {}, 'Hold'), this.key('hand', 'Hand'), h('span', {}, 'Take him by the throat')])); }
    this.on(this.lesson, !!show && !this.prompt.classList.contains('on'));
  }
  private key(a: ControlAction, or = '') { return h('kbd', {}, this.label(a) || or); }
  /** Black, with words on it if there is something to wait for. */
  cover(on: boolean, text = '') { this.curtain.replaceChildren(...(text ? [art('rule', rule()), h('p', { role: 'status' }, text)] : [])); this.curtain.classList.toggle('on', on); }

  /** Everything a fight puts on the screen, shown at once beneath the black. A browser makes its own programs for blurred, clipped and faded marks the first time it draws them, and stops the picture for up to three seconds while it does.
   *  The black lets a hair of light through meanwhile: what is wholly hidden is not drawn. */
  rehearse(on: boolean) { this.root.classList.toggle('rehearse', on); this.cues.rehearse(on); if (on) { this.flame.update(60, 'righteous', 0, false, true, 1); this.strike(8); this.word.textContent = STEP[2] ?? ''; this.toll.dataset.tier = '2'; } else { this.toll.classList.remove('struck'); this.word.textContent = ''; } }

  onProgress: (share: number) => void = () => {};
  /** How much of what a level needs has come, 0 to 1, under the words on the black. */
  progress(share: number) { this.onProgress(share); this.curtain.style.setProperty('--got', share.toFixed(3)); }

  private skipAge = 0;
  update(s: Sim, dt: number) {
    if (s !== this.sim) { this.sim = s; this.notes = new FieldNotes(); this.recover = false; this.way = new Way(s.level); this.coach.begin(); this.lessons.begin(); this.recall = ''; this.wantCard = this.cards && !Object.keys(s.level.doors ?? {}).some(d => s.fired.has(d)); /* out of the guardian's ground he is still in the same canto */ this.t.card = this.t.hint = this.t.saved = this.t.sin = 0; this.t.obj = HOLD.objective; this.objective = ''; this.cold = 0; this.rivals.clear(); this.closePick(); if (this.cards && !this.curtain.classList.contains('on')) { /* a cover already there belongs to whoever put it up: the level behind it is still being readied, and hears nobody */ this.curtain.classList.add('cut', 'on'); this.curtain.replaceChildren(); void this.curtain.offsetWidth; this.curtain.classList.remove('cut', 'on'); } }
    if (this.halted) return; const P = s.player, t = this.t, scene = !!s.cutscene, dead = P.state === 'dead', ire = s.level.ire, fight = s.inCombat; for (const k of Object.keys(t) as (keyof typeof t)[]) if (k !== 'hint' || t.card <= 0 && !this.saying) t[k] -= dt; // a hint waits for the title to clear, and for a lesson of the fight, which takes its place
    this.boss = !!s.guardians.active && !dead; this.heat = scene || dead ? 0 : fight || this.boss || P.streak.n > 1 /* the count stands where the map does */ ? CALM : this.heat - dt; const fray = this.heat > 0; if (fray !== this.fray || this.root.classList.contains('boss') !== (fray && this.boss)) { this.fray = fray; this.root.classList.toggle('fray', fray); this.root.classList.toggle('boss', fray && this.boss); }
    if (scene !== this.scene) { this.scene = scene; this.root.classList.toggle('scene', scene); if (scene) { t.card = 0; } }
    // Title of the canto: after any opening scene, never over one.
    if (this.wantCard && !scene && s.tick > 3) { this.wantCard = false; this.title(s); t.card = HOLD.card; } if (this.boss || fight && P.state === 'attack') t.card = Math.min(t.card, 0.3); /* the fight has begun */ this.on(this.card, t.card > 0 && !dead);
    { const S = s.level.yard ? s.step1 : null, n = S && S.times > 1 ? ` ${S.done} of ${S.times}` : ''; if (this.objNote.textContent !== n) { this.objNote.textContent = n; t.obj = HOLD.objective; } }
    if (s.objective !== this.objective) { this.objective = s.objective; this.text(this.objText, s.objective); if (s.objective) this.say.textContent = `Objective: ${s.objective}`; t.obj = HOLD.objective + Math.max(0, t.card); }
    this.on(this.obj, !!s.objective && (t.obj > 0 && t.card <= 0 || s.sensing || this.always || !!s.level.yard) && !dead); this.on(this.hint, t.hint > 0 && t.card <= 0 && !dead && !this.saying); this.on(this.saved, t.saved > 0);

    // Where he is, where the way goes, and what he has not found out for himself. Looking for it brings back the last thing he was told.
    const way = this.way!, run = this.curtain.classList.contains('on') ? 0 : dt; if (!scene && !dead) way.update(s, run); this.chart.update(s, way, this.eye, scene || dead || fray, run); this.looked = s.sensing ? this.looked + dt : 0; if (this.looked > 0.25 && this.recall && t.hint <= 0.3) { this.tell(this.recall, 1.2); }
    if (this.recover && !scene && !dead && run) {
      this.recover = false;
      if (this.coach.on && this.notes.attempts >= 2 && t.hint <= 0) {
        const advice = this.notes.recovery(s, way);
        if (advice) this.tell(advice, 5);
      }
    }
    const moves = this.airKeys && !scene && !dead && !this.boss && !fight && t.card <= 0 ? airOptions(s, this.label) : '';
    if (this.air.textContent !== moves) this.air.textContent = moves;
    if (run && this.cards) { const say = this.coach.update(s, way, t.hint <= 0 && t.card <= 0 && !this.lesson.classList.contains('on') && !this.guide.now && !this.wantCard, run); if (say && ![...say.matchAll(/\{(\w+)\}/g)].some(m => !this.label(m[1] as ControlAction))) this.tell(say, 6.5); /* nothing is bound to it on this device */ }

    // What you may do here. A lie seen through is struck out.
    const p = dead || scene ? null : s.prompt(), lie = p || dead || scene ? null : s.falsePrompt(), leap = !p && !lie && !dead && !fray && this.coach.on ? offered(s) : null; this.poised = leap ? this.poised + dt : 0; const faith = !!leap && this.poised > (this.coach.dives < LEAPS.shown ? 0.15 : LEAPS.slow), key = p ? `${this.label('interact')}|${p.interact}` : lie ? `lie|${lie.interact}` : faith ? `${this.label('jump')}|leap` : '';
    if (this.memo.get(this.prompt) !== key) { this.memo.set(this.prompt, key); if (key) this.prompt.replaceChildren(...(faith ? [this.key('jump', 'Jump'), h('span', {}, 'Leap')] : p ? [this.key('interact', 'Use'), h('span', {}, p.interact!)] : [h('s', {}, lie!.interact!), h('em', {}, 'a lie')])); } this.prompt.classList.toggle('foot', faith); this.on(this.prompt, !!key);

    if (fight || P.hp < T.hp - 0.5 || s.sensing || P.cold > 0.05 || P.sink > 0.05 || (ire && P.wrath > 0)) t.idle = HOLD.idle; this.on(this.status, (t.idle > 0 || this.always) && !dead);
    this.status.classList.toggle('plain', !ire); { const v = Math.max(0, P.hp / T.hp).toFixed(3); if (this.memo.get(this.life) !== v) { this.memo.set(this.life, v); this.life.style.setProperty('--v', v); } } this.life.classList.toggle('low', P.hp < 35); this.last.classList.toggle('spent', P.last.spent); if (ire && (t.idle > -1 || this.always)) this.flame.update(P.ire, s.band, P.wrath, fight, s.sensing, dt);
    const c = T.cold, stage = P.cold >= c.assist ? 3 : P.cold >= c.attack ? 2 : P.cold >= c.sprint ? 1 : 0; if (stage !== this.cold) { if (stage > this.cold) this.tell(['', 'The cold takes your stride. Find warmth.', 'The cold takes your sword arm.', 'The cold takes your sure leap.'][stage], 5); this.cold = stage; }
    this.text(this.state, P.sink > 0.12 ? 'Sinking. Keep moving.' : P.cold >= c.sprint ? ['', 'Cold: you cannot run', 'Colder: you cannot run or strike', 'Freezing: you cannot run, strike or leap far'][stage] : '');
    // The guard is shown while it is held or mending, and at no other time.
    const G = P.guard / T.block.most, up = P.state === 'guard'; this.on(this.ward, !dead && !scene && (up || G < 0.995 && P.sinceGuard < 2.4)); if (this.ward.classList.contains('on')) { this.ward.style.setProperty('--w', `${((1 - clamp(G, 0, 1)) * 50).toFixed(1)}%`); this.ward.classList.toggle('low', G < 0.4); this.ward.classList.toggle('held', up); }
    this.hand(s, dead || scene); this.on(this.sin, t.sin > 0 && !dead); this.prayers(s); this.streak(s, dead || scene); this.rivals.update(s, dt, dead || scene); this.arms.update(s, dt, dead || scene); this.slots.update(s, dt, dead || scene || t.idle <= 0 && !this.always, a => this.label(a)); this.taught1(s, dead || scene, run);
    this.cues.update(s, this.eye, this.label, dt, this.seat); { const m = momentOf(s); this.guide.update({ ...m, fight: m.fight || t.card > 0, busy: m.busy || t.hint > 0 }, dt); } this.gloss.update(this.guide, scene || dead || fray || !this.cards);

    if (dead && this.cards && !this.death.classList.contains('on')) { const [a, b] = s.words ?? DEATH[s.cause] ?? DEATH['']; this.death.replaceChildren(h('p', { class: 'big' }, a), art('rule', rule()), h('p', {}, b), h('p', { class: 'rise' }, this.key('jump', 'Jump'), h('span', {}, 'Rise'))); } this.on(this.death, dead && this.cards);
    const long = !scene && !dead && this.long(s), sk = scene && !this.choosing || long ? `${long}${this.label('skip')}` : ''; if (this.memo.get(this.skip) !== sk) { if (sk) this.skip.replaceChildren(...long ? [this.go('all', 'Skip')] : [this.go('line', 'Next line'), this.go('all', 'Skip scene')]); this.memo.set(this.skip, sk); } this.on(this.skip, !!sk); this.skipAge = sk && this.held0 <= 0 ? this.skipAge + dt : 0;
    this.skip.classList.toggle('low', (long || this.skipAge > 4) && this.held0 <= 0);
  }
  /** What is held, and how long it will stand it: the ring runs round to the moment it turns on him. */
  private hand(s: Sim, off: boolean) {
    const H = s.player.hand, on = !off && !!H && (H.phase === 'take' || H.phase === 'hold'); this.on(this.held, on); if (!on || !H) return; const [name, d] = HELD[H.element] ?? HELD.stone;
    if (this.memo.get(this.held) !== H.element) { this.memo.set(this.held, H.element); this.heldPath.setAttribute('d', d); this.held.dataset.what = H.element; } this.text(this.heldName, name);
    this.held.style.setProperty('--h', clamp(H.heat, 0, 1).toFixed(3)); this.held.style.setProperty('--z', (0.8 + 0.2 * H.size).toFixed(2)); this.held.classList.toggle('hot', H.heat > 0.7);
  }
  /** What he may ask for here, what it costs, and whether he has been given enough. Nothing where nothing is given. */
  private doom!: HTMLElement; private doomName!: HTMLElement;
  private shortOf(cost: number) {
    if (!this.sim) return;
    const need = Math.ceil(cost - this.sim.arsenal.grace.have);
    if (need > 0) this.tell(`You need ${need} more grace. Parry or spare a foe.`, 2.6);
  }
  private prayers(s: Sim) {
    const own = s.calling.own, wrath = s.calling.has('wrath'), key = `${own.length > 0}${wrath ? this.label('judge') : ''}`; this.gifts.classList.toggle('on', own.length > 0);
    if (this.memo.get(this.gifts) !== key) { this.memo.set(this.gifts, key); this.gifts.replaceChildren(this.grace, ...(wrath ? [this.doom = h('div', { class: 'ask doom' }, this.key('judge', 'G'), this.doomName = h('span', {}, ''))] : [])); }
    if (wrath) { const k = s.rites.dooms.kind(); if (k) this.text(this.doomName, DOOMS[k].name); this.doom.classList.toggle('able', s.arsenal.grace.have >= DOOM.cost || s.player.wrath > 0); }
    // Four bars. A whole one shines; the one that is filling does not yet.
    const g = s.arsenal.grace.have / BAR, whole = Math.floor(g + 0.001), now = g.toFixed(2); if (this.memo.get(this.grace) !== now) { this.memo.set(this.grace, now); this.bars.forEach((b, i) => { b.style.transform = `scaleX(${Math.min(1, Math.max(0, g - i)).toFixed(3)})`; b.parentElement!.classList.toggle('whole', i < whole); }); }
  }
  private on(e: HTMLElement, v: boolean) { if (e.classList.contains('on') !== v) e.classList.toggle('on', v); }
  private text(e: HTMLElement, v: string) { if (this.memo.get(e) !== v) { this.memo.set(e, v); e.textContent = v; } }
  private title(s: Sim) {
    const { id, title, canto } = s.level, v = EPIGRAPH[id]; this.card.replaceChildren(...[canto && h('p', { class: 'canto' }, canto), h('h2', {}, title), art('rule', rule()), v && h('p', { class: 'verse' }, v.text), v && h('p', { class: 'ref' }, cite(v.ref))].filter(x => !!x) as HTMLElement[]);
  }

  /** A finger or a free mouse on one of the prompts: on to the next line, or past all of it. */ onPass: ((what: 'line' | 'all') => void) | null = null;
  /** Whether a finisher is playing that is long enough to be passed over. */ long: (s: Sim) => boolean = () => false;
  /** What to press, and what it does. It is a button too, for whoever has no keys. */
  private go(what: 'line' | 'all', name: string) {
    const key = this.label('skip'), touch = key === ACTION_NAMES.skip, b = h('button', { type: 'button', tabindex: '-1', class: what }, ...(touch || !key ? [] : [h('small', {}, what === 'all' ? 'Hold' : ''), h('kbd', {}, key)]), h('span', {}, name));
    b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); this.onPass?.(what); }); b.addEventListener('mousedown', e => { e.preventDefault(); e.stopPropagation(); }); return b;
  }
  /** `walking`: said over play, where the words themselves carry the way past them. */
  subtitle(l: Line | null, walking = false) {
    this.sub.replaceChildren(); this.sub.classList.remove('verdict'); this.root.classList.toggle('spoken', !!l); if (!l) return; if (l.who) el('who', this.sub).textContent = l.who; const p = plain(l); this.transcript.record(l.who, p ?? asVerse(l), l.ref ? cite(l.ref) : ''); el('txt', this.sub).append(h('span', {}, p ?? asVerse(l))); if (l.ref) el('ref', this.sub).textContent = cite(l.ref); if (walking) el('on1', this.sub).append(this.go('line', 'Next line'));
  }
  /** The name of a foe met for the first time, written large while the world holds still. */
  meet(m: { name: string; under: string } | null) { if (!m) { this.met?.classList.remove('on'); return; } this.met ??= el('meet', this.root); const [a, ...rest] = m.name; this.met.replaceChildren(h('b', {}, h('i', {}, a), rest.join('')), h('span', {}, m.under)); void this.met.offsetWidth; this.met.classList.add('on'); }
  private met: HTMLElement | null = null;
  /** How long the skip button has been held, 0 to 1, where 1 ends the scene. */
  passing(k: number) { if (k === this.held0) return; this.held0 = k; this.skip.style.setProperty('--k', k.toFixed(2)); } private held0 = 0;
  /** What Dante says over a foe: the English, small, and where it is written. */
  verdict(v: { en: string; ref?: [number, number, number]; verse?: string; prayer?: string } | null) { this.sub.replaceChildren(); this.sub.classList.toggle('verdict', !!v); if (!v) return; this.transcript.record('Dante', v.en, v.ref ? cite(v.ref) : v.verse ?? v.prayer); el('txt', this.sub).append(h('span', {}, asVerse({ who: '', text: v.en, ref: v.ref }))); el('ref', this.sub).textContent = v.ref ? cite(v.ref) : v.verse ?? v.prayer ?? ''; }
  private closePick() { this.leave?.(); this.leave = null; this.pick.replaceChildren(); this.pick.classList.remove('on'); this.choosing = false; }
  /** Asks, and waits. The answer's note, if it has one, is shown as the game goes on. */
  choose(c: Choice, done: (id: string) => void) {
    this.closePick(); this.choosing = true; const list = h('div', { class: 'answers' });
    c.options.forEach((o, i) => list.append(h('button', { type: 'button', click: () => { if (!this.choosing) return; this.closePick(); done(o.id); if (o.note) this.tell(o.note, 8); } }, h('span', { class: 'num', 'aria-hidden': 'true' }, ['i', 'ii', 'iii', 'iv', 'v'][i] ?? ''), h('span', {}, o.text))));
    this.pick.append(h('div', { class: 'page', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'ask' }, ...[0, 1, 2, 3].map(i => art(`corner c${i}`, corner())), h('p', { class: 'q', id: 'ask' }, c.prompt), art('rule', rule()), list)); this.pick.classList.add('on'); this.leave = this.nav.enter(this.pick, { guard: 500, back: () => this.onBack?.() });
  }
  /** Escape or B while a choice is open. */
  onBack: (() => void) | null = null;
}
