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
      case 'hold': return [...L(add => { add('b_sub', -7, { rate: 0.8 }); add('t_scrape', -16, { rate: 0.4 }); }), ...cry(on, 'pain', 0.25, rnd, 0.1)];
      case 'cut': return [...contact({ by: 'hero', on, react: 'stagger', dmg: 40 }, rnd), ...(b.at === x.kill ? [] : [...(b.lost ? severed(b.lost, rnd) : []), ...pain(1)])];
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
      // Wet earth takes a body whole: the weight, the slap, and what is sucked back in after it.
      case 'mire': return L(add => { add('b_sub', -3, { rate: 0.8 }); add('t_flesh', -2, { rate: 0.6 }); add('t_wet', 0, { rate: 0.5 }); add('t_wet', -5, { at: 0.07, rate: 0.75 }); add('t_wet', -9, { at: 0.26, rate: 0.42 }); add('t_wet', -13, { at: 0.5, rate: 0.6 }); });
      case 'claw': return L(add => { add('t_wet', -5, { rate: 0.8 }); add('t_wet', -10, { at: 0.12, rate: 1.1 }); add('t_bone', -14, { at: 0.38, rate: 1.4 }); });
      // Wind, with a man in it. The first takes him off his feet, and every one after climbs for as long as it holds him and stops dead at whatever it was for: his spine, or the floor.
      case 'gale': { const n = x.beats.find(q => q.at > b.at), hold = n ? wait(x, b.at, n.at) : 0.5; return b.ticks ? [...touch('wind', 'throw', 3, rnd), ...L(add => { add('gust', 2, { rate: 0.8 }); add('b_sub', -5, { rate: 0.7 }); add('t_leather', -4, { at: 0.04, rate: 0.6 }); add('t_rattle', -10, { at: 0.08, rate: 0.7 }); add('t_rocks', -13, { at: 0.1, rate: 1.5 }); }), ...pain(0.6, 0.14)]
        : [...L(add => { const k = Math.max(2, Math.min(5, Math.round(hold / 0.16))); for (let i = 0; i < k; i++) { const u = i / (k - 1); add('t_swish', -9 + 8 * u, { at: hold * 0.8 * u, rate: 0.34 + 0.34 * u }); } add('gust', -3, { rate: 0.85, slide: 1.5 }); add('t_leather', -8, { at: hold * 0.3, rate: 0.55 }); add('t_leather', -5, { at: hold * 0.7, rate: 0.7 }); if (n?.kind === 'crack') add('t_bone', -13, { at: hold * 0.6, rate: 1.3 }); add('b_low', -8, { at: hold * 0.5, rate: 0.6 }); }), ...pain(0.5, hold * 0.35)]; }
      // A blade leaves the hand and turns in the air; a head is only weight, and lands.
      case 'toss': return b.on === 'hero.RightHand' ? L(add => { add('t_leather', -8); add('t_swish', -4, { rate: 1.1 }); add('t_swish', -8, { at: 0.13, rate: 1.25 }); add('t_ring', -18, { at: 0.02, rate: 1.2 }); }) : L(add => { add('t_swish', -8, { rate: 0.6 }); add('t_leather', -9); add('t_flesh', -7, { at: 0.42, rate: 0.7 }); add('t_bone', -13, { at: 0.42, rate: 0.7 }); });
      case 'burst': return [...touch('fire', 'burst', 3, rnd), ...quake(0.6, rnd), ...severed(['half'], rnd)];
    }
  };
  const last = (b: Beat): Layer[] => [...voice(b), ...L(add => { add('b_vast', 4, { rate: 0.9 }); add('b_deep', 1); add('t_punch', 1, { rate: 0.55 }); add('t_snap', 1, { at: 0.004, rate: 0.78 }); add('t_great', -4, { rate: 0.4, wet: 2.2 }); }), ...(/^(burst|shatter)$/.test(b.kind) ? [] : severed(dead, rnd)), ...(dead.includes('head') ? [] : cry(on, x.edge === undefined ? 'die' : 'fall', 1, rnd, 0.1))];
  const cues: Cue[] = [], stops: Layer[][] = []; let was = -1;
  for (const b of x.beats) {
    const ls = b.at === x.kill ? last(b) : voice(b); if (b.ticks > 0) stops.push(ls); else cues.push({ t: b.at, ls });
    // The air before a blow, where there is room for it.
    if (/^(stab|pierce|cut|slice|boot|slam|tear)$/.test(b.kind) && b.at - was > 0.2) cues.push({ t: Math.max(0, b.at - 0.16), ls: air('hero', b.at === x.kill ? 62 : 34, 0.16, rnd) });
    was = b.at;
  }
  // He has to come down somewhere, unless it is off an edge, or he was struck down where he lies.
  if (x.edge === undefined && !x.when?.includes('lying') && !x.beats.some(b => b.at >= x.kill && /^(fall|slam|land|shatter)$/.test(b.kind))) cues.push({ t: x.kill + 0.6, ls: crash(on, 'ground', 6, rnd).map(l => ({ ...l, db: l.db - 4 })) });
  cues.push({ t: x.kill - 0.12, ls: [], hush: [14, 0.2] }, { t: x.kill - 0.1, ls: cry('hero', 'strike', 1, rnd) }); return { cues, stops };
}
