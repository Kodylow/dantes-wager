/** node tools/home/reel.mjs [folder of takes] [--sheet]: cuts the reel that plays behind the title from the takes named in reel.json, into public/assets/home/reel.mp4, and writes src/ui/home/cuts.json, which tells the page where each cut is and which circle it shows.
 *  The takes are films of the game and are too big for the repository: they lie in the project's own files. Make them again when the picture of the game has moved on. Needs ffmpeg. */
import { execFileSync } from 'node:child_process'; import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
const root = process.argv[2]?.startsWith('--') ? undefined : process.argv[2], from = root ?? '/mnt/project-files', FPS = 30, { cuts } = JSON.parse(readFileSync('tools/home/reel.json', 'utf8')), dir = mkdtempSync(join(tmpdir(), 'reel-')), out = 'public/assets/home/reel.mp4', run = a => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...a], { stdio: 'inherit' });
let t = 0; const list = [], page = []; cuts.forEach((c, i) => {
  if (c.live) { page.push({ at: +t.toFixed(3), live: c.live }); return; } const n = Math.round(c.secs * FPS), f = join(dir, `${i}.mp4`);
  // Every cut fills 16:9. The wide films of scenes lose their sides, so `x` says which part to keep.
  run(['-ss', String(c.at), '-i', join(from, c.take), '-an', '-vf', `scale=1600:900:force_original_aspect_ratio=increase:flags=lanczos,crop=1600:900:(iw-ow)*${c.x ?? 0.5}:(ih-oh)/2,${c.flip ? 'hflip,' : ''}fps=${FPS},setsar=1`, '-frames:v', String(n), '-c:v', 'libx264', '-crf', '12', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', f]); list.push(`file '${f}'`); page.push({ at: +t.toFixed(3), level: c.level }); t += n / FPS; });
writeFileSync(join(dir, 'list'), list.join('\n'));
// A key picture every half second, so that the page can start again at any cut without a wait.
run(['-f', 'concat', '-safe', '0', '-i', join(dir, 'list'), '-an', '-c:v', 'libx264', '-profile:v', 'high', '-crf', '28', '-maxrate', '3500k', '-bufsize', '6M', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-g', '15', '-movflags', '+faststart', out]);
run(['-i', out, '-frames:v', '1', '-vf', 'scale=1280:-1', '-q:v', '5', 'public/assets/home/reel.jpg']);
writeFileSync('src/ui/home/cuts.json', JSON.stringify({ secs: +t.toFixed(3), cuts: page }, null, 1) + '\n'); rmSync(dir, { recursive: true }); console.log(`${t.toFixed(1)} s, ${(statSync(out).size / 1e6).toFixed(1)} MB`);
if (process.argv.includes('--sheet')) { run(['-i', out, '-vf', 'fps=3,scale=320:-1,tile=10x12', '-frames:v', '1', 'shots/reel.jpg']); }
