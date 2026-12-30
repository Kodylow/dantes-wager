import { uniform } from 'three/tsl';
export type Part = 'wear' | 'contact' | 'blur' | 'depth' | 'past' | 'press' | 'cloth';
/** `?without=wear,contact,blur,depth,past` leaves parts of the picture out, to see and to time what each is worth (tools/worth.mjs, tools/gpu/past.mjs, tools/gpu/press.mjs). `cloth`: Dante in his whole old body, whose clothes are not cloth, for tools/cloth/cost.mjs; only the address can ask for that. */
const left = new Set<string>((() => { try { return (new URLSearchParams(location.search).get('without') ?? '').split(','); } catch { return []; } })()), gone = left.has('wear');
/** How much of the wear shows, 0 or 1. */
export const wearing = uniform(1);
export const without = (part: Part): boolean => left.has(part);
/** Surfaces built without wear, so that its cost can be timed too. Only the address can ask for that. */
export const bare = (): boolean => gone;
/** Leaves these out from now on, and nothing else. `Post.redo` must follow. */
export const leave = (parts: readonly Part[]) => { left.clear(); for (const p of parts) left.add(p); wearing.value = left.has('wear') ? 0 : 1; };
