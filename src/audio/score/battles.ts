import { sing, type Ctx, type Inst, type Score } from './craft.ts';
import { fifth, invert, MOTIF, THEMES } from './theory.ts';

/** Music for what hunts you and what you stand against. Each keeps its level's final, so the turn into it and out of it is a change of heart and not of key.
 *  Which one sounds, and when, is decided in director.ts. */
const none = [0], still = () => 0;
/** Brass opening as it swells. */
const horns = (c: Ctx, t: number, d: number, degs: number[], v: number, x: { pan?: number; swell?: boolean; bend?: number; i?: Inst } = {}) => degs.forEach((deg, k) => c.add({ t, d, deg: deg + c.d, v: v * (k ? 0.8 : 1), i: x.i ?? 'brass', pan: (x.pan ?? 0) + (k % 2 ? 0.25 : -0.15), bend: x.bend, att: x.swell ? d : 0.05, rel: x.swell ? 0.12 : 0.3, cut: x.swell ? [260, 3000] : [700, 2200] }));

export const BATTLES: Record<string, Score> = {
  // "She brought upon me so much heaviness" (1.52). Downhill at a gallop: the motif stops for breath nowhere, and its last note is always the next one's first.
  wolf: { mode: 'aeolian', tonic: 50, bpm: 164, bar: 6, durs: [3, 3, 3, 3, 3, 3, 6], gap: 0, palette: [0, -2, 2, -1], wet: 0.35, trim: -1.4, kit: 'war', brass: 1, trem: 0.5, herald: 'brass', drum: 'D.dD.dD.dDtd', drive: [0, 0, 7, 0, 0, 4, 0, 0, 5, 4, 2, 1], bed: 0.75,
    song: c => { sing(c, 'strings', 0.44, { deg: 7, legato: 0.96, att: 0.16, pan: -0.3 }); if (c.n % 2) horns(c, 18, 6, [0, fifth(c.s.mode, 0)], 0.6, { swell: true }); } },
  // The banner "which whirling round, ran on so rapidly" (3.53), and the thousands after it. A cry passed from side to side over a drum that cannot rest.
  banner: { mode: 'phrygian', tonic: 49, bpm: 138, bar: 4, durs: [4, 2, 2, 4, 2, 2, 4], gap: 4, palette: [0, 1, -1, 2], wet: 0.4, trim: -1, kit: 'war', brass: 0.7, trem: 0.4, drum: 'D.dtD.dt', drive: [0, 0, 4, 0, 0, 1, 0, 4], bed: 0.5,
    song: c => { for (let k = 0; k < 3; k++) for (const [t, g, p] of [[0, 7, -0.6], [2, 8, 0.6], [4, 7, 0], [6, 5, -0.2]]) c.add({ t: k * 8 + t, d: 1.7, deg: g + c.d, v: 0.5 + 0.1 * k, i: k === 1 ? 'choir_o' : 'choir_a', att: 0.06, rel: 0.5, pan: p, bend: g === 5 ? -1 : 0 }); } },
  // Charon's oar: one great pull to the bar, and the crew under it.
  charon: { mode: 'phrygian', tonic: 49, bpm: 84, bar: 6, durs: [3, 3, 3, 3, 3, 3, 6], gap: 0, palette: [0, -1, -2], wet: 0.45, trim: -1, kit: 'war', brass: 0.9, trem: 0.3, drum: 'D...d...t.d.', drive: [0, null, 0, 1, 0, null, 0, null, 4, 1, 0, null], bed: 0.9, organ: 0.5,
    song: c => { for (let t = 0; t < 24; t += 6) { horns(c, t, 2.4, [0, 4], 0.6, { bend: -0.4 }); c.add({ t, d: 1, deg: 0, v: 0.55, i: 'taiko', l: 'toll' }); } sing(c, 'choir_o', 0.62, { pan: 0.2 }); if (c.n % 2) sing(c, 'reed', 0.3, { deg: 7, pan: -0.5 }); } },
  // Three throats: one subject, three entries a bar apart, and none will let another finish. When only the last howls, the shaking strings are left alone with it.
  cerberus: { mode: 'phrygian', tonic: 46, bpm: 132, bar: 5, durs: [2, 1, 2, 2, 1, 2, 5], gap: 10, palette: [0, 1, -1, -2], wet: 0.3, trim: -1.5, kit: 'war', brass: 1, trem: 0.8, herald: 'brass', drum: 'D.td.D.dtd', drive: [0, 0, 1, 0, 4, 0, 0, 1, 0, 5], bed: 0.7,
    song: c => { const x = { legato: 0.8, att: 0.04, bend: (j: number) => j === 6 ? -2 : 0 }; sing(c, 'brass', 0.7, { ...x, pan: -0.6 }); sing(c, 'strings', 0.7, { ...x, from: 5, deg: 7, pan: 0 }); sing(c, 'brass', 0.62, { ...x, from: 10, deg: -3, pan: 0.6 }); if (c.n % 3 === 2) horns(c, 20, 5, [0, 1], 0.45, { swell: true }); } },
  // Plutus: a coronation march for nobody, all weight and no tune. He is about to fall at a word.
  plutus: { mode: 'dorian', tonic: 45, bpm: 96, bar: 4, durs: [4, 2, 2, 4, 2, 2, 4], gap: 4, palette: none, move: still, wet: 0.4, trim: -1.5, kit: 'iron', brass: 1, trem: 0.4, drum: 'D.t.D.td', drive: [0, 0, 7, 0, 0, 0, 6, 7], bed: 0.9, organ: 1,
    song: c => { for (let b = 0; b < 6; b++) { horns(c, b * 4, 1.6, [0, 4, 7], 0.6); horns(c, b * 4 + 2, 0.8, [b % 2 ? -1 : 1, b % 2 ? 3 : 5], 0.5); } c.add({ t: 0, d: 6, deg: 0, v: 0.35, i: 'tam', l: 'toll' }); sing(c, 'choir_o', 0.5, { deg: 0, tune: c.n % 2 ? invert(MOTIF) : MOTIF }); } },
  // Phlegyas: "Cord never shot an arrow from itself / That sped away athwart the air so swift" (8.13-14).
  phlegyas: { mode: 'phrygian', tonic: 44, bpm: 150, bar: 6, durs: [3, 1, 2, 3, 1, 2, 6], gap: 6, palette: [0, 1, -2], wet: 0.35, trim: -1.5, kit: 'war', brass: 0.8, trem: 0.5, drum: 'D.dd.dD.ddtd', drive: [0, 4, 7, 4, 7, 9, 7, 4, 0, 4, 1, 0], bed: 0.5,
    song: c => { sing(c, 'strings', 0.7, { deg: 7, legato: 0.8, att: 0.03, pan: -0.2 }); sing(c, 'choir_a', 0.4, { deg: 7, from: 6, pan: 0.3, att: 0.08 }); } },
  // The siege of Dis. It is not meant to be won, so the harmony only ever climbs a step and is thrown back.
  siege: { mode: 'phrygian', tonic: 44, bpm: 132, bar: 4, durs: [4, 2, 2, 4, 2, 2, 8], gap: 0, palette: none, move: n => [0, 1, 2, 1][n % 4], wet: 0.4, trim: -2, kit: 'war', brass: 1, trem: 0.7, herald: 'brass', drum: 'D.dDd.Dt', drive: [0, 0, 0, 1, 0, 0, 4, 1], bed: 0.7, organ: 0.6,
    song: c => { sing(c, 'choir_a', 0.62, { deg: 7, att: 0.06 }); horns(c, 0, 1.2, [0, 4], 0.6); horns(c, 8, 1.2, [1, 5], 0.55); horns(c, 16, 7.6, [0, 4, 7], 0.6, { swell: true }); }, toll: c => { c.add({ t: 0, d: 8, deg: 0, v: 0.3, i: 'tam' }); c.add({ t: 12, d: 8, deg: 1, v: 0.28, i: 'bell' }); } },
  // The court of Dis, waded into. The tune is only half there until he earns it: low voices and a heavy step, with room above for everything a killing streak will add.
  slaughter: { mode: 'phrygian', tonic: 43, bpm: 126, bar: 4, durs: [4, 2, 2, 4, 2, 2, 4], gap: 4, palette: [0, 1, -2, 3], wet: 0.35, trim: -1.5, kit: 'war', brass: 1, trem: 0.6, herald: 'brass', drum: 'D..dD.dt', drive: [0, 0, 7, 0, 1, 0, 4, 0], bed: 0.8, organ: 0.5,
    song: c => { sing(c, 'choir_o', 0.55, { legato: 0.9, att: 0.08 }); for (let b = 0; b < 6; b += 2) horns(c, b * 4, 1.4, [0, 4], 0.4); if (c.n % 2) sing(c, 'strings', 0.4, { deg: 7, from: 4, legato: 0.7, att: 0.04, pan: 0.35, keep: j => j < 5 }); } },
  // The three Furies "quick uprisen" (9.37-38): three voices a semitone from agreeing.
  furies: { mode: 'phrygian', tonic: 44, bpm: 146, bar: 3, durs: [3, 1, 2, 3, 1, 2, 6], gap: 0, palette: [0, 1], wet: 0.45, trim: -2, kit: 'war', brass: 0.9, trem: 1, drum: 'D.dDtd', drive: [0, 1, 0, 7, 1, 0], bed: 0.5,
    song: c => { for (const [t, g, p, i] of [[0, 14, -0.6, 'solo'], [6, 15, 0.6, 'solo'], [12, 12, 0, 'choir_a']] as const) c.add({ t, d: 5, deg: g, v: 0.5, i, pan: p, att: 0.12, rel: 0.8, bend: i === 'solo' ? -2 : 1 }); for (let t = 0; t < 18; t += 3) c.add({ t, d: 2.8, deg: 7 + (t / 3) % 2, v: 0.4, i: 'trem', att: 0.05, rel: 0.2, pan: t % 2 ? 0.3 : -0.3 }); } },
  // Farinata, "as if Hell he had in great despite" (10.36). He is not chasing you. He is simply taller.
  pride: { mode: 'dorian', tonic: 43, bpm: 92, bar: 4, durs: [3, 1, 4, 3, 1, 4, 4], gap: 4, palette: [0, 3, -1], wet: 0.45, trim: -1.5, kit: 'war', brass: 1, herald: 'brass', drum: 'D..dD.t.', drive: [0, null, 0, 4, 7, null, 4, 0], bed: 0.8, organ: 0.7,
    song: c => { THEMES.pride.forEach((g, j) => c.add({ t: [0, 1.5, 2, 4, 5.5, 6, 7, 8][j], d: [1.4, 0.45, 1.9, 1.4, 0.45, 0.9, 0.9, 5][j], deg: g + c.d, v: 0.65, i: 'brass', att: 0.05, rel: 0.3, cut: [800, 2000] })); sing(c, 'choir_o', 0.5, { from: 0, deg: 0, keep: j => j > 3 }); } },
  // The Minotaur: seven to the bar, always a beat short of steady. He bites himself on the last one.
  minotaur: { mode: 'phrygian', tonic: 42, bpm: 144, bar: 7, durs: [2, 1, 1, 2, 1, 7, 7], gap: 7, palette: [0, 1, -2], wet: 0.3, trim: -1.5, kit: 'iron', brass: 1, trem: 0.6, herald: 'brass', drum: 'D.dtD.dD.dtDdt', drive: [0, 0, 0, 1, 0, 0, 4, 0, 0, 0, 1, 0, 1, 0], bed: 0.7,
    song: c => { for (let b = 0; b < 4; b++) { horns(c, b * 7, 1.4, [0, 4], 0.62); horns(c, b * 7 + 4, 0.8, [1, 5], 0.55); horns(c, b * 7 + 5, 1.8, [0, b % 2 ? 1 : 4], 0.5, { bend: -3, swell: b === 3 }); } sing(c, 'strings', 0.6, { deg: 7, legato: 0.7, att: 0.03 }); } },
  // Geryon: "Onward he goeth, swimming slowly, slowly" (17.115). The loveliest thing in Hell, in circles of three, and its fourth degree is false.
  geryon: { mode: 'lydian', tonic: 42, bpm: 104, bar: 6, durs: [3, 1, 2, 3, 1, 2, 6], gap: 6, palette: [0, 1, -2, 3], wet: 0.6, trim: -1.8, brass: 0.6, drum: 'd.....d...t.', drive: [0, 4, 7, 9, 11, 9, 7, 9, 11, 9, 7, 4], bed: 0.6,
    song: c => { sing(c, 'solo', 0.62, { deg: 7, tune: c.n % 2 ? invert(MOTIF) : MOTIF, att: 0.25, rel: 1.2 }); for (let k = 0; k < 24; k++) c.add({ t: k, d: 3, deg: c.d + [0, 4, 7, 9, 11, 9][k % 6], v: 0.32 + 0.1 * Math.sin(k / 24 * Math.PI), i: 'harp', pan: 0.7 * Math.sin(k / 6) }); for (let t = 0; t < 24; t += 6) c.add({ t, d: 5.6, deg: c.d + 7 + (t % 12 ? 1 : 0), v: 0.3, i: 'strings', att: 1.6, rel: 1.4, cut: [400, 1800] }); }, pad: { i: 'choir_u', v: 0.34, oct: 0, third: true } },
  // The ten guides (21.118-139). A company marching in step, very nearly in tune.
  escort: { mode: 'aeolian', tonic: 41, bpm: 104, bar: 4, durs: [2, 1, 1, 2, 1, 1, 4], gap: 4, palette: [0, 1, -1], wet: 0.3, trim: -1, kit: 'bone', brass: 0.5, drum: 'D.t.D.tt', drive: [0, null, 4, null, 0, null, 5, 4], bed: 0.4,
    song: c => { sing(c, 'reed', 0.5, { deg: 7, legato: 0.7, att: 0.03, pan: -0.3, bend: j => j === 6 ? 0.6 : 0 }); for (let t = 0; t < 16; t += 2) c.add({ t, d: 0.7, deg: c.d + (t % 4 ? 4 : 0), v: 0.42, i: 'strings', att: 0.02, rel: 0.12, pan: 0.2 }); if (c.n % 2) sing(c, 'reed', 0.34, { deg: 9, from: 8, rate: 0.5, legato: 0.6, att: 0.03, pan: 0.5 }); for (let t = 0; t < 16; t += 2) c.add({ t, d: 1, deg: 0, v: 0.3, i: t % 4 ? 'tak' : 'doum', l: 'toll' }); } },
  // "I already feel them" (23.24). The same march with its boots off, at twice the pace.
  malebranche: { mode: 'phrygian', tonic: 41, bpm: 176, bar: 4, durs: [4, 2, 2, 4, 2, 2, 8], gap: 0, palette: [0, 1, -1, 2], wet: 0.35, trim: -2, kit: 'war', brass: 1, trem: 0.9, herald: 'reed', drum: 'D.dtDdtd', drive: [0, 0, 4, 0, 1, 0, 4, 5], bed: 0.5,
    song: c => { sing(c, 'reed', 0.55, { deg: 7, legato: 0.8, att: 0.03, pan: -0.4 }); sing(c, 'strings', 0.55, { deg: 7, from: 8, legato: 0.8, att: 0.03, pan: 0.4, keep: j => j < 5 }); for (const t of [0, 3, 6, 8, 11, 14]) horns(c, t, 0.7, [0, 4], 0.5); horns(c, 16, 7.5, [0, 1], 0.45, { swell: true }); } },
  // The giants: things so large that their pulse is slower than yours.
  giants: { mode: 'phrygian', tonic: 40, bpm: 66, bar: 4, durs: [4, 2, 2, 4, 2, 2, 6], gap: 2, palette: [0, 1, -1], wet: 0.6, trim: -0.5, kit: 'war', brass: 1, trem: 0.4, herald: 'brass', drum: 'D.....d.', drive: [0, null, null, null, 1, null, 0, null], bed: 0.9,
    song: c => { horns(c, 0, 7.4, [0, 4], 0.62, { swell: c.n % 2 === 1 }); horns(c, 8, 7.4, [1, 5], 0.5); horns(c, 16, 6, [0, 4, 7], 0.55); if (c.n % 3 === 2) sing(c, 'choir_o', 0.45, { deg: 0 }); }, toll: c => { for (const t of [0, 4, 8, 12, 16, 20]) c.add({ t, d: 2, deg: 0, v: t % 8 ? 0.3 : 0.5, i: 'taiko' }); if (c.n % 2 === 0) c.add({ t: 0, d: 7, deg: 0, v: 0.3, i: 'tam' }); } },
  // "While silent is the wind, as it is now" (5.96). One voice, and as much rest as note.
  lull: { mode: 'aeolian', tonic: 47, bpm: 56, bar: 6, durs: [3, 1, 2, 3, 1, 2, 6], gap: 12, palette: [0, 0, 2], wet: 0.7, trim: 2, drum: '............', drive: [null], bed: 0.25, ceil: 0.3,
    song: c => { THEMES.love.forEach((g, j) => c.add({ t: c.at[j], d: c.s.durs[j], deg: g + 7, v: 0.6, i: c.n % 2 ? 'solo' : 'strings', att: 0.35, rel: 1.6 })); for (const [t, g] of [[0, 0], [6, 4], [12, 7], [21, 4], [24, 0]]) c.add({ t, d: 5, deg: g, v: 0.35, i: 'harp', l: 'toll', pan: 0.2 }); } },
};
