import { EXECUTIONS } from '../../src/sim/combat/executions/index.ts';
import { EXECUTION_ACTS } from '../../src/render/body/executions/index.ts';
import { mapped, takeAt } from '../../src/render/body/takes.ts';
import type { Marks } from '../../src/render/assets/index.ts';
/** Every tenth of a second of each long finisher whose hero has one whole recording, from its marks. */
export function pathsOf(marks: Record<string, Marks>): Record<string, [number, number][]> {
  const out: Record<string, [number, number][]> = {}, cm = (n: number) => Math.round(n * 100) / 100 + 0;
  for (const [id, X] of Object.entries(EXECUTIONS)) {
    const act = EXECUTION_ACTS[`finish/${id}/hero`]; if (!act || act.go || act.takes.some(t => !t.whole || !t.clip || !marks[t.clip])) continue;
    out[id] = Array.from({ length: Math.ceil(X.dur * 10 - 1e-6) + 1 }, (_, i) => { const t = Math.min(X.dur, i / 10), k = act.takes[takeAt(act, t)], m = marks[k.clip!], u = Math.min(m.root.length - 1, (mapped(k, t, m) ?? 0) * 30), a = Math.floor(u), b = Math.min(m.root.length - 1, a + 1), f = u - a; return [cm(m.root[a][0] + (m.root[b][0] - m.root[a][0]) * f), cm(m.root[a][1] + (m.root[b][1] - m.root[a][1]) * f)]; });
  }
  return out;
}
