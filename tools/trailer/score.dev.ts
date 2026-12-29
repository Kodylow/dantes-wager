import { Music } from '../../src/audio/music.ts';
import { measure, wav } from '../../src/audio/score/check.dev.ts';
import type { Inst, Note } from '../../src/audio/score/craft.ts';
import { want } from '../../src/audio/score/instruments.ts';
import { type Mode, semis, THEMES } from '../../src/audio/score/theory.ts';

/** The trailer's music, played by the game's own instruments. Times are beats of cut.json, so a cut and a stroke can't drift apart. */
export interface Mark { id: string; at: number; beats: number }
const SR = 48000, D = 38;
export async function trailer(marks: Mark[], beat: number) {
  const N: Note[] = [], at = (id: string) => { const m = marks.find(x => x.id === id); if (!m) throw new Error(`no shot ${id}`); return m.at; }, end = marks.at(-1)!.at + marks.at(-1)!.beats;
  const put = (i: Inst, m: number, t: number, d: number, v: number, x: Partial<Note> = {}) => { N.push({ i, m, t: t * beat, d: d * beat, v, l: 'song', ...x }); };
  const deg = (mode: Mode, d: number, o = 0) => D + 12 * o + semis(mode, d);
  const tune = (i: Inst, notes: readonly number[], mode: Mode, o: number, t: number, durs: number[], v: number, x: Partial<Note> = {}) => { let u = t; notes.forEach((n, k) => { put(i, deg(mode, n, o), u, durs[k % durs.length] * 1.03, v, x); u += durs[k % durs.length]; }); return u; };
  const chord = (i: Inst, ds: number[], mode: Mode, o: number, t: number, d: number, v: number, x: Partial<Note> = {}) => ds.forEach((n, k) => put(i, deg(mode, n, o), t, d, v, { pan: (k / Math.max(1, ds.length - 1) - 0.5) * 0.8, ...x }));
  // 1. The wood. One voice over a held note, and the tune of the road down.
  const wolf = at('wolf'), gate = at('gate'), hush = at('silence'), sword = at('sword'), war = at('host'), hit = at('leap'), storm = at('storm'), beasts = at('cerberus'), wand = at('wand'), blast = at('blast'), veil = at('lucifer'), none = at('nothing'), stars = at('stars'), title = at('title');
  put('strings', D, 0.5, gate - 0.5, 0.42, { att: 3 }); put('choir_u', D + 12, 5, wolf - 5, 0.2, { att: 2.5 }); put('bell', D + 12, 0, 8, 0.3);
  tune('solo', THEMES.descent, 'aeolian', 2, 6, [2, 1, 1, 2, 1, 1, 4], 0.32); put('trem', D + 12, wolf, gate - wolf, 0.3, { att: 2 }); put('trem', D + 13, wolf + 4, gate - wolf - 4, 0.26, { att: 1.5 }); put('taiko', 45, wolf, 1, 0.5); put('taiko', 45, wolf + 4, 1, 0.6);
  // 2. The Gate speaks. Organ, choir, one bell, and then nothing at all.
  put('tam', 45, gate, 6, 0.3); put('bell', D + 12, gate, 9, 0.5); chord('organ', [0, 4], 'phrygian', 0, gate, hush - gate, 0.3); chord('choir_o', [0, 2, 4], 'phrygian', 1, gate, 5, 0.26, { att: 0.6 }); chord('choir_o', [1, 3, 5], 'phrygian', 1, gate + 5, hush - gate - 5, 0.34, { att: 0.4, rel: 0.12 }); put('strings', D - 12, gate, hush - gate, 0.5, { rel: 0.12 });
  // 3. He arms himself: a heartbeat, then a march that will not wait.
  put('trem', D, sword + 1, war - sword - 1, 0.2, { att: 1.5 }); const L = hit - war;
  for (let b = 0; b < L; b++) { const g = 0.35 + 0.45 * b / L; if (b % 2 === 0 || b >= L / 2) put('taiko', 45, war + b, 1, g); if (b >= L / 2) put('taiko', 45, war + b + 0.5, 0.5, g * 0.6); if (b >= L - 4) for (const q of [0.25, 0.75]) put('tak', 45, war + b + q, 0.25, 0.3 + 0.1 * (b - L + 4)); }
  for (let b = 0; b < 2 * L; b++) put('strings', deg('phrygian', [0, 0, 4, 0, 1, 0, 4, 0][b % 8]), war + b / 2, 0.42, 0.2 + 0.3 * b / (2 * L), { att: 0.02, rel: 0.12 });
  put('trem', D + 12, war, L, 0.35, { att: 6 }); tune('brass', [0, 1, 4, 3], 'phrygian', 0, war + L / 2, [2, 2, 3, 1], 0.42, { cut: [400, 1800] });
  // 4 and 6. Slaughter: great drums, low strings running, brass that lands on the cuts, the choir over it.
  const rage = (t0: number, t1: number, up: number, roots: number[], v: number) => { const m = 'phrygian' as Mode; for (let b = 0; b < t1 - t0; b++) { const r = roots[Math.floor(b / 4) % roots.length], t = t0 + b; put('taiko', 45, t, 1, (b % 4 === 0 ? 0.95 : 0.6) * v); if (b % 4 === 1 || b % 4 === 3) put('taiko', 45, t + 0.5, 0.5, 0.5 * v); if (b % 2) put('anvil', 45, t, 1, 0.3 * v, { pan: 0.3 }); for (const q of [0.5, 0.75]) put('tak', 45, t + q, 0.25, 0.3 * v, { pan: -0.3 });
    for (let q = 0; q < 4; q++) put('strings', deg(m, r + [0, 0, 4, 0][q]) + up, t + q / 4, 0.22, 0.5 * v, { att: 0.012, rel: 0.09 }); if (b % 4 === 0) { chord('brass', [r, r + 4, r + 7], m, 0, t, 1.6, 0.42 * v, { cut: [900, 3200], att: 0.03 }); put('strings', deg(m, r) - 12 + up, t, 4, 0.5 * v); chord('choir_a', [r, r + 2, r + 4], m, 1, t, 3.7, 0.24 * v, { att: 0.12 }); } if (b % 4 === 3) put('brass', deg(m, r + 7) + up, t + 0.5, 0.45, 0.4 * v, { att: 0.02 }); } };
  rage(hit, storm, 0, [0, 1, 0, 3, -1], 0.9); put('tam', 45, hit, 6, 0.5); tune('brass', THEMES.descent, 'phrygian', 1, hit + 1, [2, 1, 1, 3, 1, 1, 4], 0.34, { cut: [900, 3000] });
  // 5. "I came to a place where every light is mute": the drums fall away and the storm carries him.
  put('tam', 45, storm, 6, 0.3); put('strings', D - 5, storm, beasts - storm, 0.45, { att: 0.3 }); chord('choir_u', [0, 2, 4], 'aeolian', 1, storm, beasts - storm, 0.3, { att: 0.5 }); tune('choir_a', [7, 9, 8, 7, 4], 'aeolian', 1, storm, [2, 1, 1, 2, 2], 0.26, { att: 0.2 }); for (let b = 0; b < 16; b++) put('harp', deg('aeolian', [0, 2, 4, 7, 9, 7, 4, 2][b % 8], 2), storm + b / 2, 1, 0.2, { pan: b % 2 ? 0.4 : -0.4 }); for (let b = 0; b < 8; b++) put('taiko', 45, storm + 6 + b / 4, 0.25, 0.2 + b * 0.08);
  rage(beasts, wand, 0, [0, 1, 3, 1, -1], 1); put('tam', 45, beasts, 6, 0.5); tune('brass', THEMES.pride, 'phrygian', 1, beasts, [1, 1, 2, 1, 3, 1, 1, 4], 0.38, { cut: [900, 3400] }); chord('organ', [0, 4, 7], 'phrygian', 0, beasts, wand - beasts, 0.2);
  // The angel: a breath held at the touch, and all of heaven when the gate goes.
  chord('choir_a', [0, 4, 8], 'ionian', 1, wand, blast - wand + 1.6, 0.22, { att: 0.8 }); put('glass', D + 36, wand, 3, 0.3); const boom = blast + 1.6; put('taiko', 45, boom, 2, 1); put('tam', 45, boom, 6, 0.6); chord('choir_a', [0, 2, 4, 7], 'ionian', 1, boom, veil - boom, 0.4, { att: 0.05, rel: 0.5 }); chord('brass', [0, 4, 7, 9], 'ionian', 0, boom, veil - boom, 0.4, { cut: [1200, 3600], att: 0.04, rel: 0.4 }); chord('organ', [0, 4, 7], 'ionian', 0, boom, veil - boom, 0.3);
  // 7. Lucifer. No tune: a semitone, ice, and single blows. It tightens, and is cut off.
  for (const [k, id] of ['lucifer', 'claw', 'hand', 'eye'].entries()) { put('taiko', 45, at(id), 2, 0.8 + 0.05 * k); put('doum', 45, at(id), 2, 0.6); if (k < 3) put('taiko', 45, at(id) + 3, 2, 0.5); } put('tam', 45, veil, 8, 0.5); put('organ', D - 12, veil, none - veil, 0.4, { rel: 0.08 }); put('organ', D - 11, at('claw'), none - at('claw'), 0.26, { rel: 0.08 }); put('strings', D - 12, veil, none - veil, 0.6, { rel: 0.08 });
  chord('choir_ice', [0, 1, 4], 'phrygian', 2, veil, none - veil, 0.24, { att: 2, rel: 0.08 }); tune('brass', [0, 1, 0, 1], 'phrygian', -1, veil + 1, [4, 4, 4, 6], 0.5, { cut: [250, 1200] }); put('trem', D + 12, at('hand'), none - at('hand'), 0.6, { att: 5, rel: 0.05 }); put('trem', D + 13, at('hand') + 2, none - at('hand') - 2, 0.55, { att: 5, rel: 0.05 }); put('choir_a', D + 24, at('eye'), 5, 0.36, { att: 2.4, rel: 0.05, bend: 1 });
  // 8. The way out: the same tune upside down, in the major.
  chord('choir_u', [0, 2, 4], 'ionian', 1, stars, title - stars, 0.26, { att: 2.5 }); put('strings', D, stars, title - stars, 0.36, { att: 2.5 }); tune('solo', THEMES.ascent, 'ionian', 2, stars + 1, [1.5, 1, 1, 1.5, 1, 1, 3], 0.32); for (let b = 0; b < 2 * (title - stars) - 2; b++) put('harp', deg('ionian', [0, 4, 7, 9, 11, 9, 7, 4][b % 8], 1), stars + 1 + b / 2, 2, 0.16, { pan: Math.sin(b) * 0.5 }); put('taiko', 45, title - 1, 0.5, 0.35); put('taiko', 45, title - 0.5, 0.5, 0.5);
  // 9. The name.
  put('taiko', 45, title, 2, 1); put('doum', 45, title, 2, 0.8); put('tam', 45, title, 8, 0.6); put('bell', D + 12, title, 8, 0.5); chord('brass', [0, 4, 7], 'aeolian', 0, title, 5, 0.5, { cut: [2600, 500], att: 0.03, rel: 2 }); chord('choir_a', [0, 4, 7, 11], 'aeolian', 1, title, 5, 0.34, { att: 0.05, rel: 2 }); chord('organ', [0, 4], 'aeolian', -1, title, 5, 0.4, { rel: 1.5 }); put('bell', D + 12, title + 5, 6, 0.24);
  await Promise.all(N.map(x => want(x.i, x.m))); const c = new OfflineAudioContext(2, Math.ceil(end * beat * SR), SR), m = new Music(c as unknown as AudioContext, c.destination);
  // Everything but the hall is cut dead at the two silences, so the hall's tail is what is heard in them.
  (m as unknown as { take(n: Note[], t0: number, end: number, room: number, level: number): void }).take(N.sort((a, b) => a.t - b.t), 0, end * beat, 0.5, -3);
  const b = await c.startRendering(); return { wav: wav(b), m: measure(b), n: N.length };
}
