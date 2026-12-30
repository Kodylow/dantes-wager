/** node tools/pack-preview.mjs <built folder>: makes a preview fit into 512 files. The lines of each canto become one file (read by src/audio/sfx/speech.ts), and the credits beside the assets go, because the page already holds them all. */
import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'; import { join } from 'node:path';
const out = process.argv[2], dir = join(out, 'assets/sound/voices'), cantos = {};
for (const f of readdirSync(join(out, 'assets'), { recursive: true })) if (/credit\.json$/.test(f)) rmSync(join(out, 'assets', f));
for (const f of readdirSync(dir).filter(f => f.endsWith('.mp3')).sort()) (cantos[f.split('.')[0]] ??= []).push(f);
for (const [canto, files] of Object.entries(cantos)) {
  const at = {}, parts = []; let n = 0; for (const f of files) { const b = readFileSync(join(dir, f)); at[f.slice(0, -4)] = [n, b.length]; n += b.length; parts.push(b); rmSync(join(dir, f)); }
  const head = Buffer.from(JSON.stringify(at)), size = Buffer.alloc(4); size.writeUInt32LE(head.length); writeFileSync(join(dir, `${canto}.bin`), Buffer.concat([size, head, ...parts]));
}
const count = readdirSync(out, { recursive: true, withFileTypes: true }).filter(e => e.isFile()).length; console.log(`${count} files, of 512 allowed`); if (count > 512) process.exit(1);
