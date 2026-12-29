/** node tools/film.sound.mjs shots/film.json [film.mp4] [--port 5466]
 *  Gives a film made by tools/film.mjs the sound of the game, from the ticks written beside it. Writes film.wav, and film.sound.mp4 when the film is there. */
import { createServer } from 'vite'; import { createRequire } from 'node:module'; import { existsSync, readFileSync, writeFileSync } from 'node:fs'; import { spawnSync } from 'node:child_process';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire('/opt/node22/lib/node_modules/')('playwright'); }
const a = process.argv.slice(2), P = a.indexOf('--port'), port = P < 0 ? 5466 : +a.splice(P, 2)[1], [json, film = json.replace(/\.json$/, '.mp4')] = a, out = json.replace(/\.json$/, '.wav');
const srv = await createServer({ server: { port, hmr: false, watch: null }, logLevel: 'error', plugins: [{ name: 'blank', configureServer(s) { s.middlewares.use('/blank', (_, r) => { r.setHeader('content-type', 'text/html'); r.end('<!doctype html><title>sound</title>'); }); } }] }); await srv.listen();
const b = await pw.chromium.launch(), p = await b.newPage(), bad = []; p.on('pageerror', e => bad.push(String(e))); p.on('console', m => { if (m.type() === 'error') bad.push(m.text()); }); await p.goto(srv.resolvedUrls.local[0] + 'blank');
const r = await p.evaluate(async R => (await import('/tools/film.sound.dev.ts')).sound(R), JSON.parse(readFileSync(json, 'utf8'))); await b.close(); await srv.close();
const d = Buffer.from(r.wav, 'base64'), h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + d.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(48000, 24); h.writeUInt32LE(192000, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(d.length, 40); writeFileSync(out, Buffer.concat([h, d]));
console.log(`${out}: ${r.m.lufs.toFixed(1)} LUFS, peak ${r.m.peak.toFixed(1)}; guardians beaten: ${r.end}`);
if (existsSync(film)) spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', film, '-i', out, '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', film.replace(/\.mp4$/, '.sound.mp4')], { stdio: 'inherit' });
if (bad.length) { console.error([...new Set(bad)].slice(0, 8).join('\n')); process.exit(1); }
