/** The other end of `Afar`: the world the dead fall in, on a thread of its own. */
import type { FromFar, ToFar } from './afar.ts';
import { Wreck } from './wreck.ts';

/** `say` takes a letter back. Returned is what reads one. */
export function attend(say: (m: FromFar, give: Transferable[]) => void): (m: ToFar) => Promise<void> {
  let w: Wreck | null = null;
  return async m => {
    try {
      if ('open' in m) { const { solids, frame, most, water } = m.open; await Wreck.load(); await Wreck.warm(frame); w = new Wreck(solids, frame, { most, water }); say('ready', []); return; }
      if (!w) return; for (const [name, ...args] of m.orders) (w[name] as (...a: unknown[]) => unknown)(...args); w.hero(m.p, m.v); w.update(m.dt); const sheet = w.report(m.sheet); say({ sheet }, [sheet.buffer]);
    } catch (e) { say({ failed: String(e) }, []); }
  };
}
if (typeof document === 'undefined' && typeof postMessage === 'function' && typeof (globalThis as { WorkerGlobalScope?: unknown }).WorkerGlobalScope === 'function') { const read = attend((m, give) => (postMessage as (m: unknown, t: Transferable[]) => void)(m, give)); onmessage = (e: MessageEvent<ToFar>) => { void read(e.data); }; }
