import type { Beat, Execution } from '../../sim/combat/executions.ts';
import { air, contact, crash, cry, layers, quake, severed, type Add, type Cue, type Finisher, type Layer, type Who } from './blows.ts';
import { touch } from './hand.ts';
import { pace } from '../../sim/combat/executions.ts';

/** Real seconds between two places in a finisher, slow motion counted in. */
const wait = (x: Execution, t: number, to: number) => { let n = 0; for (let q = t; q < to; q += 1 / 60) n += 1 / 60 / pace(x, q); return n; };
/** Any long finisher, scored from its own beats, so that a new one needs nothing here. Each kind of beat has its sound; the beat that kills has the weight of the world under it, and before it everything stops. */
export function long(x: Execution, on: Who, rnd: () => number): Finisher {
  const big = on === 'brute' ? 0.8 : 1, L = (f: (add: Add) => void) => layers(rnd, f), pain = (w: number, at = 0.05) => cry(on, 'pain', w, rnd, at), dead = x.beats.find(b => b.at === x.kill)?.lost ?? [];
  const voice = (b: Beat): Layer[] => {
    switch (b.kind) {
      case 'start': return [...L(add => { add('t_leather', -9); add('t_swish', -13, { rate: 0.6 }); }), ...cry(on, 'strike', 0.8, rnd)];
      // A wrist stopped in the air: palm, leather, and the arm behind it.
      case 'catch': return L(add => { add('t_block', -2, { rate: 0.9 * big }); add('t_flesh', 0, { rate: 0.8 }); add('t_leather', -4, { rate: 0.8 }); add('t_punch', -6, { rate: 1.1 }); });
      // Bone, bare. Nothing rings; there is only the stick breaking, then what it was in.
      case 'crack': return [...L(add => { add('t_bone', 5, { rate: 0.82 * big }); add('t_snap', 2, { at: 0.006, rate: 0.7 * big }); add('t_bone', -3, { at: 0.07, rate: 1.15 }); add('t_wet', -6, { at: 0.04, rate: 0.9 }); add('b_deep', -2); }), ...pain(1, 0.09)];
      case 'take': return L(add => { add('t_scrape', -9, { rate: 0.8 }); add('t_leather', -9); add('t_steel', -15, { rate: 0.7 }); });
      case 'stab': return [...L(add => { add('t_rip', 1, { rate: 0.85 }); add('t_meat', 1, { rate: 0.75 }); add('t_punch', -1, { rate: 0.8 }); add('t_steel', -6, { at: 0.02, rate: 0.62 }); add('t_stone', -6, { at: 0.02, rate: 0.85 }); add('t_wet', -4, { at: 0.06, rate: 0.85 }); add('b_deep', -1); }), ...pain(1, 0.07)];
      case 'pierce': return [...L(add => { add('t_rip', 2, { rate: 0.75 }); add('t_meat', 2, { rate: 0.62 }); add('t_punch', 0, { rate: 0.7 }); add('t_scrape', -9, { at: 0.03, rate: 0.6 }); add('t_wet', -2, { at: 0.08, rate: 0.7 }); add('b_deep', 0); }), ...pain(1, 0.08)];
      case 'knee': return L(add => { add('t_fall', -6, { rate: 1.1 * big }); add('t_stone', -10, { rate: 0.8 }); add('b_low', -6); add('t_rattle', -15); });
      case 'step': return L(add => { add('t_stone', -15, { rate: 0.8 }); add('t_leather', -14); });
      case 'tear': return [...L(add => { add('t_rip', 3, { rate: 0.6 }); add('t_rip', -1, { at: 0.12, rate: 0.8 }); add('t_wet', 0, { at: 0.09, rate: 0.62 }); add('t_bone', -4, { at: 0.05, rate: 1.1 }); }), ...pain(1, 0.05)];
      // Steel laid on steel, and it goes on speaking while nothing moves.
      case 'lay': return L(add => { add('t_steel', -5, { rate: 0.8 }); add('t_scrape', -7, { at: 0.02, rate: 0.6 }); add('t_ring', -13, { at: 0.03, rate: 0.55, wet: 1.6 }); });
      // A man's whole weight going by.
      case 'swing': return L(add => { add('t_swish', -3, { rate: 0.42 }); add('t_swish', -8, { at: 0.06, rate: 0.6 }); add('t_leather', -8, { rate: 0.7 }); });
      case 'splash': return [...touch('water', 'throw', 2, rnd), ...L(add => { add('t_water', 0, { rate: 0.8 }); add('t_flesh', -3, { rate: 0.8 }); add('b_low', -5); })];
      // He is heard from inside it, for as long as he has any breath.
      case 'drown': { const n = x.beats.find(q => q.ticks > 0 && q.at > b.at), hold = n ? wait(x, b.at, n.at) : 1.5; return [...L(add => { for (let t = 0.1, i = 0; t < hold - 0.4; i++) { add('t_water', -12 - 1.5 * (i % 3), { at: t, rate: 1.5 + rnd() * 0.8, dull: 1400 }); t += 0.09 + 0.02 * i + rnd() * 0.07; } }), ...[0.15, 0.95].flatMap((at, i) => cry(on, 'pain', 1, rnd, at).map(l => ({ ...l, dull: 520 - 150 * i, wet: 0.4, db: l.db + 4 - 3 * i })))]; }
      // Steel drawn along a palm full of fire.
      // One clap, near, and what rolls away after it.
      case 'thunder': return L(add => { add('thunder', 6, { rate: 1.1 }); add('gust', -4, { rate: 1.3 }); add('b_low', -6); });
      case 'kindle': return L(add => { add('t_scrape', -11, { rate: 0.8 }); add('t_fire', -2, { at: 0.03 }); add('b_low', -7, { at: 0.05 }); add('t_blaze', -5, { at: 0.12, rate: 0.9 }); });
      case 'spill': return [...touch('water', 'burst', 2, rnd), ...L(add => { add('t_water', 0, { rate: 0.6 }); add('t_wet', -3, { at: 0.1, rate: 0.6 }); })];
      // The floor breaks open, and goes on coming.
      case 'quake': return [...touch('earth', 'throw', 3, rnd), ...L(add => { add('t_rubble', 2, { rate: 0.7 }); add('t_rocks', 0, { at: 0.05, rate: 0.6 }); add('b_deep', 0, { rate: 0.7 }); add('t_stone', 0, { at: 0.02, rate: 0.6 }); add('t_rubble', -5, { at: 0.35, rate: 0.55 }); })];
      case 'grind': { const n = x.beats.find(q => q.at > b.at), hold = n ? wait(x, b.at, n.at) : 0.8; return [...L(add => { for (let t = 0, i = 0; t < hold - 0.15; i++) { add('t_scrape', -9 + 5 * t / hold, { at: t, rate: 0.3 + 0.05 * (i % 2), dull: 2600 }); if (i % 2) add('t_rubble', -13 + 4 * t / hold, { at: t + 0.08, rate: 0.5 }); t += 0.24 + rnd() * 0.06; } add('b_sub', -6, { rate: 0.6 }); }), ...cry(on, 'pain', 0.6, rnd, 0.3), ...cry(on, 'pain', 1, rnd, Math.max(0.6, hold - 0.6))]; }
      case 'crush': return L(add => { add('t_bone', 6, { rate: 0.55 }); add('t_snap', 5, { at: 0.012, rate: 0.6 }); add('t_wet', 6, { at: 0.02, rate: 0.5 }); add('t_flesh', 5, { at: 0.02, rate: 0.5 }); add('b_vast', 1); add('t_rubble', 0, { at: 0.03, rate: 0.5 }); for (const [t, r] of [[0.12, 0.8], [0.2, 0.7], [0.29, 0.9], [0.4, 0.75]] as const) add('t_bone', 0, { at: t, rate: r }); add('t_wet', 0, { at: 0.26, rate: 0.7 }); });
      // A stone that is on its way: until the next thing happens.
      case 'roll': { const n = x.beats.find(q => q.at > b.at), run = Math.min(1.1, n ? wait(x, b.at, n.at) : 0.8); return L(add => { for (let t = 0, i = 0; t < run; i++) { add('t_rubble', -7, { at: t, rate: 0.42 + 0.06 * (i % 2) }); add('t_stone', -11, { at: t + 0.07, rate: 0.4 }); t += 0.19 + rnd() * 0.05; } add('b_sub', -5, { rate: 0.55 }); }); }
      case 'clap': return L(add => { add('t_stone', 7, { rate: 0.55 }); add('t_rubble', 5, { rate: 0.6 }); add('t_bone', 6, { at: 0.01, rate: 0.6 }); add('t_bone', 4, { at: 0.04, rate: 0.85 }); add('t_snap', 3, { at: 0.03, rate: 0.6 }); add('t_wet', 5, { at: 0.03, rate: 0.5 }); add('t_flesh', 4, { at: 0.02, rate: 0.55 }); add('b_vast', 2); add('t_wet', -4, { at: 0.4, rate: 0.8 }); });
      case 'sink': return L(add => { add('t_scrape', -8, { rate: 0.28, dull: 2200 }); add('t_rubble', -7, { at: 0.05, rate: 0.5 }); add('b_low', -6, { rate: 0.6 }); add('t_rubble', -11, { at: 0.5, rate: 0.45 }); });
      case 'flail': { const n = x.beats.find(q => q.at > b.at); return flail(n ? wait(x, b.at, n.at) : 0.6, rnd); }
      case 'pluck': return [...plucked(rnd).map(l => ({ ...l, db: l.db - 1.5 })), ...pain(1, 0.05)]; // the killing blow stays the heaviest
      case 'hold': return [...L(add => { add('b_sub', -7, { rate: 0.8 }); add('t_scrape', -16, { rate: 0.4 }); }), ...cry(on, 'pain', 0.25, rnd, 0.1)];
      case 'cut': return [...contact({ by: 'hero', on, react: 'stagger', dmg: 40 }, rnd), ...(b.at === x.kill ? [] : [...(b.lost ? severed(b.lost, rnd) : []), ...pain(1)]), ...(x.beats.some(q => q.kind === 'kindle' && q.at < b.at) ? touch('fire', 'throw', 2, rnd) : [])];
      case 'slice': return [...L(add => { add('t_flesh', 1, { rate: 0.9 }); add('t_rip', -1, { rate: 1.05 }); add('t_wet', -5, { at: 0.06 }); add('t_swish', -8, { rate: 0.9 }); }), ...pain(0.7)];
      case 'boot': return [...L(add => { add('t_punch', 2, { rate: 0.75 * big }); add('t_leather', -5); add('b_deep', -2); }), ...pain(0.6)];
      case 'fall': return crash(on, 'ground', 7, rnd).map(l => ({ ...l, db: l.db - 3 }));
      case 'land': return crash(on, 'ground', 9, rnd);
      case 'slam': return [...crash(on, 'ground', 10, rnd), ...L(add => { add('b_vast', 1); add('t_rubble', -6, { at: 0.04 }); })];
      case 'slide': return L(add => { add('t_scrape', -8, { rate: 0.5, dull: 3000 }); add('t_leather', -7, { rate: 0.6 }); });
      case 'climb': return L(add => { add('t_leather', -5, { rate: 0.85 }); add('t_rattle', -10, { rate: 0.8 }); add('t_iron', -13, { rate: 0.8 }); });
      case 'wrench': return [...L(add => { add('t_leather', -3, { rate: 0.6 }); add('t_bone', -2, { at: 0.05, rate: 0.65 }); add('t_flesh', -5, { rate: 0.6 }); }), ...pain(0.8)];
      case 'leap': return [...L(add => { add('t_swish', -5, { rate: 0.55 }); add('t_leather', -7); }), ...cry('hero', 'strike', 0.8, rnd)];
      case 'lift': return [...L(add => { add('t_leather', -4, { rate: 0.65 }); add('t_flesh', -6, { rate: 0.6 }); add('t_rattle', -13); }), ...cry('hero', 'strike', 1, rnd), ...pain(0.5, 0.2)];
      case 'press': return [...L(add => { add('t_leather', -5, { rate: 0.55 }); add('t_flesh', -4, { rate: 0.55 }); add('t_bone', -10, { at: 0.12, rate: 0.6 }); }), ...pain(0.4)];
      case 'jaw': return [...L(add => { add('t_bone', 3, { rate: 0.7 }); add('t_rip', 1, { at: 0.03, rate: 0.7 }); add('t_wet', -2, { at: 0.08, rate: 0.7 }); }), ...pain(1)];
      case 'pour': return [...L(add => { add('t_wet', -4, { rate: 0.6 }); add('t_steam', -7); }), ...touch('fire', 'throw', 1.5, rnd)];
      case 'rise': return touch('fire', 'take', 2, rnd);
      // Water going to stone inside a man: a hiss, and small cracks that run on.
      case 'freeze': return [...touch('ice', 'take', 2, rnd), ...L(add => { add('t_steam', -11, { rate: 0.6 }); add('t_snap', -12, { at: 0.05, rate: 1.7 }); add('t_snap', -15, { at: 0.19, rate: 2 }); add('t_bone', -13, { at: 0.31, rate: 1.8 }); add('b_sub', -8, { rate: 0.8 }); })];
      // Nothing in him is wet any more. He goes like a window, and comes down in pieces for a second after, each smaller than the last.
      case 'shatter': return [...touch('ice', 'burst', 3, rnd), ...L(add => { add('t_punch', 1, { rate: 0.7 }); add('t_snap', 2, { rate: 0.7 }); add('t_bone', 0, { at: 0.012, rate: 1.7 }); add('t_rubble', -3, { at: 0.05, rate: 1.4 }); for (let i = 0; i < 9; i++) add(i % 3 ? 't_snap' : 't_rocks', -8 - i * 1.3, { at: 0.16 + 0.05 * i + 0.009 * i * i, rate: 1.5 + 0.11 * i }); })];
      case 'raise': return L(add => { add('t_leather', -8, { rate: 0.7 }); add('t_wet', -9, { at: 0.12, rate: 0.6 }); add('b_low', -9, { rate: 0.8 }); });
      // Wet earth takes a body whole: the weight, the slap, and what is sucked back in after it. Then it is over his mouth, and he goes on in there for as long as he is held: all you get of it is the bottom of his voice, and what comes up through the mud.
      case 'mire': { const n = x.beats.find(q => q.at > b.at), kill = b.at === x.kill, hold = kill || !n ? 0 : wait(x, b.at, n.at); return [...L(add => {
        add('b_sub', -2, { rate: 0.8 }); add('t_flesh', 1, { rate: 0.55 }); add('t_wet', 2, { rate: 0.5 }); add('t_water', -4, { rate: 0.6, dull: 2400 }); add('t_fall', -6, { rate: 0.7, dull: 1200 }); add('t_wet', -4, { at: 0.07, rate: 0.75 }); add('t_wet', -7, { at: 0.24, rate: 0.4, slide: 0.7 });
        if (kill) { add('t_bone', 0, { at: 0.02, rate: 0.6, dull: 1800 }); add('t_wet', -6, { at: 0.55, rate: 0.36, slide: 0.6 }); }
        for (let t = 0.36, i = 0; t < hold - 0.1; i++) { add('t_wet', -11 - 1.2 * (i % 3), { at: t, rate: 1.5 + rnd() * 0.7, dull: 1500 }); t += 0.1 + 0.03 * i + rnd() * 0.08; }
      }), ...(hold > 0.35 ? cry(on, 'pain', 1, rnd, 0.16).map(l => ({ ...l, dull: 420, wet: 0.4, db: l.db + 5 })) : [])]; }
      // Something comes up out of it. A head, for the one breath he is let have; or a hand, slowly, that shuts on nothing.
      case 'claw': return b.on === 'foe.Head' ? [...L(add => { add('t_wet', 0, { rate: 0.55, slide: 1.7 }); add('t_water', -6, { at: 0.06, rate: 0.9 }); add('t_wet', -8, { at: 0.2, rate: 1.2 }); add('t_leather', -9, { rate: 0.7 }); }), ...cry(on, 'pain', 1, rnd, 0.14).map(l => ({ ...l, db: l.db + 3, dull: 7000, slide: 1.25 }))]
        : L(add => { add('t_wet', -5, { rate: 0.5, slide: 1.5 }); add('t_wet', -10, { at: 0.2, rate: 0.9 }); for (let i = 0; i < 4; i++) add('t_bone', -14 - i, { at: 0.42 + 0.09 * i, rate: 1.5 + 0.12 * i }); add('t_leather', -13, { at: 0.5, rate: 0.8 }); add('t_wet', -12, { at: 0.95, rate: 0.4, slide: 0.7 }); });
      // Wind, with a man in it. The first takes him off his feet, and every one after climbs for as long as it holds him and stops dead at whatever it was for: his spine, or the floor.
      case 'gale': { const n = x.beats.find(q => q.at > b.at), hold = n ? wait(x, b.at, n.at) : 0.5; return b.ticks ? [...touch('wind', 'throw', 3, rnd), ...L(add => { add('gust', 2, { rate: 0.8 }); add('b_sub', -5, { rate: 0.7 }); add('t_leather', -4, { at: 0.04, rate: 0.6 }); add('t_rattle', -10, { at: 0.08, rate: 0.7 }); add('t_rocks', -13, { at: 0.1, rate: 1.5 }); }), ...pain(0.6, 0.14)]
        : [...L(add => { const k = Math.max(2, Math.min(5, Math.round(hold / 0.16))); for (let i = 0; i < k; i++) { const u = i / (k - 1); add('t_swish', -9 + 8 * u, { at: hold * 0.8 * u, rate: 0.34 + 0.34 * u }); } add('gust', -3, { rate: 0.85, slide: 1.5 }); add('t_leather', -8, { at: hold * 0.3, rate: 0.55 }); add('t_leather', -5, { at: hold * 0.7, rate: 0.7 }); if (n?.kind === 'crack') add('t_bone', -13, { at: hold * 0.6, rate: 1.3 }); add('b_low', -8, { at: hold * 0.5, rate: 0.6 }); }), ...pain(0.5, hold * 0.35)]; }
      // A blade leaves the hand and turns in the air; a head is only weight, and lands.
      case 'toss': return b.on === 'hero.RightHand' ? L(add => { add('t_leather', -8); add('t_swish', -4, { rate: 1.1 }); add('t_swish', -8, { at: 0.13, rate: 1.25 }); add('t_ring', -18, { at: 0.02, rate: 1.2 }); }) : L(add => { add('t_swish', -8, { rate: 0.6 }); add('t_leather', -9); add('t_flesh', -7, { at: 0.42, rate: 0.7 }); add('t_bone', -13, { at: 0.42, rate: 0.7 }); });
      // A florin on the stones: it rings, hops twice, and runs round on its edge.
      case 'ring': return L(add => { for (const [at, db] of [[0, -3], [0.2, -8], [0.32, -12]] as const) { add('t_ring', db, { at, rate: 2.6, wet: 1.4 }); add('t_steel', db - 9, { at, rate: 2.9 }); } for (let i = 0; i < 9; i++) add('t_ring', -16 - i * 0.8, { at: 0.4 + 0.55 * (1 - (1 - i / 9) ** 1.5), rate: 2.9 + i * 0.05 }); });
      case 'burst': return [...touch('fire', 'burst', 3, rnd), ...quake(0.6, rnd), ...severed(['half'], rnd)];
    }
  };
  const last = (b: Beat): Layer[] => [...voice(b), ...L(add => { add('b_vast', 4, { rate: 0.9 }); add('b_deep', 1); add('t_punch', 1, { rate: 0.55 }); add('t_snap', 1, { at: 0.004, rate: 0.78 }); add('t_great', -4, { rate: 0.4, wet: 2.2 }); }), ...(/^(burst|shatter)$/.test(b.kind) ? [] : severed(dead, rnd)), ...(dead.includes('head') ? [] : cry(on, x.edge === undefined ? 'die' : 'fall', 1, rnd, 0.1).map(l => b.kind === 'mire' ? { ...l, dull: 600, wet: 0.5 } : l))];
  const cues: Cue[] = [], stops: Layer[][] = []; let was = -1;
  for (const b of x.beats) {
    const ls = b.at === x.kill ? last(b) : voice(b); if (b.ticks > 0) stops.push(ls); else cues.push({ t: b.at, ls });
    // The air before a blow, where there is room for it.
    if (/^(stab|pierce|cut|slice|boot|slam|tear)$/.test(b.kind) && b.at - was > 0.2) cues.push({ t: Math.max(0, b.at - 0.16), ls: air('hero', b.at === x.kill ? 62 : 34, 0.16, rnd) });
    was = b.at;
  }
  // He has to come down somewhere, unless it is off an edge, or he was struck down where he lies.
  if (x.edge === undefined && x.beats.find(b => b.at === x.kill)?.kind !== 'mire' && !x.when?.includes('lying') && !x.beats.some(b => b.at >= x.kill && /^(fall|slam|land|shatter)$/.test(b.kind))) cues.push({ t: x.kill + 0.6, ls: crash(on, 'ground', 6, rnd).map(l => ({ ...l, db: l.db - 4 })) });
  cues.push({ t: x.kill - 0.12, ls: [], hush: [14, 0.2] }, { t: x.kill - 0.1, ls: cry('hero', 'strike', 1, rnd) }); return { cues, stops };
}
/** A great wing held by the root, beating to be let go. Each beat is a down and an up, and they come faster and miss their time as the fear gets into it. `hold`: real seconds until it tears. */
export function flail(hold: number, rnd: () => number): Layer[] {
  return layers(rnd, add => { let t = 0; for (let i = 0; t < hold - 0.08; i++) { const u = Math.min(1, t / hold), step = (0.3 - 0.13 * u) * (0.85 + rnd() * 0.3); add('gust', -5 + 4 * u, { at: t, rate: 1.1 + 0.3 * u }); add('t_swish', -4 + 4 * u, { at: t, rate: 0.36 + 0.12 * u }); add('t_leather', -5 + 3 * u, { at: t + 0.02, rate: 0.5 + 0.2 * u }); add('b_low', -9 + 3 * u, { at: t, rate: 0.7 }); add('t_swish', -11 + 3 * u, { at: t + step * 0.5, rate: 0.75 }); if (i % 2) add('t_stone', -14, { at: t + step * 0.4, rate: 0.9 }); t += step; } add('t_bone', -9, { at: hold * 0.55, rate: 0.7 }); add('t_rip', -7, { at: hold * 0.8, rate: 0.5 }); }).map(l => ({ ...l, db: l.db - 6 })); // Under the tear it comes to.
}
/** And out it comes: the skin first, then the joint, then the sinews one after another; and the wing gives two more beats that belong to nobody. */
export function plucked(rnd: () => number): Layer[] {
  return layers(rnd, add => { add('t_rip', 4, { rate: 0.42 }); add('t_bone', 4, { at: 0.05, rate: 0.5 }); add('t_snap', 1, { at: 0.055, rate: 0.5 }); add('t_leather', 1, { at: 0.02, rate: 0.4 }); [0.13, 0.2, 0.29].forEach((at, i) => add('t_rip', -1 - 2 * i, { at, rate: 0.75 + 0.15 * i })); add('t_wet', 1, { at: 0.09, rate: 0.55 }); add('t_wet', -5, { at: 0.34, rate: 0.7 }); add('b_deep', 0); [0.55, 0.92].forEach((at, i) => { add('t_swish', -6 - 5 * i, { at, rate: 0.4 }); add('t_leather', -8 - 5 * i, { at, rate: 0.55 }); }); });
}
