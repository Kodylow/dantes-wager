import type { EnemyKind, EnemySpawn, Strikes, Trigger, V3, Zone } from '../sim/types.ts';
import { at, Kit, level, zone } from './kit.ts';
import { arc, BOWL, face, goArc, Path, polar, shell } from './avarice/layout.ts';

/** The fourth circle (7.1-108). Down the crag, past Plutus, into the bowl, up its inside between the two crowds,
 *  and over the far bank to the boiling spring. Every fall inside the bowl is a death, so nobody is ever stranded low. */
const k = new Kit(), D = Math.PI / 180;
const enemies: EnemySpawn[] = [], triggers: Trigger[] = [], strikes: Strikes[] = [];
const foe = (group: string, kind: EnemyKind, p: V3, yaw = 0, o: Partial<EnemySpawn> = {}) => enemies.push({ id: `${group}${enemies.filter(e => e.group === group).length + 1}`, kind, p, yaw, group, ...o });
/** A zone only feet standing on this ledge can enter. A checkpoint taken in mid-leap would put the player back over the drop. */
const around = (r: number, a: number, y: number, s: number): Zone => { const p = polar(r, a); return zone(p.x, y, p.z, s, 0.3, s); };
let cps = 0; const checkpoint = (z: Zone, ...more: Trigger['actions']) => triggers.push({ id: `cp${++cps}`, zone: z, actions: [{ do: 'checkpoint' }, ...more] });

shell(k);

// --- 1. The crag: still air, no enemies, a long way down. ---------------------------------------------------------
const START = 196;
k.slab(0, 64, START - 3, 12, 14, 30); k.wall(0, 64, START - 5, 12, 0.6); k.go('run', 0, 64, START - 8);
k.slab(-1, 63, START - 16.5, 5, 5, 30); k.go('run', -1, 63, START - 16.5);
k.slab(-5, 61, START - 24.5, 4, 4, 30); k.go('run', -5, 61, START - 24.5);
k.slab(-6, 57, START - 33, 6, 5, 30); k.go('run', -6, 57, START - 33);
k.tower(1.5, 40, START - 34.5, 4.5, 6, 23); k.go('climb', 1.5, 63, START - 34.5);           // up again, for the first sight of the bowl
k.slab(8, 60, START - 37, 3, 3, 40); k.go('run', 8, 60, START - 37);
k.slab(8, 55, START - 44.5, 1.6, 8, 1.2, { skin: 'bark' }); k.go('run', 8, 55, START - 47.5); // a fallen beam
k.slab(6, 51, START - 54, 6, 5, 30); k.go('run', 6, 51, START - 54);
k.slab(-1, 47, START - 56, 5, 5, 30); k.go('run', -1, 47, START - 56);
k.slab(-4, 42, START - 64, 6, 5, 20); k.go('run', -4, 42, START - 64);
k.slab(-1, 38, START - 71.5, 7, 5, 10); k.go('run', -1, 38, START - 71.5);

for (const x of [-20, 20]) k.slab(x, 100, 168, 3, 92, 90, { skin: 'none' });

// --- 2. Plutus. He sits across the gate. Killing for his hoard gets you nowhere; climb to his face. ---------------
const PY = 34;
k.slab(0, PY, 102, 36, 36, 6); k.go('run', 0, PY, 114);
for (const s of [-1, 1]) { k.slab(s * 19.5, PY + 26, 102, 3, 42, 34, { skin: 'none' }); k.slab(s * 13, PY + 26, 121.5, 11, 3, 34, { skin: 'none' }); }
k.slab(0, PY + 9, 88.5, 27, 6, 10, { skin: 'none', id: 'plutus' });                             // his hoard and the grilles fill the sill, before and after
for (const s of [-1, 1]) k.slab(s * 17, PY + 20, 84, 8, 6, 20, { skin: 'none' });                  // the gate's jambs
k.wall(-11, PY, 108, 5, 2, 1.1); k.wall(9, PY, 110, 4, 2, 1.1); k.tower(-12, PY, 98, 3.5, 3.5, 5);
for (const [x, z] of [[-6, 99], [3, 97], [-2, 103]]) foe('hoard', 'umbra', at(x, PY, z), Math.PI, { dormant: true });
foe('guard', 'brute', at(-7, PY, 97), Math.PI, { dormant: true }); foe('guard', 'umbra', at(5, PY, 98), Math.PI, { dormant: true });
k.go('fight', 0, PY, 106);
k.tower(13, PY, 100, 5, 5, 5); k.go('climb', 13, PY + 5, 100);
k.tower(13, PY, 95.2, 5, 4.6, 10); k.go('climb', 13, PY + 10, 95.2);
const GY = PY + 10;
k.slab(9.5, GY, 91, 5, 3.6, 1.4, { skin: 'bark' }); k.go('run', 9.7, GY, 91);                  // the pulpit, level with his jaw
strikes.push({ id: 'plutus', every: 4.4, warn: 1.2, radius: 2.4, damage: 10, zone: zone(0, PY + 5, 102, 36, 16, 36) });
triggers.push(
  { id: 'start', actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Go down to the fourth circle' }] },
  { id: 'meet', zone: zone(0, PY + 2, 112, 34, 6, 12), actions: [{ do: 'checkpoint' }, { do: 'cutscene', id: 'avarice-plutus' }] },
  { id: 'hoard', after: 'avarice-plutus', actions: [{ do: 'spawn', group: 'hoard' }, { do: 'strikes', id: 'plutus', on: true }, { do: 'objective', text: 'His hoard has no end. Climb to his face' }, { do: 'hint', text: 'His gold falls where you are about to be. Keep moving' }] },
{ id: 'guard', cleared: 'hoard', actions: [{ do: 'checkpoint' }, { do: 'spawn', group: 'guard' }] },
  { id: 'fall', zone: zone(9.7, GY + 1, 91, 5, 4, 5), after: 'avarice-plutus', actions: [{ do: 'strikes', id: 'plutus', on: false }, { do: 'cutscene', id: 'avarice-plutus-falls' }] },
  { id: 'fallen', after: 'avarice-plutus-falls', actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'objective', text: 'Follow the gallery through the gate' }] },
);

// --- 3. The brink, and the first sight of the wheel. ---------------------------------------------------------------
k.slab(9, GY, 82.5, 4, 9, 1.6); k.go('run', 9, GY, 81);
k.slab(6, GY, 73.4, 5, 5, 1.6); k.go('run', 6, GY, 73.4);
k.slab(0, GY, 65.5, 9, 9, 1.6); k.go('run', 0, GY, 66);
triggers.push({ id: 'brink', zone: zone(0, GY + 1, 65.5, 9, 4, 8), after: 'avarice-plutus-falls', actions: [{ do: 'checkpoint' }, { do: 'cutscene', id: 'avarice-dance' }] },
  { id: 'dive', after: 'avarice-dance', actions: [{ do: 'objective', text: 'Dive' }, { do: 'hint', text: 'Leap from the brink into the gold' }] });
const LAND = at(0, 0, 25);
k.go('leap', LAND.x, LAND.y, LAND.z, 2);

// --- 4. The floor: eight low walls run in to a hub. Down here they are only something to vault. --------------------
for (let i = 0; i < 4; i++) k.slab(0, 0, 0, 2 * BOWL.floor, 2 * BOWL.floor * Math.tan(22.5 * D), 16, { yaw: i * 45 * D });
// The spoke beside the landing stands taller than the rest, so the way out is the long way round, or over the hub.
for (let i = 0; i < 8; i++) arc(k, i ? 20.5 : 19, 22.5 + i * 45, i ? 1 : 6, i ? 0.8 : 1.6, i ? 23 : 29.5, i ? 1 : 6, { skin: 'masonry' });
for (let i = 0; i < 2; i++) k.slab(0, 5, 0, 9, 9, 5, { yaw: i * 45 * D, climb: true, skin: 'masonry' });
for (const [r, a] of [[14, -8], [13, 6], [16, 14]]) foe('spent', 'umbra', polar(r, a), Math.PI, { dormant: true });
foe('watch', 'umbra', polar(22, 172), 0.6, { patrol: [polar(17, 165), polar(27, 195)] }); foe('watch', 'umbra', polar(26, 190), 1.6);
foe('gleaner', 'umbra', polar(18, 84), 2.5); foe('gleaner', 'umbra', polar(26, 98), 2.5); foe('gleaner', 'umbra', polar(27, 80), 1);
checkpoint(zone(LAND.x, 2, LAND.z, 12, 6, 10), { do: 'spawn', group: 'spent' }, { do: 'objective', text: 'Climb out by the lit tower in the east' });
k.go('fight', -3, 0, 20); for (const a of [315, 270, 225]) goArc(k, 'run', 24, a, 0);
goArc(k, 'fight', 22, 180, 0); checkpoint(around(22, 180, 0, 14)); goArc(k, 'run', 24, 135, 0); goArc(k, 'fight', 23, 90, 0); goArc(k, 'run', 30.5, 50, 0); goArc(k, 'run', 30, 33, 0);
// Up the east side, over the moat where the lowest crowds roll.
arc(k, 34.5, 32, 6.5, 6, 5, 22, { climb: true, skin: 'masonry' }); goArc(k, 'climb', 34.5, 32, 6.5);
arc(k, 37.5, 42, 7, 4, 4, 23); goArc(k, 'run', 37.5, 42, 7);
face(k, 43.5, 48, 15, 6, 5, 9); goArc(k, 'climb', 43.5, 48, 15);

// --- 5. The squanderers' side: everything thrown away, so the road itself is in pieces. ---------------------------
// NEEDS: rolling weights as solids to ride. The gaps are where they will pass.
const east = new Path(k, BOWL.ring[0], 52);
checkpoint(around(43.5, 48, 15, 6), { do: 'objective', text: 'Cross the squanderers’ side' });
east.seg(1.5, 5, 15.4); const e1 = east.seg(4.5, 7, 14); east.vault(e1, 5.2);
const t1 = east.seg(4.5, 20, 14, { d: 14 });                                                       // terrace: first fight on the ring
arc(k, 41.6, t1.mid, 15, 17, 0.8, 1, { skin: 'masonry' });
for (const [r, da] of [[46, 2], [50, 6], [47, 10]]) foe('waste', 'umbra', polar(r, t1.mid + da, 14), t1.mid * D - Math.PI / 2, { dormant: true });
checkpoint(around(48, t1.a0 + 4, 14, 9), { do: 'spawn', group: 'waste' });
east.seg(0, 4, 18.5, { climb: true, d: 9, mode: 'climb' });
// A wreck of beams, thrown from one side of the ring to the other.
east.seg(4, 8, 17, { d: 1.5, h: 1.2, skin: 'bark', r: 46, tip: true }); east.seg(3, 3, 17.8, { d: 3, r: 48.5 }); east.seg(3.5, 7, 16.4, { d: 1.4, h: 1.2, skin: 'bark', r: 46.5, tip: true });
east.seg(2.8, 4, 23, { climb: true, d: 5, mode: 'climb' }); east.seg(4, 6, 17, { d: 1.5, h: 1.2, skin: 'bark', r: 47, tip: true });
// The far point, where the lower crowds clash.
const t2 = east.seg(4.5, 20, 15, { d: 14 });
arc(k, 41.6, t2.mid, 16, 17, 0.8, 1, { skin: 'masonry' });
foe('butt', 'brute', polar(48, t2.mid + 7, 15), t2.mid * D - Math.PI / 2, { dormant: true });
for (const [r, da] of [[45, 5], [51, 5]]) foe('butt', 'umbra', polar(r, t2.mid + da, 15), t2.mid * D - Math.PI / 2, { dormant: true });
for (const [r, da] of [[46, -2], [51, 0], [48, 8]]) foe('butted', 'umbra', polar(r, t2.mid + da, 15), t2.mid * D - Math.PI / 2, { dormant: true });
triggers.push({ id: 'butted', cleared: 'butt', actions: [{ do: 'heal' }, { do: 'checkpoint' }, { do: 'spawn', group: 'butted' }] }, { id: 'held', cleared: 'butted', actions: [{ do: 'heal' }, { do: 'objective', text: 'Climb out of the crush' }] });
checkpoint(around(48, t2.a0 + 5, 15, 10), { do: 'spawn', group: 'butt' }, { do: 'objective', text: 'Hold the place where they clash' });

// --- 6. The shaft, then the hoarders' side: strongroom behind strongroom, everything walled. ----------------------
const sh = t2.a1 - 6;
face(k, 57.5, sh, 22, 6, 5, 9); goArc(k, 'climb', 57.5, sh, 22);
face(k, 57.5, sh + 9, 28, 6, 5, 9); goArc(k, 'climb', 57.5, sh + 9, 28);
face(k, 57.5, sh + 18, 34, 6, 5, 9, 'marble'); goArc(k, 'climb', 57.5, sh + 18, 34);
const west = new Path(k, BOWL.ring[1], sh + 21); west.skin = 'marble';
checkpoint(around(57.5, sh + 18, 34, 6), { do: 'heal' }, { do: 'objective', text: 'Break through the hoarders’ vaults' });
west.seg(3.5, 6, 34); west.seg(0, 3.5, 39, { climb: true, d: 8, mode: 'climb' });
const c1 = west.seg(0, 17, 34, { d: 13 });                                                        // first strongroom: take them from the wall
arc(k, 51.1, c1.mid, 35, 16, 0.8, 1, { skin: 'masonry' });
foe('keep', 'umbra', polar(57, c1.a0 + 4.5, 34), 0, {}); foe('keep', 'umbra', polar(59, c1.mid + 4, 34), c1.mid * D + Math.PI / 2, {});
west.seg(0, 3.5, 39.5, { climb: true, d: 13, mode: 'climb' });
checkpoint(around(57, west.a - 2, 39.5, 6));
// The deep vault: up its tower, then down through the open roof into what they saved.
west.seg(3, 4, 47, { climb: true, d: 5, mode: 'climb' });
const lip = west.a, pit = west.seg(0, 21, 27, { d: 13, route: false }), inPit = polar(57, pit.a0 + 9, 27);
arc(k, 51.1, pit.mid, 30, 20, 0.8, 3, { skin: 'marble' });
export const PIT = inPit; k.go('leap', inPit.x, inPit.y, inPit.z, 5);
for (const [r, da] of [[54, 11], [59, 13], [56, 15]]) foe('deep', 'umbra', polar(r, pit.a0 + da, 27), pit.mid * D - Math.PI / 2, { dormant: true });
goArc(k, 'fight', 57, pit.a1 - 3, 27); west.seg(0, 4, 39, { climb: true, d: 13, mode: 'climb' });
triggers.push({ id: 'deep', zone: zone(inPit.x, 27, inPit.z, 10, 2, 10), actions: [{ do: 'checkpoint' }, { do: 'spawn', group: 'deep' }, { do: 'objective', text: 'Climb out of the deep vault' }] });
checkpoint(around(57, west.a - 2, 39, 6), { do: 'objective', text: 'Break through the hoarders’ vaults' });
for (const [g, y, r] of [[3.5, 40, 55], [4, 40.8, 59], [4, 41.6, 56]]) west.seg(g, 3, y, { d: 3, r, skin: 'iron' });
west.seg(4, 5, 41);
const c2 = west.seg(4, 22, 40, { d: 13 });                                                        // second strongroom
arc(k, 51.1, c2.mid, 41, 21, 0.8, 1, { skin: 'masonry' });
foe('vault', 'brute', polar(57, c2.mid + 5, 40), c2.mid * D - Math.PI / 2, { dormant: true });
for (const [r, da] of [[54, 1], [60, 3]]) foe('vault', 'umbra', polar(r, c2.mid + da, 40), c2.mid * D - Math.PI / 2, { dormant: true });
checkpoint(around(57, c2.a0 + 4, 40, 8), { do: 'spawn', group: 'vault' });
west.seg(0, 5, 48, { climb: true, d: 9, mode: 'climb' });

// --- 7. Along the top, over the gate. Quiet, and the way up to the secret. -----------------------------------------
const j = west.a + 3;
face(k, 62, j, 52, 5, 5, 8); goArc(k, 'climb', 62, j, 52);
const top = new Path(k, BOWL.ring[2], j + 3);
checkpoint(around(62, j, 52, 6), { do: 'heal' }, { do: 'objective', text: 'Follow the high road' });
while (top.a < 346) { top.seg(4, 6, 52 + (top.a % 3) * 0.3); if (top.a < 346) top.seg(4.5, 3, 53, { d: 3 }); }
const bridge = top.seg(3.5, 34, 52, { h: 2 });                                                     // straight over the brink you dived from
top.vault(bridge, 6); top.vault(bridge, 28);
top.seg(4.5, 5, 53); top.seg(5, 4, 52.2, { r: 66.5 }); top.seg(4.5, 6, 53);

// --- 8. The joust. Both crowds are coming and you are between them. ------------------------------------------------
// NEEDS: chase. Until then the falling weights push you on, and the two crowds are drawn to meet you at 180 degrees.
const rest = top.seg(4, 8, 53, { d: 8 });
checkpoint(around(68, rest.mid, 53, 9), { do: 'heal' }, { do: 'strikes', id: 'joust', on: true }, { do: 'objective', text: 'Run. They are going to meet' }, { do: 'hint', text: 'Do not stop between them' });
export const JOUST = { from: rest.mid - 360, r: BOWL.ring[2], y: 53 };
const run: [number, number, number, number?][] = [[4, 9, 53], [4.5, 5, 54], [5, 8, 53], [5, 4, 53.6, 66.5], [4.5, 9, 52.6], [5.5, 5, 53.2], [4.5, 4, 54, 69.5], [4.5, 10, 53], [5, 4, 53.8], [5, 5, 53], [4.5, 8, 53], [5, 5, 53.8, 67], [4.5, 9, 53]];
const togo = () => (540 - top.a) * D * 68;
run.forEach(([g, l, y, r], i) => { if (togo() < g + l + 21) return; const p = top.seg(g, l, y, { r: r ?? 68 }); if (l >= 8) top.vault(p, l * 0.6, 5, i % 2 ? 1.1 : 0.9); if (i === 5) checkpoint(around(68, p.mid, y, 6)); });
top.seg(4.5, togo() - 13.5, 53.4);                                                                 // whatever is left, so the wedge sits exactly north
const wedge = top.seg(4, 10, 54, { d: 8 });
strikes.push({ id: 'joust', every: 1.5, warn: 0.95, radius: 2.3, damage: 15, zone: zone(0, 64, 0, 200, 30, 200) });
triggers.push(
  { id: 'clash', zone: around(68, 180, 54, 9), actions: [{ do: 'checkpoint' }, { do: 'cutscene', id: 'avarice-clash' }] },
  { id: 'up', after: 'avarice-clash', actions: [{ do: 'objective', text: 'Climb out between them' }] },
);
face(k, 74.3, wedge.mid, 61, 6, 4.6, 9); goArc(k, 'climb', 74.3, 180, 61);
face(k, 76.5, wedge.mid + 7, 67.5, 6, 5, 10); goArc(k, 'climb', 76.5, 187, 67.5);
face(k, 82.2, 181, 72, 7, 7, 9); goArc(k, 'climb', 82.2, 181, 72);
k.slab(0, 76, -94, 26, 17, 6, { climb: true }); k.go('climb', 0, 76, -89);

// --- 9. The rim: the wheel, and Fortune. ---------------------------------------------------------------------------
triggers.push(
  { id: 'rim', zone: zone(0, 77, -90, 26, 4, 8), after: 'avarice-clash', actions: [{ do: 'strikes', id: 'joust', on: false }, { do: 'checkpoint' }, { do: 'heal' }, { do: 'cutscene', id: 'avarice-fortune' }] },
  { id: 'down', after: 'avarice-fortune', actions: [{ do: 'objective', text: 'Cross to the other bank' }] },
);

// --- 10. The other bank: a spring that boils, and a path uncouth beside it (7.100-108). ----------------------------
k.go('run', 0, 76, -100);
k.slab(0, 73, -109, 14, 10, 30); k.go('run', 3, 73, -108);
k.slab(4, 70, -119, 5, 5, 30); k.go('run', 4, 70, -119);
k.slab(-1, 66, -126, 5, 4, 30); k.go('run', -1, 66, -126);
k.slab(-3, 62, -134, 4, 4, 30); k.go('run', -3, 62, -134);
k.slab(2, 59, -141, 7, 6, 30); k.go('run', 2, 59, -141);
k.slab(2, 59, -148, 3, 9, 1.5, { skin: 'bark' }); k.go('run', 2, 59, -150);
for (const x of [-20.5, 20.5]) k.slab(x, 100, -160, 3, 108, 100, { skin: 'none' });
const SHORE = at(2, 20, -172); k.slab(0, 20, -184, 40, 40, 6, { skin: 'earth' }); k.go('leap', SHORE.x, SHORE.y, SHORE.z, 2);
k.go('interact', 0, 20, -194);
triggers.push(
  { id: 'shore', zone: zone(SHORE.x, 21, SHORE.z, 16, 5, 12), actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Follow the dark water' }] },
  { id: 'exit', zone: zone(0, 21, -194, 12, 5, 6), interact: 'Go down to the marsh', actions: [{ do: 'next', level: 'styx' }] },
);

// --- The secret: a hard climb on the gate's own mast, to a soul nobody can recognise (7.49-54). --------------------
const S = 66;
arc(k, 73.5, 3, 59, 4, 4, 9, { climb: true, skin: 'masonry' });                                  // leap out from the bridge
arc(k, 73.5, -2, 66, 3.4, 3.4, 9, { climb: true, skin: 'masonry' });
k.slab(-10.6, S + 1, 71.5, 2.2, 2.2, 1.4, { skin: 'bark' });
k.tower(-16, 62, 70, 3, 3, 15); k.slab(-16, 77, 64, 5, 5, 1.6);
export const SECRET = at(-16, 77, 63);
triggers.push({ id: 'secret', zone: zone(SECRET.x, 78, 64.4, 5, 4, 5), interact: 'Look for a face you know', actions: [{ do: 'checkpoint' }, { do: 'cutscene', id: 'avarice-secret' }] });

// The stone is drawn merged by the bowl prop; these boxes keep only their collision.
export const STONE = k.solids.filter(s => s.skin !== 'none').map(s => ({ ...s }));
for (const s of k.solids) if (s.skin === 'none') { s.skin = 'rock'; s.hidden = true; } else s.hidden = true;

// --- Set dressing anchors. The props build themselves round these. -------------------------------------------------
k.prop('avarice-bowl', 0, 0, 0); k.prop('avarice-stone', 0, 0, 0); k.prop('avarice-crowds', 0, 0, 0); k.prop('avarice-gate', 0, PY, 84); k.prop('avarice-plutus', 0, PY, 88);
k.prop('avarice-heap', LAND.x, 0, LAND.z); k.prop('avarice-heap', PIT.x, PIT.y, PIT.z, 0, 0.6); k.prop('avarice-beacon', polar(36.2, 29).x, 6.5, polar(36.2, 29).z); k.prop('avarice-beacon', -7.6, 57, 161.5); k.prop('avarice-beacon', 5.6, 73, -112.5); k.prop('avarice-litter', 0, 0, 0); k.prop('avarice-spring', 0, 73, -112); k.prop('avarice-shade', SECRET.x, SECRET.y, SECRET.z);

export const MARKS = { t1: t1.mid, t2: t2.mid, shaft: sh, c1: c1.mid, pit: pit.mid, c2: c2.mid, join: j, bridge: bridge.mid, rest: rest.mid, wedge: wedge.mid };
export default level(k, {
  id: 'avarice', title: 'The Great Weights', canto: 'Canto VII', spawn: at(0, 64, START), yaw: 0, killY: -9,
  mood: { sky: 0x3a2410, fog: 0x3a2410, fogDensity: 0.0062, key: 0xffe2b0, keyDir: at(0.55, 0.72, -0.42), ambient: 0x8f8372, accent: 0x7d4a1a, weather: 'ash' },
  leaps: [{ zone: { ...around(57, lip - 1.5, 48, 5), h: at(2.6, 1.6, 2.6) }, to: PIT }, { zone: zone(-13.9, 78, 64, 1.6, 3, 5), to: polar(68, 352, 52) }, { zone: zone(0, GY + 1, 62.2, 9, 3, 3.6), to: LAND }, { zone: zone(2, 60, -151.5, 4, 3, 3), to: SHORE }],
  enemies, triggers, strikes,
});
