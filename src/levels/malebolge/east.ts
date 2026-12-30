import { at, zone } from '../kit.ts';
import type { Trigger } from '../../sim/types.ts';
import { dikeTop, dikeZ, ditch, REEK, REEK_REST, SHIFT } from './layout.ts';
import type { Build } from './parts.ts';

/** 18.52, checked against the poem in tests/levels/malebolge.test.ts. */
export const VENEDICO = '“Unwillingly I tell it.”';
/** 18.108 and 18.125. */
export const REEKS = '“And with the eyes and nostrils wages war.”', ALESSIO = '“The flatteries have submerged me here below”';
/** 19.19-20: why Dante knows how. */
export const FONT_BROKEN = '“And one of which, not many years ago, I broke for some one, who was drowning in it”';
/** What is heard from under each broken font: 19.53, 19.69, 19.80. */
export const FONTS: Record<number, string> = { 2: '“Know that I vested was with the great mantle”', 3: '“And here have been in this way upside down”' };
/** What is left of the arcade the arch once carried, along the lip of the second dike. Nothing on it can be climbed: the way on is over it. One bay has come down, so that whoever stands on the height sees where he will fall. */
const GAP = -58 + 116 / 13 * 7.5;
function arcade(k: Build) {
  const tops = [6.4, 9.6, 8.2, 11.4, 9.2, 9.2, 10.6, 0.4, 9.8, 12.2, 7.6, 5.2, 8.8], w = 116 / tops.length;
  tops.forEach((t, i) => {
    const x = -58 + w * (i + 0.5), pier = Math.max(t, tops[i + 1] ?? t) + 0.9; k.slab(x, t, -80.7, w, 1, t + 9, { skin: 'masonry' });
    for (const y of [-2.4, 3.4]) if (y < t) k.slab(x, y, -80.05, w - 2.2, 0.5, 0.45, { skin: 'masonry' });                         // the two string courses, too thin to stand on in a run
    if (i < tops.length - 1) k.slab(x + w / 2, pier, -80.6, 2, 2.4, pier + 9, { skin: 'masonry' });
  });
}
/** Arrival and ditches 1 to 4, near x = 0. */
export function east(k: Build) {
  // --- Arrival: Geryon shakes them down at the foot of the wall (18.19-21) ---
  k.slab(0, 0, 17, 92, 46, 26, { climb: true }); k.slab(0, 70, 46, 160, 12, 96, { skin: 'rock' });
  for (const [x, z, w, d, h, a] of [[-9, 24, 6, 4, 3.4, 0.4], [8, 27, 5, 6, 5, -0.3], [13, 14, 4, 3, 2.2, 0.8], [-14, 11, 5, 5, 4.2, 0.2]]) k.slab(x, h, z, w, d, h + 1, { yaw: a });
  k.wall(0, 0, 14, 9, 0.7, 1); k.wall(1, 0, 6, 8, 0.7, 0.9);
  // What is left of a parapet along the brink, broken through where the road goes down.
  for (const [x, w, h, a] of [[-41, 6, 1.7, 0], [-35.4, 4.6, 0.9, 0], [-29, 5, 1.3, 0], [-20.5, 5.4, 2.1, 0], [-16.4, 2.6, 0.8, 0], [-13.2, 1.8, 0.5, 0.35], [8.6, 2, 0.6, -0.3], [12.4, 3.4, 1.2, 0], [17.4, 5.8, 2.2, 0], [26, 5, 0.7, 0], [33.4, 6.4, 1.6, 0], [41, 5, 1.1, 0]]) k.slab(x, h, -4.6 + (a ? 1.1 : 0), w, 1.3, h + 0.2, { skin: 'masonry', yaw: a });
  k.scene('malebolge-arrival', 0, 0, 32, 20, 12); k.go('run', 0, 0, 20); k.go('run', 0, 0, 0);

  // --- 1. Panders and seducers: two files driven by the lash. Keep moving. ---
  const a = ditch(1); k.bed(a, [43, -20]);
  for (let i = 0; i < 4; i++) k.slab(0, 0.4 * (i + 1), a.za - 1.25 - i * 2.5, 5, 2.5, i < 2 ? 21 : 3.5, { climb: i < 2 });
  // Two roads. High: stones over their heads, quick, and straight into the men with the scourges. Low: into the files themselves,
  // "even as the Romans" on the bridge (18.28-33): one side runs left to right, the other back. Go with them. Whoever lags is whipped.
  for (const [x, t, z] of [[-4, 0.8, -21.5], [-8, -0.4, -27]]) k.slab(x, t, z, 3, 3, 14);
  k.slab(1, -2.6, -32, 13, 4.4, 14); k.foe('lash3', 'scourger', 1, -2.6, -32, 'lash3');                                   // both high chains end on his table
  k.slab(-6.4, 1.2, -10.7, 5.4, 2.6, 21.2, { climb: true }); k.go('run', 0, 1.2, -11.2); k.go('run', -6, 1.2, -10.9);
  k.leaps.push({ zone: zone(-7.4, 2.7, -10.9, 3.6, 4, 3.4), to: at(-10, a.floor, -14.5) }); k.go('leap', -10, a.floor, -14.5);
  k.slab(-15.5, a.floor + 4.4, -21, 85, 3, 6); k.slab(45.5, a.floor + 4.4, -21, 25, 3, 6);                                // the stony middle, with one gate
  k.slab(-15.5, a.floor + 4.4, -22.7, 85, 0.6, 5, { climb: true });                                                       // whoever falls beyond it can get back
  k.river(zone(-12, a.floor + 1, -14.5, 92, 3.4, 8), at(3.2, 0, 0), { id: 'file-out' }); k.river(zone(0, a.floor + 1, -28, 116, 3.4, 8), at(-3.2, 0, 0), { id: 'file-back' });
  k.strikes.push({ id: 'scourge', every: 1.9, warn: 0.85, radius: 1.5, damage: 9, zone: zone(0, a.floor + 1.5, -21.5, 116, 5, 21) });
  for (const x of [-3, 4, 11, 19]) k.go('run', x, a.floor, -15); k.go('run', 27, a.floor, -15); k.go('run', 30, a.floor, -21); k.go('run', 28, a.floor, -27); for (const x of [18, 8, -2, -12, -23]) k.go('run', x, a.floor, -28); k.go('run', -33, a.floor, -28);
  k.up(-35, a.floor + 7, -33, 5, 4, 7, 'rock'); k.up(-35, -4, -35.6, 5, 1.2, 16);
  k.slab(4.5, -1, -21, 2.6, 2.6, 14); k.slab(8, -2.4, -26.5, 2.6, 2.6, 14);      // the other way over
  k.dike(1, dikeZ(1), -58, 58);
  // Out of the file and up behind the drivers: a roof, a beam, and one of them walking underneath.
  k.scene('malebolge-jason', -38, -4, -42, 40, 9); k.go('run', -35, -4, -41); k.slab(-30, 1.2, -43, 5, 6, 6, { climb: true, skin: 'masonry' }); k.go('climb', -30, 1.2, -43);
  k.slab(-21.5, 0.6, -43, 12, 1.2, 0.8, { skin: 'masonry' }); k.slab(-21.5, 0.6, -43, 1.6, 1.8, 5, { climb: true, skin: 'masonry' }); k.go('run', -21.5, 0.6, -43); k.go('run', -13, -0.8, -43); k.go('run', -8, -4, -43);
  k.triggers.push({ id: 'in-file', zone: zone(0, a.floor + 1.5, -21, 116, 4, 30), delay: 1.5, actions: [{ do: 'strikes', id: 'scourge', on: true }, { do: 'objective', text: 'Go with the files. Do not stand still' }] },
    { id: 'file-cp', zone: zone(6, a.floor + 1.5, -15, 6, 4, 9), actions: [{ do: 'checkpoint' }] },
    { id: 'out-of-file', after: 'in-file', zone: zone(0, -2.5, -43, 116, 5, 13), actions: [{ do: 'strikes', id: 'scourge', on: false }] },
    { id: 'venedico', zone: zone(44, a.floor + 1.5, -30, 7, 4, 7), interact: 'Look at the one who hides his face', actions: [{ do: 'hint', text: VENEDICO }] });
  k.foe('lash1', 'scourger', 3, -4, -45, 'lash', { patrol: [at(3, -4, -45), at(-9, -4, -45)] }); k.foe('lash2', 'umbra', 24, -4, -41, 'lash2');
  k.hint('h-parry', -10, -3, -42, 'They turn a blade that comes from in front. Wait for the blow, and parry it.');
  k.wall(8, -4, -43, 0.7, 12, 1); k.wall(-13, -4, -43, 5, 5, 3.2, { climb: true });
  k.go('fight', 4, -4, -43); k.go('run', 13, -4, -43);
  k.parapet(1, 0, 12, true, false); k.parapet(1, -38, 12, false, true); k.street(1, 13, 1, 'a', 'way'); k.dx = SHIFT[2]; k.go('run', 14, -4, -46);

  // --- 2. Flatterers: the first lie, told where it is safe. The fair ledge is not there. ---
  const b = ditch(2); k.low = b.floor;
  k.step(14, -4.4, -55.5); k.up(14, 3.6, -62.5, 6, 4, 20);
  k.falseStone(14, 2.8, -69.6, 3.4, 3.4);
  k.slab(14, -1.5, -69.5, 5, 5, 14);                                                                                // whoever trusts it lands here
  k.step(8.4, 2.2, -67.4); k.dx = 0;
  // "No place suffices to give us sight of it, without ascending the arch's back" (18.109-111). So up the last pier of that arch, with the breath of the place coming up
  // behind: it "with the eyes and nostrils wages war" (18.108). It waits under the balcony while he is held there, and then comes on.
  const px = 6, pz = -65, top = 19.4; k.step(24.4, 1.4, -66.4, 3, 3); k.step(18.4, 0.6, -65.4, 3, 3);
  k.slab(px, top, pz, 9, 9, top - b.floor + 4, { skin: 'masonry' });
  const shelf = (x: number, t: number, z: number, w = 3.6, dd = 3.6) => { k.slab(x, t, z, w, dd, 1.6, { skin: 'masonry' }); k.go('run', x, t, z); };
  shelf(12.3, 1.4, pz); shelf(12.3, 3.4, -58.7); shelf(px, 5.4, -58.7);
  k.falseStone(-0.4, 6.2, -58.7, 3.4, 3.4);                                                                          // the next step round, and it flatters
  k.step(0.6, 6.4, -53.2, 2.8, 2.8, 34); k.step(-6, 7.6, -56.6, 2.8, 2.8, 36);                                       // the true one swings out over the drop
  k.slab(-2, 8.6, pz, 7, 8.6, 2.2, { skin: 'masonry' }); k.go('run', -2.4, 8.6, -62.6); k.wall(-5.2, 8.6, pz, 0.5, 8.6, 1);
  k.foe('fawn1', 'umbra', -1, 8.6, -68, 'fawn', { dormant: true, guise: 'drenched', yaw: 0 }); k.foe('fawn2', 'umbra', -3.4, 8.6, -68, 'fawn', { dormant: true, yaw: 0 }); k.go('fight', -2, 8.6, -65);
  shelf(-0.6, 10.4, -71.6); shelf(px, 12.4, -71.3);
  k.falseStone(12.4, 13.2, -71.3, 3.4, 3.4); k.slab(px, top, -69.75, 3, 0.7, top - 12.4, { climb: true, skin: 'rock' }); k.go('climb', px, top, -68);
  const reek = (id: string, y: number, o: Partial<Trigger>) => { k.gaze(zone(5, (y - 40) / 2, pz, 42, y + 40, 29), undefined, { id, rest: 0, warn: 0, on: 1, dps: 26, off: true }); k.triggers.push({ id: 'to-' + id, ...o, actions: [{ do: 'switch', id, on: true }] }); };
  REEK.forEach((y, i) => reek(`reek${i}`, y, { after: i === REEK_REST ? ['fawned', `to-reek${i - 1}`] : i ? `to-reek${i - 1}` : 'reek', delay: i === REEK_REST ? 5 : i > REEK_REST ? 3.8 : 2.8 }));
  k.triggers.push({ id: 'reek', zone: zone(12.3, 2.9, pz, 4, 4, 4), actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'objective', text: 'Climb. It is coming up' }, { do: 'hint', text: REEKS }] },
    { id: 'fawn', zone: zone(-2, 10, pz, 6, 4, 8), actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'spawn', group: 'fawn' }] }, { id: 'fawned', cleared: 'fawn', after: 'fawn', actions: [{ do: 'checkpoint' }, { do: 'heal' }] },
    { id: 'alessio', zone: zone(px, top + 1.5, pz, 9, 4, 9), actions: [{ do: 'hint', text: ALESSIO }] });
  k.go('run', px, top, -65); k.leaps.push({ zone: zone(px, top + 1.5, -68.6, 9, 4, 3.8), to: at(GAP, -8, -86.5) }); k.go('leap', GAP, -8, -86.5);
  k.dike(2, dikeZ(2), -58, 58); arcade(k);
  k.go('run', 0, -8, -87);

  // --- 3. Simonists: down among the burning feet. ---
  const c = ditch(3), fl = c.floor; k.bed(c, null); k.slab(-16, c.outer, c.za - 0.5, 4, 1, 20, { climb: true });
  k.go('run', -10, -8, -88);
  k.slab(-10, -7.6, -96, 2.4, 5, 20.4, { climb: true }); k.go('run', -10, -7.6, -97);
  k.leaps.push({ zone: zone(-10, -6, -97, 4, 4, 5), to: at(-10, fl, -107) }); k.go('leap', -10, fl, -107);
  for (const [x, z] of [[-20, -103], [-3, -112], [-16, -112], [-52, -98], [24, -118]]) k.slab(x, fl + 0.9, z, 2.6, 2.6, 1.4, { skin: 'marble' });    // font rims
  k.jet(zone(-3, fl + 2.5, -112, 2.4, 5, 2.4), { rest: 1.8, warn: 0.9, on: 1.1, phase: 0.9, id: 'soles1' });
  // An open field, solved in any order. Three fonts, each held in its own way: by a guard, by burning oil, by height.
  // To break one stops its fire and lifts one of three stones on the far side. The way out is all three.
  const broke = (n: number, x: number, y: number, z: number, text: string | null, o: { cleared?: string } = {}, quench: string[] = []) => {
    k.triggers.push({ id: `font${n}`, zone: zone(x, y + 1.5, z, 4, 4, 4), interact: 'Break the font', ...o, actions: [{ do: 'checkpoint' }, { do: 'heal' }, text ? { do: 'hint', text } : { do: 'cutscene', id: 'malebolge-nicholas' }, { do: 'switch', id: `stone${n}`, on: true }, ...quench.map(id => ({ do: 'switch', id, on: false } as const))] }); k.go('interact', x, y, z, 1.2);
  };
  // The guarded font: a fight on a stone table, with an archer over it.
  k.slab(8.5, fl + 2.6, -112, 12.4, 13, 2.6, { climb: true, skin: 'masonry' }); k.slab(8.5, fl + 7, -121.4, 4, 3, 7, { climb: true, skin: 'masonry' });
  k.foe('simony1', 'umbra', 6.5, fl + 2.6, -115, 'simony'); k.foe('simony2', 'umbra', 12.5, fl + 2.6, -115, 'simony2', { dormant: true }); k.triggers.push({ id: 'simony2', cleared: 'simony', actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'spawn', group: 'simony2' }] }); k.foe('simony3', 'archer', 8.5, fl + 7, -121.4, 'simony');
  k.go('run', 0.4, fl, -109.5); k.go('climb', 4.1, fl + 2.6, -110); k.go('fight', 8.5, fl + 2.6, -113); k.go('climb', 8.5, fl + 7, -121); k.go('fight', 8.5, fl + 2.6, -114);
  broke(1, 8.5, fl + 2.6, -112, null, { cleared: 'simony2' });
  // The drowned font: "the flame of unctuous things" (19.28) lies on the floor. Two stones sink almost into it and come up.
  k.slab(29.2, fl + 0.9, -110, 1.6, 2.8, 1.4); k.slab(31, fl + 1.8, -110, 2, 2.8, 2.2); k.go('run', 29, fl + 0.9, -110); k.go('run', 30.8, fl + 1.8, -110); k.sand(zone(46, fl + 0.4, -110, 24, 1.2, 25), { id: 'oil', dps: 22 });
  // What burns there sends its heat up: far over the head of whoever walks, and enough to bear a spread cloak back to the height of the bridge.
  k.winds.push({ zone: zone(46, fl + 25, -109, 22, 34, 22), dir: at(0, 1, 0), strength: 13, period: 8, on: 8, phase: 0 });
  const l1 = k.lift(35.6, fl + 1.3, -110, 3.4, 3.4, 2, { h: 1.6, speed: 1.5, pause: 1.3, climb: true }), l2 = k.lift(47, fl + 1.3, -110, 3.4, 3.4, 2.2, { h: 1.6, speed: 1.5, pause: 1.3, phase: 0.5, climb: true });
  k.ride(l1, 1); k.slab(41.2, fl + 2.4, -106.5, 2.8, 2.8, 2.4); k.go('run', 41.2, fl + 2.4, -106.5); k.ride(l2, 1);
  k.slab(54, fl + 2.6, -112, 6.4, 6.4, 2.6); broke(2, 54, fl + 2.6, -112, FONTS[2], {}, ['oil']);
  // The high font: up a stair of fire, and off the top by a leap.
  k.go('run', 24, fl, -100); k.go('run', -18, fl, -99.5); k.go('run', -36, fl, -104);
  k.up(-41, fl + 5.5, -104, 5, 5, 5.5, 'masonry'); k.slab(-47.4, fl + 7, -110, 3.8, 4.2, 7, { climb: true, skin: 'marble' }); k.go('run', -47, fl + 7, -109.6);
  k.jet(zone(-45.6, fl + 10, -113.4, 7, 8, 1.8), { rest: 2.2, warn: 1.3, on: 1, id: 'soles3' });
  k.up(-43, fl + 13, -117, 5.4, 5, 13); broke(3, -43, fl + 13, -117.6, FONTS[3], {}, ['soles3']);
  k.slab(-39.2, fl + 13, -115.4, 2.4, 1.4, 0.8); k.leaps.push({ zone: zone(-39, fl + 14.5, -115.4, 3, 4, 2.4), to: at(-33.5, fl, -110) }); k.go('run', -39.2, fl + 13, -115.4); k.go('leap', -33.5, fl, -110);
  // The stones they lift. The last and highest comes only when all three are broken, and the wall hangs out of reach until then.
  for (const [n, x, hh] of [[1, -29, 2.3], [2, -24.4, 4.6], [3, -19.8, 6.9], [4, -15.2, 9.2]]) k.mover(k.slab(x, fl - 0.12, -120, 4.4, 5.6, hh + 0.4, { skin: 'masonry', id: `rise${n}` }), [at(0, 0, 0), at(0, hh + 0.12, 0)], { id: `stone${n}`, mode: 'once', speed: n === 4 ? 3.4 : 1.4, off: true });
  k.triggers.push({ id: 'fonts', after: ['font1', 'font2', 'font3'], actions: [{ do: 'switch', id: 'stone4', on: true }, { do: 'objective', text: 'Climb out by the stones you raised' }] });
  k.go('run', -34, fl, -118); for (const [x, hh] of [[-29, 2.3], [-24.4, 4.6], [-19.8, 6.9], [-15.2, 9.2]]) k.go('run', x, fl + hh, -120);
  k.up(-15.2, -12, -123.5, 5, 1, 6.5);
  k.dike(3, dikeZ(3), -58, 58);
  k.go('run', -26, -12, -129); k.parapet(3, -9, 10); k.street(3, -26, 1, 'bw', 'way');

  // --- 4. Diviners: they look behind them, and so must you. ---
  const d = ditch(4); k.dx = SHIFT[4]; k.bed({ ...d, x0: d.x0 - k.dx, x1: d.x1 - k.dx }, [-29]);
  k.go('run', -22, -12, -135);
  k.step(-22, -12.4, -142.6, 4, 4); k.slab(-20, -12, -151, 12, 9, 14); k.go('run', -16.4, -12, -148);
  k.slab(-20, -3, -147.6, 5, 0.6, 9, { skin: 'marble' }); k.tower(-20, -12, -149.2, 5, 2.6, 9);                     // smooth to those who come, a ladder to those who turn
  k.go('run', -16, -12, -153.4); k.go('run', -20, -12, -153.4); k.go('climb', -20, -3, -149);
  k.scene('malebolge-pity', -20, -12, -150, 16, 14, { chose: { scene: 'lust-francesca', option: null } });
  for (const option of ['same', 'weep', 'more']) k.scene('malebolge-pity-' + option, -20, -12, -150, 16, 14, { chose: { scene: 'lust-francesca', option } });
  k.falseStone(-20, -12.4, -160.6, 3.4, 3.4);
  // "Backward it behoved them to advance" (20.14). Every road here ends in the air. The way on comes up out of the mist behind you.
  k.dx = 0; k.low = 0;
  k.slab(17.4, -3.4, -151.6, 3.2, 3.2, 1.6, { skin: 'masonry' }); k.go('run', 17.4, -3.4, -151.6); k.slab(11, -3, -155.6, 3, 3, 29); k.go('run', 11, -3, -155.6);
  k.slab(2.6, -3.2, -153, 7, 6, 29, { skin: 'masonry' }); k.go('run', 2.6, -3.2, -153);
  k.sleeper(9.4, -1.8, -146.8); k.sleeper(16, -0.4, -144.6); k.sleeper(22.6, 0.4, -143.4);
  k.rise('back1', at(2, -3.2, -153), 5, 6, {}, [{ do: 'checkpoint' }, { do: 'hint', text: 'It ends in the air. Look behind you.' }]); k.wait(2.6, -3.2, -152, 'back1-up');
  k.go('run', 9.4, -1.8, -146.8); k.go('run', 16, -0.4, -144.6); k.go('run', 22.6, 0.4, -143.4);
  k.slab(31, 0.6, -146, 8, 7, 1.8, { skin: 'masonry' }); k.go('run', 31, 0.6, -146);
  k.sleeper(25, 1.6, -152); k.sleeper(18.4, 2.4, -157.4); k.sleeper(11.6, 1.4, -161);
  k.rise('back2', at(31.4, 0.6, -146), 5.6, 6, {}, [{ do: 'checkpoint' }]); k.wait(31, 0.6, -146.6, 'back2-up');
  k.go('run', 25, 1.6, -152); k.go('run', 18.4, 2.4, -157.4); k.go('run', 11.6, 1.4, -161);
  // The last dead end is a stage, and what comes out of the mist behind you there is not a stone.
  k.slab(1.4, 0.4, -161, 11, 9, 32, { skin: 'masonry', climb: true }); k.wall(-3.9, 0.4, -161, 0.5, 9, 1.1); k.go('run', 2, 0.4, -161);
  k.foe('seer1', 'umbra', 5.2, 0.4, -163, 'seers', { dormant: true, yaw: Math.PI / 2 }); k.foe('seer2', 'umbra', 5.2, 0.4, -159, 'seers', { dormant: true, yaw: Math.PI / 2 });
  k.triggers.push({ id: 'seers', zone: zone(-0.4, 2, -161, 4, 4, 9), actions: [{ do: 'checkpoint' }, { do: 'spawn', group: 'seers' }] }); k.go('run', -0.6, 0.4, -161); k.go('fight', 0.6, 0.4, -161);
  k.sleeper(10.6, -2.4, -165.4); k.sleeper(17.4, -5.4, -165); k.sleeper(24, -8.6, -165.4); k.sleeper(30.4, -11.8, -165.2);
  k.rise('back3', at(1.4, 0.4, -161), 11, 9, { cleared: 'seers', after: 'seers' }); k.wait(3, 0.4, -161.6, 'back3-up');
  k.go('run', 10.6, -2.4, -165.4); k.go('run', 17.4, -5.4, -165); k.go('run', 24, -8.6, -165.4); k.go('run', 30.4, -11.8, -165.2);
  k.dike(4, dikeZ(4), -58, 58, [[19, 24]]);
  k.go('run', 33, -16, -172); k.street(4, 32, -1, 'p', 'way');

  k.rest('cp1', 0, dikeTop(1), dikeZ(1), 'Go down from ditch to ditch, toward the well', 116);
  k.rest('cp2', 0, dikeTop(2), dikeZ(2), undefined, 116); k.rest('cp3b', -10, c.floor, -107, 'Break three fonts, in any order', 16, 14);
  k.rest('cp3', 0, dikeTop(3), dikeZ(3), 'Cross the valley of the diviners', 116); k.rest('cp4', 0, dikeTop(4), dikeZ(4), 'Cross the black ditch', 116);
  k.hint('h-lie', 36, -4, -46, 'Some of this stone is not there. Hold {sense}: sight shows what is so.');
  k.hint('h-font', -10, -8, -90, 'Leap for the font');
  k.hint('h-broke', -10, fl, -107, FONT_BROKEN, 12, 12);
  k.hint('h-back', 24, -12, -152, 'Nothing lies ahead. Look behind you.', 12, 6);
}
