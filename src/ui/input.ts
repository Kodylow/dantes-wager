import type { Input } from '../sim/types.ts';
import { NO_INPUT } from '../sim/types.ts';
import { angDiff } from '../sim/math.ts';

/** Everything the player can bind, in menu order. */
export const ACTIONS = ['forward', 'back', 'left', 'right', 'sprint', 'jump', 'attack', 'heavy', 'parry', 'dodge', 'lock', 'hand', 'interact', 'sense', 'map', 'judge', 'arm', 'armBack', 'ask1', 'ask2', 'ask3', 'ask4', 'skip', 'pause'] as const;
export type ControlAction = typeof ACTIONS[number];
export const ACTION_NAMES: Record<ControlAction, string> = { forward: 'Forward', back: 'Back', left: 'Left', right: 'Right', sprint: 'Sprint and freerun', jump: 'Jump', attack: 'Strike', heavy: 'Heavy strike (hold)', parry: 'Parry (hold to guard)', dodge: 'Dodge, dash in the air, or let go', lock: 'Fix on a foe', hand: 'Take up and throw (hold)', interact: 'Interact', sense: 'Sight, and the way', map: 'The map', judge: 'The wrath of God', arm: 'Next weapon', armBack: 'Weapon before', ask1: 'First prayer', ask2: 'Second prayer', ask3: 'Third prayer', ask4: 'Fourth prayer', skip: 'Next line (hold to skip scene)', pause: 'Pause' };
/** Codes are `KeyboardEvent.code`, `Mouse0` to `Mouse4`, or `Pad0` to `Pad16` (standard gamepad layout). */
export type Bindings = Record<ControlAction, string[]>;
/** Control and Tab are left out on purpose: Ctrl+W closes the tab and cannot be stopped. */
export const DEFAULT_BINDINGS: Bindings = {
  forward: ['KeyW', 'ArrowUp'], back: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], // and always the left stick
  sprint: ['ShiftLeft', 'ShiftRight', 'Pad5'], jump: ['Space', 'Pad0'], attack: ['Mouse0', 'KeyJ', 'Pad2'], heavy: ['KeyF', 'KeyU', 'Pad7'], parry: ['Mouse2', 'KeyK', 'Pad4'], dodge: ['KeyC', 'KeyL', 'Pad1'],
  lock: ['KeyR', 'Mouse1', 'Pad11'],
  hand: ['KeyQ', 'KeyI', 'Pad6'], arm: ['KeyX', 'Wheel1', 'Pad8'], armBack: ['KeyZ', 'Wheel0'], ask1: ['Digit1', 'Pad12'], ask2: ['Digit2', 'Pad15'], ask3: ['Digit3', 'Pad13'], ask4: ['Digit4', 'Pad14'],
  judge: ['KeyG'], // and always both sticks pressed in together
  interact: ['KeyE', 'Pad3'], sense: ['KeyV', 'Pad10'], map: ['KeyM'], skip: ['Enter', 'Pad1'], pause: ['KeyP', 'Pad9'],
};
export interface ControlOptions { /** 1 is normal. */ mouseSensitivity: number; padSensitivity: number; touchSensitivity: number; invertX: boolean; invertY: boolean; /** Stick dead zone, 0.05 to 0.4. */ deadzone: number; /** Tap sprint to keep running until you stop. */ toggleSprint: boolean }
export const DEFAULT_OPTIONS: ControlOptions = { mouseSensitivity: 1, padSensitivity: 1, touchSensitivity: 1, invertX: false, invertY: false, deadzone: 0.14, toggleSprint: false };
/** Slider limits for the menu. */
export const OPTION_RANGE = { mouseSensitivity: [0.1, 4], padSensitivity: [0.1, 4], touchSensitivity: [0.1, 4], deadzone: [0.05, 0.4] } as const;
const KEY = 'inferno.controls', isCode = (c: unknown): c is string => typeof c === 'string' && /^(?:[A-Z][A-Za-z0-9]{1,23})$/.test(c);
/** Two things may share a code only when they are never live together. */
const clash = (a: ControlAction, b: ControlAction) => a !== b && a !== 'skip' && b !== 'skip';

/** Actions that came after people had begun to save their bindings. */
const LATER = ['heavy', 'lock', 'hand', 'judge', 'arm', 'armBack', 'ask1', 'ask2', 'ask3', 'ask4', 'map'] as const, SPARE = ['KeyF', 'KeyR', 'KeyT', 'KeyG', 'KeyV', 'KeyB', 'KeyN', 'KeyH', 'Pad7', 'Pad11', 'Pad8'];
/** Give each new action its usual codes, but never one the player already uses for something else: then the first spare one instead. */
function welcome(b: Bindings, saved: Record<string, unknown>) {
  if (LATER.every(a => Object.hasOwn(saved, a))) return;
  // Sprint used to sit on both right shoulder buttons. Whoever never changed that gets the trigger for the heavy blow, as a new player does.
  if (b.sprint.filter(c => c.startsWith('Pad')).join() === 'Pad5,Pad7,Pad10') b.sprint = b.sprint.filter(c => c !== 'Pad7');
  // An action not saved yet still holds its usual codes here, and those are not the player's choice, so they do not count.
  const news = new Set<string>(LATER.filter(a => !Object.hasOwn(saved, a))), used = (c: string, but: string) => ACTIONS.some(a => a !== but && a !== 'skip' && !news.has(a) && b[a].includes(c)), pads = (a: ControlAction) => b[a].filter(c => c.startsWith('Pad')).join();
  // The hand took the place of the sight, and the prayers that of walking by the cross. Each device moves only if the player had never changed it there.
  if (news.has('hand')) {
    const wasPad = pads('sense') === 'Pad6', wasKey = b.sense.filter(c => !c.startsWith('Pad')).join() === 'KeyQ'; b.sense = b.sense.filter(c => !(wasPad && c === 'Pad6' || wasKey && c === 'KeyQ'));
    if (wasPad) { if (pads('sprint') === 'Pad5,Pad10') b.sprint = b.sprint.filter(c => c !== 'Pad10'); const c = ['Pad10', 'Pad8'].find(c => !used(c, 'sense')); b.sense.push(c ?? 'Pad6'); }
    if (wasKey) b.sense.unshift(['KeyV', 'KeyT', 'KeyG', 'KeyB', 'KeyN'].find(c => !used(c, 'sense')) ?? 'KeyQ');
  }
  if (news.has('ask1') && (['forward', 'back', 'left', 'right'] as const).every((a, i) => pads(a) === `Pad${12 + i}`)) for (const a of ['forward', 'back', 'left', 'right'] as const) b[a] = b[a].filter(c => !c.startsWith('Pad'));
  for (const a of LATER) if (!Object.hasOwn(saved, a)) {
    const mine = DEFAULT_BINDINGS[a].filter(c => !used(c, a)); for (const pad of a === 'judge' || a === 'armBack' || a === 'map' ? [false] : [false, true]) if (!mine.some(c => c.startsWith('Pad') === pad)) { const s = SPARE.find(c => c.startsWith('Pad') === pad && !used(c, a)); if (s) mine.push(s); } b[a] = mine; news.delete(a);
  }
}

/** Rebuild settings from untrusted text. Anything missing, corrupt or from an older version falls back to its default. */
export function parseControls(text: string | null): { bindings: Bindings; options: ControlOptions } {
  const bindings = structuredClone(DEFAULT_BINDINGS), options = { ...DEFAULT_OPTIONS }; let o: unknown = null; try { o = JSON.parse(text ?? 'null'); } catch { /* corrupt */ }
  if (!o || typeof o !== 'object') return { bindings, options };
  const { bindings: b, options: p } = o as { bindings?: Record<string, unknown>; options?: Record<string, unknown> };
  if (b && typeof b === 'object') for (const a of ACTIONS) { const v = b[a]; if (Object.hasOwn(b, a) && Array.isArray(v)) { const c = [...new Set(v.filter(isCode))].slice(0, 6); if (c.length || !v.length) bindings[a] = c; } }
  if (b && typeof b === 'object') welcome(bindings, b);
  if (p && typeof p === 'object') Object.assign(options, cleanOptions(p));
  return { bindings, options };
}
function cleanOptions(p: Record<string, unknown>): Partial<ControlOptions> {
  const out: Record<string, unknown> = {};
  for (const k of ['invertX', 'invertY', 'toggleSprint']) if (typeof p[k] === 'boolean') out[k] = p[k];
  for (const [k, [lo, hi]] of Object.entries(OPTION_RANGE)) { const v = p[k]; if (typeof v === 'number' && Number.isFinite(v)) out[k] = Math.min(hi, Math.max(lo, v)); }
  return out;
}

/** Longer than one 1/60 s tick, so the simulation is sure to see the state at least once. */
const TICK = 0.0175;
/** One physical button. A tap that starts and ends between two frames still reaches the game, and so does a release
 *  too quick to be seen before the next press: each press and each gap is held for at least one tick. */
class Latch {
  down = false; private hold = 0; private gap = 0; private was = false;
  press() { if (this.down) return; this.down = true; if (this.was) this.gap = TICK; this.hold = TICK; }
  release() { this.down = false; }
  read(dt: number) {
    if (this.gap > 0) { this.gap -= dt; return this.was = false; }
    const on = this.down || this.hold > 0; this.hold -= dt; return this.was = on;
  }
}
/** Dead zone and curve for a stick: fine control near the centre, full speed at the rim. */
export function stick(x: number, y: number, dead: number, curve = 1): [number, number] {
  const m = Math.hypot(x, y); if (m <= dead) return [0, 0]; const k = Math.min(1, (m - dead) / (0.96 - dead)) ** curve / m; return [x * k, y * k];
}
/** Tells a flick from a slow turn, so that with a foe fixed the look control picks the next one. One flick, one step: a stick must come back, and a hand must rest, before the next. */
export class Flick {
  private armed = true; private sum = 0; private rest = 0;
  /** `x`: the look stick, -1 to 1. Returns -1, 0 or 1. */
  stick(x: number) { if (Math.abs(x) < 0.35) this.armed = true; if (!this.armed || Math.abs(x) < 0.75) return 0; this.armed = false; return Math.sign(x); }
  /** `x`: radians the mouse or finger would have turned the view in the last `dt` seconds. */
  hand(x: number, dt: number) {
    this.rest -= dt; this.sum = this.sum * Math.exp(-dt / 0.07) + x; if (this.rest > 0) { if (Math.abs(x) > 0.004) this.rest = Math.max(this.rest, 0.12); this.sum = 0; return 0; }
    if (Math.abs(this.sum) < 0.17) return 0; const s = Math.sign(this.sum); this.sum = 0; this.rest = 0.3; return s;
  }
}
const MOUSE = 0.0023, TOUCH = 0.0062, now = () => performance.now() / 1000;
/** What moves a scene on. */
const MOVES = ['skip', 'jump', 'attack', 'interact', 'dodge'] as const;
const typing = (t: EventTarget | null) => !!(t as HTMLElement | null)?.closest?.('input,textarea,select,[contenteditable]');
const pressing = (t: EventTarget | null) => !!(t as HTMLElement | null)?.closest?.('button,a,summary,[role=button]');

/** Keyboard, mouse, gamepad and touch to camera-relative intent. */
export class Controls {
  /** Radians of camera turn waiting to be used. Positive is right and down. */
  lookX = 0; lookY = 0;
  /** Set by the game while a foe is fixed: sideways looking then chooses another. `swap` waits here until a tick has taken it. */
  fixed = false; swap = 0; private flick = new Flick(); private hand = 0;
  bindings: Bindings; options: ControlOptions;
  /** What the player touched last, for choosing prompts. */
  device: 'keyboard' | 'pad' | 'touch' = 'keyboard';
  /** Called for the pause button on a gamepad, keyboard or touch screen. Escape is the browser's own way out of pointer lock. */
  onPause: (() => void) | null = null; /** The key for the map. */ onMap: (() => void) | null = null;
  private el: HTMLElement; private latch = new Map<string, Latch>(); private pad: boolean[] = []; private wantSkip = false; private down = new Set<string>(); private running = false; private sprintWas = false; private pauseWas = false; private mapWas = false;
  private seen = 0; private capture: ((code: string | null) => void) | null = null; private touch: Touch | null = null;

  constructor(el: HTMLElement) {
    this.el = el; let saved: string | null = null; try { saved = localStorage.getItem(KEY); } catch { /* blocked */ }
    ({ bindings: this.bindings, options: this.options } = parseControls(saved));
    addEventListener('keydown', e => {
      if (this.capture) { e.preventDefault(); if (!e.repeat) this.finish(e.code === 'Escape' ? null : e.code); return; }
      if (e.metaKey || typing(e.target)) return;
      const acts = this.of(e.code); if (!acts.length) return;
      // Space on a focused button must still press it.
      if (!pressing(e.target) && !e.ctrlKey) e.preventDefault(); if (e.repeat) return;
      this.use('keyboard'); this.get(e.code).press(); this.moves(e.code);
    });
    // macOS never reports the release of a key held while Command is down.
    addEventListener('keyup', e => { if (e.key === 'Meta') this.release(); else { this.latch.get(e.code)?.release(); this.down.delete(e.code); } });
    addEventListener('blur', () => this.release()); document.addEventListener('visibilitychange', () => { if (document.hidden) this.release(); });
    document.addEventListener('pointerlockchange', () => { if (!this.locked) this.release(); });
    addEventListener('mousedown', e => { if (!this.capture && this.filming && !pressing(e.target) && !typing(e.target)) { this.use('keyboard'); this.moves(`Mouse${e.button}`); return; } if (this.capture) { if (!pressing(e.target)) { e.preventDefault(); this.finish(`Mouse${e.button}`); } return; } if (this.locked) { this.use('keyboard'); this.get(`Mouse${e.button}`).press(); } });
    let rolled = 0; addEventListener('wheel', e => { const c = e.deltaY > 0 ? 'Wheel1' : 'Wheel0'; if (this.capture) { this.finish(c); return; } if (!this.locked || Math.abs(e.deltaY) < 4 || e.timeStamp - rolled < 160) return; rolled = e.timeStamp; this.use('keyboard'); const l = this.get(c); l.press(); setTimeout(() => l.release(), 60); }, { passive: true });
    addEventListener('mouseup', e => { this.latch.get(`Mouse${e.button}`)?.release(); this.down.delete(`Mouse${e.button}`); }); addEventListener('contextmenu', e => { if (!typing(e.target)) e.preventDefault(); });
    addEventListener('mousemove', e => {
      // Some browsers report one huge jump on entering lock; a hand cannot do that.
      if (!this.locked || Math.abs(e.movementX) > 500 || Math.abs(e.movementY) > 500) return; const k = MOUSE * this.options.mouseSensitivity; this.turn(e.movementX * k, e.movementY * k);
    });
    addEventListener('pointerdown', e => { if (e.pointerType === 'touch') { this.use('touch'); } else if (e.pointerType === 'mouse' && this.device === 'touch') this.use('keyboard'); }, true);
    if (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches) this.use('touch');
  }

  // --- for the menu ---------------------------------------------------------
  setOptions(o: Partial<ControlOptions>) { Object.assign(this.options, cleanOptions(o)); this.save(); }
  /** Bind a code to an action, taking it from any action it would clash with. `replace` swaps out an existing code. */
  bind(action: ControlAction, code: string, replace?: string) {
    if (!isCode(code) || code === 'Escape') return;
    for (const a of ACTIONS) if (clash(a, action)) this.bindings[a] = this.bindings[a].filter(c => c !== code);
    const l = this.bindings[action].filter(c => c !== code), i = replace ? l.indexOf(replace) : -1; if (i >= 0) l[i] = code; else l.push(code); this.bindings[action] = l; this.release(); this.save();
  }
  unbind(action: ControlAction, code: string) { this.bindings[action] = this.bindings[action].filter(c => c !== code); this.release(); this.save(); }
  /** Wait for the next key, mouse button or gamepad button. Escape, or a second call, gives null. */
  listen(): Promise<string | null> {
    this.finish(null); this.release(); this.pads();
    return new Promise(done => { this.capture = done; const poll = () => { if (this.capture !== done) return; const i = this.pads().fresh[0]; if (i !== undefined) this.finish(`Pad${i}`); else requestAnimationFrame(poll); }; requestAnimationFrame(poll); });
  }
  reset() { this.bindings = structuredClone(DEFAULT_BINDINGS); this.options = { ...DEFAULT_OPTIONS }; this.release(); this.save(); }
  /** What to print for an action on the device in use, such as "E" or "RT". Empty when nothing is bound. */
  label(action: ControlAction): string {
    if (this.device === 'touch') return ACTION_NAMES[action]; const pad = this.device === 'pad', c = this.bindings[action].find(x => x.startsWith('Pad') === pad); return c ? codeName(c) : '';
  }
  private save() { try { localStorage.setItem(KEY, JSON.stringify({ v: 1, bindings: this.bindings, options: this.options })); } catch { /* private mode: lasts for this visit */ } }
  private finish(code: string | null) { const f = this.capture; this.capture = null; f?.(code); }

  // --- state ----------------------------------------------------------------
  /** Take the mouse. Raw movement where the browser has it, so aim does not depend on the system's pointer speed. */
  lock() {
    if (this.device === 'touch' || !this.el.requestPointerLock) return; const plain = () => { try { void Promise.resolve(this.el.requestPointerLock()).catch(() => {}); } catch { /* refused */ } };
    try { Promise.resolve((this.el.requestPointerLock as (o?: object) => unknown).call(this.el, { unadjustedMovement: true })).catch((e: unknown) => { if ((e as Error)?.name === 'NotSupportedError') plain(); }); } catch { plain(); }
  }
  /** Set by the skip button. Reading it also means a scene is playing: look is dropped, so the view does not lurch when play resumes. */
  get skip() {
    this.filming = true; this.lookX = this.lookY = 0; this.seen = 0; this.touch?.mode('scene');
    for (const c of this.down) this.latch.delete(c); // what moves a scene on is not also a leap when it is over
    const p = this.pads(); if (p.fresh.length && this.device !== 'pad') this.use('pad'); if (p.fresh.some(i => this.passes(`Pad${i}`))) { this.wantSkip = true; this.sure = false; } return this.wantSkip;
  }
  /** The last skip came from a key that has no other work. A leap or a dodge may have been meant for the moment before. */ sure = true;
  /** In a scene every button that would do something in play moves it on: nobody should have to look for the right one. */
  private passes(c: string) { return MOVES.some(a => this.bindings[a].includes(c)); }
  /** This key, or this button of the mouse, has gone down. */
  private moves(c: string) { if (!this.passes(c)) return; this.down.add(c); this.wantSkip = true; this.sure = this.bindings.skip.includes(c); }
  /** A scene has the stage, not play. */ private filming = false;
  /** The key that only moves things on, pressed in play, for the words said there. Reading it uses it up. */
  next() { const n = this.wantSkip && this.sure; this.wantSkip = false; return n; }
  /** Whether the skip button is still down. In play only its own key counts, for the others have work to do there. */
  passing(play = false) { return [...this.down].some(c => !play || this.bindings.skip.includes(c)) || this.pad.some((x, i) => x && (play ? this.bindings.skip.includes(`Pad${i}`) : this.passes(`Pad${i}`))) || !play && !!this.touch?.passing; }
  set skip(v: boolean) { this.wantSkip = v; }
  /** Let go of everything. */
  release() {
    this.latch.clear(); this.down.clear(); this.touch?.release(); this.running = false;
    // Menus stop polling. A new tap can arrive before the next neutral frame.
    this.pauseWas = this.mapWas = this.sprintWas = false;
  }
  private get locked() { return document.pointerLockElement === this.el; }
  private of(code: string) { return ACTIONS.filter(a => this.bindings[a].includes(code)); }
  private get(code: string) { let l = this.latch.get(code); if (!l) { l = new Latch(); this.latch.set(code, l); } return l; }
  private use(d: Controls['device']) {
    if (this.device === d) return; this.device = d;
    if (d === 'touch') { this.touch ??= new Touch(this.el, c => this.get(c), (x, y) => { const k = TOUCH * this.options.touchSensitivity; this.turn(x * k, y * k); }, () => this.onPause?.(), () => { this.wantSkip = true; this.sure = false; }); this.touch.show(true); } else this.touch?.show(false);
  }
  private turn(x: number, y: number) {
    if (now() - this.seen > 0.4) { this.lookX = this.lookY = 0; return; } // paused or in a scene
    this.hand += x; this.lookX += this.options.invertX ? -x : x; this.lookY += this.options.invertY ? -y : y;
  }
  /** The gamepad last touched, and buttons that went down since the last look. */
  private pads(): { g: Gamepad | null; fresh: number[] } {
    let g: Gamepad | null = null; for (const p of navigator.getGamepads?.() ?? []) if (p?.connected && p.axes.length >= 2 && (!g || p.timestamp > g.timestamp)) g = p;
    const on = g ? g.buttons.map(b => b.pressed || b.value > 0.35) : [], fresh = on.flatMap((x, i) => x && !this.pad[i] ? [i] : []); this.pad = on; return { g, fresh };
  }

  /** A blow, felt in the hands: 0 to 1. */
  rumble(k: number) {
    if (this.device !== 'pad' || k <= 0.04) return; k = Math.min(1, k); const v = (this.pads0 as unknown as { vibrationActuator?: { playEffect?(t: string, o: object): Promise<unknown> } } | null)?.vibrationActuator;
    try { void v?.playEffect?.('dual-rumble', { duration: 60 + 160 * k, strongMagnitude: k, weakMagnitude: Math.min(1, 0.25 + k * 0.6) })?.catch?.(() => {}); } catch { /* not offered */ }
  }
  private pads0: Gamepad | null = null;

  private push = { on: false, a: 0, drift: 0, turned: 0 as number | null };
  /** In a fight the view comes round by itself. A stick already held keeps the way it was pushed, however the view turns meanwhile; a new push, or a new angle, is taken from the picture as it is now. `turned`: how far the view has come round by itself in all, or null outside a fight. */
  private steady(x: number, y: number, dt: number, turned: number | null) {
    const p = this.push, on = Math.hypot(x, y) > 0.2, a = Math.atan2(x, y); if (!on || !p.on) p.drift = 0;
    else { if (turned !== null && p.turned !== null) p.drift += turned - p.turned; p.drift = Math.max(-1.3, Math.min(1.3, p.drift * Math.exp(-Math.abs(angDiff(a, p.a)) * 2.5 - dt / (turned === null ? 0.4 : 3)))); }
    p.on = on; p.a = a; p.turned = turned; return p.drift;
  }
  /** The player's intent for this frame, turned from camera space into world space. `dt` is the time the game will move on by, `real` the time the hand had. They differ in slow motion. */
  read(yaw: number, dt: number, real = dt, turned: number | null = null): Input {
    this.seen = now(); this.filming = false; this.touch?.mode('play'); const O = this.options, i: Input = { ...NO_INPUT }, { g, fresh } = this.pads(); this.pads0 = g; let way = 0;
    if (fresh.length) this.use('pad');
    // Only new presses count, so the button that skipped a scene does not also dodge.
    for (let n = 0; n < 20; n++) { const c = `Pad${n}`; if (fresh.includes(n)) this.get(c).press(); else if (!this.pad[n]) this.latch.get(c)?.release(); }
    const live = new Set<string>(); for (const [c, l] of this.latch) if (l.read(dt)) live.add(c);
    const k = (a: ControlAction) => this.bindings[a].some(c => live.has(c)) || live.has(`Touch:${a}`);
    let x = +k('right') - +k('left'), y = +k('forward') - +k('back');
    if (g) {
      const [ax, ay] = stick(g.axes[0], g.axes[1], O.deadzone), [lx, ly] = stick(g.axes[2] ?? 0, g.axes[3] ?? 0, O.deadzone, 1.7); x += ax; y -= ay; if (ax || ay || lx || ly) this.use('pad');
      way = this.flick.stick(g.axes[2] ?? 0); this.lookX += lx * 3.4 * O.padSensitivity * real * (O.invertX ? -1 : 1); this.lookY += ly * 2.3 * O.padSensitivity * real * (O.invertY ? -1 : 1);
    }
    let sprint = k('sprint'); const t = this.touch?.stick; if (t && this.device === 'touch') { x += t.x; y -= t.y; sprint ||= Math.hypot(t.x, t.y) > 0.92; }
    const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
    if (O.toggleSprint) { if (sprint && !this.sprintWas) this.running = !this.running; if (m < 0.1) this.running = false; this.sprintWas = sprint; sprint = this.running; }
    i.sprint = sprint; i.jump = k('jump'); i.attack = k('attack'); i.heavy = k('heavy'); i.lock = k('lock'); i.parry = k('parry'); i.dodge = k('dodge'); i.interact = k('interact'); i.sense = k('sense'); i.hand = k('hand'); const a = [1, 2, 3, 4].find(n => k(`ask${n}` as ControlAction)); if (a) i.ask = a; if (k('arm')) i.arm = true; if (k('armBack')) i.armBack = true;
    // Both sticks pressed in: neither of the things that one of them does alone.
    const both = live.has('Pad10') && live.has('Pad11'); if (both || k('judge')) i.judge = true; if (both) i.sense = i.lock = false;
    way ||= this.flick.hand(this.hand / (this.device === 'touch' ? O.touchSensitivity : O.mouseSensitivity), real); this.hand = 0; if (!this.fixed) this.swap = 0; else if (way) this.swap = way; i.swap = this.swap;
    const pause = k('pause'); if (pause && !this.pauseWas) this.onPause?.(); this.pauseWas = pause; const map = k('map'); if (map && !this.mapWas) this.onMap?.(); this.mapWas = map;
    yaw -= this.steady(x, y, real, turned); const s = Math.sin(yaw), c = Math.cos(yaw); i.mx = x * c - y * s; i.mz = -x * s - y * c; return i;
  }
}
const PAD = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'L3', 'R3', 'Up', 'Down', 'Left', 'Right', 'Home'];
/** A code as a person would say it. */
export function codeName(c: string): string {
  if (c.startsWith('Wheel')) return c === 'Wheel1' ? 'Wheel down' : 'Wheel up'; if (c.startsWith('Pad')) return PAD[+c.slice(3)] ?? c; if (c.startsWith('Mouse')) return ['Left click', 'Middle click', 'Right click'][+c.slice(5)] ?? `Mouse ${+c.slice(5) + 1}`;
  return c.replace(/^Key|^Digit/, '').replace(/^Arrow(.+)/, '$1 arrow').replace(/^(Shift|Control|Alt|Meta)(Left|Right)$/, '$2 $1').replace(/^Numpad(.+)/, 'Numpad $1');
}

/** On-screen stick and buttons. Left half steers from wherever the thumb lands, right half turns the camera. */
class Touch {
  stick = { x: 0, y: 0 }; private root = document.createElement('div'); private ring: HTMLElement; private nub: HTMLElement; private play: HTMLElement;
  private press: (c: string) => Latch; private move = -1; private look = new Map<number, [number, number]>(); private held = new Map<number, [string, HTMLElement]>(); /** The finger that lies on a scene. */ private thumb = -1; get passing() { return this.thumb >= 0; } private ox = 0; private oy = 0; private state = '';
  constructor(el: HTMLElement, press: (c: string) => Latch, look: (x: number, y: number) => void, pause: () => void, skip: () => void) {
    this.press = press; const R = 58, mk = (p: HTMLElement, css: string, text = '') => { const d = document.createElement('div'); d.style.cssText = css; d.textContent = text; p.append(d); return d; };
    const round = (r: number, x: number, y: number, size: number) => `position:absolute;right:calc(${x}px + env(safe-area-inset-right));bottom:calc(${y}px + env(safe-area-inset-bottom));width:${r * 2}px;height:${r * 2}px;border-radius:50%;display:grid;place-items:center;border:1px solid #e9dcc566;background:#1a0f1066;font-size:${size}px;transition:background .08s`;
    this.root.style.cssText = 'position:fixed;inset:0;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;color:#e9dcc5;font-family:inherit'; this.root.setAttribute('aria-hidden', 'true');
    this.play = mk(this.root, 'position:absolute;inset:0'); this.ring = mk(this.play, `position:absolute;width:${R * 2}px;height:${R * 2}px;margin:-${R}px;border-radius:50%;border:1px solid #e9dcc566;background:#1a0f1044;display:none;pointer-events:none`); this.nub = mk(this.ring, `position:absolute;left:${R - 24}px;top:${R - 24}px;width:48px;height:48px;border-radius:50%;background:#e9dcc588`);
    for (const [a, r, x, y, t] of [['jump', 40, 26, 34, 'Jump'], ['attack', 34, 116, 26, 'Strike'], ['parry', 32, 104, 108, 'Parry'], ['dodge', 32, 22, 128, 'Dodge'], ['interact', 26, 190, 40, 'Use'], ['sense', 26, 30, 204, 'Sight'], ['heavy', 32, 96, 184, 'Heavy'], ['lock', 24, 250, 52, 'Fix'], ['hand', 32, 178, 108, 'Hand'], ['ask1', 24, 172, 190, 'Pray'], ['judge', 34, 250, 190, 'Wrath'], ['arm', 22, 250, 118, 'Arm']] as const) mk(this.play, round(r, x, y, 14), t).dataset.act = a;
    const corner = 'position:absolute;top:calc(20px + env(safe-area-inset-top));right:calc(20px + env(safe-area-inset-right));padding:12px 18px;border:1px solid #e9dcc566;background:#1a0f1099;font-size:16px'; mk(this.play, corner, 'Pause').dataset.act = 'pause';
    const on = (n: 'pointerdown' | 'pointermove' | 'pointerup' | 'pointercancel', f: (e: PointerEvent) => void) => this.root.addEventListener(n, e => { if (e.pointerType === 'mouse') return; e.preventDefault(); f(e); });
    on('pointerdown', e => {
      try { this.root.setPointerCapture(e.pointerId); } catch { /* already gone */ } const b = (e.target as HTMLElement).closest<HTMLElement>('[data-act]'), a = b?.dataset.act;
      if (a === 'pause') return pause(); if (this.state === 'scene') { this.thumb = e.pointerId; return skip(); }
      if (a && b) { this.held.set(e.pointerId, [`Touch:${a}`, b]); b.style.background = '#ff8a3c88'; this.press(`Touch:${a}`).press(); this.look.set(e.pointerId, [e.clientX, e.clientY]); return; }
      if (e.clientX < innerWidth * 0.45 && this.move < 0) { this.move = e.pointerId; this.ox = e.clientX; this.oy = e.clientY; this.ring.style.display = 'block'; this.ring.style.left = `${this.ox}px`; this.ring.style.top = `${this.oy}px`; } else this.look.set(e.pointerId, [e.clientX, e.clientY]);
    });
    on('pointermove', e => {
      if (e.pointerId === this.move) {
        let x = e.clientX - this.ox, y = e.clientY - this.oy; const d = Math.hypot(x, y);
        // The base follows a thumb that has strayed past the rim, so turning back answers at once.
        if (d > R) { this.ox += x * (1 - R / d); this.oy += y * (1 - R / d); x *= R / d; y *= R / d; this.ring.style.left = `${this.ox}px`; this.ring.style.top = `${this.oy}px`; }
        [this.stick.x, this.stick.y] = stick(x / R, y / R, 0.14); this.nub.style.transform = `translate(${x}px,${y}px)`; return;
      }
      const l = this.look.get(e.pointerId); if (l) { look(e.clientX - l[0], e.clientY - l[1]); l[0] = e.clientX; l[1] = e.clientY; }
    });
    const up = (e: PointerEvent) => { if (e.pointerId === this.thumb) this.thumb = -1; if (e.pointerId === this.move) this.centre(); this.look.delete(e.pointerId); const h = this.held.get(e.pointerId); if (h) { this.held.delete(e.pointerId); this.press(h[0]).release(); h[1].style.background = '#1a0f1066'; } }; on('pointerup', up); on('pointercancel', up);
    // Directly above the canvas, so the interface that comes later in the page stays on top and tappable.
    el.after(this.root);
  }
  private centre() { this.move = -1; this.stick.x = this.stick.y = 0; this.ring.style.display = 'none'; this.nub.style.transform = ''; }
  show(on: boolean) { this.root.style.display = on ? '' : 'none'; if (!on) this.release(); }
  mode(m: 'play' | 'scene') { if (m === this.state) return; this.state = m; this.play.style.display = m === 'play' ? '' : 'none'; this.release(); }
  release() { this.centre(); this.thumb = -1; this.look.clear(); for (const [c, b] of this.held.values()) { this.press(c).release(); b.style.background = '#1a0f1066'; } this.held.clear(); }
}
