/** node tools/unpack-notes.mjs <inferno-notes-....json> <folder outside this repository>
 *  Takes apart a file of notes made while playing (src/notes/file.ts): <id>.json for each, with <id>-now.jpg and <id>-before.jpg beside it, and a line for each on the screen. They are private: this repository is public. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'; import { join, relative, resolve } from 'node:path';
const [file, out] = process.argv.slice(2); if (!file || !out) { console.error('node tools/unpack-notes.mjs <file> <folder>'); process.exit(1); }
if (!relative(resolve(import.meta.dirname, '..'), resolve(out)).startsWith('..')) { console.error('Not in here: this repository is public. Give a folder outside it.'); process.exit(1); }
const d = JSON.parse(readFileSync(file, 'utf8')); if (d.inferno !== 'notes' || !Array.isArray(d.notes)) { console.error('This is not a file of notes.'); process.exit(1); } mkdirSync(out, { recursive: true });
for (const n of d.notes) {
  if (!/^[\w-]+$/.test(n.id)) { console.error('a note with a strange id was left out'); continue; }
  for (const k of ['now', 'before']) { const s = n.pictures?.[k]; if (typeof s === 'string' && s.startsWith('data:')) { const f = `${n.id}-${k}.jpg`; writeFileSync(join(out, f), Buffer.from(s.slice(s.indexOf(',') + 1), 'base64')); n.pictures[k] = f; } }
  writeFileSync(join(out, `${n.id}.json`), JSON.stringify(n, null, 1)); console.log(`${n.id}  ${n.tag}  ${n.moment?.level ?? ''} --at ${n.moment?.route?.point ?? '?'}  ${n.words}`);
}
