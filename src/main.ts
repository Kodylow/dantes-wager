import { launch } from './launch.ts';
import { readField } from './ui/field.ts';
import './ui/style.css';
import './ui/pages.css';
import { attemptFor, startPoint } from './sim/trials.ts';
import { Worm } from './sim/guardians/worm.ts';
import { advice, available, instruction, Records, rematches, seconds, titles, TrialRun, type Contest } from './ui/trials.ts';
import { Charon } from './sim/guardians/charon.ts';
import { Game } from './game.ts';
import { Gauge, type Place, type Verdict, WAYS, written } from './gauge.ts';
import { LEVELS, ORDER } from './levels/index.ts';
import { OPTION_RANGE } from './ui/input.ts';
import { Lessons } from './teach/lessons.ts';
import { Coach } from './teach/coach.ts';
import { Menus, type Group, type Host, type Row } from './ui/menus.ts';
import { roll } from './ui/rivals.ts';
import { Moment } from './notes/moment.ts';
import { newId, Post, type Note, type Pictures, type Shelf, type Store } from './notes/post.ts';
import { attic } from './notes/attic.ts';
import { NotePad } from './ui/note.ts';
import { codeName } from './ui/input.ts';
import { circle } from './levels/order.ts';
import { parseSave, readKnown, readSave, writeKnown, type Save } from './save.ts';
import { Journeys, type Reach, type Shelf as Drawer } from './journeys/journeys.ts';
import type { Listening, Channel } from './audio/listening.ts';
import { loadPrefs, parsePrefs, savePrefs, type Prefs } from './ui/prefs.ts';

const { query: q, preview } = launch;
const opening = document.getElementById('opening');
const test = q.has('test'), ui = document.getElementById('ui')!, view = document.getElementById('view') as HTMLCanvasElement;
const prefs = loadPrefs(), set = (p: Partial<Prefs>) => { Object.assign(prefs, p); savePrefs(prefs); show(); };
const g = new Game(view, ui, q.has('gl')), hud = g.hud; hud.cover(true); hud.eye = g.rail.cam; hud.label = a => g.ctl.label(a); hud.cards = !test;
let yardSlots: Prefs['slots'] | undefined;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, still = () => g.rail.opts?.reducedMotion ?? calm;

/** Put the saved choices into effect. Safe at any time, and needed again after a level loads, because the image is rebuilt with it. */
function show() {
  ui.dataset.text = prefs.text; ui.classList.toggle('plate', prefs.plate); hud.airKeys = !!prefs.airKeys; hud.cues.warnings = prefs.warnings; hud.always = prefs.hud === 'always'; hud.chart.mode = prefs.map; hud.chart.turns = prefs.turns; hud.coach.on = prefs.hints; hud.lessons.on = prefs.hints || g.id === 'yard'; if (g.sim) g.sim.calling.wear(g.id === 'yard' ? yardSlots ?? prefs.slots : prefs.slots); hud.guide.on = prefs.glosses; hud.still = still(); g.audio.setVolume?.(prefs.volume); g.audio.balance(prefs.mix ?? {}); g.help = { hurt: prefs.hurt, aim: prefs.aim, pace: prefs.pace };
  // The image keeps its heartbeat still when the system asks for it; carry the in-game switch across too.
  const feel = g.post?.feel as unknown as { still?: boolean } | undefined; if (feel && 'still' in feel) feel.still = still(); if (g.post) g.post.sweep = !still();
}
hud.coach = new Coach(test ? [] : prefs.known, () => { if (!test) { prefs.known = [...hud.coach.known]; savePrefs(prefs); } });
const learned = () => { if (!test) { prefs.known = [...hud.coach.known]; savePrefs(prefs); } };
/** The yard teaches everything again, whatever he knows. What he does there is known everywhere. */
const teach = () => { const yard = g.id === 'yard', all = hud.coach.known; const l: Lessons = new Lessons(yard ? new Set() : all, () => { if (yard) for (const k of l.known) all.add(k); learned(); }); hud.lessons = l; };
let reaching = !test && !q.has('level'); const load = g.load.bind(g);
g.load = async (id, seed, kept, way) => { await load(id, seed, kept, way); teach(); if (reaching) { const n = ORDER.indexOf(circle(id)); if (n > prefs.reached) { prefs.reached = n; savePrefs(prefs); } } show(); };

/** All the journeys. A tool has a drawer of its own, so that it can never touch a player's. */
const drawer = (): Drawer => { try { if (!test) { localStorage.getItem(''); return localStorage; } } catch { /* blocked: they last as long as the page */ } const m = new Map<string, string>(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v); }, removeItem: k => { m.delete(k); } }; };
const J = new Journeys(drawer()), reach = (): Reach => ({ reached: prefs.reached, finished: prefs.finished, slots: [...g.sim?.calling.slots ?? prefs.slots] });
let played = 0;
/** Writes on the card of this journey where it stands. With a picture only when play has just stopped, because taking one holds up a frame. */
function mark(picture = false) {
  const s = parseSave(g.checkpoints.queued) ?? readSave(); if (!g.saves || !g.sim || !s || g.opening) return; let pic = J.now.pic;
  if (picture && g.id === s.level && !g.sim.cutscene) {
    const v = g.r.domElement, c = document.createElement('canvas'), w = 480, h = 270;
    c.width = w; c.height = h;
    try {
      const ctx = c.getContext('2d');
      if (ctx && v.width && v.height) {
        const k = Math.max(w / v.width, h / v.height);
        g.frame(0); ctx.drawImage(v, (w - v.width * k) / 2, (h - v.height * k) / 2, v.width * k, v.height * k);
        pic = c.toDataURL('image/jpeg', 0.72);
      }
    } catch { /* An unavailable thumbnail must never prevent pausing or saving. */ }
  }
  J.tell({ at: Date.now(), level: circle(s.level), place: g.id === s.level ? g.sim.objective ?? '' : J.now.place, lines: g.book.written, secs: J.now.secs + played, pic }); played = 0;
}
/** After another journey has been laid under the browser's keys: everything that was read from them is read again, and it goes on where it stood. */
function taken(r: Reach | null) {
  if (!r) return false;
  // Validate the incoming slots in memory. A failed preferences write must
  // never equip the previous journey's loadout in this one.
  const { reached, finished, slots } = parsePrefs(JSON.stringify(r));
  Object.assign(prefs, { reached, finished, slots }); savePrefs(prefs);
  g.turn(); const s = readSave(); descend(s?.level ?? 'wood', s); return true;
}
/** Everything of the one being played is written down before it is put away. */
const putAway = () => { g.save(); g.shelve(); mark(); return !g.checkpoints.pending; };
function toFile(name: string, text: string) { const a = document.createElement('a'), url = a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60000); }
/** A backup is also the way out when a browser refuses to store progress.
 * Never consume a pending checkpoint or export practice as the story. */
function saveJourney(id: string): boolean {
  const active = id === J.now.id && g.saves && !!g.sim;
  if (active && !putAway() && !g.checkpoints.queued) return false;
  const checkpoint = g.checkpoints.queued;
  const t = J.pack(id, reach(), active ? {
    ...(checkpoint && { 'inferno.save': checkpoint }),
    'inferno.book': g.book.text(),
    'inferno.known': JSON.stringify(g.sim.known.keep()),
    'inferno.choices': JSON.stringify(g.sim.choices),
    'inferno.rivals': JSON.stringify(g.sim.rivals.list),
  } : undefined);
  if (!t) return false;
  const card = J.list.find(c => c.id === id);
  toFile(`dantes-wager-${card?.level || 'wood'}-${new Date().toISOString().slice(0, 10)}.json`, t);
  return true;
}
function fromFile(done: (words: string) => void) {
  document.querySelector('input.from')?.remove(); const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.className = 'from'; i.hidden = true; document.body.append(i); /* on the page, or the browser may forget it while the player is choosing */ i.addEventListener('change', async () => { i.remove(); const f = i.files?.[0]; if (!f) return;
    if (f.size >= 8e6) { done('That file is too large. Choose a Journey backup under 8 MB.'); return; }
    let words: string;
    try { words = await f.text(); }
    catch { done('The browser could not read that file. Choose the backup again.'); return; }
    const result = J.restore(words);
    if ('card' in result) { done(`${LEVELS[result.card.level]?.title ?? 'The journey'} is here, beside the others.`); return; }
    done({
      full: 'All nine places are taken. Save a journey to a file before erasing it.',
      storage: 'The browser could not store this backup. Keep the file, free some space and try again.',
      version: 'This backup uses a different format. Try opening it in the version that made it.',
      invalid: 'Could not read a journey in this file. Choose a different backup.',
    }[result.error]); }); i.click();
}

const percent = (v: number) => `${Math.round(v * 100)}%`, times = (v: number) => `${v.toFixed(1)}×`;
/** Only systems that offer a setting get a line for it. */
function settings(): Group[] {
  const o = g.ctl.options, c = g.ctl.setOptions?.bind(g.ctl), rail = g.rail.opts, cam = g.rail.setOptions?.bind(g.rail), post = g.post, on = (...r: (Row | false | undefined)[]) => r.filter(x => !!x) as Row[];
  const mix = (patch: Listening) => set({ mix: { ...prefs.mix, ...patch } });
  const channel = (label: string, key: Channel): Row => ({ kind: 'range', label, min: 0, max: 1, step: 0.05,
    get: () => prefs.mix?.[key] ?? 1, set: v => mix({ [key]: v }), show: percent });
  const speed = (label: string, k: 'mouseSensitivity' | 'padSensitivity' | 'touchSensitivity'): Row => ({ kind: 'range', label, min: OPTION_RANGE[k][0], max: 3, step: 0.1, get: () => o[k], set: v => c({ [k]: v }), show: times });
  return [
    { name: 'Sound', rows: on(typeof g.audio.setVolume === 'function' && { kind: 'range', label: 'Volume', min: 0, max: 1, step: 0.05, get: () => prefs.volume, set: v => set({ volume: v }), show: percent },
      channel('Voices', 'voice'), channel('Music', 'music'), channel('Effects', 'effects'), channel('Ambience', 'amb'),
      { kind: 'toggle', label: 'Dialogue focus', note: 'Lower the world and score further while someone speaks.', get: () => !!prefs.mix?.focus, set: v => mix({ focus: v }) },
      { kind: 'toggle', label: 'Night listening', note: 'Soften sudden loud sounds while keeping quiet details audible.', get: () => !!prefs.mix?.night, set: v => mix({ night: v }) }) },
    { name: 'Looking', rows: on(...(c ? [speed('Mouse speed', 'mouseSensitivity'), speed('Stick speed', 'padSensitivity'), g.ctl.device === 'touch' && speed('Touch speed', 'touchSensitivity'),
      { kind: 'toggle', label: 'Invert up and down', get: () => o.invertY, set: v => c({ invertY: v }) } as Row, { kind: 'toggle', label: 'Invert left and right', get: () => o.invertX, set: v => c({ invertX: v }) } as Row,
      { kind: 'toggle', label: 'Tap to sprint', note: 'Tap once and keep running until you stop.', get: () => o.toggleSprint, set: v => c({ toggleSprint: v }) } as Row] : [])) },
    { name: 'Help', rows: on(
      { kind: 'pick', label: 'Small map', options: [['way', 'With the way'], ['map', 'Without it'], ['off', 'Off']], get: () => prefs.map, set: v => set({ map: v as Prefs['map'] }) },
      { kind: 'toggle', label: 'Small map turns with you', get: () => prefs.turns, set: v => set({ turns: v }) },
      { kind: 'pick', label: 'Incoming blows', note: 'Show the timing ring and the key for the nearest threat.', options: [['auto', 'Learn'], ['always', 'Always'], ['quiet', 'Symbols only']], get: () => prefs.warnings ?? 'auto', set: v => set({ warnings: v === 'always' || v === 'quiet' ? v : undefined }) },
      { kind: 'toggle', label: 'Air controls', note: 'Show the keys for a second leap or dash while you can still use them.', get: () => !!prefs.airKeys, set: v => set({ airKeys: v }) },
      { kind: 'toggle', label: 'Hints', note: 'How to do a thing, at the moment it can be done, and how to get on when you are held up.', get: () => prefs.hints, set: v => set({ hints: v }) },
      { kind: 'pick', label: 'How hard blows land', options: [['0.5', 'Gently'], ['1', 'As made'], ['1.4', 'Harder']], get: () => String(prefs.hurt), set: v => set({ hurt: +v }) },
      { kind: 'pick', label: 'Speed of a fight', options: [['0.7', 'Slow'], ['0.85', 'A little slower'], ['1', 'Full']], get: () => String(prefs.pace), set: v => set({ pace: +v }) },
      { kind: 'pick', label: 'Help with aiming a throw', options: [['0', 'Off'], ['1', 'Some'], ['1.8', 'More']], get: () => String(prefs.aim), set: v => set({ aim: +v }) }) },
    { name: 'Words', rows: on(
      { kind: 'pick', label: 'Subtitle size', options: [['s', 'Small'], ['m', 'Medium'], ['l', 'Large'], ['xl', 'Largest']], get: () => prefs.text, set: v => set({ text: v as Prefs['text'] }) },
      { kind: 'toggle', label: 'Dark plate behind subtitles', get: () => prefs.plate, set: v => set({ plate: v }) },
      { kind: 'toggle', label: 'What a scene was about', note: 'A line after each scene. It never comes in a fight.', get: () => prefs.glosses, set: v => set({ glosses: v }) },
      { kind: 'pick', label: 'Health, ire and objective', options: [['fade', 'When needed'], ['always', 'Always']], get: () => prefs.hud, set: v => set({ hud: v as Prefs['hud'] }) }) },
    { name: 'Picture', rows: on(
      typeof post?.setQuality === 'function' && { kind: 'pick', label: 'Quality', options: [['low', 'Low'], ['medium', 'Medium'], ['high', 'High']], get: () => g.post.quality, set: v => { g.post.setQuality(v as 'low'); g.resize(); show(); } },
      !!cam && !!rail && { kind: 'toggle', label: 'Reduced motion', note: 'No shake, sway or flicker.', get: still, set: v => { cam({ reducedMotion: v }); show(); } },
      !!cam && !!rail && { kind: 'range', label: 'Field of view', min: 50, max: 85, step: 1, get: () => g.rail.opts.fov, set: v => cam({ fov: v }), show: v => `${v}°` },
      !!cam && !!rail && { kind: 'range', label: 'Camera shake', min: 0, max: 1, step: 0.1, get: () => g.rail.opts.shake, set: v => cam({ shake: v }), show: percent },
      !!cam && !!rail && { kind: 'toggle', label: 'Camera follows you', get: () => g.rail.opts.autoAlign, set: v => cam({ autoAlign: v }) }) },
  ];
}
/** Notes made while playing. The preview page's own host keeps them; anywhere else the player saves them to a file. Not where a tool is at work, unless it asks with `?notes`. */
const noting = !test || q.has('notes'), taker = noting ? new Moment(g) : null;
/** B, or the next one along if the player has given B a use of its own. */
const noteKey = () => ['KeyB', 'KeyN', 'KeyH', 'KeyY'].find(c => !Object.values(g.ctl.bindings).some(l => l.includes(c))) ?? '';
const records = new Records();
const seal = document.createElement('div');
seal.className = 'keel-seal';
seal.setAttribute('role', 'status');
seal.hidden = true;
ui.append(seal);
let wager: TrialRun | null = null;
function startWager(contest: Contest) {
  if (g.saves && !putAway()) return;
  reaching = g.saves = false;
  g.audio.start();
  wager = new TrialRun(contest);
  playLeg(wager);
  grab();
}
function playLeg(run: TrialRun) {
  const id = run.id, point = startPoint(id);
  g.paused = true;
  behind(run.prefix + titles[id], async () => {
    await g.load(point.level, 1, point);
    const boss = g.sim.guardians.all[0];
    if (!(boss instanceof Charon || boss instanceof Worm) || !g.resumed) throw new Error('Trial unavailable');
    if (boss instanceof Charon) boss.shortEnding = true;
    const attempt = attemptFor(id);
    const key = (a: Parameters<typeof g.ctl.label>[0]) => g.ctl.label(a);
    const draw = () => {
      const text = run.prefix + attempt.marks + '   ' + instruction(boss, id, key);
      if (seal.textContent !== text) seal.textContent = text;
    };
    draw(); seal.hidden = false;
    g.onStep = s => {
      attempt.observe(s);
      if (!attempt.result) { draw(); return; }
      g.onStep = undefined;
      seal.hidden = true;
      let outcome: string;
      if (attempt.result === 'won') {
        const prior = records.get(run.contest);
        records.bank(id, attempt.ticks);
        const total = run.complete(attempt.ticks);
        if (total === null) { queueMicrotask(() => playLeg(run)); return; }
        if (run.contest === 'crossing') records.bank(run.contest, total);
        const diff = prior ? total - prior : 0;
        outcome = 'Wager won · ' + seconds(total) + (diff < 0 ? ' · Faster by ' + seconds(-diff)
          : diff > 0 ? ' · ' + seconds(diff) + ' behind your best' : '');
      } else outcome = attempt.result === 'short' ? 'Turn both fists before sheathing your sword.'
        : run.prefix + 'Wounded. ' + advice(id, 'turns' in attempt ? attempt.turns : 0);
      queueMicrotask(() => {
        if (document.pointerLockElement) document.exitPointerLock();
        menus.verdict(outcome);
      });
    };
    play(false);
  });
}
function leaveWager() {
  wager = null;
  g.onStep = undefined;
  seal.hidden = true;
  g.onTrialEnd?.();
}
function replay(id: string) {
  if (!ORDER.includes(id) || (g.saves && !putAway())) return;
  g.replay = id;
  descend(id, null, false);
}
const host: Host = {
  replay: !preview && !test ? replay : undefined,
  dialogue: () => hud.transcript.recent,
  field: () => readField(g.sim, hud.way, hud.notes, hud.label, prefs.map === 'way'),
  guide: () => { play(); hud.chart.show(12); },
  practice: { active: () => !test && !g.saves && !!g.sim && (!!g.replay || rematches.some(([id]) => id === g.id)),
    restart: () => g.replay ? replay(g.replay) : begin(g.id), leave: () => g.onTrialEnd?.(), list: () => available(preview ? ORDER.length : prefs.reached, preview || prefs.finished) },
  wager: { unlocked: () => !test && (preview || prefs.reached >= ORDER.indexOf('limbo')), active: () => !!wager,
    current: () => wager?.contest ?? 'keel', leg: () => wager?.id ?? 'keel',
    best: (id = 'keel') => records.get(id) ? '◆ ◆   Best · ' + seconds(records.get(id)) : '', start: startWager, leave: leaveWager },
  cantos: () => [...ORDER, ...(preview ? ['slaughter', 'lake', 'arena-nimrod', 'arena-asterion', 'arena-minos', 'arena-charon', 'arena-worm', 'arena-cacus', 'yard', 'arena', 'proving', 'elements', 'gym'] : [])].map(id => ({ id, tier: ORDER.indexOf(id), title: id === 'gym' ? 'Training ground' : LEVELS[id].title, canto: LEVELS[id].canto, open: preview || ORDER.indexOf(id) <= Math.max(0, prefs.reached) })), here: () => g.circle, objective: () => g.sim.objective, started: () => !g.sim.done && (g.sim.tick > 0 || g.resumed || prefs.reached > 0 && (!prefs.finished || g.id !== ORDER[0])), finished: () => prefs.finished, still, settings, rivals: () => g.sim?.rivals.list.length ? roll(g.sim.rivals.list, id => LEVELS[id]?.title ?? id) : null,
  binder: typeof g.ctl.listen === 'function' ? { codes: a => g.ctl.bindings[a], listen: () => g.ctl.listen(), bind: (a, c, r) => g.ctl.bind(a, c, r), unbind: (a, c) => g.ctl.unbind(a, c), reset: () => g.ctl.reset() } : null,
  shelf: { book: g.book, title: id => LEVELS[id]?.title ?? id, canto: id => LEVELS[id]?.canto ?? '', open: id => preview || ORDER.indexOf(id) <= Math.max(0, prefs.reached), rest: () => !g.sim.inCombat || g.sim.done, worn: () => { g.dress(); g.shelve(); }, tried: g.tried, learned: c => { g.book.learn(c); g.shelve(); } },
  note: !noting ? null : { get key() { return codeName(noteKey()); }, open: () => { pad?.open(); }, get waiting() { return post?.waiting.length ?? 0; }, get unfiled() { return post?.unfiled ?? 0; }, save: () => { void saveNotes(); }, watch: f => { if (post) post.onChange = f; } },
  retryOnly: () => g.retryOnly,
  journeys: { list: () => J.list, now: () => J.now.id, full: () => J.full, go: id => { return putAway() && taken(J.go(id, reach())); }, fresh: () => { return putAway() && taken(J.fresh(reach())); }, rename: (id, name) => J.rename(id, name), protect: id => J.protect(id),
    duplicate: id => id === J.now.id && !putAway() ? null : J.duplicate(id, reach()),
    undo: () => J.undo(), erased: () => J.erased, progress: id => J.progress(id, reach()), erase: id => J.erase(id), save: saveJourney, open: fromFile, told: l => ({ title: LEVELS[l]?.title ?? l, canto: LEVELS[l]?.canto ?? '' }) },
  resume: () => play(), giveUp: () => { g.sim.giveUp(); play(); }, gauge: () => measure(), home: () => behind('Returning', async () => { g.saves = beforeGauge; if (beforeGauge) g.turn(); await upon(whence); menus.title(); }),
  map: (lift, w, h) => { hud.coach.mapped(); return hud.way && !g.sim.done ? hud.chart.great(g.sim, hud.way, lift, w, h) : null; }, mapKey: () => { const c = g.ctl.bindings.map.find(c => !c.startsWith('Pad')); return c ? codeName(c) : ''; },
  story: () => { const s = readSave(); return s && s.level !== g.id ? circle(s.level) : null; }, follow: () => { const s = readSave(); if (s) begin(s.level, s); },
  begin: id => begin(id), yard: (drill = '') => { g.yardDrill = drill; begin('yard'); },
  front: { live: on => { g.viewed = on; }, woke: () => g.audio.start(), hush: on => { hushed = on; } },
  quiver: { slots: () => g.sim.calling.slots, has: id => g.sim.calling.has(id), put: (i, id) => { g.sim.calling.put(i, id); if (g.id === 'yard') yardSlots = [...g.sim.calling.slots]; else set({ slots: [...g.sim.calling.slots] }); }, title: id => LEVELS[id]?.title ?? id, label: a => g.ctl.label(a) },
};
/** The page is painted black before the work of building a level holds up the browser. */
function begin(id: string, from: Save | null = null) {
  const kept = from?.kept || from?.way;
  // A guardian entered from a saved journey is story. A named arena
  // launched directly is practice, even if the story visits it later.
  const story = !test && (!!from || ORDER.includes(id));
  if (g.saves && !story && !putAway()) return;
  if (id === 'yard' && g.id !== 'yard') yardSlots = undefined;
  if (!g.saves && story) g.turn();
  reaching = g.saves = story; const anew = g.saves && id === ORDER[0] && !kept, met = anew && readKnown().met.length > 0; if (anew) writeKnown(null); // a new story: nobody has been met
  if (id !== 'yard' && !kept && !met && g.id === id && g.sim?.tick === 0 && !g.resumed && !g.opening) { play(); return; } // it lies open already, untouched
  descend(id, from, story);
}
function descend(id: string, from: Save | null, story = !test) {
  reaching = g.saves = story; g.audio.start();
  behind('Descending', async () => { await g.load(id, 1, from?.kept, from?.way); play(false); });
  grab();
}
/** Loads a canto where the story left it, if this is the one it stands in. */
const upon = (id: string) => { const s = readSave(); return g.load(id, 1, s?.level === id ? s.kept : null, s?.level === id ? s.way : null); };
/** The speed test, and the way back from it to the canto he was in. */
let gauge: Gauge | null = null, whence = 'wood', beforeGauge = false;
function behind(words: string, work: () => Promise<void>) {
  g.opening = true;
  menus.close(); hud.halted = true; hud.cover(true, words);
  setTimeout(() => { void work().then(() => hud.cover(false), loadFailed); }, 60);
}
/** Stop on a failed transition. The last good checkpoint must survive a reload. */
function loadFailed(error: unknown) {
  console.error('Could not open the game', error);
  g.opening = true; // keep visibility and pagehide handlers from saving a partial world
  g.paused = hud.halted = true;
  if (document.pointerLockElement) document.exitPointerLock();
  menus.close();
  const message = 'The scene could not open. Check your connection and enable graphics acceleration in your browser.';
  if (!opening) { hud.cover(true, message); return; }
  ui.inert = true;
  opening.hidden = false;
  opening.classList.add('failed');
  document.getElementById('opening-error')!.textContent = message;
  const retry = document.getElementById('retry-opening')!;
  retry.focus();
  // Never call saveJourney here. It would save from a partially built world.
  const backup = J.rescue({ reached: prefs.reached, finished: prefs.finished, slots: prefs.slots }, g.checkpoints.queued);
  if (backup && !document.getElementById('rescue-journey')) {
    const link = document.createElement('a');
    link.id = 'rescue-journey'; link.download = `dantes-wager-recovery-${new Date().toISOString().slice(0, 10)}.json`;
    link.href = URL.createObjectURL(new Blob([backup], { type: 'application/json' }));
    link.textContent = 'Save journey to a file';
    retry.parentElement!.append(link);
  }
}
if (!test) g.onLoadError = loadFailed;
function measure() {
  if (g.saves && !putAway()) return;
  whence = g.sim.level.id; beforeGauge = g.saves; g.saves = false; g.audio.start();
  const on = (place: Place, then: (v: Verdict) => void) => behind('Testing the speed', async () => { await g.load(place); hud.halted = false; g.paused = false; gauge = new Gauge(g, v => { gauge = null; then(v); }, place); });
  on('slaughter', a => on('wood', b => { const v = { ...a, tallies: [...a.tallies, ...b.tallies] };
    menus.speed(v.machine, v.tallies.map(t => [WAYS[t.way], t.fps.toFixed(0), `${t.middle.toFixed(1)} ms a frame, ours ${t.own.toFixed(1)}${t.card ? `, done after ${t.card.toFixed(1)}` : ''}`] as [string, string, string]).concat([['How smoothly he moves', `${(100 - v.flow.still * 100).toFixed(0)}%`, `${v.flow.leaps.toFixed(0)} leaps a minute, ${(v.flow.late * 100).toFixed(1)}% of frames late`]]), written(v)); }));
}
let hushed = false; hud.nav.onHand = did => g.audio.menu(did); const menus = new Menus(ui, host, hud.nav); hud.onProgress = u => menus.home?.progress(u); menus.onCover = open => { if (open) { const live = !g.paused; g.save(); mark(live); gauge?.stop(); gauge = null; g.paused = true; hud.halted = true; } };

const { post, pad } = taker ? notes(taker) : { post: null, pad: null };
function notes(taker: Moment) {
  const claude = !launch.studio ? undefined : (window as unknown as { claude?: { use(name: string): Promise<unknown> } }).claude, use = async <T>(name: string) => { try { return (await claude?.use(name) ?? null) as T | null; } catch { return null; } }, build = import.meta.env.VITE_BUILD ?? 'dev';
  const post = new Post(use<Store>('db'), use<Shelf>('assets'), attic()); let back: (() => void) | null = null, moment: unknown, pictures: Promise<Pictures> = Promise.resolve({});
  const pad = new NotePad(ui, hud.nav, {
    open: () => {
      if (gauge || g.opening || !g.sim) { pad.tell(gauge ? 'Notes can be made when the speed test is over.' : 'The level is still opening. Press again in a moment.'); return false; } const was = { paused: g.paused, halted: hud.halted }; g.paused = hud.halted = true; // stopped first, or letting go of the mouse would open the pause page
      moment = taker.taken(menus.page); pictures = taker.pictures().catch(() => ({})); if (document.pointerLockElement) document.exitPointerLock(); g.ctl.release();
      back = () => { if (was.paused) hud.halted = was.halted; else play(); }; return true;
    },
    close: () => { back?.(); back = null; },
    send: (tag, words) => { const at = new Date(), n: Note = { id: newId(at), at: at.toISOString(), tag, words, build, moment, pictures: {} }, had = post.sent; pad.tell('Noted.'); void pictures.then(p => post.add(n, p)).then(async () => {
      if (post.sent > had) pad.tell(post.sent === 1 ? 'Noted and sent.' : `Noted and sent. ${post.sent} so far.`); else pad.tell(await post.sends() ? `Noted, but not sent yet. ${post.waiting.length} kept here.` : post.kept ? `Noted. ${post.waiting.length} kept in this browser. Save them to a file from the pause page.` : `Noted, but this browser will lose it. Save it to a file from the pause page before you close.`, true);
    }); },
  });
  addEventListener('keydown', e => { if (e.code !== noteKey() || e.repeat || e.metaKey || e.ctrlKey || e.altKey || pad.up || hud.nav.idle || (e.target as HTMLElement | null)?.closest?.('input[type=text],textarea')) return; e.preventDefault(); pad.open(); }, true);
  // Says that the way is open, before anybody has written a thing.
  void use<Store>('db').then(async db => { await db?.doc(`visits/${newId()}`).set({ at: new Date().toISOString(), build, browser: navigator.userAgent }); }).catch(() => {});
  return { post, pad };
}
/** Hands the notes that wait to the browser as one file to save. */
async function saveNotes() {
  const f = await post?.file(); if (!f) return; const a = document.createElement('a'), url = a.href = URL.createObjectURL(f.blob); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60000);
  pad?.tell(`${f.ids.length === 1 ? 'One note' : `${f.ids.length} notes`} in ${f.name}, among your downloads.${f.left ? ` ${f.left} more for another file: choose it again.` : ''}`, true);
}
/** Take the mouse, unless a choice on the screen needs it. */
function grab() {
  if (hud.choosing || document.pointerLockElement) return; g.ctl.lock(); if (g.ctl.device !== 'keyboard' || test) return;
  // Browsers refuse the mouse for a moment after Escape has given it back.
  setTimeout(() => { if (!document.pointerLockElement && !g.paused && !hud.choosing && !g.sim.cutscene && g.ctl.device === 'keyboard') hud.tell('Click to look around with the mouse.', 5); }, 900);
}
/** The press that closed the menu must not also act in the game. `take: false` when the mouse has just been asked for: two requests at once cancel each other. */
function play(take = true) { g.enter(); menus.close(); g.ctl.release?.(); g.ctl.lookX = g.ctl.lookY = 0; g.ctl.skip = false; hud.halted = false; g.paused = false; g.audio.start(); if (take) grab(); }
function pause() { if (g.paused || menus.page || g.opening) return; if (document.pointerLockElement) document.exitPointerLock(); menus.pause(); }
if (!test) g.onTrialEnd = () => {
  g.replay = null;
  g.paused = true;
  if (document.pointerLockElement) document.exitPointerLock();
  behind('Returning', async () => {
    g.turn(); reaching = g.saves = true;
    await upon(readSave()?.level ?? 'wood'); menus.title();
  });
};
g.onEnd = () => { if (g.saves) g.checkpoints.submit({ level: 'wood', kept: null }); g.paused = true; hud.halted = true; if (g.saves) set({ finished: true }); if (document.pointerLockElement) document.exitPointerLock(); hud.cover(true); setTimeout(() => { menus.end(); hud.cover(false); }, still() ? 100 : 1400); };
if (!test) g.onWritten = (level, was, next) => { reaching = true; const n = ORDER.indexOf(next); if (n > prefs.reached) set({ reached: n }); if (document.pointerLockElement) document.exitPointerLock(); menus.written(level, was, next); };
/** The great map, from the middle of play. The key that opened it closes it. */
function map() { if (wager || (!g.replay && host.practice?.active()) || g.paused || menus.page || g.sim.cutscene || g.sim.player.state === 'dead') return; if (document.pointerLockElement) document.exitPointerLock(); menus.map(); }
addEventListener('keydown', e => { if (menus.page === 'map' && !e.repeat && !hud.nav.idle && !pad?.up && g.ctl.bindings.map.includes(e.code)) { e.preventDefault(); menus.back(); } }, true);
hud.chart.root.addEventListener('click', map); g.ctl.onMap = map; g.ctl.onPause = pause; hud.onBack = pause;

g.warms = !test || q.has('warm'); g.fits = !test || q.has('fits');
if (test) { if (opening) opening.hidden = true; hud.cover(false); await g.init(); await g.load(q.get('level') ?? 'wood'); Object.assign(window, { __g: g, __ui: { menus, hud, prefs, set, post, pad, taker } }); g.paused = false; }
else {
  if (import.meta.env.DEV && q.has('playtest')) (await import('./notes/session.ts')).session(g);
  if (q.has('open')) Object.assign(window, { __g: g }); // tools/journey.mjs plays the real page, menus and saves and all
  let held = false; // a refused request also reports a change, and must not pause
  document.addEventListener('pointerlockchange', () => { const was = held; held = !!document.pointerLockElement; if (held) { if (menus.page) document.exitPointerLock(); } else if (was && !hud.choosing) pause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { menus.home?.reel.suspend(); pause(); g.save(); g.shelve(); } }); addEventListener('gamepaddisconnected', () => { if (g.ctl.device === 'pad') pause(); });
  addEventListener('blur', () => {
    if (gauge || g.paused || !g.sim || g.opening || menus.page) return;
    g.ctl.release();
    pause();
  });
  view.addEventListener('click', () => { if (!g.paused) grab(); });
  // Sound may only start inside a real key press or click, which a gamepad button is not.
  for (const t of ['pointerdown', 'keydown'] as const) addEventListener(t, () => { if (!g.paused) g.audio.start(); }, true);
  // Escape when the mouse was never taken, and the pause key during a scene, when the game is not reading controls.
  addEventListener('keydown', e => { if (!menus.page && !hud.choosing && !e.repeat && (e.code === 'Escape' || g.sim?.cutscene && g.ctl.bindings.pause.includes(e.code))) pause(); });
  try {
    // The name is up before anything has been fetched, and its film plays while the level is built behind it.
    menus.splash(); if (opening) opening.hidden = true; const front = (now: number) => { if (level || !menus.home) return; menus.home?.update(Math.min(0.1, (now - was) / 1000)); g.audio.title(true); g.audio.theme((now - was) / 1000); was = now; requestAnimationFrame(front); }; let was = performance.now(), level = false; requestAnimationFrame(front);
    const gaps: number[] = []; for (let i = 0, was = 0; i < 24; i++) { const t = await new Promise<number>(requestAnimationFrame); if (was) gaps.push(t - was); was = t; } g.beat.tune(gaps); // before there is anything to draw
    await g.init(); let start = q.get('level') ?? ''; if (!start) { start = readSave()?.level ?? 'wood'; g.saves = true; addEventListener('pagehide', () => { g.save(); g.shelve(); mark(); }); }
    // Saves from before there was a list of cantos.
    if (reaching && prefs.reached < 0) prefs.reached = ORDER.indexOf(circle(start)); await upon(start in LEVELS ? start : 'wood'); level = true; hud.cover(false); menus.home?.arrived(); let last = performance.now(), start9 = false;
    const warning = document.createElement('div');
    warning.className = 'save-warning'; warning.setAttribute('role', 'alert');
    warning.hidden = true; document.body.append(warning);
    let lastBackdrop = -Infinity;
    g.r.setAnimationLoop(t => {
      if (g.checkpoints.pending) {
        g.checkpoints.retry();
        if (!g.checkpoints.pending && !g.retryOnly && !g.paused) hud.checkpoint(true);
      }
      if (warning.hidden === g.checkpoints.pending) {
        warning.hidden = !g.checkpoints.pending;
        warning.textContent = warning.hidden ? '' : 'Progress unsaved. Retrying… Back up from Pause → Journeys → Save to a file.';
      }
      if (document.hidden) { last = t; return; }
      const p9 = !!navigator.getGamepads?.().some(p => p?.buttons[9]?.pressed); if (p9 && !start9 && g.sim.cutscene) pause(); start9 = p9; if (gauge) gauge.frame(t - last); else {
        // Every picture stands equally long (pace.ts). A press is read as the picture that answers it is begun, never earlier.
        const film = !!g.sim?.cutscene, live = !g.paused && !g.stage?.loading; if (live && !g.beat.due(t, last, film)) return;
        const home = menus.home, dt = Math.max(0, (t - last) / 1000); home?.update(Math.min(0.1, dt)); g.audio.title(!!home); if (home) g.audio.theme(dt, hushed); if (g.saves && live && dt < 1) played += dt;
        if (live) { g.beat.shown(t - last, g.busy, film); if (g.pace.frame(g.busy > 0 ? g.busy : t - last)) g.resize(); } /* While the film hides it the game is not drawn. */ const backdrop = g.paused && !!menus.page;
        // DOM navigation polls independently. Only the live title orbit needs motion.
        const gap = home ? 1000 / 30 - 1 : 250;
        if (!home?.hides && !g.opening && (!backdrop || t - lastBackdrop >= gap)) {
          g.frame(backdrop ? Math.min(0.067, (t - lastBackdrop) / 1000) : dt);
          lastBackdrop = t;
          if (!backdrop) { g.clock(); taker?.frame(t - last); }
        } } last = t; });
  } catch (e) { loadFailed(e); }
}
