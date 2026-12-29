/** node src/audio/takes/build.mjs <folder>
 *  Cuts the recordings named in sources.json into one file of short takes, public/assets/sound/takes.flac, with their places in index.json, and lists where they came from in public/assets/CREDITS.json.
 *  A take is `pack:part of the file name`, and `@start+length` in seconds where one file holds many. A `voice` is kept from its first breath; a blow is cut to the instant it lands.
 *  <folder> holds each pack unpacked in a folder of its name (`towel/`, `iron/` ...), got from the `file` address in sources.json. The result is in the repository, so this only runs again when the list changes. Needs ffmpeg. */
import { spawnSync } from 'node:child_process'; import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { Biquad, db, loudness } from '../sfx/dsp.ts';
const SR = 48000, dir = process.argv[2]; if (!dir) throw new Error('which folder holds the packs?');
const { packs, takes } = JSON.parse(readFileSync(new URL('./sources.json', import.meta.url), 'utf8'));
const run = (args, input) => { const r = spawnSync('ffmpeg', ['-v', 'error', ...args], { input, maxBuffer: 1 << 28 }); if (r.status) throw new Error(r.stderr.toString()); return r.stdout; };
const files = Object.fromEntries(Object.keys(packs).map(p => [p, readdirSync(`${dir}/${p}`, { recursive: true }).map(String).filter(f => /\.(wav|ogg|flac|mp3)$/i.test(f) && !/(^|\/)\._/.test(f)).sort()]));
const index = {}, all = [], gap = new Float32Array(SR * 0.03); let at = 0;
for (const [name, t] of Object.entries(takes)) index[name] = t.from.map(ref => {
  const [, pack, want, from, len] = ref.match(/^(\w+):([^@]+?)(?:@([\d.]+)\+([\d.]+))?$/), hit = files[pack].filter(f => f.split('/').at(-1).includes(want)); if (hit.length !== 1) throw new Error(`${ref} fits ${hit.length} files: ${hit.slice(0, 4)}`);
  const raw = run([...(from ? ['-ss', from, '-t', len] : []), '-i', `${dir}/${pack}/${hit[0]}`, '-f', 'f32le', '-ac', '1', '-ar', `${SR}`, '-']), x = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)), hp = new Biquad('hp', SR, 32, 0.7); for (let i = 0; i < x.length; i++) x[i] = hp.run(x[i]);
  // Start on the blow itself: from the loudest instant, back to where it first rose out of nothing, but never more than 4 ms. A blow must sound on the frame it lands.
  const h = 48, e = []; for (let i = 0; i + h <= x.length; i += h) { let a = 0; for (let j = i; j < i + h; j++) a = Math.max(a, Math.abs(x[j])); e.push(a); }
  const top = Math.max(...e); const whole = t.whole || t.voice; let k = whole ? 0 : e.findIndex(v => v > top * 0.45); if (!whole) for (let n = 0; n < 4 && k > 0 && e[k - 1] > top * 0.04; n++) k--; else while (e[k] < top * 0.02) k++;
  const s = k * h, n = Math.min(x.length - s, Math.round(t.hold * SR)), y = x.slice(s, s + n), fade = Math.round(n * (t.voice ? 0.12 : 0.35)); for (let i = 0; i < 24; i++) y[i] *= i / 24; for (let i = 0; i < fade; i++) y[n - 1 - i] *= (i / fade) ** 1.5;
  // Every take is as loud as every other; how loud each is played is decided in blows.ts. Peaks are rounded off rather than turned down, so that a sharp take is not a quiet one.
  const g = db(-16 - loudness(y, SR)); for (let i = 0; i < n; i++) { const v = y[i] * g, a = Math.abs(v); y[i] = a < 0.6 ? v : Math.sign(v) * (0.6 + 0.35 * Math.tanh((a - 0.6) / 0.35)); }
  const place = [+(at / SR).toFixed(5), +(n / SR).toFixed(5)]; all.push(y, gap); at += n + gap.length; return place;
});
const out = new Float32Array(at); let o = 0; for (const a of all) { out.set(a, o); o += a.length; }
const root = new URL('../../../public/assets/', import.meta.url).pathname; mkdirSync(root + 'sound', { recursive: true }); run(['-y', '-f', 'f32le', '-ar', `${SR}`, '-ac', '1', '-i', '-', '-c:a', 'flac', '-sample_fmt', 's16', '-compression_level', '12', root + 'sound/takes.flac'], Buffer.from(out.buffer));
writeFileSync(new URL('./index.json', import.meta.url), '{\n' + Object.entries(index).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n') + '\n}\n');
const used = new Set(Object.values(takes).flatMap(t => t.from.map(r => r.split(':')[0]))), f = root + 'CREDITS.json', old = existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : [];
const mine = Object.entries(packs).filter(([k]) => used.has(k)).map(([, p]) => ({ file: 'sound/takes.flac', title: p.title, author: p.author, source: p.page, licence: 'CC0-1.0', changed: 'Short takes cut out, levelled and joined into one file.' }));
if (Array.isArray(old)) writeFileSync(f, JSON.stringify([...old.filter(c => c.file !== 'sound/takes.flac'), ...mine], null, 2) + '\n'); else console.warn('CREDITS.json has another shape now; add these by hand', mine);
console.log(`${Object.values(index).flat().length} takes, ${(at / SR).toFixed(1)} s`);
