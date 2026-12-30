import { Group, type Vector3 } from 'three/webgpu';
import type { Emperor } from '../../../sim/guardians/emperor.ts';
import type { Sim } from '../../../sim/sim.ts';
import type { EmperorPart } from '../emperor.ts';
import { Deep, fallen, mist } from './place-deep.ts';
import { Fast } from './place-fast.ts';
import { Flank } from './place-flank.ts';
import { Lake } from './place-lake.ts';
import { carving, going, lid, Rim } from './place-rim.ts';
import { Ceiling } from './place-sky.ts';
import { Glass } from './place-sphere.ts';
import { Stars } from './place-stars.ts';
import { dark, halo, mine, now, swell, tone, torn, falls } from './place-stuff.ts';

/** The key of each hour: the depth of the ice, what is white, the air before the far walls, the light behind him, the light that comes from him. The fog and the lamps are the storm's; these are chosen to stand in it. */
type Key = Record<'deep' | 'white' | 'air' | 'halo' | 'heart', [number, number, number]> & { /** Milk in the ice, for the hours that bleach it. */ milk?: [number, number, number]; /** Its blue gone to bone, 0 to 1. */ bleach?: number };
const KEYS: Record<'fog' | 'pale' | 'red' | 'black' | 'eyes' | 'stars' | 'beast' | 'wound' | 'fall' | 'glass' | 'night', Key> = {
  fog: { deep: [0.7, 0.8, 0.95], white: [0.75, 0.8, 0.86], air: [0.05, 0.065, 0.08], halo: [0.26, 0.31, 0.35], heart: [0, 0, 0] },
  pale: { bleach: 0.9, milk: [0.105, 0.107, 0.104], deep: [1.3, 1.33, 1.3], white: [1.36, 1.22, 1.06], air: [0.19, 0.2, 0.203], halo: [0.58, 0.6, 0.6], heart: [0, 0, 0] },
  red: { deep: [0.95, 0.55, 0.5], white: [0.78, 0.55, 0.49], air: [0.09, 0.028, 0.02], halo: [0.85, 0.17, 0.06], heart: [0.9, 0.1, 0.03] },
  black: { deep: [0.35, 0.5, 0.5], white: [0.16, 0.21, 0.22], air: [0.005, 0.009, 0.01], halo: [0.035, 0.075, 0.075], heart: [0, 0, 0] },
  eyes: { deep: [0.62, 0.72, 0.85], white: [0.55, 0.63, 0.73], air: [0.03, 0.04, 0.055], halo: [0.2, 0.27, 0.36], heart: [0, 0, 0] },
  stars: { deep: [0.8, 0.58, 0.48], white: [0.55, 0.45, 0.41], air: [0.065, 0.027, 0.016], halo: [0.5, 0.19, 0.06], heart: [0, 0, 0] },
  beast: { deep: [0.6, 0.5, 0.52], white: [0.98, 0.98, 0.97], air: [0.085, 0.018, 0.015], halo: [0.8, 0.075, 0.04], heart: [1.9, 0.1, 0.05] },
  wound: { deep: [0.85, 0.75, 0.6], white: [0.6, 0.59, 0.58], air: [0.035, 0.032, 0.034], halo: [0.32, 0.24, 0.13], heart: [2.2, 1.25, 0.42] },
  fall: { deep: [0.5, 0.75, 1], white: [0.2, 0.25, 0.3], air: [0.02, 0.035, 0.055], halo: [0.1, 0.13, 0.16], heart: [0, 0, 0] },
  glass: { deep: [0.62, 0.88, 1.12], white: [0.62, 0.7, 0.8], air: [0.012, 0.026, 0.045], halo: [0.1, 0.14, 0.18], heart: [0, 0, 0] },
  night: { deep: [0.6, 0.7, 0.9], white: [0.6, 0.68, 0.85], air: [0.02, 0.035, 0.06], halo: [0, 0, 0], heart: [0, 0, 0] },
};
const keyOf = (g: Emperor): Key => g.phase === 'gales' ? KEYS[g.beat === 'still' ? 'fog' : g.faces[0]] : g.phase === 'eyes' ? KEYS[g.act?.kind === 'stars' || g.embers.length > 2 ? 'stars' : 'eyes'] : g.phase === 'beast' || g.ride?.id === 'lift' ? KEYS.beast : g.phase === 'wound' ? KEYS.wound : g.phase === 'descent' ? (g.ride?.id === 'turn' && g.ride.step === 2 ? KEYS.glass : KEYS.fall) : g.phase === 'sphere' || g.phase === 'rise' ? KEYS.glass : g.phase === 'won' ? KEYS.night : KEYS.fog;

/** Cocytus round him, the roof over it, the hollow under it, and the way down his side. All of it is made at the start; the rules only turn the clocks it moves by. */
export function emperorPlace(_g: Emperor, _sim: Sim): EmperorPart {
  const root = new Group(), top = new Group(), lake = new Lake(), rim = new Rim(), stars = new Stars(), deep = new Deep(), flank = new Flank(), sky = new Ceiling(), fast = new Fast(), glass = new Glass(_g); let time = 0, rip = 0; top.add(sky.mesh, lake.root, rim.root, stars.root, fast.root, deep.hole); /* The light turns the pipe's own meshes on and off, so the slabs are put away by what holds them. */ const slabs = new Group(); slabs.add(rim.blades); root.add(top, slabs, deep.bits, flank.root, glass.root);
  void carving('dead').then(g => { glass.drown(g); lake.shut(g.slice(0, 3)); }).catch(e => console.error('the dead are missing', e));
  return { root, update(s, dt) {
    const g = _g, me = g.mine(s.player.p), p = g.phase, down = p === 'descent', turning = g.ride?.id === 'turn', won = p === 'won', small = p === 'sphere' || p === 'rise', gather = turning && g.ride!.step === 2, lift = g.ride?.id === 'lift' && g.ride.step > 0, ripped = lift || p === 'beast' || p === 'wound' || down; time += dt; now.value = time; dark.value = g.dark;
    // The lake tears as the arm comes up out of it, and stays torn.
    rip = ripped ? Math.min(1, rip + dt / 2.2) : 0; torn.value = p === 'wound' || down ? 1 : rip * rip * (3 - 2 * rip); swell.value = down ? 1 : Math.max(0, Math.min(1, (p === 'wound' ? 14 + g.heave : g.heave) / 38)); lid.value = down ? turning ? g.drop.y + 6 : g.drop.lid : 200; going.value = down ? 1 : 0; fallen.value = down && !turning ? g.drop.y : 999;
    const K = keyOf(g), q = 1 - Math.exp(-dt * 1.8), to = (v: Vector3, a: [number, number, number], k = 1) => { v.x += (a[0] * k - v.x) * q; v.y += (a[1] * k - v.y) * q; v.z += (a[2] * k - v.z) * q; }; to(tone.deep.value, K.deep); to(tone.white.value, K.white); to(tone.air.value, K.air); tone.bleach.value += ((K.bleach ?? 0) - tone.bleach.value) * q; to(tone.milk.value, K.milk ?? [0, 0, 0]); to(halo.value, K.halo); to(tone.heart.value, K.heart, p === 'wound' ? g.light : 1); to(mist.value, K.air, 1.3); if (down || won || small) tone.heart.value.set(0, 0, 0); tone.high.value = p === 'wound' ? 100 + g.heave : p === 'beast' ? 30 : 70;
    { /* The lake gives more light the nearer he comes. */ const near = Math.max(0, Math.min(1, (300 - me.z) / 130)), m = mine.value; m.set(me.x, me.z, me.y < 8 ? 0.4 + 0.6 * near : 0, 1); } falls.value.set(me.x, me.y + 1, me.z, down && !turning || g.clasp ? 1 : 0); top.visible = !won && !down && !small; rim.low.visible = p === 'sleep' || p === 'mill' || p === 'gales'; rim.wave.visible = swell.value > 0.02; deep.hole.visible = torn.value > 0; deep.bits.visible = torn.value > 0 && !won && !turning; slabs.visible = !won && !small && !gather; flank.way.visible = down && !gather; flank.under.visible = won || down && g.drop.y < -30 && !gather || p === 'rise'; sky.update(g, dt, top.visible); lake.update(g, dt, me); stars.update(g, dt); fast.update(g, dt); { const over = glass.update(g, dt); flank.lend(p === 'rise' ? over ?? 0 : 0, won || down || over !== null && over < 90); } flank.update(me.x, me.y, me.z, g.drop);
  } };
}
