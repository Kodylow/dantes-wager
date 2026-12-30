/** node tools/motion.ts [take ids...] : holds Dante's book of movement against what a man does (src/render/body/man.ts, docs/MOTION.md): how he goes in each steady take, then the worst joints past their limits, joints that snap, feet that slide and loops that don't close. */
import { readFileSync } from 'node:fs';
import { open } from '../src/render/body/moves.ts';
import { GAITS } from '../src/render/body/man.ts';
import { clipOf, going, seam, slide, snaps, strained } from '../src/render/body/measure.ts';

const file = readFileSync('public/assets/anim/move.bin'), B = open(JSON.parse(readFileSync('public/assets/anim/move.json', 'utf8')), file.buffer.slice(file.byteOffset, file.byteOffset + file.length) as ArrayBuffer, 0.948);
const of = process.argv.slice(2), clips = B.clips.map(c => ({ c, k: clipOf(B, c) }));
const mark = (x: number, [a, b]: readonly [number, number], n = 0) => x.toFixed(n) + (x < a || x > b ? '!' : '');
for (const { k } of clips.filter(({ c }) => of.length ? of.some(x => c.id.startsWith(x)) : c.loop)) {
  const g = going(k), at = g.pace < 2.6 ? 'walk' : g.pace < 6 ? 'run' : 'sprint', G = GAITS[at];
  console.log(`${k.id.padEnd(14)} ${at.padEnd(6)} ${g.pace.toFixed(1)} m/s | ${mark(g.rate, G.rate, 2)} steps/s of ${mark(g.step, G.step, 2)} m, each foot down ${mark(g.down, G.down, 2)} | leans ${mark(g.lean, G.lean)} | hips swing ${mark(g.hips, G.hips)}, chest ${mark(g.chest, G.chest)}, against each other ${g.against.toFixed(2)} | chest nods ${g.nods.toFixed(0)}, head ${g.headNods.toFixed(0)}, head turns ${g.headTurns.toFixed(0)}${k.round ? ` | seam ${seam(k).toFixed(1)}` : ''}`);
}
const say = (what: string, f: { clip: string; at: number; what: string }[], of: number) => { console.log(`${what}: ${f.length} of ${of}`); for (const x of f.slice(0, 8)) console.log(`  ${x.clip} at ${x.at.toFixed(2)} s: ${x.what}`); };
say('joints past their limits', clips.flatMap(x => strained(x.k)).sort((a, b) => b.by - a.by), B.frames); say('joints that snap', clips.flatMap(x => snaps(x.k)).sort((a, b) => b.by - a.by), B.frames);
const S = clips.map(x => ({ id: x.k.id, v: slide(x.k) })).sort((a, b) => b.v - a.v); console.log(`feet that bear weight slide ${(S.reduce((s, x) => s + x.v, 0) / S.length).toFixed(2)} m/s; most in ${S.slice(0, 5).map(x => `${x.id} ${x.v.toFixed(2)}`).join(', ')}`);
