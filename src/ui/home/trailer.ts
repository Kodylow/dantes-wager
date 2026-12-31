declare const __TRAILER__: boolean;
import { h } from '../dom.ts';
import type { Nav } from '../nav.ts';

const FILE = 'assets/home/trailer.mp4';
/** Whether there is a trailer to play. Known when the page is built, so that nobody has to ask for a file that is not there. */
export const trailerThere = () => typeof __TRAILER__ !== 'undefined' && __TRAILER__;

/** Plays the trailer over everything. Any key, button or click ends it. `over` is called once, however it ends. */
export function trailer(on: HTMLElement, nav: Nav, over: () => void): () => void {
  let done = false, leave: () => void = () => {};
  const end = () => { if (done) return; done = true; film.pause(); film.removeAttribute('src'); film.load(); leave(); removeEventListener('keydown', any, true); root.remove(); over(); };
  const t0 = performance.now(), any = (e: Event) => {
    // Do not treat the press which opened the film as a dismissal. Escape
    // cannot start it and must work even while the first frame is arriving.
    if (e instanceof KeyboardEvent && e.repeat) return;
    if (performance.now() - t0 < 400 && !(e instanceof KeyboardEvent && e.code === 'Escape')) return;
    e.preventDefault(); e.stopPropagation(); end();
  };
  const film = h('video', { src: FILE, poster: 'assets/home/trailer.webp', playsinline: true, ended: end, error: end }, h('track', { kind: 'captions', src: 'assets/home/trailer.vtt', srclang: 'en', default: true }));
  const root = h('div', { class: 'trailer', role: 'region', 'aria-label': 'Trailer' }, film, h('button', { type: 'button', class: 'pass', click: end }, 'Any key goes back')); on.append(root); leave = nav.enter(root, { back: end, guard: 400 });
  root.addEventListener('padpress', any); root.addEventListener('pointerdown', any); addEventListener('keydown', any, true);
  // With sound if the browser lets it, which it does once a key has been pressed here. Else without.
  void film.play().catch(() => { film.muted = true; return film.play(); }).catch(end); return end;
}
