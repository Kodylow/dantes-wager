import { trainingYard } from './levels/yard.ts';
import { Beat, Pace } from './render/pace.ts';
import { readQuality } from './render/post/quality.ts';
import { Vector3, WebGPURenderer, type InstancedBufferGeometry, type InstancedMesh, type Light, type LOD, type Mesh, type Object3D, type PointLight, type Texture } from 'three/webgpu';
import { Sim } from './sim/sim.ts';
import { T } from './sim/tuning.ts';
import { angDiff, clamp, DT, lerp } from './sim/math.ts';
import type { SimEvent, V3 } from './sim/types.ts';
import { LEVELS } from './levels/index.ts';
import { circle, told, PART } from './levels/order.ts';
import { goesOn } from './bot/through.ts';
import { arrive, leave, type Way } from './sim/passage.ts';
import { SCENES } from './story/index.ts';
import { ASKS } from './render/fx/asks.ts';
import { Talk } from './render/cine/talk.ts';
import { loadPoem } from './story/verse.ts';
import type { Scene as Story } from './story/types.ts';
import { Stage } from './render/stage.ts';
import { Rail } from './render/camera.ts';
import { Vista } from './render/vista.ts';
import { Director } from './render/cine/director.ts';
import { Entrances, type Known, rememberMet } from './render/cine/entrances/index.ts';
import { GuardianRigs } from './render/guardians/index.ts';
import type { Level } from './sim/types.ts';
import { prepare, wear, wearing } from './render/assets/index.ts';
import { Fx } from './render/fx.ts';
import { Post } from './render/post.ts';
import { Arms } from './render/arsenal/index.ts';
import type { DoomKind, DoomPhase } from './sim/arsenal/index.ts';
import { LAMPS } from './render/lamps.ts';
import { mail } from './render/mail.ts';
import { press } from './render/press.ts';
import { dozing, shorten } from './render/walk.ts';
import { BY_FIRE } from './render/arena/place.ts';
import { SUB, trail } from './render/body/sub.ts';
import { foeNow, heroNow, NOW } from './render/body/flow.ts';
import { SHOW } from './render/fight/execution.ts';
import { Legion } from './render/horde/legion.ts';
import { Dolls, FALLEN, type Doll } from './render/body/doll.ts';
import { RivalRigs } from './render/rivals/index.ts';
import { recall as remembered, type Rival } from './sim/rivals/record.ts';
import type { RivalPhase } from './sim/rivals/rivals.ts';
import { NAMES } from './sim/rivals/words.ts';
import { thinOf } from './render/body/breeds.ts';
import { HEAVES, HUNGRY, RAMS } from './render/body/cue.ts';
import { foretell, makeEnemy, makePlayer, releasePlayer, type Rig } from './render/characters.ts';
import { Steady } from './render/steady.ts';
import { Audio } from './audio/audio.ts';
import { Judge, VERDICTS } from './story/verdicts.ts';
import { Book, type Won } from './sim/book/book.ts';
import type { Look } from './sim/book/count.ts';
import { CANTOS } from './sim/book/deeds.ts';
import { standing } from './ui/book.ts';
import { Hud } from './ui/hud.ts';
import { Controls } from './ui/input.ts';
import { Bot } from './bot/bot.ts';
import { readKnown, writeKnown, CheckpointWriter } from './save.ts';
import { Known as Toll } from './sim/known.ts';

/** What the player has answered in earlier circles, by scene. */
const recall = (): Record<string, string> => { try { return JSON.parse(localStorage.getItem('inferno.choices') ?? '{}'); } catch { return {}; } };
/** The men who remember him from other days. */
const rivals = (): Rival[] => { try { return remembered(JSON.parse(localStorage.getItem('inferno.rivals') ?? '[]'), NAMES.length); } catch { return []; } };
/** Where a boss's fight holds its breath: how slow the world goes, and for how many real seconds. */
const HELD: Record<string, [number, number]> = { 'horn-breaks': [0.15, 0.35], 'neck-home': [0.22, 0.45], 'bout-entry': [0.04, 0.5], 'end-three': [0.3, 0.45] };
/** How time drops for each thing they do. */
const MEN: Partial<Record<RivalPhase, [number, number]>> = { stand: [0.22, 0.45], deny: [0.18, 0.4], blind: [0.35, 0.2], unforeseen: [0.3, 0.3], saves: [0.25, 0.8], final: [0.15, 0.7] };
/** How much goes into one bunch of what is drawn behind the cover: triangles, each thing counting as `each` of them besides, for a draw has its own price. */
const BUNCH = { most: 1.5e6, each: 5000 };
/** Lets the browser paint one frame (the home reel and embers) between load slices. */
const yieldFrame = () => typeof requestAnimationFrame === 'function' ? new Promise<void>(r => { const t = setTimeout(r, 32); requestAnimationFrame(() => { clearTimeout(t); r(); }); }) : Promise.resolve();
/** The picture flows when `run` frames in a row took under `fine` milliseconds each. The cover lifts after `most` in any case. */
const SETTLE = { run: 10, fine: 40, most: 5000 };
/** Real seconds of ordinary time between two of the slow moments that a crowd brings on often. */
const REST = 6;
/** The skip button. Held so long it ends a scene; so long, a finisher runs through, at so many ticks a frame; and for so long after a scene begins, a leap or a dodge is taken for the end of what went before. */
const PASS = 0.6, HURRY = { hold: 0.25, ticks: 24 }, MEANT = 0.7;
/** Slow motion, made only by feeding the sim less time than has passed. It waits out hitstop, which is counted in ticks and would otherwise last for ever. */
class Slow {
  private t = 9; private hold = 0; private depth = 1; private out = 0.35; private real = 9;
  /** `depth`: share of normal speed at the bottom. A lesser one never cuts a greater one short. `often`: what brings it on may happen many times a minute. It waits until time has run freely for a while: each is a treat, but in a crowd they came every two or three seconds, and a world that is for ever braking looks as if the computer could not keep up. */
  begin(depth: number, hold: number, often = false) { if (often && this.real < REST) return; if (this.t < this.hold && depth > this.depth) return; this.depth = depth; this.hold = hold; this.t = 0; }
  stop() { this.t = 9; }
  /** Share of normal speed for a frame of `dt` real seconds. */
  rate(dt: number, frozen: boolean) { this.real = this.t < this.hold + this.out ? 0 : this.real + dt; if (frozen) return 1; this.t += dt; const u = this.t < this.hold ? clamp(this.t / 0.05, 0, 1) : 1 - clamp((this.t - this.hold) / this.out, 0, 1); return lerp(1, this.depth, u * u * (3 - 2 * u)); }
}
/** How deep and how long time drops as the wrath of God falls: enough to see it, and not so much that what was thrown seems to hang. */
const SLOWS: Record<DoomKind, Partial<Record<DoomPhase, [number, number]>>> = { wind: { let: [0.42, 0.24] }, fire: { let: [0.4, 0.22] }, water: { let: [0.4, 0.22], burst: [0.35, 0.25] }, earth: { let: [0.4, 0.2], fall: [0.42, 0.2] }, ice: { fall: [0.35, 0.16], burst: [0.2, 0.42] } };
/** The page's address says what he wears: for tools and trials. */ const DRESSED = typeof location !== 'undefined' && new URLSearchParams(location.search).has('suit');
/** The book he writes, as it was left. */
const BOOK = 'inferno.book', shelved = (): string | null => { try { return localStorage.getItem(BOOK); } catch { return null; } };
/** Owns the loop and joins the systems. Systems never import each other. */
export class Game {
  yardDrill = "";
  onStep?: (sim: Sim) => void;
  onIntent?: (input: import('./sim/types.ts').Input, tick: number) => void;
  readonly checkpoints = new CheckpointWriter();
  r: WebGPURenderer; sim!: Sim; stage!: Stage; rail = new Rail(); fx!: Fx; post!: Post; audio = new Audio(); private judge = new Judge(); private saying: string | null = null; hud: Hud; ctl: Controls; bot: Bot | null = null; paused = true; id = '';
  /** How fast the world goes for a throw held back. */ private poise = 1;
  private steady!: Steady; me!: Rig; private guardians!: GuardianRigs; private foes = new Map<string, Rig>(); private arms!: Arms; /** The many, drawn together, where a level has a horde. */ private legion: Legion | null = null; /** Whoever comes back for him. */ private men: RivalRigs | null = null; private acc = 0; private prev = new Vector3(); private prevYaw = 0; /** Where each foe stood a tick ago. */ private were = new Map<string, V3 & { yaw: number }>(); private slow = new Slow(); director!: Director;
  constructor(canvas: HTMLCanvasElement, ui: HTMLElement, forceWebGL: boolean) { this.r = new WebGPURenderer({ canvas, antialias: true, forceWebGL }); shorten(this.r); this.r.shadowMap.enabled = true; this.r.info.autoReset = false; this.hud = new Hud(ui); this.hud.onPass = w => { this.wave = w; }; this.hud.long = s => SHOW.rows(s); this.ctl = new Controls(canvas); }
  /** What he has written of the poem, and what it bought him. */ readonly book: Book = new Book(shelved(), () => { this.blot = true; }); private blot = false; private dried = 0;
  /** What each deed of this canto had written when he came in. */ private stood: Record<string, number> = {}; private offered = false;
  /** Given by the page: shows what the canto came to, and goes on from there. Without it the next level opens at once. */ onWritten: ((level: string, was: Record<string, number>, next: string) => void) | null = null;
  /** Cantos whose question has had its one try since he last came into a level. */ readonly tried = new Set<number>();
  private look: Look = (g => ({ get time() { return g.sim.time; }, common: id => !!g.sim.enemies.find(e => e.id === id)?.common, back: id => !!g.sim.enemies.find(e => e.id === id)?.rival }))(this);
  /** Puts on what he has chosen to wear. */ dress() { if (!this.sim) return; this.sim.boons.wear(this.book.worn); const A = this.sim.warrior.arts; A.clear(); for (const id of this.book.learned) A.add(id); void this.change(); }
  /** Another suit of armour, in the middle of a level: he is made anew where he stands, and nothing else moves. */
  private async change() {
    const id = this.book.dress, me = this.wanted; if (DRESSED || this.opening || id === wearing()) return; await wear(id); if (me !== this.wanted || id !== this.book.dress) return;
    const old = this.me.root, now = makePlayer(); now.root.position.copy(old.position); now.root.rotation.copy(old.rotation); old.removeFromParent(); this.me = now; this.stage.scene.add(now.root); now.root.traverse(o => o.layers.enable(BY_FIRE)); this.arms.pass(now.root);
  }
  /** Lines have been written: say so, at the edge of the picture. */ private wrote(l: Won[]) { for (const w of l) this.hud.ink.won(this.book, w); }
  /** Keeps the book. In a slaughter it changes many times a second, so it is not written down oftener than once in one. */
  shelve(dt = 9) { if (!this.saves) return; this.dried += dt; if (!this.blot || this.dried < 1) return; this.dried = 0; try { localStorage.setItem(BOOK, this.book.text()); this.blot = false; } catch { /* retry after the next second of play */ } }
  /** Another journey now lies under the browser keys: its book, and whom it has met. The rest is read when a canto is loaded. */ turn() { this.checkpoints.clear(); this.book.take(shelved()); this.blot = false; this.known = rememberMet(); }
  /** How many pixels are drawn, so that the game keeps up. The page's own loop tells it how long frames take; tools that call `frame` themselves do not. */ readonly pace = new Pace(); /** How long each picture stands. */ readonly beat = new Beat(); /** What the last finished picture took, from the start of our work to the end of the card's, in ms. 0: not known. */ busy = 0; private began = 0; private asked = false;
  /** Asks the card to say when the picture just handed over is done. */
  clock() { const q = (this.r.backend as unknown as { device?: GPUDevice }).device?.queue; if (!q) { this.busy = performance.now() - this.began; return; } if (this.asked) return; const t = this.began; this.asked = true; void q.onSubmittedWorkDone().then(() => { this.asked = false; this.busy = performance.now() - t; }, () => { this.asked = false; }); }
  async init() { void loadPoem(); await this.r.init(); mail(this.r); press(this.r); this.resize(); addEventListener('resize', () => this.resize()); }
  resize() { const q = this.post?.quality ?? readQuality(), drawn = this.pace.ratio(innerWidth, innerHeight, devicePixelRatio, q), shown = Post.steady ? this.pace.screen(innerWidth, innerHeight, devicePixelRatio, q) : drawn; this.r.setPixelRatio(shown); if (this.post) this.post.share = drawn / shown; this.r.setSize(innerWidth, innerHeight, false); this.rail.cam.aspect = innerWidth / innerHeight; this.rail.cam.updateProjectionMatrix(); }
  private wanted = 0;
  /** Fetch what the level needs, then build it. The last one asked for wins. Nothing moves meanwhile. */
  async load(id: string, seed = 1, kept: unknown = null, way: Way | null = null) {
    this.hud.transcript.recent.length = 0;
    const l = id === 'yard' ? trainingYard(this.yardDrill) : LEVELS[id] ?? LEVELS.gym, me = ++this.wanted; this.opening = true;
    if (!DRESSED && this.book.dress !== wearing()) await wear(this.book.dress);
    try { await prepare(l, k => this.hud.progress(k)); } catch (e) { console.error('some of the picture could not be fetched', e); }
    if (me === this.wanted) { await this.build(l, seed, kept, way, me); if (me === this.wanted && this.warms) try { await this.warm(); } catch (e) { console.error('the picture could not be readied ahead', e); } if (me === this.wanted) this.opening = false; }
  }
  /** A level is being fetched or readied: nothing is drawn. */ opening = false;
  /** Whether to ready every shader behind the loading cover. Off for tools that draw in software, where it takes minutes. */
  warms = true;
  /** Gets every shader of the level built before play. A card builds each one the first time it is seen: ten to forty seconds for a whole level,
   *  which would otherwise freeze the first moments of play, and be a hitch at each new enemy. */
  private async warm() {
    const me = this.wanted; for (let n = 0; this.stage.loading && n < 600; n++) await new Promise(r => setTimeout(r, 50));
    await this.legion?.coming; if (me !== this.wanted) return; // what tumbles and what shatters has to be there to be drawn
    // A plain frame, which places everything, then one of the whole level. The first time round they only ask for the level's shaders, all at once,
    // so that the browser can build several side by side; what is not ready is not drawn. Effects that paint their own textures are built as they come.
    type Drawn = { scene: unknown; object: Object3D; getVertexBuffers(): unknown[] };
    const scene = this.stage.scene, still = (dt = 0) => { const was = this.paused; this.paused = true; this.opening = false; try { this.frame(dt); } finally { this.opening = true; this.paused = was; } };
    const pipes = (this.r as unknown as { _pipelines: { getForRender(o: Drawn, asked?: Promise<unknown>[] | null): unknown } })._pipelines, plain = pipes.getForRender, asked: Promise<unknown>[] = [];
    // Pre-upload scene textures (including those nested inside TSL TextureNodes) in small slices so _copyImageToTexture and BC7 compression never stall a single frame.
    const seenObj = new WeakSet<object>(), seenTex = new Set<Texture>(), queue: Texture[] = [];
    const collectTex = (v: unknown, depth = 0) => {
      if (!v || typeof v !== 'object' || depth > 8 || seenObj.has(v)) return;
      seenObj.add(v);
      if ((v as Texture).isTexture) { if (!seenTex.has(v as Texture)) { seenTex.add(v as Texture); queue.push(v as Texture); } return; }
      if (Array.isArray(v)) { for (const x of v) collectTex(x, depth + 1); return; }
      const o = v as Record<string, unknown>;
      if (o.isNode || o.isMaterial) {
        for (const key of Object.keys(o)) {
          if (key === 'parent' || key === 'scene' || key === 'object' || key === 'geometry' || key === 'userData') continue;
          collectTex(o[key], depth + 1);
        }
      }
    };
    scene.traverse(o => { const m = (o as Mesh).material; if (m) collectTex(m); });
    let tSlice = performance.now();
    for (const tex of queue) {
      if (me !== this.wanted) return;
      if (tex.image) { try { this.r.initTexture(tex); } catch (e) { console.warn('texture pre-upload skipped', tex.name || tex.id, e); } }
      if (performance.now() - tSlice > 10) { await yieldFrame(); tSlice = performance.now(); }
    }
    if (me !== this.wanted) return;
    await yieldFrame();
    pipes.getForRender = function (o, p) {
      // WebGPU takes eight lists for each point. With one thing that has more in it, the whole frame is thrown away. WebGL takes sixteen, so say it there too.
      const n = o.getVertexBuffers().length; if (n > 8) console.error(`WebGPU cannot draw ${o.object.name || o.object.type}: it has ${n} lists for each point, and eight is the most`);
      return plain.call(this, o, p ?? (o.scene === scene ? asked : null)); }; try { still(); await yieldFrame(); await this.whole(me); } finally { pipes.getForRender = plain; } await Promise.all(asked); if (me !== this.wanted) return;
    await yieldFrame(); still(); await yieldFrame(); await this.whole(me); if (me === this.wanted) { this.hud.rehearse(true); try { await this.settle(me, still); } finally { this.hud.rehearse(false); } }
  }
  /** Milliseconds each frame took behind the cover, from asking for it to the card being done with it. */ readonly settled: number[] = [];
  /** Whether a slow machine starts with fewer pixels. Off for tools that weigh the whole picture. */ fits = true;
  /** Keeps the cover up until the picture flows. A card's first seconds with a level are its worst, whatever has been readied: it finds room for everything, and falls frames behind.
   *  So it is given the opening view here, one frame at a time, while the fires burn and nobody moves. A slow machine gets in all the same after a few seconds. */
  private async settle(me: number, still: (dt?: number) => void) {
    const took = this.settled, end = performance.now() + SETTLE.most; took.length = 0; let good = 0;
    const frame = async () => {
      // A page that is not being looked at is given no frames.
      await new Promise<void>(r => { const t = setTimeout(r, 100); requestAnimationFrame(() => { clearTimeout(t); r(); }); }); if (me !== this.wanted) return 0;
      const t = performance.now(); still(1 / 60); await this.drawn(); return performance.now() - t;
    };
    while (good < SETTLE.run && performance.now() < end) { const ms = await frame(); if (me !== this.wanted) return; took.push(ms); good = ms < SETTLE.fine ? good + 1 : 0; }
    const last = took.slice(-SETTLE.run).sort((a, b) => a - b); if (this.fits && last.length && this.pace.open(last[last.length >> 1]!)) {
      // Every picture the effects draw into is made anew at the new size. That is a stop too, so it is had here.
      this.resize(); for (let i = 0; i < 4 && me === this.wanted; i++) await frame();
    }
  }
  /** Waits until the card has done all it was asked. */
  private async drawn() {
    const b = this.r.backend as unknown as { device?: GPUDevice; gl?: WebGL2RenderingContext };
    if (b.device) await b.device.queue.onSubmittedWorkDone();
    else if (b.gl) { const gl = b.gl, f = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, f); }
  }
  /** Draws everything in the level once, whether it shows or not: a bunch at a time, each waited for. All of Malebolge in one picture is ten million triangles in some two thousand draws,
   *  and a small Mac's card was lost over it, which ends the game. Every bunch is a whole picture, so nothing can tell the difference but the card. */
  private async whole(me: number) {
    let slice = performance.now();
    for (let k = 0, n = 1; k < n && me === this.wanted; k++) {
      n = this.bunch(k); await this.drawn();
      if (performance.now() - slice > 12) { await yieldFrame(); slice = performance.now(); }
    }
  }
  /** Draws the bunch of that number and says how many there are. Lights stay as they are: which ones shine is part of every shader. */
  private bunch(k: number): number {
    const s = this.sim, scene = this.stage.scene; let load = 0;
    // What there is none of yet, an effect or the dead, is drawn as one. Otherwise only its shader is made, and many cards put off the last of that work until something is drawn with it: a second's stop at the first death.
    const undo: (() => void)[] = [], put = <T extends object, K extends keyof T>(o: T, k: K, v: T[K]) => { const was = o[k]; if (was !== v) { o[k] = v; undo.push(() => { o[k] = was; }); } };
    const visit = (o: Object3D, seen: boolean) => {
      if ((o as LOD).isLOD) put(o as LOD, 'autoUpdate', false); const lamp = (o as Light).isLight ? (o as PointLight).shadow : undefined; if (lamp && !lamp.autoUpdate) lamp.needsUpdate = true; const many = o as InstancedMesh, q = (o as Mesh).geometry as InstancedBufferGeometry | undefined;
      if (many.isInstancedMesh && many.count === 0 && many.instanceMatrix.count > 0) put(many, 'count', 1); if (q?.isInstancedBufferGeometry && (q.instanceCount === 0 || q.instanceCount === Infinity)) put(q, 'instanceCount', 1); if (q?.drawRange.count === 0) put(q.drawRange, 'count', 3);
      seen &&= o.visible; put(o, 'visible', (o as { isLight?: boolean }).isLight ? seen : true); put(o, 'frustumCulled', false);
      const g = (o as Mesh).geometry; if (g) { if (Math.floor(load / BUNCH.most) !== k) put(o.layers, 'mask', 0); const n = Math.min(g.drawRange.count, g.index?.count ?? g.attributes.position?.count ?? 0) / 3; load += BUNCH.each + n * (many.isInstancedMesh ? many.count : q?.isInstancedBufferGeometry ? q.instanceCount : 1); }
      for (const c of o.children) visit(c, seen);
    // A lamp that draws its shadows only when told is told to now. Else the crowd's shadow by firelight has its shader built in the first moment of the fight.
    }; visit(scene, true);
    // three.js draws the scene once per screen refresh however often it is asked, so say that a new one has begun.
    (this.r as unknown as { _nodes: { nodeFrame: { update(): void } } })._nodes.nodeFrame.update();
    try { LAMPS.all = true; this.steady.during(() => this.post.render(s, 0)); } finally { LAMPS.all = false; for (const f of undo.reverse()) f(); }
    return Math.max(1, Math.ceil(load / BUNCH.most));
  }
  /** He goes on within the circle: what he has written in it is not yet reckoned up. */ private goes = false;
  /** Whether the story is written down as it goes. Off for tools and tests. */ saves = false; /** A checkpoint has been passed and is not written down yet. */ private owed = false; /** The level was taken up from a save. */ resumed = false; /** How he came into this place out of another of the same circle, as long as a save has to tell it. */ private way: Way | null = null; /** The circle he is in. */ get circle() { return circle(this.id); }
  /** Writes down where the story stands, if it can be told now: not in the middle of a scene or of some fights. */
  save() {
    if (!this.saves || !this.sim || this.sim.done || this.opening || !told(this.id)) return;
    const kept = this.sim.keep();
    if (!kept) return;
    if (!(this.id in PART)) this.way = null;
    this.checkpoints.submit({ level: this.id, kept, ...this.way ? { way: this.way } : {} });
    if (this.owed && !this.checkpoints.pending) this.hud.checkpoint(true);
    this.owed = false;
  }
  /** Some runs, including the Malebranche chase, only allow a retry until the run ends. */
  get retryOnly() { return this.saves && this.owed; }
  /** What he has met and killed goes with him from canto to canto, and is written down as it happens. */
  private know() { const k = this.sim.known = new Toll(this.saves ? readKnown() : null); if (this.saves) k.onChange = () => writeKnown(k.keep()); }
  private async build(l: Level, seed: number, kept: unknown = null, way: Way | null = null, me = this.wanted) {
    const reflection = this.stage?.takeReflection(l.mood);
    if (this.sim) { this.director.dispose(); this.arms.dispose(); this.legion?.dispose(); this.men?.dispose(); this.fx.dispose(); FALLEN.now?.dispose(); FALLEN.now = null; this.post.dispose(); this.guardians.dispose(); if (this.me) releasePlayer(this.me); this.stage.dispose(); }
    const on = !!way && circle(l.id) === this.circle && this.goes; this.goes = false; this.id = l.id; this.way = way; const sim = () => new Sim(l, seed, recall(), rivals()); this.sim = sim(); this.owed = false; this.resumed = !!kept && this.sim.resume(kept); if (!this.resumed) { if (kept) console.warn('the save no longer fits this level'); if (kept || way) this.sim = arrive(l, way, sim); } this.know(); this.help = this.want; if (!on) this.book.open(this.circle); this.book.hold(this.sim.warrior.arms); if (!on) { this.tried.clear(); this.stood = standing(this.book, this.circle); } this.offered = this.book.ready || this.book.apt; this.dress();
    await yieldFrame(); if (me !== this.wanted) { reflection?.dispose(); return; }
    this.stage = new Stage(l, { deferProps: true, reflection }); this.stage.renderer = this.r;
    await this.stage.buildProps(yieldFrame); if (me !== this.wanted) return;
    if (!this.sim.level.horde) FALLEN.now = new Dolls(this.sim); this.fx = new Fx(this.stage.scene, this.sim, this.r); if (this.fx.elements) this.fx.elements.eye = this.rail.cam;
    await yieldFrame(); if (me !== this.wanted) return;
    this.post = new Post(this.r, this.stage.scene, this.rail.cam); this.resize();
    this.audio.level(this.circle);
    await yieldFrame(); if (me !== this.wanted) return;
    this.guardians = new GuardianRigs(this.stage.scene, this.sim); this.me = makePlayer(); this.stage.scene.add(this.me.root); this.foes.clear(); this.bot = null; this.acc = 0; this.were.clear(); this.slow.stop(); this.hud.seat = id => this.foes.get(id)?.root.position ?? null;
    await yieldFrame(); if (me !== this.wanted) return;
    this.legion = Legion.fits(this.sim) ? new Legion(this.stage.scene, this.sim, !!(this.r.backend as unknown as { device?: unknown }).device || (navigator.hardwareConcurrency ?? 0) > 4) : null;
    this.men = l.rivals ? new RivalRigs(this.stage.scene, this.sim) : null;
    let slice = performance.now();
    for (const e of this.sim.enemies) {
      const g = this.men?.rig(e) ?? this.legion?.rig(e) ?? makeEnemy(e.spawn.kind, e.id, !!e.spawn.guise, e.spawn.breed, this.sim.enemies.filter(o => o.spawn.group === e.spawn.group).indexOf(e)); this.foes.set(e.id, g); this.stage.scene.add(g.root);
      if (performance.now() - slice > 12) { await yieldFrame(); if (me !== this.wanted) return; slice = performance.now(); }
    }
    for (const g of [this.me, ...this.foes.values()]) g.root.traverse(o => o.layers.enable(BY_FIRE));
    await yieldFrame(); if (me !== this.wanted) return;
    this.arms = new Arms(this.stage.scene, this.sim, this.me.root, this.foes);
    this.director = new Director(this.rail, this.stage.scene, this.sim, { line: l => { this.hud.subtitle(l); if (l) this.audio.line(l.who, l.text); }, veil: k => { this.r.domElement.style.opacity = k < 1 ? k.toFixed(3) : ''; }, ask: s => this.ask(s), over: () => { const id = this.sim.cutscene; if (id && !this.meets?.of(id)) this.wrote(this.book.heard(id)); this.sim.endCutscene(); this.rail.snap(this.sim.player.p, this.sim.player.yaw); }, blaze: (b, age) => this.fx.stage.blaze(b, age), glow: (b, age) => this.fx.stage.glow(b, age), dim: () => this.fx.stage.dim(), burst: b => this.fx.burstOn(b), noise: n => this.audio.noise(n), hush: () => this.fx.stage.clear() });
    this.meets = new Entrances(this.sim, this.saves ? this.known : new Set<string>()); this.meets.on = this.hud.cards;
    this.steady = new Steady(this.r, this.stage.scene); dozing(this.stage.scene); this.rail.snap(this.sim.player.p, this.sim.player.yaw); this.mark(); if (this.saves && !this.resumed && told(l.id)) this.checkpoints.submit({ level: l.id, kept: null, ...way ? { way } : {} }); if (way) this.resumed = true;
  }
  /** Remember where everyone stands, before a tick moves them. */
  private mark() { const s = this.sim; this.prev.copy(s.player.p as Vector3); this.prevYaw = s.player.yaw; for (const e of s.enemies) { const w = this.were.get(e.id); if (w) { w.x = e.p.x; w.y = e.p.y; w.z = e.p.z; w.yaw = e.yaw; } else this.were.set(e.id, { ...e.p, yaw: e.yaw }); } }
  /** What the player asked for in the settings. A slower fight eases in and out, so that its edges are not felt. */
  set help(h: { hurt: number; aim: number; pace: number }) { this.want = h; if (this.sim) Object.assign(this.sim.aid, { hurt: h.hurt, aim: h.aim }); }
  private meets!: Entrances; /** Every kind of foe he has met in this story. */ private known: Known = rememberMet();
  /** How far a lesson has slowed the world. */ private learn = 1;
  private want = { hurt: 1, aim: 1, pace: 1 }; private calm = 1;
  /** Hand one event of the sim to everything that shows or sounds it. */
  private tell(e: SimEvent) {
    const s = this.sim; this.fx.event(e); if (e.t === 'plunge') this.legion?.plunge(e.p, e.by); this.arms.event(e); this.audio.event(e); this.hud.event(e); if (e.t === 'talk' && SCENES[e.id]) this.talk.begin(SCENES[e.id]); this.wrote(this.book.read(e, this.look)); this.ctl.rumble(this.rail.feel(e, s) * this.rail.opts.shake);
    const slow = this.rail.savour(e, s); if (slow && !SHOW.on) this.slow.begin(...slow, s.inCombat);
    if (e.t === 'meet' && (e.phase === 'let' || e.kind === 'bolt' && e.n === 1)) this.slow.begin(e.kind === 'bolt' ? 0.3 : 0.4, e.kind === 'bolt' ? 0.3 : 0.26, true);
    if (e.t === 'doom') { const d = e.phase === 'end' ? null : SLOWS[e.kind][e.phase]; if (d) this.slow.begin(d[0], d[1], true); }
    else if (e.t === 'verse' && e.r) { this.slow.begin(...(e.kind === 'canto' ? [0.22, 0.55] : [0.4, 0.1 + e.n * 0.01]) as [number, number], e.kind !== 'canto'); this.ctl.rumble(this.rail.opts.shake * (e.kind === 'canto' ? 1 : 0.5)); } else if (e.t === 'evade') this.slow.begin(0.3, 0.26, true); else if (e.t === 'last') { this.slow.begin(0.22, 0.6); this.ctl.rumble(this.rail.opts.shake); }
    else if (e.t === 'rival') this.man(e.phase, e.p);
    else if (e.t === 'respawn') { this.slow.stop(); this.rail.snap(s.player.p, s.player.yaw); this.mark(); }
    else if (e.t === 'checkpoint') { this.owed = true; if (s.time > 1) this.me.pray?.(); } else if (e.t === 'kill') this.me.slew?.(); else if (e.t === 'set') this.book.win(e.id); else if (e.t === 'won') this.book.hold([e.weapon]);
    else if (e.t === 'next') { const n = e.level, way = leave(s, this.way), here = this.circle; this.goes = !!way; this.owed = false; if (this.saves && told(n)) this.checkpoints.submit({ level: n, kept: null, ...way ? { way } : {} }); this.shelve(); queueMicrotask(() => { if (!this.saves && this.onTrialEnd && !(this.replay === here && way)) this.onTrialEnd(); else if (n === 'end') this.onEnd(); else if (!way && this.onWritten && here in CANTOS) this.onWritten(here, this.stood, n); else { this.hud.cover(true, n in PART ? LEVELS[n]!.title : 'Descending'); void this.load(n, 1, null, way).then(() => this.hud.cover(false), this.onLoadError); } }); }
  }
  /** One of the men who come back has done something. */
  private man(what: RivalPhase, p: V3) {
    const k = MEN[what]; if (k) this.slow.begin(k[0], k[1]); if (what === 'stand') { const e: SimEvent = { t: 'slam', p, target: '', on: 'floor', speed: 26 }; this.fx.event(e); this.audio.event(e); this.ctl.rumble(this.rail.feel(e, this.sim) * this.rail.opts.shake); } if (what === 'stand' || what === 'deny') this.audio.event({ t: 'surge', p, n: 9 });
    if (this.saves && what !== 'enter' && what !== 'stand' && what !== 'foresee') try { localStorage.setItem('inferno.rivals', JSON.stringify(this.sim.rivals.list)); } catch { /* private mode */ }
  }
  /** While the title is up and the game is what is seen behind it: he stands and breathes, the fires burn, and nothing happens. */ private vista: Vista | null = null;
  get viewed() { return !!this.vista; } set viewed(on: boolean) { if (on === !!this.vista) return; this.vista = on ? new Vista() : null; }
  /** From the title into play, with no cut if he was in the picture. */ enter() { if (!this.vista) return; const c = this.rail.cam; this.rail.glide({ p: c.position.clone(), q: c.quaternion.clone(), fov: c.fov }, 1.3); this.vista = null; }
  /** One display frame. */
  frame(dt: number) {
    if (this.opening || !this.sim) return; this.began = performance.now();
    dt = Math.min(dt, 0.067); const s = this.sim, film = this.director; let run = dt; /** The game's own seconds in this frame. */ this.r.info.reset();
    if (!this.paused && !this.stage.loading) {
      this.talk.update(dt, !!s.cutscene || s.inCombat); if (!s.cutscene) { if (this.ctl.next() || this.wave) this.talk.next(); if (this.wave && this.killing(s)) this.hurry = true; this.wave = null; }
      if (s.cutscene) { this.play(dt); run = dt * film.rate; }
      else {
        this.director.idle(dt); this.rail.look(this.ctl.lookX, this.ctl.lookY); this.ctl.lookX = this.ctl.lookY = 0; this.calm += ((s.inCombat || s.guardians.active ? this.want.pace : 1) - this.calm) * Math.min(1, dt * 4); this.poise += ((s.warrior.aiming ? T.far.aim.slow : 1) - this.poise) * Math.min(1, dt * (s.warrior.aiming ? 14 : 22)); run = dt * this.breath(dt) * Math.min(this.slow.rate(dt, s.hitstop > 0), s.hitstop > 0 ? 1 : this.poise) * SHOW.rate(s) * this.calm * (this.learn += (this.hud.lessons.slow - this.learn) * Math.min(1, dt * 26)); if (this.passes(dt)) run = HURRY.ticks * DT; this.acc += run; this.ctl.fixed = !!s.player.lock && s.player.state !== 'finish';
        const inp = this.bot ? null : { ...this.ctl.read(this.rail.squared(s.player), run, dt, s.inCombat && !s.player.lock ? this.rail.turned : null), look: this.rail.yaw };
        if (inp) this.hud.lessons.press(inp);
        while (this.acc >= DT && !s.cutscene) { if (this.hurry && !this.killing(s)) { this.acc = 0; this.hurry = false; break; } this.acc -= DT; this.mark(); const free = s.hitstop <= 0, long = SHOW.rows(s); if (inp) this.onIntent?.(inp, s.tick + 1); for (const e of s.step(inp ?? this.bot!.think())) this.tell(e);
          this.onStep?.(s);
          if (long && !s.player.fin) this.mark(); // he stands where it took him, all at once
          if (inp && free) inp.swap = this.ctl.swap = 0; // one flick, one tick; the sim is deaf while the world holds still
          if (free) for (const e of s.guardians.events) { this.guardians.event(e); this.audio.guardian(e); const k = HELD[e.what]; if (k && !SHOW.on) this.slow.begin(...k); } }
      }
    }
    if (!s.cutscene && !this.bot && !this.paused) { const m = this.meets.look(); if (m) s.cutscene = m.id; }
    if (this.owed && !this.paused) this.save();
    const k = clamp(this.acc / DT, 0, 1), p = new Vector3().copy(this.prev).lerp(s.player.p as Vector3, s.cutscene || this.prev.distanceToSquared(s.player.p as Vector3) > 16 ? 1 /* set down elsewhere, he does not fly there */ : k);
    const fin = s.player.fin; if (fin?.far) p.copy(fin.to as Vector3); /* the recording itself walks him */ { const f = s.player.air.stoop !== null ? s.world.ground(s.player.p.x, s.player.p.z, s.player.p.y + 0.3) : null; if ('depth' in this.me) this.me.depth = f ? s.player.p.y - f.y : 99; if ('brink' in this.me && 'verge' in this.me) { this.me.brink = s.cutscene ? null : s.brink; this.me.verge = s.cutscene ? 0 : s.verge; } } this.me.root.position.copy(p); this.me.root.rotation.y = s.cutscene ? s.player.yaw : this.prevYaw + angDiff(s.player.yaw, this.prevYaw) * k;
    // A body held at contact stays in the very pose the blow found it in, or left it in.
    const held = this.paused && !this.vista || !s.cutscene && s.hitstop > 0; NOW.tick = s.tick; NOW.on = s.cutscene ? 0 : this.acc; NOW.held = held; NOW.k = s.cutscene ? 1 : k; const him = heroNow(s.player); SUB.t = him.t - s.player.t; if (!this.paused) trail(s.player, dt); this.me.player?.(him, held || s.player.still > 0 ? 0 : run); this.me.root.visible = !film.rolling && this.rail.fade < 0.9 && !s.player.air.under;
    foretell(s.fight.omen); FALLEN.now?.update(this.paused && !this.vista ? 0 : run);
    RAMS.clear(); for (const p of s.breeds.rams.all) { RAMS.set(p.a.id, { p, first: true }); RAMS.set(p.b.id, { p, first: false }); }
    HUNGRY.clear(); for (const e of s.enemies) if (e.state !== 'dormant') { const B = s.breeds; if (e.spawn.breed === 'gorged') { const b = B.gorge.of(e), o = b.meal !== null && (b.mode === 'kneel' || b.mode === 'eat') ? (this.foes.get(b.meal) as { doll?: Doll | null } | undefined)?.doll : null; if (o && !this.paused) FALLEN.now?.drag(o, { x: e.p.x - Math.sin(e.yaw) * 0.5, y: e.p.y, z: e.p.z - Math.cos(e.yaw) * 0.5 }, 1.6); HUNGRY.set(e.id, { at: b.ripe !== null ? 'ripe' : b.mode === 'full' ? 'go' : b.mode === 'hunt' ? 'go' : b.mode, t: b.t, far: b.far }); this.foes.get(e.id)!.root.userData.fed = b.done ? 0 : b.had + (b.mode === 'swell' ? Math.min(1, b.t / 0.8) - 1 : 0) + (b.ripe !== null ? 0.7 * (1 - b.ripe) + 0.12 * Math.sin(s.time * 40) : 0); }
      else if (e.spawn.breed === 'tearer') { const w = B.tears.with(e); HUNGRY.set(e.id, { at: w?.hold ? 'grip' : 'go', t: (w?.t ?? 0) + (w?.b === e ? 0.75 : 0), far: B.tears.gone(e) }); } else if (e.spawn.breed === 'cur') { const g = B.curs.of(e); HUNGRY.set(e.id, { at: g.mode === 'run' ? 'go' : g.mode, t: g.t, far: g.gait }); } else if (e.spawn.breed === 'ruled') { const g = B.ruleds.of(e); HUNGRY.set(e.id, { at: g.mode, t: g.t, far: g.far }); } else if (e.spawn.breed === 'locked') { const g = B.lockeds.of(e); HUNGRY.set(e.id, { at: g.mode, t: g.t, far: 0 }); } else if (e.spawn.breed === 'thief') { const g = B.thieves.of(e); HUNGRY.set(e.id, { at: g.mode, t: g.t, far: g.far }); } else if (e.spawn.breed === 'sullen') { const g = B.sullens.of(e); HUNGRY.set(e.id, { at: g.mode, t: g.t, far: 0 }); } else if (e.spawn.breed === 'leaden') { const l = B.leads.of(e); if (!l.split) HUNGRY.set(e.id, { at: l.mode === 'up' ? 'go' : l.mode === 'lie' && l.own && l.t < 0.5 ? 'fell' : l.mode, t: l.t, far: l.far }); } else if (e.spawn.breed === 'cloven') { const c = B.clefts.of(e); HUNGRY.set(e.id, { at: c.mode === 'fight' ? 'go' : c.mode, t: c.t, far: c.far }); } else if (e.spawn.breed === 'stung') { const q = B.stings.of(e); HUNGRY.set(e.id, { at: 'go', t: q.t, far: q.far }); } }
    HEAVES.clear(); for (const w of s.breeds.rolls.all) if (w.mode === 'held') HEAVES.set(w.who, w.spin * w.r);
    for (const e of s.enemies) if (s.breeds.purses.grubs(e)) HEAVES.set(e.id, -1); else if (e.spawn.breed === 'squanderer' && e.state !== 'dormant') HEAVES.set(e.id, e.act?.id === 'fling' && e.act.n ? 0 : s.breeds.purses.left(e));
    for (const e of s.enemies) { const g = this.foes.get(e.id)!; if (e.spawn.breed) g.root.userData.thin = thinOf(s, e); g.root.visible = !film.rolling && e.state !== 'dormant' && !s.breeds.curs.hidden(e) && !s.breeds.sullens.hidden(e) && !(e.state === 'dead' && (e.p.y < s.level.killY - 40 || e.spared ? e.t > 4 : this.fx.buried(e.id))); 
      // Between ticks, unless it has been put somewhere else outright.
      const w = this.were.get(e.id), u = !w || s.cutscene || Math.hypot(e.p.x - w.x, e.p.y - w.y, e.p.z - w.z) > 2 ? 1 : k, a = u < 1 ? w! : e.p; g.root.position.set(lerp(a.x, e.p.x, u), lerp(a.y, e.p.y, u), lerp(a.z, e.p.z, u)); g.root.rotation.y = u < 1 ? w!.yaw + angDiff(e.yaw, w!.yaw) * u : e.yaw;
      const star = this.meets.double(e, film.onScreen); if (star) { g.root.visible = true; g.root.position.set(star.p.x, star.p.y, star.p.z); g.root.rotation.y = star.yaw; }
      g.enemy?.(star ?? foeNow(e), held || !star && e.still > 0 ? 0 : run); }
    const met = this.meets.name(film.onScreen); if (this.meets.changed(met)) this.hud.meet(met);
    this.arms.update(s, this.paused ? 0 : run, this.rail.cam); this.legion?.update(this.paused ? 0 : run, this.rail.cam.position, film.rolling);
    if (!s.cutscene) this.rail.follow(s, p, dt); this.legion?.draw(this.paused ? 0 : run, this.rail.cam.position, film.rolling); if (this.legion && !this.paused) { for (const b of this.legion.bursts) { this.fx.smash(b); this.audio.smash(b); } for (const k of this.legion.knocks) if (k.on === 'world') this.audio.thud(k); this.fx.fell(this.legion.knocks, this.legion.drags); this.fx.alight(this.legion.flames); }
    // A man who waits further off than this is a dozen pixels high, yet would be drawn whole, twice, through every wall between.
    // Wings five metres wide are not to stand between him and the lens.
    if (!s.cutscene) for (const e of s.enemies) if (e.wing && e.state !== 'dormant') { const g = this.foes.get(e.id)!, w = (g.root.userData.wings as { root: Object3D }[] | undefined)?.[0]?.root; if (!w) continue; const c = this.rail.cam.position, near = Math.hypot(e.p.x - c.x, e.p.y + 1.3 - c.y, e.p.z - c.z); w.visible = e.state === 'dead' || near > (w.visible ? 2.9 : 3.5) || near > Math.hypot(p.x - c.x, p.y + 1 - c.y, p.z - c.z) + 0.4; }
    if (!s.cutscene) for (const e of s.enemies) if (e.state === 'idle') { const g = this.foes.get(e.id)!; if (g.root.position.distanceToSquared(this.rail.cam.position) > 130 * 130) g.root.visible = false; }
    const stands = s.cutscene ? null : SHOW.crowd(s); if (stands) for (const e of s.enemies) { const g = this.foes.get(e.id)!; if (!e.common && g.root.visible && !SHOW.owns(s, e.id) && e.state !== 'held' && (e.state !== 'dead' || e.t < 2) && SHOW.away(e.id, stands(e.p))) g.root.visible = false; } // whoever would stand before the lens of a long finisher
    else if (s.level.horde && !s.cutscene) { const c = this.rail.cam.position, dx = p.x - c.x, dz = p.z - c.z, l = Math.hypot(dx, dz) || 1; for (const e of s.enemies) { if (e.common || e.state === 'held' || s.player.lock === e.id) continue; const x = e.p.x - c.x, z = e.p.z - c.z, u = (x * dx + z * dz) / l; if (u > -0.6 && u < Math.min(2.4, l - 0.7) && Math.abs(x * dz - z * dx) / l < 0.9) this.foes.get(e.id)!.root.visible = false; } } // and a great one with his back to it
    // Whoever is seen through is seen through with all he carries: an axe left hanging in the air is worse than none.
    if (!s.cutscene) for (const e of s.enemies) { const w = (this.foes.get(e.id)?.root.userData.blade as { bone: Object3D } | undefined)?.bone; if (w) { const off = e.state !== 'dead' && !stands && this.rail.veil(e.p.x, e.p.z) > 0.35; for (const o of w.children) if (off && o.visible) { o.visible = false; o.userData.veiled = true; } else if (!off && o.userData.veiled) { o.visible = true; o.userData.veiled = false; } } }
    if (this.vista && !s.cutscene) this.vista.frame(this.rail.cam, p, s.player.yaw, dt, (a, b) => s.world.ray(a, b, 0.2));
    this.rail.cam.updateMatrixWorld(); // the marks drawn over foes read it before the picture does
    this.stage.update(film.centre ?? s.player.p, s.level, performance.now() / 1000, s.cutscene ? run : dt, s, film.onScreen);
    this.guardians.update(s, s.cutscene || this.paused ? 0 : dt, film.centre ?? s.player.p, film.onScreen, run);
    this.stage.moving.update(s, s.cutscene ? 1 : k, performance.now() / 1000);
    for (const b of ASKS.bursts.splice(0)) this.fx.burstOn(b); for (const n of ASKS.noises.splice(0)) this.audio.noise(n); for (const j of ASKS.jolts.splice(0)) { const far = Math.hypot(j.p.x - p.x, j.p.y - p.y, j.p.z - p.z), k = j.k * Math.max(0, 1 - far / 26); if (k > 0.02 && !s.cutscene) { this.rail.kick(k * 0.7, { x: 0, y: -1, z: 0 }); this.ctl.rumble(k * 0.6 * this.rail.opts.shake); } }
    this.fx.still = this.rail.opts.reducedMotion;
    this.fx.update(s, run, dt); for (const r of this.fx.rang) this.audio.scrape(r);
    if (this.fx.elements) { this.stage.fires.splice(0, Infinity, ...this.fx.elements.glow); this.stage.kindle(film.centre ?? s.player.p); this.post.warp = this.fx.elements.shimmer(this.rail.cam, s); } this.audio.listen(this.rail.yaw, film.rolling ? this.rail.cam.position : undefined);
    if (!this.paused) this.speak(dt); this.audio.update(s, dt);
    this.hud.update(s, dt); this.hud.ink.update(this.paused ? 0 : dt, s.inCombat || !!s.guardians.active, !!s.cutscene); this.shelve(dt);
    if (!this.offered && (this.book.ready || this.book.apt) && !s.inCombat && !s.cutscene && !this.paused) { this.offered = true; this.hud.tell('You have written enough for a gift or a technique. Both are in the pause menu.', 6); }
    film.dress(this.post); if (SHOW.focus && !film.rolling) this.post.focus = SHOW.focus; this.hud.root.classList.toggle('killing', SHOW.on);
    this.steady.during(() => this.post.render(s, dt));
  }
  /** Dante's words over the foe he is ending, heard and read. */
  private speak(dt: number) { const id = this.judge.update(this.sim, dt); if (id) this.audio.verdict(id); if (this.judge.now === this.saying) return; this.saying = this.judge.now; if (this.saying) this.hud.verdict(VERDICTS[this.saying]); else { this.audio.verdict(null); if (!this.sim.cutscene) this.hud.verdict(null); } }
  onLoadError?: (error: unknown) => void;
  /** A replay can cross a guardian detour, but cannot cross into the next canto. */
  replay: string | null = null;
  onTrialEnd?: () => void;
  onEnd() { this.paused = true; }
  /** The world holds its breath while a peril of the flight waits for his answer, and lets it go when he has given it. */
  private hush = 1;
  private breath(dt: number) { const q = this.sim.perils, n = q.now, want = q.ask ? 0.2 : n && n.answer && q.left > (n.peril.kind === 'brink' ? -0.8 : -0.12) ? 0.42 : 1; return this.hush += (want - this.hush) * Math.min(1, dt * (want < this.hush ? 20 : 7)); }
  /** What is said to him on the way. */ private talk = new Talk(l => { this.hud.subtitle(l, true); if (l) { this.audio.walking = true; this.audio.line(l.who, l.text); } else this.audio.quiet(); }, id => this.wrote(this.book.heard(id)));
  /** Seconds the skip button has been held, from a press made in this scene; under nought when none was. */ private press = -1; /** Seconds of this scene. */ private since = 0; /** He is not made to watch the rest of this finisher. */ private hurry = false;
  private play(dt: number) {
    const id = this.sim.cutscene!, s = this.meets.of(id) ?? SCENES[id]; if (!s) { console.warn('missing scene', id); this.sim.endCutscene(); return; }
    if (this.director.scene !== s) { this.ctl.skip = false; this.wave = null; /* A key still held from the scene before goes on to pass this one over as well. */ this.press = this.ctl.passing(true) && this.ctl.device === 'keyboard' ? 0 : -1; this.since = 0; } this.since += dt; const skip = this.ctl.skip && (this.ctl.sure || this.since > MEANT) || this.wave === 'line'; this.ctl.skip = false;
    this.press = skip ? 0 : this.press >= 0 && this.ctl.passing() ? this.press + dt : -1; const all = this.press >= PASS || this.wave === 'all'; this.wave = null; this.hud.passing(all ? 0 : clamp(this.press / PASS, 0, 1)); if (all) this.press = -1; this.director.play(s, dt, all ? 'scene' : skip);
  }
  /** Whether the finisher now playing is to be run through. The rules are the same and every tick of them is played. */
  private passes(dt: number) { if (!this.killing(this.sim)) { this.press = -1; this.hud.passing(0); return this.hurry = false; } this.press = this.ctl.passing(true) ? Math.max(0, this.press) + dt : -1; this.hud.passing(clamp(this.press / HURRY.hold, 0, 1)); return this.hurry ||= this.press >= HURRY.hold; }
  /** He is ending a man, and his hands are not yet his own again. */
  private killing(s: Sim) { return s.player.state === 'finish' && (SHOW.rows(s) || !s.fight.freed); }
  /** What was asked for with a finger or a free mouse. */ private wave: 'line' | 'all' | null = null;
  private ask(s: Story) {
    document.exitPointerLock();
    this.hud.choose(s.choice!, o => { this.sim.choose(s.id, o); if (this.saves) try { localStorage.setItem('inferno.choices', JSON.stringify(this.sim.choices)); } catch { /* private mode */ } this.sim.player.ire = s.choice!.options.find(x => x.id === o)!.ire; this.ctl.lock(); this.director.finish(); });
  }
  // --- test hooks ---
  /** Let the bot play, unrendered, until it reaches route point `n`. */
  /** For tools: past a guardian's ground to what lies behind it. */ on(b: Bot) { return goesOn(this.sim, b); }
  ff(n: number) { const s = this.sim; this.bot ??= new Bot(s); while (this.bot.i < n && s.tick < 60 * 1800) { if (s.cutscene) s.endCutscene(); if (s.done && !this.on(this.bot)) break; for (const e of s.step(this.bot.think())) this.hud.event(e); } this.mark(); this.rail.snap(s.player.p, s.player.yaw); }
  showShot(id: string, i: number, u = 0.5) {
    // He is left standing where the scene finds him: much of a level is drawn only near him.
    const S = this.sim, at = S.level.triggers.find(t => t.zone && t.actions.some(a => a.do === 'cutscene' && a.id === id))?.zone?.c; if (at && S.cutscene !== id) { S.player.p = { ...at }; S.player.vel = { x: 0, y: 0, z: 0 }; }
    S.cutscene = id; this.director.show(SCENES[id], i, u);
  }
  info() { const i = this.r.info; return { level: this.id, state: this.sim.player.state, p: this.sim.player.p, hp: this.sim.player.hp, objective: this.sim.objective, calls: i.render.drawCalls, tris: i.render.triangles, tick: this.sim.tick }; }
}
