import { expect, it } from 'vitest';
// @ts-expect-error a tool, without types
import { steps } from '../tools/publish-steps.mjs';
const MB = 1e6, page = (fs: [string, number, string?][]) => Object.fromEntries(fs.map(([f, size, sha = f]) => [f, { size, sha }]));
it('goes from one build to another within the limits, and ends with exactly the second', () => {
  const old = page([['index.html', 1, 'a'], ['assets/index-1.js', 5 * MB], ['assets/body.glb', 9 * MB, 'thick'], ...Array.from({ length: 460 }, (_, i): [string, number] => [`assets/p${i}.webp`, 0.5 * MB])]);
  const next = page([['index.html', 1, 'b'], ['assets/index-2.js', 5 * MB], ['assets/body.glb', 3 * MB, 'thin'], ['assets/p0.webp', 0.5 * MB], ...Array.from({ length: 300 }, (_, i): [string, number] => [`assets/q${i}.webp`, 0.6 * MB])]);
  for (const [a, b] of [[old, next], [next, old]] as const) {
    const live = Object.fromEntries(Object.entries(a).map(([f, v]) => [f, v.sha]));
    for (const c of steps(a, b)) { expect(c.files.length).toBeLessThanOrEqual(256); expect(c.bytes).toBeLessThan(64 * 2 ** 20); for (const f of c.files) live[f] = b[f]!.sha; for (const f of c.remove) { expect(b[f]).toBeUndefined(); delete live[f]; } expect(Object.keys(live).length).toBeLessThanOrEqual(512); }
    expect(live).toEqual(Object.fromEntries(Object.entries(b).map(([f, v]) => [f, v.sha]))); expect(steps(a, b).at(-1).files.at(-1)).toBe('index.html');
  }
});
