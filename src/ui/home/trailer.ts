import { h } from '../dom.ts';
import type { Nav } from '../nav.ts';

const FILE = 'assets/home/trailer.mp4';
let there: Promise<boolean> | null = null;
/** Whether there is a trailer to play. Asked once. */
export const trailerThere = () => there ??= fetch(FILE, { method: 'HEAD' }).then(r => r.ok && /video/.test(r.headers.get('content-type') ?? ''), () => false);

/** Plays the trailer over everything. Any key, button or click ends it. `over` is called once, however it ends. */
export function trailer(on: HTMLElement, nav: Nav, over: () => void): () => void {
  let done = false, leave: () => void = () => {};
  const end = () => { if (done) return; done = true; film.pause(); film.removeAttribute('src'); film.load(); leave(); removeEventListener('keydown', any, true); root.remove(); over(); }, t0 = performance.now(), any = (e: Event) => { if (performance.now() - t0 < 400 || (e as KeyboardEvent).repeat) return; e.preventDefault(); e.stopPropagation(); end(); };
  const film = h('video', { src: FILE, poster: 'assets/home/trailer.webp', playsinline: true, ended: end, error: end }, h('track', { kind: 'captions', src: 'assets/home/trailer.vtt', srclang: 'en', default: true }));
  const root = h('div', { class: 'trailer', role: 'region', 'aria-label': 'Trailer' }, film, h('button', { type: 'button', class: 'pass', click: end }, 'Any key goes back')); on.append(root); leave = nav.enter(root, { back: end, guard: 400 });
  root.addEventListener('padpress', any); root.addEventListener('pointerdown', any); addEventListener('keydown', any, true);
  // With sound if the browser lets it, which it does once a key has been pressed here. Else without.
  void film.play().catch(() => { film.muted = true; return film.play(); }).catch(end); return end;
}
