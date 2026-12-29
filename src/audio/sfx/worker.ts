import { render } from './bank.ts';
onmessage = (e: MessageEvent<string>) => { const ch = render(e.data); (postMessage as (m: unknown, t: Transferable[]) => void)({ key: e.data, ch }, ch.map(x => x.buffer)); };
