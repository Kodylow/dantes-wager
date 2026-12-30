import { relative } from 'node:path';
import { BaseSequencer, type TestSpecification } from 'vitest/node';
/** Seconds that the long test files take on GitHub's machines (30 December 2026). Files not named take a few seconds. Used only to share the files out evenly and to start the longest first: a wrong figure costs time, never a test. */
export const LONG: Record<string, number> = {
  'tests/levels/violence.test.ts': 460, 'tests/core.test.ts': 258, 'tests/levels/gluttony.test.ts': 248, 'tests/levels/malebolge.test.ts': 185, 'tests/levels/lust.test.ts': 170, 'tests/levels/styx-good.test.ts': 157, 'tests/levels/styx-poor.test.ts': 114, 'tests/levels/gate.test.ts': 105, 'tests/camera.test.ts': 99, 'tests/levels/avarice.test.ts': 79, 'src/render/cine/cine.test.ts': 71, 'tests/levels/heresy.test.ts': 68, 'tests/rivals.test.ts': 62, 'tests/horde.test.ts': 61, 'tests/levels/limbo.test.ts': 52, 'tests/levels/cocytus.test.ts': 44, 'tests/levels/styx.test.ts': 38, 'tests/lab/lab.test.ts': 34, 'src/sim/guardians/nimrod.test.ts': 31, 'src/audio/cues.test.ts': 29, 'tests/dis-gate.test.ts': 23, 'src/sim/guardians/asterion.test.ts': 20, 'tests/arms.test.ts': 20, 'src/sim/guardians/cerberus.test.ts': 19, 'tests/give-up.test.ts': 18, 'src/sim/guardians/geryon.test.ts': 17, 'tests/slaughter.test.ts': 16, 'tests/keep.test.ts': 15, 'tests/mechanics.test.ts': 15, 'src/render/forms/forms.test.ts': 14, 'src/sim/guardians/malebranche.test.ts': 13, 'tests/bank.test.ts': 12, 'src/sim/guardians/emperor.test.ts': 11, 'src/audio/score/score.test.ts': 10, 'tests/levels/gluttony-feast.test.ts': 10, 'src/render/face/face.test.ts': 10,
};
export const secs = (f: string) => LONG[f] ?? 2;
/** Longest first; the same order on every machine. */
export const longest = (fs: string[]) => [...fs].sort((a, b) => secs(b) - secs(a) || (a < b ? -1 : 1));
/** Each file to the share that has least to do so far. Every file lands in exactly one. */
export function shares(fs: string[], n: number): string[][] {
  const out = Array.from({ length: n }, () => ({ t: 0, fs: [] as string[] }));
  for (const f of longest(fs)) { const s = out.reduce((a, b) => (b.t < a.t ? b : a)); s.fs.push(f); s.t += secs(f); }
  return out.map(s => s.fs);
}
/** What `vitest run --shard=1/3` goes by, in place of cutting the list of names in three. */
export class Shares extends BaseSequencer {
  private name = (s: TestSpecification) => relative(this.ctx.config.root, s.moduleId).replaceAll('\\', '/');
  override async shard(files: TestSpecification[]) { const { index, count } = this.ctx.config.shard!, mine = new Set(shares(files.map(this.name), count)[index - 1]); return files.filter(f => mine.has(this.name(f))); }
  override async sort(files: TestSpecification[]) { const at = new Map(longest(files.map(this.name)).map((f, i) => [f, i])); return [...files].sort((a, b) => at.get(this.name(a))! - at.get(this.name(b))!); }
}
