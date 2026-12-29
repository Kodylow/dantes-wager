import type { Sim } from '../sim/sim.ts';
import type { DeathCause, SimEvent, Verb } from '../sim/types.ts';
import { T } from '../sim/tuning.ts';
import { clamp } from '../sim/math.ts';
import type { Choice, Line } from '../story/types.ts';
import { ACTIONS, type ControlAction } from './input.ts';
import type { V3 } from '../sim/types.ts';
import { Cues, type Eye } from './cues.ts';
import { asVerse } from '../story/verse.ts';
import { art, h } from './dom.ts';
import { Flame } from './flame.ts';
import { Nav } from './nav.ts';
import { corner, LOZENGE, rule } from './ornament.ts';
import { cite, EPIGRAPH } from './verses.ts';
const el = (cls: string, p: HTMLElement, attrs: Record<string, string> = {}) => { const d = h('div', { class: cls, ...attrs }); p.append(d); return d; };
const DEATH: Record<DeathCause, [string, string]> = {
  '': ['You fell', ''], script: ['You fell', ''], fall: ['The fall took you', 'Look for a ledge, and hold sprint to reach it.'], blow: ['Struck down', 'Parry as the pale ring closes, or hold to guard. Dodge the red.'], crush: ['Crushed', 'Watch which way the weight rolls.'],
  burn: ['Burned', 'The fire gives warning before it comes.'], mire: ['The mire closed over you', 'Never stand still in it.'], gaze: ['You were seen', 'Keep stone between you and those eyes.'], caught: ['Overtaken', 'Do not look back. Run.'],
};
const LOST: Record<Verb, [string, string]> = { sprint: ['You can no longer run.', 'You can run again.'], attack: ['Your sword arm is taken from you.', 'You can strike again.'], assist: ['Your sure leap is gone. Judge the gap yourself.', 'Your leap is sure again.'], jump: ['You can no longer jump.', 'You can jump again.'], parry: ['You can no longer parry.', 'You can parry again.'], dodge: ['You can no longer dodge.', 'You can dodge again.'], climb: ['Your hands will not hold.', 'You can climb again.'], sense: ['Your sight is clouded.', 'Your sight is clear again.'] };
/** Seconds each passing thing stays. */
const HOLD = { hint: 7, objective: 6, card: 7, saved: 2.6, idle: 3.5 };

/** Everything drawn over the game while it is being played. It shows itself when it has something to say and fades when it has not. */
export class Hud {
  root: HTMLElement; nav = new Nav();
  /** Given by the page: the game's camera, and what to print for a control on the device in use. */
  eye: Eye | null = null; label: (a: ControlAction) => string = a => a === 'interact' ? 'E' : '';
  /** Given by the game: where a foe is drawn, between ticks. */ seat: (id: string) => V3 | null = () => null;
  /** Title, death and checkpoint cards. Off for automated photographs. */
  cards = true; always = false; /** A menu is over the game: nothing here counts down. */ halted = false; choosing = false;
  private flame = new Flame(); private cues = new Cues(); private status; private life; private state; private obj; private objText; private hint; private prompt; private ward; private sub; private skip; private pick; private card; private death; private saved; private curtain; private say;
  private t = { hint: 0, obj: 0, card: 0, saved: 0, idle: 0, skip: 0, note: 0 }; private memo = new Map<HTMLElement, string>(); private sim: Sim | null = null; private wantCard = false; private objective = ''; private scene = false; private cold = 0; private leave: (() => void) | null = null;

  constructor(root: HTMLElement) {
    this.root = root; el('bars', root); this.cues.root.className = 'cues'; root.append(this.cues.root);
    this.status = el('status', root, { 'aria-hidden': 'true' }); this.status.append(this.flame.root); this.life = art('life', '<svg viewBox="0 0 220 12" preserveAspectRatio="none"><path class="bed" d="M0 6L6 2H214L220 6 214 10H6z"/><path class="blood" d="M2 6L7 3.2H213L218 6 213 8.8H7z"/></svg>'); this.status.append(this.life); this.state = el('state', this.status);
    this.obj = el('obj', root); this.obj.append(art('mark', LOZENGE)); this.objText = h('span'); this.obj.append(this.objText);
    this.hint = el('hint', root, { role: 'status' }); this.prompt = el('prompt', root); this.ward = art('ward', '<svg viewBox="-90 -8 180 16"><path class="bed" d="M-88 0L-82-3.5H82L88 0 82 3.5H-82z"/><path class="fill" d="M-85 0L-81-2H81L85 0 81 2H-81z"/><path class="boss" d="M0-7L7 0 0 7-7 0z"/></svg>'); root.append(this.ward); this.saved = el('saved', root, { 'aria-hidden': 'true' }); this.saved.append(art('mark', LOZENGE), h('span', {}, 'Your place is kept'));
    this.card = el('card', root); this.death = el('death', root, { role: 'status' }); this.sub = el('sub', root, { 'aria-live': 'polite', 'aria-atomic': 'true' }); this.skip = el('skip', root); this.pick = el('pick', root); this.curtain = el('curtain', root); this.say = el('unseen', root, { 'aria-live': 'polite' });
  }
  get still() { return this.flame.still; }
  /** No flicker, drift or slow fades. */
  set still(v: boolean) { this.flame.still = v; this.root.classList.toggle('still', v); }

  event(e: SimEvent) {
    switch (e.t) {
      case 'hint': this.tell(e.text); break;
      case 'objective': this.t.obj = HOLD.objective; break;
      case 'parry': this.flame.tug(); break;
      case 'guardbreak': this.ward.classList.remove('burst'); void this.ward.offsetWidth; this.ward.classList.add('burst'); break;
      case 'checkpoint': if (this.cards && (this.sim?.time ?? 0) > 1) { this.t.saved = HOLD.saved; this.say.textContent = 'Checkpoint'; } break;
      case 'verb': this.tell(LOST[e.verb][e.on ? 1 : 0], 5); break;
      case 'respawn': this.t.obj = HOLD.objective; break;
    }
  }
  /** Show a hint. `{jump}`, `{sprint}` and the other action names become the key or button in use. */
  tell(text: string, secs = HOLD.hint) {
    this.hint.replaceChildren(...text.split(/(\{\w+\})/).map(s => { const a = s.slice(1, -1) as ControlAction; if (!s.startsWith('{') || !ACTIONS.includes(a)) return document.createTextNode(s); return this.key(a, a); })); this.t.hint = secs;
  }
  private key(a: ControlAction, or = '') { return h('kbd', {}, this.label(a) || or); }
  /** Black, with words on it if there is something to wait for. */
  cover(on: boolean, text = '') { this.curtain.replaceChildren(...(text ? [art('rule', rule()), h('p', { role: 'status' }, text)] : [])); this.curtain.classList.toggle('on', on); }

  /** How much of what a level needs has come, 0 to 1, under the words on the black. */
  progress(share: number) { this.curtain.style.setProperty('--got', share.toFixed(3)); }

  update(s: Sim, dt: number) {
    if (s !== this.sim) { this.sim = s; this.wantCard = this.cards; this.t.card = this.t.hint = this.t.saved = 0; this.t.obj = HOLD.objective; this.objective = ''; this.cold = 0; this.closePick(); if (this.cards) { this.curtain.classList.add('cut', 'on'); this.curtain.replaceChildren(); void this.curtain.offsetWidth; this.curtain.classList.remove('cut', 'on'); } }
    if (this.halted) return; const P = s.player, t = this.t, scene = !!s.cutscene, dead = P.state === 'dead', ire = s.level.ire, fight = s.inCombat; for (const k of Object.keys(t) as (keyof typeof t)[]) if (k !== 'hint' || t.card <= 0) t[k] -= dt; // a hint waits for the title to clear
    if (scene !== this.scene) { this.scene = scene; this.root.classList.toggle('scene', scene); if (scene) { t.skip = 6; t.card = 0; } }
    // Title of the canto: after any opening scene, never over one.
    if (this.wantCard && !scene && s.tick > 3) { this.wantCard = false; this.title(s); t.card = HOLD.card; } this.on(this.card, t.card > 0 && !dead);
    if (s.objective !== this.objective) { this.objective = s.objective; this.text(this.objText, s.objective); if (s.objective) this.say.textContent = `Objective: ${s.objective}`; t.obj = HOLD.objective + Math.max(0, t.card); }
    this.on(this.obj, !!s.objective && (t.obj > 0 && t.card <= 0 || s.sensing || this.always) && !dead); this.on(this.hint, t.hint > 0 && t.card <= 0 && !dead); this.on(this.saved, t.saved > 0);

    // What you may do here. A lie seen through is struck out.
    const p = dead || scene ? null : s.prompt(), lie = p || dead || scene ? null : s.falsePrompt(), key = p ? `${this.label('interact')}|${p.interact}` : lie ? `lie|${lie.interact}` : '';
    if (this.memo.get(this.prompt) !== key) { this.memo.set(this.prompt, key); if (key) this.prompt.replaceChildren(...(p ? [this.key('interact', 'Use'), h('span', {}, p.interact!)] : [h('s', {}, lie!.interact!), h('em', {}, 'a lie')])); } this.on(this.prompt, !!key);

    if (fight || P.hp < T.hp - 0.5 || s.sensing || P.cold > 0.05 || P.sink > 0.05 || (ire && P.wrath > 0)) t.idle = HOLD.idle; this.on(this.status, (t.idle > 0 || this.always) && !dead);
    this.status.classList.toggle('plain', !ire); this.life.style.setProperty('--v', `${Math.max(0, P.hp / T.hp * 100).toFixed(1)}%`); this.life.classList.toggle('low', P.hp < 35); if (ire && (t.idle > -1 || this.always)) this.flame.update(P.ire, s.band, P.wrath, fight, s.sensing, dt);
    const c = T.cold, stage = P.cold >= c.assist ? 3 : P.cold >= c.attack ? 2 : P.cold >= c.sprint ? 1 : 0; if (stage !== this.cold) { if (stage > this.cold) this.tell(['', 'The cold takes your stride. Find warmth.', 'The cold takes your sword arm.', 'The cold takes your sure leap.'][stage], 5); this.cold = stage; }
    this.text(this.state, P.sink > 0.12 ? 'Sinking. Keep moving.' : P.cold >= c.sprint ? ['', 'Cold: you cannot run', 'Colder: you cannot run or strike', 'Freezing: you cannot run, strike or leap far'][stage] : '');
    // The guard is shown while it is held or mending, and at no other time.
    const G = P.guard / T.block.most, up = P.state === 'guard'; this.on(this.ward, !dead && !scene && (up || G < 0.995 && P.sinceGuard < 2.4)); if (this.ward.classList.contains('on')) { this.ward.style.setProperty('--w', `${((1 - clamp(G, 0, 1)) * 50).toFixed(1)}%`); this.ward.classList.toggle('low', G < 0.4); this.ward.classList.toggle('held', up); }
    this.cues.update(s, this.eye, this.label, dt, this.seat);

    if (dead && this.cards && !this.death.classList.contains('on')) { const [a, b] = DEATH[s.cause] ?? DEATH['']; this.death.replaceChildren(h('p', { class: 'big' }, a), art('rule', rule()), h('p', {}, b)); } this.on(this.death, dead && this.cards);
    const sk = scene && !this.choosing && t.skip > 0 ? this.label('skip') : ''; if (this.memo.get(this.skip) !== sk) { this.memo.set(this.skip, sk); if (sk) this.skip.replaceChildren(h('kbd', {}, sk), h('span', {}, 'Skip')); } this.on(this.skip, !!sk && sk !== 'Skip scene');
  }
  private on(e: HTMLElement, v: boolean) { if (e.classList.contains('on') !== v) e.classList.toggle('on', v); }
  private text(e: HTMLElement, v: string) { if (this.memo.get(e) !== v) { this.memo.set(e, v); e.textContent = v; } }
  private title(s: Sim) {
    const { id, title, canto } = s.level, v = EPIGRAPH[id]; this.card.replaceChildren(...[canto && h('p', { class: 'canto' }, canto), h('h2', {}, title), art('rule', rule()), v && h('p', { class: 'verse' }, v.text), v && h('p', { class: 'ref' }, cite(v.ref))].filter(x => !!x) as HTMLElement[]);
  }

  subtitle(l: Line | null) {
    this.sub.replaceChildren(); if (!l) return; if (l.who) el('who', this.sub).textContent = l.who; el('txt', this.sub).append(h('span', {}, asVerse(l))); if (l.ref) el('ref', this.sub).textContent = cite(l.ref); if (this.t.skip < 0) this.t.skip = 0;
  }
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
