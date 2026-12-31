import { Group, type Object3D, type Skeleton, type SkinnedMesh, type Texture } from 'three/webgpu';
import type { Enemy, Player } from '../sim/sim.ts';
import type { BreedId } from '../sim/breeds/moves.ts';
import type { EnemyKind } from '../sim/types.ts';
import type { Pose } from '../story/types.ts';
import { Actor, type Heed } from './body/actor.ts';
import { CAST } from './body/cast.ts';
import { Claw, Harpy, Neutral } from './body/harpy.ts';
import { Hound } from './body/hound.ts';
import { Thief } from './body/thief.ts';
import { DUEL } from './body/scene.ts';
import { wearOf } from './body/wear.ts';
import { DEVILS, ready, SINNERS, UMBRAS, type BodyId } from './assets/index.ts';
import { cavalcante } from './body/cavalcante.ts';
import { lovers } from './body/lovers.ts';
import { geryon, ulysses, vigna } from './body/odd.ts';
import type { SkinLook } from './body/skin.ts';

/** Every body on screen is a Rig. Animation is a pure function of sim state, so it can never change gameplay.
 *  Game code moves `root` (position, yaw) first, then calls player, enemy or pose once a frame. `root` must sit directly in the scene. */
export interface Rig { root: Object3D; player?(p: Player, dt: number): void; enemy?(e: Enemy, dt: number): void; /** `how`: what he looks at and where he puts his left hand, in the world. */ pose(p: Pose, time: number, how?: How): void; /** He has reached a checkpoint. */ pray?(): void; /** He has killed one of them. */ slew?(): void }
export type How = Heed;

export const makePlayer = (): Rig => new Actor(CAST.player());

/** The player and shadow stand-ins share skeletons and cloth maps. Retire each once.
 *  Keep the material library and source models available for the next load. */
export function releasePlayer(player: Rig) {
  const skin = new Set<Skeleton>(), maps = new Set<Texture>();
  player.root.traverse(o => {
    const m = o as SkinnedMesh;
    if (!m.isMesh) return;
    if (m.isSkinnedMesh && m.skeleton) skin.add(m.skeleton);
    const cloth = m.userData.cloth as { tex: Texture; back: Texture } | undefined;
    if (cloth) { maps.add(cloth.tex); maps.add(cloth.back); }
    m.dispose();
  });
  for (const s of skin) s.dispose();
  for (const map of maps) map.dispose();
}

/** Umbrae come in three makes, chosen by their name in the level so that each is always itself; without one they are dealt in turn. The sim knows only the one kind. */
const UMBRAE = ['umbra', 'umbra-headsman', 'umbra-reaper']; let dealt = 0;
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return ((h ^ h >>> 13) >>> 0); };
/** Who strikes next, by the sim's own word, for the sign its body gives. */
export const foretell = (o: { id: string; in: number } | null | undefined) => { DUEL.omen = o ?? null; };
export const makeEnemy = (k: EnemyKind, id?: string, soul = false, breed?: BreedId, /** His place among those he stands with. */ seat?: number): Rig => { if (k === 'hound') return new Hound(); const n = id === undefined ? dealt++ : hash(id), d = (CAST[k === 'umbra' ? UMBRAE[n % 3] : k] ?? CAST.umbra)(); if (k === 'cherub' && ready('cherub')) return new Actor({ ...d, skin: 'cherub' as BodyId, scale: 1.22, glow: 0xff7a24 }, n); if (breed === 'seer' && ready('farseer')) return new Actor({ ...d, skin: 'farseer' as BodyId, scale: 1, glow: 0xe8f0ff }, n); if (breed === 'seer' && ready('umbra-hood')) return new Actor({ ...d, skin: 'umbra-hood', scale: 1.06, glow: 0xe8f0ff }, n); if (k === 'archer' && ready('archer')) return new Actor({ ...d, skin: 'archer' as BodyId }, n); if (breed === 'hurler' && ready('hurler')) return new Actor({ ...d, skin: 'hurler' as BodyId }, n); /* "Be silent, thou accursed wolf" (7.8): the great ones of Avarice are of the kin of Plutus. */ if (k === 'brute' && !breed && ready('plutus')) return new Actor({ ...d, skin: 'plutus' as BodyId }, n); if (breed === 'roller' && ready('roller')) return new Actor({ ...d, skin: 'roller' as BodyId, glow: 0xffb040 }, n); if (breed === 'gorged' && ready('gorged')) return new Actor({ ...CAST.brute(), skin: 'gorged' as BodyId, glow: 0xb8c8ff }, n); if (k !== 'umbra') return new Actor(d, n);
  if (breed === 'harpy' && ready('harpy' as BodyId) && ready('wings')) return new Harpy(n);
  if (breed === 'claw' && ready('claw' as BodyId) && ready('wings')) return new Claw(n);
  if (breed === 'neutral' && ready('umbra-hood') && ready('wings')) return new Neutral(n);
  if (breed === 'thief' && ready('thief') && ready('serpent')) return new Thief(n);
  // Whom the wind has are hooded, and all alike; the sheets that stream from them are the level's to draw.
  const own = breed === 'clasped' ? (/[13579]$/.test(id ?? '') ? 'clasped-a' : 'clasped-b') : breed === 'ram' ? (/[13579]$/.test(id ?? '') ? 'ram-a' : 'ram-b') : breed === 'cur' || breed === 'sullen' ? 'carried' : breed === 'locked' ? 'ruled' : breed; if (own && own !== 'claw' && own !== 'harpy' && own !== 'seer' && own !== 'thief' && own !== 'neutral' && ready(own)) { const a = new Actor({ ...CAST.umbra(), skin: own as BodyId, scale: 1.02, glow: breed === 'clasped' || breed === 'entombed' ? 0xff6a48 : 0xb8c8ff }, n); /* He wears the body of one who fights with a sword, and has none. */ if (breed === 'cur' || breed === 'sullen' || breed === 'locked') a.skin!.blade.clear(); /* Black with what he lies in. */ if (breed === 'sullen') (a.look as SkinLook).fire = -0.9; return a; }
  if (breed && ready('umbra-hood')) return new Actor({ ...CAST.umbra(), skin: 'umbra-hood', scale: breed === 'clasped' ? 1.1 : 1.02, glow: breed === 'clasped' ? 0xff6a48 : 0xb8c8ff }, n);
  // Where the devils are, they do the fighting; `soul` is one of the dead under his punishment, and stays a man.
  const devils = soul || id && SINNERS.test(id) ? [] : DEVILS.filter(b => ready(b)); /* One in seven is a captain in full plate. */ if (devils.length && ready('captain') && (id === 'captain' || n % 7 === 3)) return new Actor({ ...CAST.umbra(), skin: 'captain' as BodyId }, n); if (devils.length) return new Actor({ ...CAST.umbra(), skin: devils[n % devils.length] as BodyId, scale: 1.06 }, n);
  // Three heads on three builds: a hood, a skull, a cowl.
  const skin = UMBRAS[(seat ?? n + Math.floor(n / 3)) % UMBRAS.length], wear = wearOf(seat ?? n); return new Actor(ready(skin) ? { ...d, skin, wear, scale: (d.scale ?? 1) * wear.tall } : d, n); };
const ODD: Record<string, () => Rig> = { cherub: () => makeEnemy('cherub', 'cherub'), geryon, vigna, ulysses, hound: () => new Hound() };
const ALIAS: Record<string, string> = { pier: 'vigna', 'pier della vigna': 'vigna', 'filippo argenti': 'argenti', satan: 'lucifer', dis: 'lucifer', angel: 'messenger', diomed: 'ulysses', player: 'dante' };
/** Everyone the cutscenes can call for. */
export const FIGURES = [...Object.keys(CAST).filter(k => k !== 'player'), ...Object.keys(ODD)];
/** Cutscene cast by name. Unknown names give a hooded shade.
 *  Origin is the ground under the feet, except lucifer, whose origin is the ice at his breast. Rough heights in metres: minos 4.9, charon 2.4, plutus 3.6, malacoda 2.9, antaeus 12.5, lucifer 20 above the ice, geryon 12 long. */
export const makeFigure = (who: string): Rig => { const id = who.toLowerCase(), n = ALIAS[id] ?? id; const two = n === 'francesca' ? lovers() : n === 'paolo' && ready('lovers') ? { root: new Group(), pose: () => {} } : n === 'cavalcante' ? cavalcante() : null; /* He is in her figure. */ return two ?? ODD[n]?.() ?? new Actor((n !== 'player' && CAST[n] || CAST.shade)()); };
