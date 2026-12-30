import { SCENES } from '../story/index.ts';
import { CANTOS, credit, EPISODES, type Ref } from './cantos.ts';
import { owed } from './guide.ts';
/** Something to set beside the lines it belongs to. */
export interface Note { ref: Ref; note: string; /** Ours; or a reading that is owed to Ascend, told in our words. */ source: 'ours' | 'ascend'; /** Only words the show has printed itself: these alone are set in quotation marks. */ quote?: string; credit?: string; url?: string; /** The scene that taught it: shown once he has seen it. */ scene?: string }
/** The margin of the book, by canto, in the order of the lines. */
export const NOTES: Record<number, Note[]> = Object.fromEntries(CANTOS.map(c => {
  const a = c.ascend, l: Note[] = [{ ref: c.ask.proof, note: a.say, source: 'ascend', quote: a.quote, credit: credit(a), url: EPISODES[a.ep].url }], had = new Set<string>();
  for (const s of Object.values(SCENES)) {
    const ref = s.shots.map(x => x.line?.ref).find(r => r?.[0] === c.n); if (!ref || had.has(s.teach.point)) continue; had.add(s.teach.point); // one scene can stand in several places, or be told four ways
    const from = owed(s.teach.source), url = s.teach.source.match(/(?:https:\/\/www\.)?theascent\.io(?:\/p\/[\w-]+)?/)?.[0]; l.push({ ref, note: s.teach.point, source: from ? 'ascend' : 'ours', ...(from ? { credit: 'After Ascend', url: url?.replace(/^(?!https)/, 'https://www.') ?? 'https://www.theascent.io' } : {}), scene: s.id });
  }
  return [c.n, l.sort((x, y) => x.ref[1] - y.ref[1])];
}));
