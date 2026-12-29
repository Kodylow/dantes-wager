/** Two fighters in the court of Dis: how bodies, blows and cloth look in motion, before the game uses them. ?frame drives it by hand, for still.mjs and film.mjs. */
import * as T from 'three/webgpu';
import { Place } from '../../src/render/arena/place.ts';
import { clipIds, makeRig, marksOf, prepare, UMBRAS, type BodyId, type Rig } from '../../src/render/assets/index.ts';
if (location.pathname.startsWith('/tools/')) { const b = document.createElement('base'); b.href = '/'; document.head.prepend(b); }
const q = new URLSearchParams(location.search), byHand = q.has('frame'), $ = <E extends HTMLElement>(s: string) => document.querySelector<E>(s)!, bar = $('#wait b'), say = (k: number) => { bar.style.width = `${Math.round(k * 100)}%`; };
const r = new T.WebGPURenderer({ antialias: true, forceWebGL: byHand || q.has('gl') }); document.body.prepend(r.domElement); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.35; await r.init(); say(0.08);
const scene = new T.Scene(); scene.background = new T.Color(0x0b0e16); scene.fog = new T.FogExp2(0x1a1c26, 0.016);
const sun = new T.DirectionalLight(0xb9cdf0, 3.4); sun.position.set(23, 19, -4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = 0.03; sun.shadow.bias = -0.0004; Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, far: 70 });
// Two lights only the fighters see much of: one behind them, one on their near side.
const rim = new T.SpotLight(0xffa25e, 90, 14, 0.6, 0.8, 1.6), key = new T.SpotLight(0xffc9a0, 46, 14, 0.5, 0.9, 1.6); scene.add(sun, sun.target, new T.HemisphereLight(0x39415a, 0x241510, 0.5), rim, rim.target, key, key.target);
const cam = new T.PerspectiveCamera(40, 1, 0.1, 160), fit = () => { r.setPixelRatio(byHand ? 1 : Math.min(devicePixelRatio, 1.75)); r.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.fov = innerWidth < innerHeight ? 58 : 40; cam.updateProjectionMatrix(); }; fit(); addEventListener('resize', fit);
const place = new Place(scene, sun); await prepare(undefined, k => say(0.1 + k * 0.4)); await place.ready; say(0.9);
const has = new Set(clipIds()), wind = new T.Vector3(0.5, 0.05, 0.4), lerp = T.MathUtils.lerp;

/** One fighter: a body that plays clips, walks where they take it, and turns to face the other. */
class Fighter {
  g: T.Group; rig: Rig; mix: T.AnimationMixer; act?: T.AnimationAction; id = ''; t = 0; len = 1; rate = 1; yaw = 0; home: string; hits: number[] = []; gone = false; big = false;
  constructor(rig: Rig, x: number, home: string) { this.rig = rig; this.g = rig.root; this.g.position.set(x, 0, 1); this.mix = new T.AnimationMixer(rig.root); this.home = home; scene.add(this.g); }
  play(id: string, rate = 1, fade = 0.12) { if (!has.has(id)) id = this.home; const a = this.mix.clipAction(this.rig.clip(id)), m = marksOf(id)!; if (this.act === a) a.stop(); a.reset().setLoop(m.loop ? T.LoopRepeat : T.LoopOnce, m.loop ? Infinity : 1); a.clampWhenFinished = true; a.play(); if (this.act && this.act !== a) this.act.crossFadeTo(a, fade, false); else if (this.act === a) a.fadeIn(fade); this.act = a; this.id = id; this.t = 0; this.len = m.dur; this.rate = rate; this.hits = [...m.hit]; }
  private way(t: number) { const p = marksOf(this.id)!.root, f = Math.max(0, Math.min(p.length - 1, t * 30)), i = Math.floor(f), j = Math.min(p.length - 1, i + 1); return [lerp(p[i][0], p[j][0], f - i), lerp(p[i][1], p[j][1], f - i)]; }
  /** Fast into the blow, then a little slower out of it. */
  step(dt: number, foe: Fighter) {
    const d = dt * this.rate, a = this.way(this.t); this.t += d; const b = this.way(this.t), s = Math.sin(this.yaw), c = Math.cos(this.yaw), x = b[0] - a[0], z = b[1] - a[1]; this.g.position.x += x * c + z * s; this.g.position.z += -x * s + z * c;
    const want = Math.atan2(this.g.position.x - foe.g.position.x, this.g.position.z - foe.g.position.z); let e = want - this.yaw; e = Math.atan2(Math.sin(e), Math.cos(e)); this.yaw += e * Math.min(1, dt * 7); this.g.rotation.y = this.yaw;
    this.mix.update(d); this.rig.bone('Root').position.set(0, 0, 0); if (this.t > this.len - 0.18 && !marksOf(this.id)!.loop && !/death/.test(this.id)) this.play(this.home, 1, 0.3);
  }
}
const hero = new Fighter(makeRig('hero'), -1.2, 'hero/idle'); hero.rig.hold('Right', 'sword'); hero.yaw = -Math.PI / 2; hero.play(hero.home);
const foes = (q.get('foe')?.split(',') as BodyId[] ?? [...UMBRAS, 'brute']).map(id => { const big = id === 'brute', f = new Fighter(makeRig(id), 1.2, big ? 'brute/idle' : 'umbra/idle'); f.big = big; f.rig.hold('Right', big ? 'axe' : 'corpse-sword'); f.yaw = Math.PI / 2; f.play(f.home); f.g.visible = false; return f; });
let foe = foes[0], turnNo = 0; foe.g.visible = true;
/** The next of the damned comes in from the dark. */
const relieve = () => { foe.g.visible = false; foe = foes[++turnNo % foes.length]; dir.copy(hero.g.position).negate().add(V.set(0, 0, 1)).setY(0); if (dir.length() < 0.3) dir.set(1, 0, 0); foe.g.position.copy(hero.g.position).addScaledVector(dir.normalize(), 5); foe.yaw = Math.atan2(foe.g.position.x - hero.g.position.x, foe.g.position.z - hero.g.position.z); foe.g.visible = true; foe.rig.reset(); foe.play(foe.big ? 'brute/walk0' : 'umbra/walk0', 1.2, 0); };

/** Sparks: a burst of short bright streaks that fall and die. */
const N = 90, sm = new T.MeshBasicMaterial({ color: new T.Color(9, 3.6, 0.9), blending: T.AdditiveBlending, depthWrite: false }), sparks = new T.InstancedMesh(new T.BoxGeometry(0.006, 0.006, 1), sm, N), sp = Array.from({ length: N }, () => ({ p: new T.Vector3(0, -9, 0), v: new T.Vector3(), life: 0 })), M = new T.Matrix4(), Q4 = new T.Quaternion(), V = new T.Vector3(), Z = new T.Vector3(0, 0, 1), S = new T.Vector3(); sparks.frustumCulled = false; scene.add(sparks); let nextSpark = 0;
const burst = (p: T.Vector3, n: number, dir: T.Vector3) => { for (let i = 0; i < n; i++) { const s = sp[nextSpark++ % N]; s.p.copy(p); s.v.set(Math.random() - 0.5, Math.random() * 0.8, Math.random() - 0.5).multiplyScalar(5).addScaledVector(dir, 2 + Math.random() * 4); s.life = 0.25 + Math.random() * 0.35; } };
const drawSparks = (dt: number) => { sp.forEach((s, i) => { if (s.life > 0) { s.life -= dt; s.v.y -= 9.8 * dt; s.p.addScaledVector(s.v, dt); } const l = s.life > 0 ? Math.min(0.22, s.v.length() * 0.03) : 0; Q4.setFromUnitVectors(Z, V.copy(s.v).normalize()); M.compose(s.p, Q4, S.set(1, 1, Math.max(l, 1e-4))); sparks.setMatrixAt(i, M); }); sparks.instanceMatrix.needsUpdate = true; };

/** An exchange: who strikes, with what, and how the other takes it. One answer for each time the blade lands. */
interface Beat { by: 'hero' | 'foe'; move: string; answer: (string | null)[]; rate?: number; early?: number; next?: number }
const AXE: Beat[] = [
  { by: 'foe', move: 'sweep', answer: ['dodgeB'], early: 0.32, next: 0.5 }, { by: 'hero', move: 'dash', answer: [null], next: 0.4 }, { by: 'foe', move: 'over', answer: ['dodgeL'], early: 0.34, next: 0.1 }, { by: 'hero', move: 'light1', answer: [null], next: 0.24 }, { by: 'hero', move: 'light2', answer: [null], next: 0.3 },
  { by: 'foe', move: 'back', answer: ['roll'], early: 0.42, next: 0.6 }, { by: 'hero', move: 'heavy', answer: ['broken'], next: 0.7 }, { by: 'hero', move: 'gathered', answer: ['deathF'], next: 4.2 },
];
const F = 'umbra/', SCRIPT: Beat[] = [
  { by: 'hero', move: 'light1', answer: ['flinchL'], next: 0.24 }, { by: 'hero', move: 'light2', answer: ['flinchR'], next: 0.24 }, { by: 'hero', move: 'light3', answer: ['flinchF', 'flinchL'], next: 0.3 }, { by: 'hero', move: 'light4', answer: ['staggerF'], next: 1.5 },
  { by: 'foe', move: 'cut', answer: ['parryL'], early: 0.16, next: 0.35 }, { by: 'hero', move: 'riposte', answer: ['staggerF'], next: 1.3 },
  { by: 'foe', move: 'high', answer: ['dodgeR'], early: 0.34, next: 0.4 }, { by: 'hero', move: 'turn', answer: ['flinchL'], next: 0.3 }, { by: 'hero', move: 'wheel', answer: ['staggerR'], next: 1.4 },
  { by: 'foe', move: 'pair', answer: ['parryR', 'parryL'], early: 0.16, next: 0.4 }, { by: 'hero', move: 'heavy', answer: ['deathB'], next: 3.4 },
];
let beat = 0, wait = 1.2, stop = 0, shake = 0, live: { b: Beat; a: Fighter; d: Fighter; n: number; told: number } | null = null, asked: string | null = null, t = 0;
const start = (b: Beat) => { const a = b.by === 'hero' ? hero : foe, d = b.by === 'hero' ? foe : hero; a.play(`${b.by === 'hero' ? 'hero' : foe.big ? 'brute' : 'umbra'}/${b.move}`, b.rate ?? (b.by === 'hero' ? 1.45 : 1.1), 0.1); live = { b, a, d, n: 0, told: 0 }; };
const tip = new T.Vector3(), dir = new T.Vector3();
const reach = () => foe.big ? 2.35 : 1.95, fight = (dt: number) => {
  // They keep the distance of a blade between them, whatever their feet did.
  dir.copy(foe.g.position).sub(hero.g.position); const gap = dir.length(); dir.normalize(); const lies = /death/.test(foe.id), far = gap > 2.6 && !live && !lies, fix = lies ? 0 : far ? Math.min(gap - reach(), dt * 1.6) : (gap - reach()) * Math.min(1, dt * (live ? 3.2 : 1.6)) * 0.5; if (!far && /walk/.test(foe.id)) foe.play(foe.home, 1, 0.3); if (!far) hero.g.position.addScaledVector(dir, fix); foe.g.position.addScaledVector(dir, -fix); for (const f of [hero, foe]) f.g.position.addScaledVector(V.set(0, 0, 1).sub(f.g.position).setY(0), dt * 0.12);
  if (!live) { if ((wait -= dt) > 0) return; if (asked) { start({ by: 'hero', move: asked, answer: Array(3).fill(/light4|heavy|rise|wheel|drive|dash|plunge|gathered/.test(asked) ? 'staggerF' : 'flinchF'), next: 1 }); asked = null; } else { if (/death|down/.test(foe.id) || foe.gone) { foe.gone = false; relieve(); beat = 0; wait = 2.6; return; } const L = foe.big ? AXE : SCRIPT; start(L[beat++ % L.length]); } return; }
  const { b, a, d } = live, hit = a.hits[live.n], who = b.by === 'hero' ? 'umbra' : 'hero', ans = b.answer[live.n], ahead = (hit - a.t) / a.rate;
  if (hit === undefined || a.id === a.home) { live = null; wait = b.next ?? 0.5; return; }
  if (b.by === 'foe' && ans && live.told === live.n && ahead <= (b.early ?? 0)) { d.play(`${who}/${ans}`, 1, 0.08); live.told++; }
  if (ahead > 0) return; live.n++; const big = /light4|heavy|riposte|drive|wheel|rise|dash/.test(b.move), met = b.by === 'hero' || /parry/.test(ans ?? '');
  if (b.by === 'hero' && ans) d.play(foe.big && has.has(`brute/${ans}`) ? `brute/${ans}` : `${F}${ans}`, 1.25, 0.05);
  if (met) { stop = big ? 0.13 : 0.075; shake = big ? 1 : 0.45; d.rig.bone('Chest').getWorldPosition(tip).addScaledVector(dir, b.by === 'hero' ? -0.22 : 0.3); if (b.by === 'foe') hero.rig.bone('RightGrip').getWorldPosition(tip).y += 0.35; burst(tip, big ? 44 : 22, V.copy(dir).multiplyScalar(b.by === 'hero' ? 1 : -1).clone()); }
  if (live.n >= a.hits.length) { live = null; wait = (b.next ?? 0.5) / (b.by === 'hero' ? 1.2 : 1); }
};
let az = +(q.get('cam') ?? 0.35), el = 0.09, rad = +(q.get('rad') ?? 4.7), idle = 9, look = new T.Vector3(0, 1.05, 1);
const held = q.get('pose')?.split(',').map(x => x.split('@'));
const settle = () => { [hero, foe].forEach((p, i) => { p.mix.stopAllAction(); const a = p.mix.clipAction(p.rig.clip(held![i][0])), t1 = +held![i][1]; a.reset().play(); p.g.rotation.y = p.yaw; p.g.position.x = (i ? 1 : -1) * +(q.get('gap') ?? 1); for (let k = 24; k >= 0; k--) { a.time = Math.max(0, t1 - k / 60); p.mix.update(0); p.rig.bone('Root').position.set(0, 0, 0); p.rig.update(1 / 60, wind, 0); } }); };
const step = (dt: number) => {
  t += dt; place.update(t, r); shake = Math.max(0, shake - dt * 5); drawSparks(dt);
  if (!held) { if (stop > 0) stop -= dt; else { fight(dt); hero.step(dt, foe); foe.step(dt, hero); } hero.rig.update(dt, wind, 0); foe.rig.update(dt, wind, 0); }
  look.lerp(V.copy(hero.g.position).add(foe.g.position).multiplyScalar(0.5).setY(1.02), held ? 1 : Math.min(1, dt * 4)); if ((idle += dt) > 4 && !held) az += dt * 0.07;
  cam.position.set(look.x + Math.sin(az) * Math.cos(el) * rad, Math.max(0.25, look.y + Math.sin(el) * rad), look.z + Math.cos(az) * Math.cos(el) * rad); cam.position.x += Math.sin(t * 71) * shake * 0.03; cam.position.y += Math.sin(t * 93) * shake * 0.03; cam.lookAt(look);
  rim.position.set(look.x - Math.sin(az + 0.7) * 5, 4, look.z - Math.cos(az + 0.7) * 5); rim.target.position.copy(look); key.position.set(look.x + Math.sin(az - 0.9) * 5, 3.2, look.z + Math.cos(az - 0.9) * 5); key.target.position.copy(look);
};
addEventListener('pointermove', e => { if (e.buttons && e.target === r.domElement) { idle = 0; az -= e.movementX * 0.006; el = Math.min(1.1, Math.max(-0.12, el + e.movementY * 0.004)); } }); r.domElement.addEventListener('wheel', e => { e.preventDefault(); idle = 0; rad = Math.min(11, Math.max(2.2, rad * Math.exp(e.deltaY * 0.001))); }, { passive: false });
if (held) settle();
if (byHand) { $('#wait').remove(); step(1 / 60); await r.compileAsync(scene, cam); Object.assign(window, { ready: true, go: async (n: number) => { for (let i = 0; i < n; i++) step(1 / 60); r.render(scene, cam); await new Promise(f => requestAnimationFrame(f)); } }); }
else {
  const nav = $('nav'), names: Record<string, string> = { light1: 'Cut', light2: 'Backhand', light3: 'Double cut', light4: 'Chop', rise: 'Rising cut', wheel: 'Wheel', drive: 'Lunge', heavy: 'Heavy', gathered: 'Great blow', dash: 'Running cut', plunge: 'Plunge' }; nav.append(...Object.entries(names).filter(([k]) => has.has(`hero/${k}`)).map(([k, n]) => { const b = document.createElement('button'); b.textContent = n; b.onclick = () => { asked = k; wait = Math.min(wait, 0.05); }; return b; })); nav.hidden = false;
  step(1 / 60); await r.compileAsync(scene, cam); say(1); const w = $('#wait'); w.style.opacity = '0'; w.style.pointerEvents = 'none'; let last = performance.now(); r.setAnimationLoop(now => { step(Math.min(0.04, (now - last) / 1000)); last = now; r.render(scene, cam); });
}
