import type { Enemy, Sim } from '../sim/sim.ts';
import type { GuardianEvent } from '../sim/guardians/types.ts';
import { SCENES } from '../story/index.ts';
import { direct, scoresOf } from './score/director.ts';
import { beatOf, clipsOf } from './sfx/beasts.ts';
import { WEIGHTS } from './sfx/blows.ts';
import { ASTERION, asterion, Stalker, type Prey } from './sfx/asterion.ts';
import { circle } from './sfx/circles.ts';
import { HARPY } from './sfx/harpy.ts';
import { RIVALS } from './sfx/rivals.ts';
import { FALL, geryonFall } from './sfx/geryon-fall.ts';
import { CHARON, charon } from './sfx/charon.ts';
import { WORM, worm } from './sfx/worm.ts';
import { MINOS, minos } from './sfx/minos.ts';
import { NIMROD, nimrod } from './sfx/nimrod.ts';
import { CACUS, cacus } from './sfx/cacus.ts';
import { Fight } from './sfx/fight.ts';
import type { EnemyKind, SimEvent, V3 } from '../sim/types.ts';
import { T } from '../sim/tuning.ts';
import { Music } from './music.ts';
import { scoreOf } from './score/scores.ts';
import { Bank } from './sfx/bank.ts';
import { bedNames, Beds } from './sfx/beds.ts';
import type { Listening } from './listening.ts';
import { Mixer, type PlayOpt } from './sfx/mixer.ts';
import { surfaceOf } from './sfx/surface.ts';
import { Verdicts } from './sfx/verdicts.ts';
import { Speech } from './sfx/speech.ts';
import { Voices, wetOf } from './sfx/voices.ts';

interface Rack { ctx: AudioContext; mix: Mixer; fight: Fight; beds: Beds; voices: Voices; dante: Verdicts; speech: Speech; music: Music }
const COMMON = ['page_move', 'page_turn', 'page_take', 'warn_steel', 'warn_doom', 'warn_bow', 'warn_hound', 'shoot', 'hit', 'hit_heavy', 'swing_0', 'swing_1', 'swing_2', 'kill', 'hurt', 'land_soft', 'land_hard', 'leap', 'jump', 'grab', 'vault', 'mantle', 'dodge', 'guard', 'swipe', 'clang', 'cloth', 'cloak', 'alert', 'takedown', 'checkpoint', 'land_crush', 'warn', 'strike', 'gust', 'wrath', 'death', 'respawn', 'heart', 'swipe_big', 'splash_soft'];
const RARE = ['burn', 'jet_warn', 'jet', 'knock', 'crumble', 'collapse', 'verb_off', 'verb_on', 'sense', 'horn', 'drum', 'release', 'sink', 'roar', 'collide'];
const WINDUP: Partial<Record<EnemyKind, string>> = { umbra: 'warn_steel', brute: 'warn_doom', archer: 'warn_bow', hound: 'warn_hound' };
const SPLASH: Record<string, string> = { gate: 'splash_water', cocytus: 'splash_water', lake: 'splash_water', styx: 'splash_water', gluttony: 'splash_mud' };
/** Ten devils have twenty hooves. Least seconds between two of a kind, so a pack is a patter and not a wall. */
const CROWD: Record<string, number> = { g_hoof: 0.12, g_wing: 0.22, g_gnash: 0.35, g_jeer: 0.5 };
/** Parries in a row climb this scale, which has no third and so fits major and minor alike. */
const CLIMB = [1, 9 / 8, 4 / 3, 3 / 2, 16 / 9, 2];
/** Every line of every scene, by speaker and words. */
const LINES = new Map(Object.values(SCENES).flatMap(s => s.shots.flatMap(x => x.line ? [[x.line.who + '|' + x.line.text, { s, l: x.line }] as const] : [])));
/** The bells are cast in D; this retunes them to the level's score, by at most a tritone. */
const tune = (id: string) => { const d = ((scoreOf(id).tonic - 38) % 12 + 12) % 12; return 2 ** ((d > 6 ? d - 12 : d) / 12); };

/** Sound is synthesised with WebAudio, except the blows of a fight, which are built from recordings (see sfx/blows.ts and takes/). `start` must run inside a user gesture. Reads the sim; never changes it. */
export class Audio {
  private bank: Bank | null = null; private k: Rack | null = null; private id = 'gym'; private vol = 1; private key = 1; private queue: SimEvent[] = []; private look: { yaw: number; p?: V3 } | null = null;
  private tick = -1; private still = 0; private state = ''; private foes = new Map<string, { state: string; walk: number }>(); private streak = 0; private lastParry = -99; private cracked = -9; private heart = 0; private yaw = 0; private intensity = 0; private clothAt = 0; private shiver = 0; private rolling = new Map<string, boolean>();
  private beasts: GuardianEvent[] = []; private heardAt: GuardianEvent[] | null = null; private told = false; private cued = false; private film: { id: string; i: number; t: number } | null = null; private lastDanger = -99; private fought = 0; private warmed = ''; private crowd = new Map<string, number>(); private stalker = new Stalker();

  /** Safe to call again: resumes after the browser has suspended us. A context can be passed in for offline rendering. */
  start(ctx?: AudioContext) {
    if (this.k) { if (this.k.ctx.state === 'suspended') void this.k.ctx.resume(); return; }
    const own = !ctx; ctx ??= new AudioContext({ latencyHint: 'interactive' }); const bank = this.bank = own ? this.bank ?? new Bank() : new Bank(false), mix = new Mixer(ctx, bank), beds = new Beds(mix), voices = new Voices(mix), dante = new Verdicts(mix), speech = new Speech(mix), music = new Music(ctx, mix.bus.music); this.k = { ctx, mix, fight: new Fight(mix), beds, voices, dante, speech, music }; mix.balance(this.settings); mix.volume(this.vol); void bank.record(ctx); void dante.fetch(); this.enter();
    if (!own) return; const live = ctx; if (live.state === 'suspended') void live.resume(); document.addEventListener('visibilitychange', () => void (document.hidden ? live.suspend() : live.resume()));
  }
  level(id: string) { this.id = id; this.key = tune(id); this.queue = []; this.foes.clear(); this.rolling.clear(); this.state = ''; this.streak = 0; this.tick = -1; this.beasts = []; this.film = null; this.fought = 0; this.lastDanger = -99; this.warmed = ''; this.cued = false; this.stalker.reset(); this.bank ??= new Bank(); this.enter(); }
  private enter() { const k = this.k; if (k) { k.fight.reset(); k.voices.hush(); k.dante.hush(); k.speech.enter(Object.values(SCENES).filter(x => x.id.startsWith(this.id + '-') || x.id.startsWith(this.id + '.'))); k.speech.hush(); k.beds.set(this.id); k.music.scene(null); k.music.level(this.id); } this.bank?.warm([ 'parry', ...['step_rock', 'step_stone', `step_${surfaceOf(undefined, this.id)}`].filter((x, i, l) => l.indexOf(x) === i), ...COMMON, ...Object.keys(WEIGHTS), SPLASH[this.id] ?? '', ...bedNames(this.id), ...RARE]); }
  /** Events are answered in `update`, in the same frame, once the listener is known. */
  event(e: SimEvent) { if (this.k && this.queue.length < 64) this.queue.push(e); }
  /** Guardians speak through here: pass every entry of `sim.guardians.events` after each step. Until somebody does, `update` reads them itself and may miss some when a frame holds several steps. */
  guardian(e: GuardianEvent) { this.told = true; if (this.k && this.beasts.length < 64) this.beasts.push(e); }
  /** Where the camera looks (Rail.yaw), and optionally where the ear is. Without it, left and right follow the hero's heading. */
  listen(yaw: number, p?: V3) { this.look = { yaw, p }; }
  private settings: Listening = {};
  balance(settings: Listening) {
    this.settings = settings;
    this.k?.mix.balance(settings);
  }
  setVolume(v: number) { this.vol = v; this.k?.mix.volume(v); }
  /** A line of dialogue: breath and tone in the speaker's colour, and everything else steps back while it is read. */
  line(who: string, text: string) {
    const f = this.film, shots = f && SCENES[f.id]?.shots; if (f && shots) { const j = shots.findIndex((x, i) => i > f.i && x.line?.text === text), k = j < 0 ? shots.findIndex(x => x.line?.text === text) : j; if (k >= 0 && k !== f.i) { f.i = k; f.t = 0; this.k?.music.scene(SCENES[f.id], k); } }
    const m = this.k?.music, k = this.k; if (!k) return; const l = LINES.get(who + '|' + text); if (l) k.speech.begin(l.s);
    if (l && k.speech.say(l.l, wetOf(who))) k.voices.hush(); else { k.speech.hush(); k.voices.say(who, text, m?.tonic); }
  }
  /** Somebody is speaking to him as he walks. */ walking = false;
  /** Whoever was speaking stops. */
  quiet() { this.walking = false; this.k?.speech.hush(); this.k?.voices.hush(); }
  /** Dante's own voice, over a foe he is ending: a line of content/verdicts.json, or null to stop him. */
  verdict(id: string | null) { const d = this.k?.dante; if (id) d?.say(id); else d?.hush(); }
  /** Keep the film score on the shot that is showing. The clock here is the game's own; `line` puts it right after a skip. */
  private screen(s: Sim, music: Music, dt: number) {
    const id = s.cutscene, story = id ? SCENES[id] : null; if (!story) { if (this.film) { this.film = null; music.scene(null); } return; }
    const f = this.film ??= { id: '', i: 0, t: 0 }; if (f.id !== id) { f.id = id!; f.i = 0; f.t = 0; music.scene(story, 0); return; }
    f.t += dt; if (f.i < story.shots.length && f.t >= story.shots[f.i].dur) { f.t = 0; f.i++; if (f.i < story.shots.length || story.choice) music.scene(story, f.i); }
  }

  /** The title page is up: its own music plays, and nothing of the world is heard. */ private front = false; private fronted = 0;
  /** What the hand does in the menus. While the game is paused everything is turned down, and these make up for it. */ menu(did: 'move' | 'turn' | 'take') { const m = this.k?.mix; if (m) m.play(`page_${did}`, { bus: 'sfx', db: m.paused ? 12 : 0, wet: did === 'take' ? 1.2 : 0.4 }); }
  title(on: boolean) { if (on !== this.front) this.fronted = 0; this.front = on; }
  /** Once a frame while the title is up. The game may be drawn behind it or not. `hush`: something else is playing. */
  theme(dt: number, hush = false) {
    const k = this.k; if (!k) return; const { mix, music, dante, voices, speech } = k; this.fronted += dt; voices.hush(); speech.hush(); mix.paused = false; mix.air = 0; mix.quiet = hush ? 60 : 0; mix.talk = dante.speaking && 'verdict'; mix.update(dt);
    // It comes in low, and then the drums come and go like a tide.
    music.level('gate', true); music.update({ intensity: Math.min(this.fronted / 9, 1) * (0.72 + 0.2 * Math.sin(this.fronted / 11)), wrath: false, cutscene: false }, dt);
  }
  private men = false;
  update(s: Sim, dt: number) {
    if (this.front) return; const k = this.k; if (!k) return; const { mix, beds, voices, music, ctx } = k, P = s.player;
    this.still = s.tick === this.tick && !s.cutscene ? this.still + dt : 0; this.tick = s.tick; mix.paused = this.still > 0.2 && !s.done;
    if (!this.look) this.yaw += Math.atan2(Math.sin(P.yaw - this.yaw), Math.cos(P.yaw - this.yaw)) * (1 - Math.exp(-dt * 1.5)); else this.yaw = this.look.yaw;
    mix.yaw = this.yaw; mix.ear = this.look?.p ?? { x: P.p.x, y: P.p.y + 1.5, z: P.p.z }; mix.blocked = p => s.world.ray(mix.ear, { x: p.x, y: p.y + 1.2, z: p.z }) < 0.97;
    for (const e of this.queue) this.answer(e, s, k); this.queue.length = 0;
    if (!this.told && s.guardians.events !== this.heardAt) this.beasts.push(...s.guardians.events); this.heardAt = s.guardians.events; for (const e of this.beasts) this.beast(e, k); this.beasts.length = 0;
    // He is listened for between his cues as well, but not while the world is stopped.
    for (const g of s.guardians.all) if (g.spec.kind === 'asterion' && this.bank?.recorded && !s.cutscene && !mix.paused && P.hp > 0) for (const x of this.stalker.update(g as unknown as Prey, mix.ear, dt, Math.random)) mix.blow(x.ls, { p: x.p, ref: 11 });
    if (this.warmed !== this.id) { this.warmed = this.id; const kinds = (s.level.guardians ?? []).map(g => g.kind); this.bank?.warm(kinds.flatMap(k => k === 'nimrod' ? [...clipsOf(k), ...Object.keys(NIMROD), 'gust'] : k === 'charon' ? [...Object.keys(CHARON), 'gust'] : k === 'worm' ? [...Object.keys(WORM), 'gust'] : k === 'minos' ? [...Object.keys(MINOS), 'gust', 'n_breath'] : k === 'asterion' ? [...clipsOf(k), ...Object.keys(ASTERION), 'gust'] : k === 'geryon-fall' ? [...clipsOf(k), ...Object.keys(FALL), 'gust', 'cloak'] : k === 'cacus' ? [...clipsOf(k), ...Object.keys(CACUS), 'gust', 'm_creak', 'g_slide', 'splash_water', 'drip', 'leap'] : clipsOf(k))); music.warm(scoresOf(this.id, kinds), Object.values(SCENES).filter(x => x.id.startsWith(this.id + '-') || x.id.startsWith(this.id + '.')), scoreOf(this.id).tonic); }
    // What its cutscenes break and burn is heard on the beat, so it is drawn before they begin.
    if (!this.cued) { this.cued = true; const l = this.id; this.bank?.warm([...new Set(Object.values(SCENES).filter(x => x.id.startsWith(l + '-') || x.id.startsWith(l + '.')).flatMap(x => x.shots.flatMap(q => (q.film?.beats ?? []).flatMap(b => b.sound ? [b.sound].flat().map(n => n.name) : []))))]); }
    // One of those who come back is here: his voice is drawn while he is still walking in.
    if (!this.men && s.enemies.some(e => e.rival && e.rival.r.kind !== 'umbra')) { this.men = true; this.bank?.warm(Object.keys(RIVALS)); }
    if (!mix.paused && !s.cutscene) { this.body(s, mix, dt); this.others(s, mix, dt); if (this.bank?.recorded) k.fight.update(s); }
    this.screen(s, music, dt); const w = direct(s); mix.air = w.air; mix.quiet = w.quiet; if (!s.cutscene && !s.done) music.level(w.score, true);
    if (!s.cutscene && !this.walking) { voices.hush(); k.speech.hush(); } mix.talk = s.cutscene || this.walking ? ctx.currentTime < k.speech.until ? k.speech.great ? 'hush' : 'speech' : ctx.currentTime < voices.until && 'scene' : k.dante.speaking && (k.dante.low ? 'prayer' : 'verdict'); mix.update(dt); if (!mix.paused) beds.update(s, dt);
    const tier = P.streak.tier, near = s.enemies.filter(e => e.state !== 'idle' && e.state !== 'dormant' && e.state !== 'dead'), want = Math.min(1, (near.length ? 0.45 + near.length * 0.12 + (near.some(e => e.spawn.kind === 'brute') ? 0.15 : 0) : 0) + (s.strikes.length ? 0.35 : 0) + (s.chases.some(c => c.on) ? 0.75 : 0) + (s.sieges.some(x => x.on) ? 0.3 : 0) + (P.state === 'dive' ? 0.3 : 0) + (near.length && P.hp < 35 ? 0.15 : 0));
    // Among the many the music does not start at the top. It is let off the leash a step at a time, as he earns it, and holds there while the streak holds.
    const wade = near.some(e => e.common) ? Math.min(want, [0.56, 0.72, 0.9, 1][tier]) : want, must = P.streak.n ? [0, 0.6, 0.85, 1][tier] : 0;
    // The bell for the round, and the last chord of it.
    if (near.length && !this.fought && !mix.paused && s.time - this.lastDanger > 20 && w.floor < 0.4) { this.lastDanger = s.time; music.sting('danger'); } this.fought = near.length ? Math.max(this.fought, near.length) : this.fought; if (this.fought && !near.length) { if (P.hp > 0 && P.state !== 'dead' && !s.cutscene && w.floor < 0.4 && s.enemies.some(e => e.state === 'dead' && e.t < 1.5)) music.sting('won'); this.fought = 0; }
    const goal = Math.max(wade, must); this.intensity += (goal - this.intensity) * (1 - Math.exp(-dt * (goal > this.intensity ? 2.5 : 0.35))); music.update({ intensity: Math.max(w.floor, this.intensity), heat: tier, wrath: P.wrath > 0, cutscene: !!s.cutscene }, dt);
  }

  /** A sound a cutscene asks for by name (render/cine/beats.ts). */
  noise(n: { name: string; p?: V3; db?: number; rate?: number; after?: number; ref?: number }) { const k = this.k; if (k) k.mix.play(n.name, { p: n.p, db: n.db, rate: n.rate, ref: n.ref ?? 14, at: k.ctx.currentTime + (n.after ?? 0), wet: 0.9 }); }
  /** Something that stood about a fight has burst. */
  /** A dead weight meets stone. Only the hardest few in a moment are heard. */
  thud(k: V3 & { speed: number }) { const q = this.k; if (!q || k.speed < 4 || q.ctx.currentTime - this.thudded < 0.07) return; this.thudded = q.ctx.currentTime; q.mix.play('knock', { p: { x: k.x, y: k.y, z: k.z }, ref: 5, rate: 0.55 + Math.random() * 0.15, db: Math.min(2, k.speed * 0.5 - 7), wet: 0.8 }); }
  private thudded = 0; private scraped = 0;
  /** Steel on stone. */
  scrape(r: V3 & { k: number }) { const q = this.k; if (!q || q.ctx.currentTime - this.scraped < 0.09) return; this.scraped = q.ctx.currentTime; q.mix.play('parry', { p: { x: r.x, y: r.y, z: r.z }, ref: 4, rate: 1.35 + Math.random() * 0.3, db: -15 + 7 * r.k, wet: 0.7 }); }
  smash(b: V3 & { kind: string; speed: number }) { const m = this.k?.mix; if (!m) return; const stone = b.kind === 'slab' || b.kind === 'urn' || b.kind === 'pier', big = b.kind === 'pier' || b.kind === 'cart' || b.kind === 'rack' || b.kind === 'slab', p = { x: b.x, y: b.y, z: b.z }; m.play(stone ? 'crumble' : 'knock', { p, ref: 7, rate: (big ? 0.8 : 1.15) * (0.92 + Math.random() * 0.16), db: Math.min(3, b.speed * 0.3 - 2), wet: 1.2 }); m.play('collapse', { p, ref: 6, rate: big ? 1.5 : 2.1, db: big ? -5 : -10 }); if (b.kind === 'rack' || b.kind === 'cage') m.play('clang', { p, ref: 6, rate: 0.8 + Math.random() * 0.3, db: -4 }); }

  private answer(e: SimEvent, s: Sim, { mix, beds, music, fight }: Rack) {
    if (this.bank?.recorded && fight.event(e, s)) return;
    const P = s.player, r = 0.95 + Math.random() * 0.1, me = (n: string, o: PlayOpt = {}) => mix.play(n, { bus: 'foley', rate: r, ...o }), at = (n: string, o: PlayOpt = {}) => mix.play(n, { p: e.p, rate: r, ...o }), sp = Math.hypot(P.vel.x, P.vel.z);
    switch (e.t) {
      case 'step': { const run = Math.min(1, Math.max(0, (sp - 2) / 5.6)); me('step_' + this.under(s), { db: -7 + run * 8, rate: r * (1.04 - run * 0.06), pan: (this.clothAt++ % 2 ? 1 : -1) * 0.07 }); if (run > 0.6) me('cloth', { db: run * 3 }); break; }
      case 'jump': me('jump'); break;
      case 'soar': me('leap', { db: 1, rate: 1.12 }); break;
      case 'leap': me('leap'); break;
      case 'heavy': me('gust', { bus: 'sfx', db: -4, rate: 0.55 }); break;
      case 'dive': me('leap', { db: 4, rate: 0.8 }); mix.stun(0.5); break;
      case 'vault': me('vault'); break;
      case 'mantle': me('mantle'); break;
      case 'grab': me('grab', { db: P.state === 'climb' && P.t > 0.1 ? -4 : 2 }); break;
      case 'land': this.land(e.speed, s, mix); break;
      case 'ring': me('guard', { bus: 'sfx', db: 2, rate: 0.7, wet: 0.9 }); mix.play('cloak', { bus: 'foley' }); break;
      case 'hail': mix.play('cloak', { bus: 'foley', db: 5, rate: 1.4 }); me('gust', { db: 0, rate: 1.5 }); break;
      case 'hailed': me('knock', { db: 2, rate: 0.6 }); mix.play('land_crush', { bus: 'sfx', db: 2, rate: 0.8 }); break;
      case 'spread': mix.play('cloak', { bus: 'foley', db: 5, rate: 0.7 }); me('gust', { db: -4, rate: 1.1 }); break;
      case 'furl': mix.play('cloak', { bus: 'foley', db: 2, rate: 1.1 }); break;
      case 'skate': mix.play('cloak', { bus: 'foley', db: 0, rate: 1.3 }); break;
      case 'slide': mix.play('cloak', { bus: 'foley', db: 2, rate: 1.1 }); break;
      case 'ablaze': me('jet', { bus: 'sfx', db: -2, rate: 1.4 }); me('burn', { bus: 'sfx', db: 0, rate: 0.8 }); break;
      case 'spring': me('knock', { bus: 'sfx', db: -2, rate: 1.25 }); me('leap', { db: 1, rate: 1.2 }); break;
      case 'unhook': me('leap', { db: 0, rate: 1.15 }); break;
      case 'emerge': me('splash_soft', { bus: 'foley', db: -9, rate: 1.35, wet: 0.6 }); break;
      case 'splash': me(SPLASH[this.id] ?? 'splash_soft', { bus: 'sfx', wet: 1.4 }); break;
      case 'swing': me(`swing_${P.combo % 3}`, { bus: 'sfx', db: P.wrath > 0 ? 3 : 0 }); me('cloth'); break;
      case 'dodge': me('dodge', { bus: 'sfx' }); break;
      case 'dash': me('dodge', { bus: 'sfx', rate: 1.35 }); me('leap', { db: 2, rate: 1.25 }); break;
      // The world drops away, and one low bell of the level's own key: he is still there.
      case 'last': mix.stun(0.9); me('checkpoint', { bus: 'sfx', rate: this.key * 0.5, db: 3, wet: 2 }); me('heart', { bus: 'sfx', db: 4 }); break;
      case 'hit': { const o = s.enemies.find(x => x.id === e.target); at(e.heavy ? 'hit_heavy' : 'hit', { ref: 6 }); if (o?.spawn.kind === 'brute' && o.state !== 'stagger') at('clang', { ref: 6, db: -2 }); break; }
      case 'kill': at('kill', { ref: 6, db: P.state === 'move' ? -8 : 0 }); break;
      case 'doom': {
        if (e.phase === 'end') break; const big = (n: string, db: number, rate = 1) => mix.play(n, { bus: 'sfx', db, rate, wet: 1.6 }); if (e.phase === 'let') { mix.stun(0.5); big('horn', -4, 0.62); }
        if (e.kind === 'wind') { big('gust', 9, 0.6); big('thunder', 2, 1.2); } if (e.kind === 'fire') { big('jet', 6, 0.7); big('burn', 4, 0.6); } if (e.kind === 'water') { big(e.phase === 'let' ? 'g_roar' : 'collide', 3, 0.55); big('splash_soft', 8, 0.5); }
        if (e.kind === 'earth') { big('collapse', e.phase === 'fall' ? 9 : 4, e.phase === 'fall' ? 0.7 : 1); if (e.phase === 'fall') big('collide', 7, 0.6); } if (e.kind === 'ice') big(e.phase === 'fall' ? 'gust' : 'collide', e.phase === 'burst' ? 6 : 2, e.phase === 'burst' ? 1.3 : 1.1); break;
      }
      // It lands on a high clear note, and the answer is the same bell an octave under it: the ear can keep the time when the eye is busy.
      case 'special': if (e.phase === 'open') me('checkpoint', { bus: 'sfx', rate: this.key * 2, db: -7, wet: 0.6 }); else if (e.phase === 'answer') { mix.stun(0.3); me('checkpoint', { bus: 'sfx', rate: this.key, db: 3, wet: 1.8 }); me('hit_heavy', { bus: 'sfx', db: 1, rate: 0.7 }); } else if (e.phase === 'early' || e.phase === 'late' || e.phase === 'refused') me('verb_off', { bus: 'sfx', db: -5 }); break;
      case 'unheard': me('verb_off', { bus: 'sfx', db: -6 }); break;
      case 'takedown': me('takedown', { bus: 'sfx', wet: 1.3 }); mix.stun(0.3); break;
      case 'parry': { this.streak = s.time - this.lastParry < 7 ? Math.min(this.streak + 1, CLIMB.length - 1) : 0; this.lastParry = s.time; mix.play('parry', { bus: 'sfx', rate: CLIMB[this.streak] * this.key, wet: 1.6, db: -this.streak * 0.4 }); mix.stun(0.4); break; }
      case 'hurt': me('hurt', { bus: 'sfx' }); break;
      case 'wrath': me('wrath', { bus: 'sfx', rate: 1, wet: 1.5 }); mix.stun(0.5); break;
      // "The clangour of a sound with terror fraught" (9.65), like a wind; then hardly anything, for he makes no noise.
      case 'sent': { const far = (n: string, db: number, rate: number) => mix.play(n, { bus: 'sfx', db, rate, wet: 2 }); if (e.cue === 'clangour') { mix.stun(1.2); far('gust', 10, 0.45); far('thunder', 3, 0.7); far('horn', -2, 0.5); } if (e.cue === 'seen') far('verb_on', 0, 0.5); if (e.cue === 'rod') { far('checkpoint', 4, 0.5); far('gust', 2, 1.3); } if (e.cue === 'open') far('collapse', -4, 1.2); if (e.cue === 'gone') far('verb_off', -2, 0.5); break; }
      // Whom the wind takes, whom it lets go, and whom the giant throws into it. A Harpy cries out over it.
      case 'wing': if (this.bank?.recorded && HARPY[e.as]) { if (e.as === 'seized' || e.as === 'broken') mix.stun(0.25); mix.blow(HARPY[e.as](Math.random), { p: e.p, ref: 14, db: e.as === 'cut' || e.as === 'driven' ? 3 : 6 }); if (e.as !== 'seized' && e.as !== 'dropped') break; } at('gust', { ref: 8, rate: e.as === 'up' ? 1.5 : e.as === 'thrown' ? 1.9 : e.as === 'taken' ? 0.7 : 1.1, db: e.as === 'taken' ? 4 : -1, wet: 1.5 }); if (e.as === 'thrown') at('swipe_big', { ref: 8, rate: 0.6, db: 2 }); if (e.as === 'parted') at('hit_heavy', { ref: 8, rate: 0.75 }); if (e.as === 'whole') at('swipe_big', { ref: 8, rate: 0.4, wet: 2 }); break;
      case 'roll': case 'purse': case 'gorge': case 'cur': case 'tear': case 'sullen': case 'tomb': case 'mad': case 'lead': case 'cleft': case 'thief': case 'swarm': case 'ram': case 'ruled': case 'locked': case 'neutral': { const ls = circle(e.t, e.as, Math.random); if (ls) mix.blow(ls, { p: e.p, ref: 8 }); break; }
      // The lake booms like a struck drum with the whole valley for its shell; then the pieces, then the water.
      case 'ice': {
        const k = Math.min(1, e.n / 10); if (e.phase === 'crack') { if (Math.abs(mix.ctx.currentTime - this.cracked) < 0.22) break; this.cracked = mix.ctx.currentTime; at('crack', { bus: 'sfx', ref: 8, rate: r * (1.35 - 0.3 * k), db: -5 + 5 * k, wet: 1.5 }); }
        if (e.phase === 'open') { at('crack', { bus: 'sfx', ref: 14, rate: r * (0.8 - 0.25 * k), db: 3 + 4 * k, wet: 2 }); at('collapse', { bus: 'sfx', ref: 9, rate: r * (1.5 - 0.4 * k), db: -5 + 6 * k }); at(SPLASH[this.id] ?? 'splash_soft', { bus: 'sfx', ref: 10, rate: r * (0.95 - 0.3 * k), db: -3 + 5 * k, wet: 1.5 }); }
        if (e.phase === 'in') { const his = e.by === 'hero', o = { bus: 'sfx' as const, rate: r * (e.r > 1.2 ? 0.65 : 0.9), db: e.r > 1.2 ? 4 : his ? 3 : -4, wet: 1.4 }; if (his) { me('splash_water', o); mix.stun(0.9); } else at('splash_water', { ref: 9, ...o }); } if (e.phase === 'out') at('splash_water', { bus: 'sfx', ref: 9, rate: r * 1.15, db: -2 }); if (e.phase === 'shut' && Math.random() < 0.3) at('creak', { bus: 'sfx', ref: 6, rate: r * 1.2, db: -8 }); break;
      }
      case 'surge': at('roar', { ref: 12, rate: 1.25 + Math.random() * 0.2, db: -5, wet: 1.4 }); break;
      case 'plunge': if (Math.random() < 0.6) at(SPLASH[this.id] ?? 'splash_soft', { bus: 'sfx', ref: 9, rate: 0.75 + Math.random() * 0.35, db: -5, wet: 1.4 }); break;
      case 'pounce': if (Math.random() < 0.35) at('warn_hound', { ref: 6, rate: 0.7 + Math.random() * 0.2, db: -8 }); break;
      case 'rout': at('alert', { ref: 7, rate: 1.7 + Math.random() * 0.3, db: -7 }); break;
      case 'alert': if (Math.abs(mix.ctx.currentTime - this.called) < 0.35) break; this.called = mix.ctx.currentTime; at('alert', { ref: 8 }); break;
      case 'windup': { const f = this.at(s, e.p), K = f?.spawn.kind ?? 'umbra'; at(WINDUP[K] ?? (T.enemy[K].unblockable ? 'warn_doom' : 'warn_steel'), { ref: 9, rate: 1, wet: 0.6 }); /* It is heard to come before it is seen to. */ if (f?.wing?.up) { at('gust', { ref: 9, rate: e.move === 'missile' ? 1.7 : 1.25, db: 1 }); at('cloak', { ref: 8, rate: 0.6, db: 2 }); } break; }
      case 'warn': if (e.beast) { at('roar', { ref: 12, rate: 1.45 + Math.random() * 0.2, db: -4, wet: 0.9 }); break; } at('warn', { ref: 10, rate: 1 / e.dur, wet: 0.7 }); break;
      case 'strike': if (e.what === 'shaft') { at('collide', { ref: 7, db: -9, rate: r * 1.7, wet: 0.8 }); break; } at(e.what === 'weight' ? 'collide' : 'strike', { ref: 9, db: Math.min(3, (e.r - 2.5) * 1.2), rate: r * Math.min(1.2, Math.max(0.75, 1.2 - e.r * 0.06)), wet: 1.3 }); break;
      case 'gust': me('gust', { bus: 'amb', rate: r * (0.85 + beds.gust * 0.25) }); break;
      case 'death': me('death', { bus: 'sfx', rate: 1, wet: 1.6 }); if (s.cause === 'mire') me('sink', { bus: 'sfx' }); if (s.cause === 'crush') me('collide', { bus: 'sfx' }); if (s.cause === 'burn') me('jet', { bus: 'sfx' }); if (s.cause === 'caught') me('roar', { bus: 'sfx', rate: 0.9 }); mix.stun(1.5); this.streak = 0; break;
      case 'respawn': me('respawn', { bus: 'sfx', rate: this.key, wet: 1.6 }); break;
      case 'checkpoint': if (s.time > 0.5) me('checkpoint', { bus: 'sfx', rate: this.key, wet: 1.5 }); break;
      case 'objective': if (s.time > 0.5) me('objective', { bus: 'sfx', rate: this.key, wet: 1.5 }); break;
      case 'next': if (e.level === 'end') music.level('ascend'); me(e.level === 'end' ? 'stars' : 'descend', { bus: 'sfx', rate: 1, wet: 1.6 }); break;
      case 'shoot': at('shoot', { ref: 9 }); break;
      case 'burn': me('burn', { bus: 'sfx' }); break;
      case 'knock': me('knock', { bus: 'sfx', wet: 1.3 }); mix.stun(0.25); break;
      case 'crumble': at(e.gone ? 'collapse' : 'crumble', { ref: 7, wet: 1.3 }); break;
      case 'hazard': { const h = s.hazards.find(x => x.id === e.id); if (!h || e.phase === 'rest') break; if (h.hazard.kind === 'gaze') { if (e.phase === 'warn') me('horn', { bus: 'sfx', db: -10, rate: 0.5, wet: 1.8 }); break; } const z = h.hazard.zone, q = { x: Math.min(z.c.x + z.h.x, Math.max(z.c.x - z.h.x, P.p.x)), y: e.p.y, z: Math.min(z.c.z + z.h.z, Math.max(z.c.z - z.h.z, P.p.z)) }; at(e.phase === 'warn' ? 'jet_warn' : 'jet', { p: q, ref: 4, rate: e.phase === 'warn' ? 1 / Math.max(0.35, h.hazard.warn) : r }); break; }
      case 'verb': me(e.on ? 'verb_on' : 'verb_off', { bus: 'sfx', rate: 1, wet: 1.5 }); break;
      case 'switch': if (s.time > 0.5 && s.level.movers.some(m => m.id === e.id)) me('drum', { bus: 'sfx', db: -8, rate: 0.7 }); break;
      case 'siege': if (e.phase === 'wave') me('drum', { bus: 'sfx', rate: 1, wet: 2 }); else me(e.phase === 'start' ? 'horn' : 'release', { bus: 'sfx', rate: 1, wet: 1.8 }); break;
      case 'chase': if (e.phase !== 'caught') { if (e.phase === 'escaped') me('release', { bus: 'sfx', rate: 1, wet: 1.6 }); else if (s.level.chases.find(c => c.id === e.id)?.kind === 'beast' || e.id.startsWith('wolf')) at('roar', { ref: 14, rate: 1, wet: 1.6 }); else at('collapse', { ref: 14, rate: 0.6, wet: 1.8 }); } break;
    }
  }
  /** Once the world has turned, Lucifer's mill is a thing heard through rock. */
  private beast(e: GuardianEvent, { mix, music }: Rack) {
    if (e.what === 'won') { if (e.kind !== 'lucifer') music.sting('guardian'); return; }
    const own = this.bank?.recorded && (e.kind === 'nimrod' ? nimrod : e.kind === 'asterion' ? asterion : e.kind === 'minos' ? minos : e.kind === 'charon' ? charon : e.kind === 'worm' ? worm : e.kind === 'geryon-fall' ? geryonFall : e.kind === 'cacus' ? cacus : null);
    if (own) { const x = own(e.what, e.k, Math.random); if (!x) return; if (x.hush) mix.clear(...x.hush); mix.blow(x.ls, { p: x.near ? undefined : e.p, ref: e.kind === 'nimrod' || e.kind === 'minos' || e.kind === 'charon' || e.kind === 'worm' ? 16 : e.kind === 'cacus' ? 12 : 11 }); return; }
    for (let b = beatOf(e); b; b = b.also) { const gap = CROWD[b.n]; if (gap) { const now = mix.ctx.currentTime; if (now - (this.crowd.get(b.n) ?? -9) < gap) continue; this.crowd.set(b.n, now); }
      mix.play(b.n, { p: b.near ? undefined : e.p, ref: 11, db: (b.db ?? 0) + (b.near ? 0 : 2) - (e.kind === 'lucifer' && mix.air < 1 ? 14 : 0), rate: (b.rate ?? 1) * (0.95 + Math.random() * 0.1), wet: b.wet ?? 1.1 }); if (b.stun) mix.stun(b.stun); }
  }
  private under(s: Sim) { const { p, surface: f, on } = s.player; if (f) return f === 'mire' ? 'mud' : f === 'river' ? 'water' : 'ice'; return on ? surfaceOf(on.skin, this.id) : surfaceOf(s.world.ground(p.x, p.z, p.y + 0.1)?.s.skin, this.id); }
  private at(s: Sim, p: V3): Enemy | undefined { let b: Enemy | undefined, bd = 1; for (const e of s.enemies) { const d = Math.hypot(e.p.x - p.x, e.p.y - p.y, e.p.z - p.z); if (e.state === 'windup' && d < bd) { bd = d; b = e; } } return b; }
  /** A drop off a kerb, a jump, a hurtful fall and a fatal one are four different sounds. */
  private land(v: number, s: Sim, mix: Mixer) {
    const g = 0.94 + Math.random() * 0.12, u = Math.min(1, v / T.deathFall), o: PlayOpt = { bus: 'foley', rate: g * (1.1 - 0.25 * u) }; if (v < 1.5) return;
    mix.play('step_' + this.under(s), { ...o, db: -4 + 10 * u }); mix.play('land_soft', { ...o, db: -10 + 14 * Math.min(1, v / 12) }); if (v > 9) mix.play('land_hard', { ...o, db: -9 + 11 * Math.min(1, (v - 9) / 8) }); if (v > T.hurtFall) mix.play('land_crush', { ...o, bus: 'sfx', db: -5 + 6 * Math.min(1, (v - T.hurtFall) / 8), wet: 1.4 });
  }
  /** Things the sim does not announce, read from state changes. */
  private body(s: Sim, mix: Mixer, dt: number) {
    const P = s.player; if (P.state !== this.state) { if (P.state === 'parry') mix.play('guard', { bus: 'foley' }); if (P.state === 'dive') mix.play('cloak', { bus: 'foley', at: mix.ctx.currentTime + 0.15 }); this.state = P.state; }
    if (s.sensing !== mix.sense) { mix.sense = s.sensing; if (s.sensing) mix.play('sense', { bus: 'sfx' }); }
    if (P.cold > T.cold.sprint && (this.shiver -= dt) <= 0) { this.shiver = 3.2 - 2 * P.cold + Math.random(); mix.play('teeth', { bus: 'sfx', db: 5 * P.cold, rate: 0.95 + Math.random() * 0.1 }); }
    for (const m of s.movers) { const v = Math.hypot(m.vel.x, m.vel.y, m.vel.z) > 0.1, was = this.rolling.get(m.id) ?? v; if (was && !v && m.on) mix.play('drum', { p: m.c, ref: 6, rate: 0.6, db: -5 }); this.rolling.set(m.id, v); }
    if (P.hp > 0 && P.hp < 35) { if ((this.heart -= dt) <= 0) { this.heart = 0.62 + P.hp / 90; mix.play('heart', { bus: 'sfx', db: -P.hp / 7, wet: 0 }); } } else this.heart = 0;
  }
  private feet = 0; private called = -9;
  private others(s: Sim, mix: Mixer, dt: number) {
    /** A crowd is heard as a crowd: so many feet in a second and no more. */
    this.feet = Math.min(3, this.feet + dt * 9);
    for (const e of s.enemies) {
      let f = this.foes.get(e.id); if (!f) this.foes.set(e.id, f = { state: e.state, walk: 0 }); const big = e.spawn.kind === 'brute', rate = 0.93 + Math.random() * 0.14;
      if (e.state !== f.state) { if (e.state === 'strike' && e.spawn.kind !== 'archer' && !this.bank?.recorded) mix.play(big ? 'swipe_big' : 'swipe', { p: e.p, ref: 6, rate }); f.state = e.state; }
      if (e.state === 'dead' || e.state === 'dormant' || !e.speed) continue; f.walk += e.speed * dt; if (f.walk < (big ? 1.5 : 1.15)) continue; f.walk = 0; if (e.common) { if (this.feet < 1) continue; this.feet--; }
      if (big) { mix.play('land_soft', { p: e.p, ref: 5, db: 3, rate: rate * 0.62 }); mix.play('step_rock', { p: e.p, ref: 5, rate: rate * 0.6 }); } else if (e.spawn.kind === 'hound') { mix.play('step_flesh', { p: e.p, ref: 5, db: 2, rate: rate * 1.5 }); mix.play('step_flesh', { p: e.p, ref: 5, db: -2, rate: rate * 1.7, at: mix.ctx.currentTime + 0.07 }); } else { mix.play('cloth', { p: e.p, ref: 4, db: 4, rate: rate * 0.8 }); mix.play('step_sand', { p: e.p, ref: 4, db: -5, rate: rate * 0.8 }); }
    }
  }
}
