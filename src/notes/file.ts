/** Notes in one file, for a page that has no store of its own to send them to. The player hands it over; `tools/unpack-notes.mjs` takes it apart. */
import type { Held } from './attic.ts';

const data = async (b?: Blob | null) => { if (!b) return null; const u = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return `data:${b.type};base64,${btoa(s)}`; };
/** As many as fit in `most` characters, oldest first, and at least one: a file too large could not be handed over. */
export async function bundle(held: readonly Held[], at = new Date(), most = 20e6): Promise<{ name: string; blob: Blob; ids: string[] }> {
  const parts: string[] = [], ids: string[] = []; let size = 0;
  for (const { note, pictures } of held) {
    const [now, before] = await Promise.all([data(pictures?.now), data(pictures?.before)]), s = JSON.stringify({ ...note, pictures: { ...now && { now }, ...before && { before }, ...!now && !before && { missing: note.pictures.missing ?? 'the browser did not keep them' } } });
    if (ids.length && size + s.length > most) break; parts.push(s); ids.push(note.id); size += s.length;
  }
  return { name: `inferno-notes-${at.toISOString().slice(0, 16).replace(/[-:]/g, '').replace('T', '-')}.json`, blob: new Blob([`{"inferno":"notes","made":"${at.toISOString()}","notes":[\n`, parts.join(',\n'), '\n]}\n'], { type: 'application/json' }), ids };
}
