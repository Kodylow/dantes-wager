/** node tools/whole.join.mjs shots/whole/wood [--from <frame>] [--to <frame>] [--crf 20] [--out film.mp4]
 *  Joins what tools/whole.mjs made: every <out>*.<first frame>.mp4 beside it, the captions laid over them, and the sound under them. Refuses parts that do not meet, or that show another game than the dry run. */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'; import { basename, dirname, join, resolve } from 'node:path'; import { spawnSync } from 'node:child_process';
const a = process.argv.slice(2), base = a[0], opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; }, dir = dirname(base), whole = JSON.parse(readFileSync(`${base}.json`, 'utf8')), { fps } = whole, from = +opt('from', 0), to = Math.min(+opt('to', 1e9), whole.frames), out = opt('out', `${base}.film.mp4`), tmp = `${base}.join`; mkdirSync(tmp, { recursive: true });
const parts = readdirSync(dir).filter(f => f.startsWith(basename(base)) && /\.\d{6}\.mp4$/.test(f)).map(f => { const j = JSON.parse(readFileSync(join(dir, f.replace(/mp4$/, 'json')), 'utf8')); return { f, from: j.from, to: j.frames, ticks: j.ticks }; }).sort((x, y) => x.from - y.from).filter(p => p.to > from && p.from < to);
let at = parts[0]?.from ?? 1e9; if (at > from) throw new Error(`nothing shows frame ${from}`); for (const p of parts) { if (p.from !== at) throw new Error(`a gap from frame ${at} to ${p.from}`); at = p.to; const bad = p.ticks.findIndex((t, i) => t !== whole.ticks[i]); if (bad >= 0) throw new Error(`${p.f} shows another game from frame ${bad}`); } if (at < to) throw new Error(`the parts end at ${at}`);
writeFileSync(`${tmp}/parts.txt`, parts.map(p => `file '${resolve(dir, p.f)}'\n`).join(''));
// Captions come and go over a few frames, as the page itself fades them. Mixed with the colour weighed by how solid it is, or the edges go dark.
const W = JSON.parse(readFileSync(`${base}.words/list.json`, 'utf8')), F = 7, py = `
import sys,json,os
from multiprocessing import Pool
import numpy as np
from PIL import Image
base,tmp,F=sys.argv[1],sys.argv[2],int(sys.argv[3]); L=json.load(open(base+'.words/list.json'))['list']
def load(f):
    a=np.asarray(Image.open(base+'.words/'+f).convert('RGBA')).astype(np.float32)/255; a=a.copy(); a[...,:3]*=a[...,3:]; return a
def save(a,f):
    b=a.copy(); b[...,:3]/=np.maximum(b[...,3:],1e-6); Image.fromarray((b.clip(0,1)*255+.5).astype(np.uint8),'RGBA').save(tmp+'/'+f,compress_level=1)
def one(i):
    x=L[i]; end=L[i+1]['at'] if i+1<len(L) else 10**9; n=max(0,min(F,end-x['at']-1)) if i else 0; out=[(x['at']+k,f'{i:04d}-{k}.png') for k in range(n)]+[(x['at']+n,f'{i:04d}.png')]
    if not all(os.path.exists(tmp+'/'+f) for _,f in out):
        cur=load(x['file']); prev=load(L[i-1]['file']) if n else None
        for k in range(n): u=(k+1)/(F+1); save(prev*(1-u)+cur*u,f'{i:04d}-{k}.png')
        save(cur,f'{i:04d}.png')
    return out
with Pool() as p: out=[q for o in p.map(one,range(len(L)),1) for q in o]
json.dump(out,open(tmp+'/words.json','w'))
`; writeFileSync(`${tmp}/mix.py`, py); if (spawnSync('python3', [`${tmp}/mix.py`, base, tmp, String(F)], { stdio: 'inherit' }).status) process.exit(1);
const list = JSON.parse(readFileSync(`${tmp}/words.json`, 'utf8')); let first = list.findLastIndex(x => x[0] <= from); if (first < 0) first = 0; const use = list.slice(first).filter(x => x[0] < to);
writeFileSync(`${tmp}/words.txt`, 'ffconcat version 1.0\n' + use.map((x, i) => `file '${x[1]}'\nduration ${(((use[i + 1]?.[0] ?? to) - Math.max(from, x[0])) / fps).toFixed(6)}\n`).join('') + `file '${use.at(-1)[1]}'\n`);
const cut = from - parts[0].from, n = to - from, r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-stats', '-f', 'concat', '-safe', '0', '-i', `${tmp}/parts.txt`, '-f', 'concat', '-safe', '0', '-i', `${tmp}/words.txt`, '-ss', String(from / fps), '-i', `${base}.wav`,
  '-filter_complex', `[0:v]trim=start_frame=${cut}:end_frame=${cut + n},setpts=N/${fps}/TB[v];[1:v]fps=${fps},format=rgba,setpts=N/${fps}/TB[w];[v][w]overlay=eof_action=repeat:format=auto,format=yuv420p[o];[2:a]loudnorm=I=-16:TP=-1.5:LRA=14,aresample=48000[s]`,
  '-map', '[o]', '-map', '[s]', '-frames:v', String(n), '-t', String(n / fps), '-r', String(fps), '-c:v', 'libx264', '-preset', opt('preset', 'fast'), '-crf', opt('crf', '20'), '-maxrate', opt('rate', '9M'), '-bufsize', '18M', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', out], { stdio: 'inherit' }); if (r.status) process.exit(1); console.log(out, `${(n / fps / 60).toFixed(2)} min`);
