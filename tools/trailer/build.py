"""python3 tools/trailer/build.py <folder of films> <out.mp4> [--sound mix.wav] [--draft] : cuts the trailer from cut.json.
Every shot is made by itself, four at a time, and kept in <out>.parts by its content, so a changed list only remakes what changed."""
import json, os, subprocess as sp, sys, hashlib, concurrent.futures as cf
here = os.path.dirname(os.path.abspath(__file__)); C = json.load(open(f'{here}/cut.json')); a = sys.argv; films, out = a[1], a[2]
draft = '--draft' in a; snd = a[a.index('--sound') + 1] if '--sound' in a else None
W, H = C['size']; pw, ph = C['picture']; fps = C['fps']
if draft: W, H, pw, ph = W // 2, H // 2, pw // 2, ph // 2
parts = out + '.parts'; os.makedirs(parts, exist_ok=True); at = 0; jobs = []
for s in C['shots']:
    f0 = round(at * C['beat'] * fps); at += s['beats']; n = round(at * C['beat'] * fps) - f0
    key = hashlib.sha1(json.dumps([s, n, W, ph, 3]).encode()).hexdigest()[:12]; jobs.append((s, n, f0, f'{parts}/{s["id"]}-{key}.mp4'))
def make(j):
    s, n, f0, p = j
    if os.path.exists(p): return
    sec = n / fps; enc = ['-frames:v', str(n), '-an', '-c:v', 'libx264', '-preset', 'veryfast' if draft else 'medium', '-crf', '20' if draft else '15', '-pix_fmt', 'yuv420p', '-r', str(fps), '-threads', '2', p]
    if 'film' not in s:
        art = s.get('still')
        src = ['-loop', '1', '-t', str(sec), '-i', f'{films}/{art}'] if art else ['-f', 'lavfi', '-t', str(sec), '-i', f'color=black:s={W}x{H}:r={fps}']
        vf = f'scale={W}:{H},fade=in:st=0.3:d=1.2,fps={fps}' if art else 'null'
    else:
        k = s.get('speed', 1); src = ['-ss', str(s['from']), '-t', str(sec * k + 0.3), '-i', f'{films}/{s["film"]}.mp4']
        vf = f'setpts=(PTS-STARTPTS)/{k},fps={fps},scale={pw}:{ph}:force_original_aspect_ratio=increase:flags=lanczos,crop={pw}:{ph}:(iw-ow)*{s.get("x", .5)}:(ih-oh)*{s.get("y", .5)},setsar=1,tpad=stop_mode=clone:stop_duration=1'
        if not draft: vf += ',unsharp=5:5:0.35'
        if 'light' in s: vf += f',eq=gamma={s["light"]}:contrast=1.08'
        if 'fade' in s: vf += f',fade=in:st=0:d={s["fade"]}'
        if 'out' in s: vf += f',fade=out:st={sec - s["out"]}:d={s["out"]}'
        vf += f',pad={W}:{H}:0:(oh-ih)/2:black'
    sp.run(['ffmpeg', '-v', 'error', '-y', *src, '-vf', vf, *enc], check=True)
with cf.ThreadPoolExecutor(4) as x: list(x.map(make, jobs))
open(f'{parts}/list', 'w').write(''.join(f"file '{os.path.abspath(p)}'\n" for *_, p in jobs))
sp.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', f'{parts}/list', *(['-i', snd] if snd else []), '-c:v', 'copy', *(['-c:a', 'aac', '-b:a', '256k', '-shortest'] if snd else []), '-movflags', '+faststart', out], check=True)
for s, n, f0, p in jobs: print(f'{f0 / fps:6.2f} {n / fps:5.2f} {s["id"]}')
print('all', at * C['beat'], 's')
