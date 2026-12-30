"""python3 tools/trailer/mix.py <folder of films> <music.wav> <effects.wav> <folder of voices> <out.wav> : music, effects, each film's own sound, and Dante over them.
Also writes the captions beside it, as <out>.vtt. Needs numpy and ffmpeg."""
import json, os, shutil, subprocess as sp, sys, numpy as np
here = os.path.dirname(os.path.abspath(__file__)); C = json.load(open(f'{here}/cut.json')); films, music, fx, voices, out = sys.argv[1:6]; SR = 48000
if shutil.which('ffmpeg') is None: raise SystemExit('ffmpeg is needed')
def read(f, a=0, n=None, pitch=1): return np.frombuffer(sp.run(['ffmpeg', '-v', 'error', '-ss', str(a), *(['-t', str(n)] if n else []), '-i', f, *(['-af', f'aresample={SR},asetrate={round(SR * pitch)},aresample={SR}'] if pitch != 1 else []), '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, '<f4').reshape(-1, 2).copy()
db = lambda x: 10 ** (x / 20); beat = C['beat']; total = round(sum(s['beats'] for s in C['shots']) * beat * SR); L = C.get('levels', {})
def lay(to, x, at): i = round(at * SR); n = min(len(x), total - i); to[i:i + n] += x[:n]
bed = np.zeros((total, 2)); lay(bed, read(music) * db(L.get('music', 0)), 0); low = np.zeros((total, 2)); lay(low, read(fx) * db(L.get('effects', -4)), 0); at = 0
for s in C['shots']:
    sec = s['beats'] * beat
    if 'sound' in s:
        x = read(f'{films}/{s["film"]}.wav', s['from'], sec + 0.25) * db(s['sound']); f = round(.015 * SR); x[:f] *= np.linspace(0, 1, f)[:, None]; g = round(.25 * SR); x[-g:] *= np.linspace(1, 0, g)[:, None]; lay(low, x, at)
    at += sec
# A silent shot is silent: whatever still rings from before is cut in 30 ms.
at = 0
for s in C['shots']:
    if s.get('silent'): i, j, r = round(at * SR), round((at + s['beats'] * beat) * SR), round(.03 * SR); g = np.zeros(j - i); g[:r] = np.linspace(1, 0, r); bed[i:j] *= g[:, None]; low[i:j] *= g[:, None]
    at += s['beats'] * beat
# The fights stand above the quiet parts: from the first shot named to the second, and from the third to the fourth.
start = {}; at = 0
for s in C['shots']: start[s['id']] = at; at += s['beats'] * beat
up = np.zeros(total); F = C['fight']
for a, b in zip(F[::2], F[1::2]): up[round(start[a] * SR):round(start[b] * SR)] = 1
k = round(.03 * SR); c = np.cumsum(np.pad(up, (k, k))); up = (c[2 * k:] - c[:-2 * k])[:total] / (2 * k); rise = 10 ** (up * L.get('fight', 0) / 20)[:, None]; bed *= rise; low *= rise
talk = np.zeros((total, 2)); hold = np.zeros(total); caps = []
for v in C['voice']:
    f = f'{voices}/{v["who"]}-{v["ref"]}{v.get("take", "")}-dressed.wav'; dry = f.replace('-dressed', '-dry')
    if not os.path.exists(f): print('no voice yet:', v['ref']); caps.append((v['at'], v['at'] + 3.2, v['en'])); continue
    p = v.get('pitch', 1); x = read(f, pitch=p); d = read(dry, pitch=p); e = np.abs(d).max(1); on = np.nonzero(e > .02 * e.max())[0]; a, b = v['at'] + on[0] / SR, v['at'] + on[-1] / SR; x *= db(-15 - 20 * np.log10(np.sqrt((x[on[0]:on[-1]] ** 2).mean())) + v.get('db', 0))
    if 'stop' in v: k = round((v['stop'] - v['at']) * SR); r = round(.4 * SR); x = x[:k + r]; x[k:] *= np.linspace(1, 0, len(x) - k)[:, None] ** 2
    lay(talk, x, v['at']); hold[round(a * SR) - SR // 5:round(b * SR) + SR // 8] = 1; caps.append((a - .1, max(b + .5, a + 1.6), v['en'])); print(f'{v["ref"]:7} {a:6.2f} to {b:6.2f}')
k = round(.12 * SR); c = np.cumsum(np.pad(hold, (k, k))); hold = (c[2 * k:] - c[:-2 * k])[:total] / (2 * k); duck = lambda d: 10 ** (hold * d / 20)
y = bed * duck(L.get('duck', -7))[:, None] + low * duck(L.get('duck_effects', -10))[:, None] + talk * db(L.get('voice', 0)); y[-SR:] *= np.linspace(1, 0, SR)[:, None]
v = np.abs(y).max(1) * db(L.get('master', 4)); print(f'over the limit {100 * (v > .84).mean():.2f}% of the time, by {20 * np.log10(v.max() / .84):.1f} dB at most')
raw = out + '.f32'; y.astype('<f4').tofile(raw)
sp.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', raw, '-af', f'highpass=f=28,volume={L.get("master", 4)}dB,alimiter=limit=0.84:attack=4:release=90:level=false', out], check=True); os.remove(raw)
caps.sort(); caps = [(a, min(b, caps[k + 1][0] - .04) if k + 1 < len(caps) else b, w) for k, (a, b, w) in enumerate(caps)]
t = lambda s: f'{int(s // 60):02d}:{s % 60:06.3f}'; open(out.rsplit('.', 1)[0] + '.vtt', 'w').write('WEBVTT\n' + ''.join(f'\n{t(a)} --> {t(b)}\n{w}\n' for a, b, w in caps))
r = sp.run(['ffmpeg', '-hide_banner', '-i', out, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr; print(' '.join(l.strip() for l in r[r.rindex('Summary'):].split('\n') if any(q in l for q in ('I:', 'LRA:', 'Peak:'))))
m = np.sqrt((y ** 2).mean(1)); at = 0
for s in C['shots']:
    i, j = round(at * SR), round((at + s['beats'] * beat) * SR); q = lambda x: 20 * np.log10(np.sqrt((x[i:j] ** 2).mean()) + 1e-6); print(f'{at:6.2f} {s["id"]:11} music {q(bed):6.1f} effects {q(low):6.1f} voice {q(talk):6.1f}'); at += s['beats'] * beat
