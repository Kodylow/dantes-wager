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
  // 1. The pen. One voice over a held note, and the tune of the road down.
  const wolf = at('chase'), roar = at('wolf'), gate = at('gate'), edge = at('shaft'), fall = at('charon'), duel = at('farinata'), again = at('lantern'), hush = at('hush'), ice = at('emperor'), leap = at('leap'), none = at('nothing'), turn = at('turn'), stars = at('stars'), title = at('title'), eyes = at('eyes'), wood = at('wood'), ph = 'phrygian' as Mode;
  put('strings', D, 0.5, wolf - 0.5, 0.36, { att: 3 }); put('bell', D + 12, 0, 8, 0.28); tune('solo', THEMES.descent, 'aeolian', 2, 1.5, [2, 1, 1, 2, 1, 1, 3], 0.34); put('taiko', 45, at('drop') + 1, 2, 0.6); put('doum', 45, at('drop') + 1, 2, 0.4);
  // The wood: a heart, and low strings that wait for the steel.
  for (let b = 0; b < wolf - wood; b++) if (b % 4 < 2) put('taiko', 45, wood + b, 1, b % 4 ? 0.22 : 0.4); put('trem', D, wood, wolf - wood, 0.24, { att: 2 }); tune('strings', [4, 3, 1, 0], 'aeolian', 0, wood + 4, [2, 2, 2, 4], 0.3, { att: 0.2 });
  // The hunt, and then the light goes: everything climbs with her, and drops through the floor.
  put('tam', 45, wolf, 6, 0.45); put('taiko', 45, wolf, 2, 0.8); put('trem', D + 12, wolf, gate - wolf, 0.42, { att: 2, rel: 0.12 }); put('trem', D + 13, wolf + 4, gate - wolf - 4, 0.38, { att: 1.5, rel: 0.12 }); tune('brass', [0, 1, 0], ph, -1, wolf, [4, 3, 1], 0.5, { cut: [300, 1500] });
  for (let b = 0; b < roar - wolf; b++) { put('taiko', 45, wolf + b, 1, 0.6 + 0.06 * b); put('taiko', 45, wolf + b + 0.5, 0.5, 0.45 + 0.05 * b); for (let q = 0; q < 4; q++) put('strings', deg(ph, [0, 0, 1, 0][q]), wolf + b + q / 4, 0.22, 0.45, { att: 0.012, rel: 0.09 }); }
  put('tam', 45, roar, 7, 0.4); put('organ', D - 12, roar, gate - roar - 0.5, 0.4, { att: 2, rel: 0.05 }); put('organ', D - 11, roar + 2, gate - roar - 2.5, 0.36, { att: 2, rel: 0.05 }); chord('choir_a', [0, 1, 4], ph, 1, roar, 4, 0.2, { att: 2.4, rel: 0.05 }); put('taiko', 45, roar + 4, 2, 1); put('doum', 45, roar + 4, 2, 0.8); chord('brass', [0, 1, 4], ph, 0, roar + 4, 3, 0.5, { cut: [2400, 400], att: 0.03 }); put('taiko', 45, roar + 6, 2, 1);
  // 2. The Gate speaks. Organ, choir, one bell. He walks to the edge, and it all goes out from under him.
  put('tam', 45, gate, 6, 0.3); put('bell', D + 12, gate, 9, 0.5); chord('organ', [0, 4], ph, 0, gate, edge + 3 - gate, 0.28, { rel: 0.1 }); chord('choir_o', [0, 2, 4], ph, 1, gate, 7, 0.24, { att: 0.6 }); chord('choir_o', [1, 3, 5], ph, 1, gate + 7, edge + 3 - gate - 7, 0.32, { att: 0.4, rel: 0.1 }); put('strings', D - 12, gate, edge + 3 - gate, 0.45, { rel: 0.1 });
  for (let b = 0; b < fall - edge - 3; b++) for (let q = 0; q < 4; q++) put('taiko', 45, edge + 3 + b + q / 4, 0.25, 0.25 + 0.18 * (b + q / 4)); put('trem', D + 12, edge + 3, fall - edge - 3, 0.5, { att: 1.8, rel: 0.05 });
  // 3. The fall: great drums, strings that run, and the whole of it sinks a step at each landing.
  const rage = (t0: number, t1: number, low: number, v: number) => { for (let b = 0; b < t1 - t0; b++) { const r = low, t = t0 + b; put('taiko', 45, t, 1, (b === 0 ? 1 : b % 2 ? 0.55 : 0.75) * v); if (b % 2) put('taiko', 45, t + 0.5, 0.5, 0.5 * v); if (b % 2) put('anvil', 45, t, 1, 0.3 * v, { pan: 0.3 }); for (const q of [0.5, 0.75]) put('tak', 45, t + q, 0.25, 0.3 * v, { pan: -0.3 }); for (let q = 0; q < 4; q++) put('strings', deg(ph, r + [0, 0, 4, 0][q]) + 12, t + q / 4, 0.22, 0.46 * v, { att: 0.012, rel: 0.09 }); }
    put('doum', 45, t0, 2, 0.6 * v); chord('brass', [low, low + 4, low + 7], ph, 0, t0, 1.8, 0.44 * v, { cut: [900, 3200], att: 0.03 }); put('strings', deg(ph, low), t0, t1 - t0, 0.5 * v); chord('choir_a', [low, low + 2, low + 4], ph, 1, t0, t1 - t0 - 0.1, 0.26 * v, { att: 0.12 }); };
  const steps = ['charon', 'cherub', 'minos', 'giant', 'cerberus', 'hound'], last = ['lantern', 'minotaur', 'dive', 'nimrod']; steps.forEach((id, k) => rage(at(id), k + 1 < steps.length ? at(steps[k + 1]) : duel, [4, 4, 3, 3, 2, 2][k], 0.82 + 0.03 * k));
  tune('brass', THEMES.descent.map(d => d + 3), ph, 0, at('minos'), [2, 1, 1, 2, 1, 1, 4], 0.36, { cut: [900, 3000] });
  // Farinata: one held breath with steel in it.
  put('tam', 45, duel, 6, 0.35); put('trem', D + 24, duel, again - duel, 0.3, { att: 1, rel: 0.05 }); chord('choir_u', [1, 5], ph, 1, duel, again - duel, 0.26, { att: 0.3, rel: 0.05 }); for (let b = 0; b < 4; b++) put('tak', 45, again - 1 + b / 4, 0.25, 0.3 + 0.12 * b);
  last.forEach((id, k) => rage(at(id), k + 1 < last.length ? at(last[k + 1]) : hush, [1, 1, 0, -1][k], 0.95 + 0.03 * k)); last.forEach((id, k) => { const r = [1, 1, 0, -1][k], t0 = at(id), t1 = k + 1 < last.length ? at(last[k + 1]) : hush; chord('organ', [r, r + 4, r + 7], ph, 0, t0, t1 - t0, 0.22, { rel: 0.05 }); if (k > 1) { tune('brass', THEMES.descent.map(d => d + r), ph, 1, t0, [1, 0.5, 0.5, 2, 1, 1, 1], 0.42, { cut: [1000, 3600] }); tune('choir_a', THEMES.descent.map(d => d + r), ph, 2, t0, [1, 0.5, 0.5, 2, 1, 1, 1], 0.24); } });
  // 4. The ice. No tune: a semitone, single blows. It tightens, and is cut off.
  put('organ', D - 12, ice, none - ice, 0.34, { att: 2, rel: 0.06 }); put('strings', D - 12, ice + 5, none - ice - 5, 0.5, { att: 1.5, rel: 0.06 }); chord('choir_ice', [0, 1, 4], ph, 2, ice, none - ice, 0.2, { att: 3, rel: 0.06 }); put('taiko', 45, ice + 6, 2, 0.6); put('tam', 45, ice + 6, 8, 0.45); tune('brass', [0, 1], ph, -1, ice + 6, [3, 2], 0.42, { cut: [250, 1000] });
  for (const id of ['hand', 'lake', 'leap']) { put('taiko', 45, at(id), 2, 0.95); put('doum', 45, at(id), 2, 0.7); put('organ', D - 11, at(id), 3, 0.3); } put('taiko', 45, at('hand') + 4, 2, 0.95); put('tam', 45, at('hand') + 4, 6, 0.5); put('trem', D + 12, at('lake'), none - at('lake'), 0.6, { att: 4, rel: 0.05 }); put('trem', D + 13, leap, none - leap, 0.55, { att: 3, rel: 0.05 }); put('choir_a', D + 24, leap, none - leap, 0.36, { att: 2.4, rel: 0.05, bend: 1 });
  for (let b = 0; b < 2 * (none - at('lake')); b++) put('taiko', 45, at('lake') + b / 2, 0.5, 0.3 + 0.5 * b / (2 * (none - at('lake'))));
  // 5. The world turns over, and so does the tune: the same notes upside down, in the major, and they climb.
  put('choir_u', D + 12, turn, 6, 0.16, { att: 3 }); chord('choir_u', [0, 2, 4], 'ionian', 1, turn + 6, stars - turn - 6, 0.24, { att: 2 }); tune('strings', THEMES.ascent, 'ionian', 1, turn + 6.5, [1, 1, 1, 1.5, 0.75, 0.75, 2], 0.26, { att: 0.3 });
  chord('choir_a', [0, 2, 4, 7], 'ionian', 1, stars, title - stars, 0.34, { att: 1.2, rel: 1 }); put('strings', D, turn + 6, title - turn - 6, 0.4, { att: 3 }); tune('brass', THEMES.ascent, 'ionian', 1, stars, [2, 1, 1, 2, 1, 1, 4], 0.3, { att: 0.15, cut: [600, 2600] }); tune('strings', THEMES.ascent, 'ionian', 2, stars, [2, 1, 1, 2, 1, 1, 6], 0.34, { att: 0.15 });
  for (let b = 0; b < 2 * (title - turn - 6) - 2; b++) put('harp', deg('ionian', [0, 4, 7, 9, 11, 9, 7, 4][b % 8], 1), turn + 6 + b / 2, 2, 0.06, { pan: Math.sin(b) * 0.5 }); put('taiko', 45, title - 1, 0.5, 0.35); put('taiko', 45, title - 0.5, 0.5, 0.5);
  // 6. The name, and then what is still down there.
  put('taiko', 45, title, 2, 1); put('doum', 45, title, 2, 0.8); put('tam', 45, title, 8, 0.6); put('bell', D + 12, title, 8, 0.5); chord('brass', [0, 4, 7], 'aeolian', 0, title, 5, 0.5, { cut: [2600, 500], att: 0.03, rel: 2 }); chord('choir_a', [0, 4, 7, 11], 'aeolian', 1, title, 5, 0.34, { att: 0.05, rel: 2 }); chord('organ', [0, 4], 'aeolian', -1, title, 5, 0.4, { rel: 1.5 }); put('bell', D + 12, title + 5, 5, 0.2);
  put('organ', D - 12, eyes + 2, 3.5, 0.4, { att: 0.8, rel: 0.05 }); put('organ', D - 11, eyes + 2.5, 3, 0.34, { att: 0.8, rel: 0.05 }); put('taiko', 45, eyes + 2, 1, 0.5); put('taiko', 45, eyes + 2.7, 1, 0.6); put('taiko', 45, eyes + 3.4, 1, 0.7);
  await Promise.all(N.map(x => want(x.i, x.m))); const c = new OfflineAudioContext(2, Math.ceil(end * beat * SR), SR), m = new Music(c as unknown as AudioContext, c.destination);
  // Everything but the hall is cut dead at the two silences, so the hall's tail is what is heard in them.
  (m as unknown as { take(n: Note[], t0: number, end: number, room: number, level: number): void }).take(N.sort((a, b) => a.t - b.t), 0, end * beat, 0.5, -3);
  const b = await c.startRendering(); return { wav: wav(b), m: measure(b), n: N.length };
}
