/** Group the existing recordings by canto. Operate only on the build output.
 *  src/audio/sfx/speech.ts reads this table and slices the original MP3s out. */
import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export function packVoices(out) {
  const dir = join(out, 'assets/sound/voices'), cantos = new Map();
  for (const f of readdirSync(dir).filter(f => f.endsWith('.mp3')).sort()) {
    const canto = f.split('.')[0];
    if (!cantos.has(canto)) cantos.set(canto, []);
    cantos.get(canto).push(f);
  }
  for (const [canto, files] of cantos) {
    const at = {}, parts = [];
    let offset = 0;
    for (const file of files) {
      const b = readFileSync(join(dir, file));
      at[file.slice(0, -4)] = [offset, b.length];
      offset += b.length;
      parts.push(b);
    }
    const head = Buffer.from(JSON.stringify(at)), size = Buffer.alloc(4);
    size.writeUInt32LE(head.length);
    writeFileSync(join(dir, canto + '.bin'), Buffer.concat([size, head, ...parts]));
    for (const file of files) rmSync(join(dir, file));
  }
}

// The studio's local preview also asks for packs, but has no storage service.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  packVoices(fileURLToPath(new URL('../dist', import.meta.url)));
