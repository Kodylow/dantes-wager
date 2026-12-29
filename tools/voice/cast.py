"""python tools/voice/cast.py TAKES HEARD.json [speaker ...]   needs ffmpeg (with rubberband), numpy, scipy, soundfile
Chooses a take of every line in cast.txt, gives the voice its body and its room, and writes public/assets/sound/voices/ and src/story/spoken.times.json.
TAKES holds <n>.<place>.<speaker>-0<k>.wav as a speech model acted them; HEARD says what a listening model made of each file. Name speakers to replace only theirs."""
import difflib, glob, json, os, re, subprocess, sys, unicodedata
import numpy as np, soundfile as sf
from scipy.signal import butter, fftconvolve, resample_poly, sosfiltfilt
SR, HERE = 48000, os.path.dirname(os.path.abspath(__file__)); OUT = f'{HERE}/../../public/assets/sound/voices'; TIMES = f'{HERE}/../../src/story/spoken.times.json'
bare = lambda s: re.sub('[^a-z]', '', ''.join(c for c in unicodedata.normalize('NFD', s.lower()) if not unicodedata.combining(c)))
MAN = 'highpass=f=60,equalizer=f=140:t=q:w=0.8:g=2.5,deesser=i=0.35,acompressor=threshold=-28dB:ratio=2.5:attack=10:release=160'
WOMAN = 'highpass=f=95,equalizer=f=9500:t=q:w=0.7:g=2,deesser=i=0.4,acompressor=threshold=-30dB:ratio=2:attack=15:release=250'
# Who says it in the game (the slug of `who`), pitch, tone, then his own room: seconds, how much, delay, brightness, loudness. The game adds the level's room to this.
CAST = dict(
    elder=('dante', .96, MAN, 1.0, .02, .02, 4500, .8), young=('dante', 1, MAN, 1.0, .02, .02, 5000, 1), virgil=('virgil', 1, MAN, 1.2, .03, .02, 5000, 1),
    beatrice=('beatrice', 1, WOMAN, 4, .18, .05, 7500, 1), lucy=('lucia', 1, WOMAN, 4, .20, .05, 7500, 1), voice=('voice', 1, MAN, 3.2, .16, .05, 5500, 1),
    gate=('gate', .9, 'highpass=f=35,equalizer=f=85:t=q:w=0.8:g=5,acompressor=threshold=-26dB:ratio=2:attack=20:release=250', 6.5, .34, .05, 3000, 1),
    charon=('charon', .88, 'highpass=f=60,equalizer=f=130:t=q:w=0.8:g=3,equalizer=f=2600:t=q:w=1:g=2,acompressor=threshold=-24dB:ratio=3:attack=6:release=120', 3, .14, .11, 4500, 1.1),
    charonlow=('charon', .88, 'highpass=f=60,equalizer=f=130:t=q:w=0.8:g=3,acompressor=threshold=-28dB:ratio=2.5:attack=10:release=160', 1.2, .03, .02, 4500, .95),
    angel=('messenger', 1, 'highpass=f=90,equalizer=f=300:t=q:w=1:g=-2,equalizer=f=9000:t=q:w=0.7:g=3,acompressor=threshold=-26dB:ratio=2:attack=15:release=200', 4.5, .18, .06, 9000, 1.1))
HEARD_AS_VOICE = {'s': 'voice', 'h': 'voice'}  # the star and the hound: who speaks is not told

def sound(f):
    x, sr = sf.read(f); x = x if x.ndim == 1 else x.mean(1); return x, sr
def pitch(f):
    x, sr = sound(f); x = resample_poly(x, 80, sr // 100); r = []
    for i in range(0, len(x) - 1024, 400):
        w = x[i:i + 1024] * np.hanning(1024)
        if (w ** 2).mean() ** .5 < .05 * abs(x).max(): continue
        c = np.correlate(w, w, 'full')[1023:]; k = 20 + c[20:130].argmax()
        if c[k] / c[0] > .45: r.append(8000 / k)
    return float(np.median(r)) if r else 0
def measure(f):
    """Seconds of speech, and the longest hole in it."""
    x, sr = sound(f); e = np.sqrt(np.convolve(x ** 2, np.ones(sr // 33) / (sr // 33), 'same')); on = np.where(e > .04 * e.max())[0]; q = e[on[0]:on[-1]] < .05 * e.max()
    r = np.flatnonzero(np.diff(np.concatenate([[0], q, [0]]).astype(int))); return (on[-1] - on[0]) / sr, max([(b - a) / sr for a, b in zip(r[::2], r[1::2])] or [0])
def tone(x, chain, sr=SR):
    return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(sr), '-ac', '1', '-i', '-', '-af', chain + f',aresample={SR}', '-ac', '1', '-f', 'f32le', '-'], input=x.astype('f4').tobytes(), capture_output=True, check=True).stdout, 'f4').astype(float)
def dress(f, who):
    _, p, chain, T, wet, pre, hz, loud = CAST[who]; x, sr = sound(f); x = tone(x, (f'rubberband=pitch={p}:formant=shifted,' if p != 1 else '') + chain, sr)
    e = np.sqrt(np.convolve(x ** 2, np.ones(1440) / 1440, 'same')); on = np.where(e > .02 * e.max())[0]; x = x[max(0, on[0] - 960):on[-1] + 4800].copy(); x[:480] *= np.linspace(0, 1, 480); x[-4800:] *= np.linspace(1, 0, 4800)
    if who == 'gate':  # Many mouths, one mind: the same words from below, beside and above, a hair apart.
        def also(r, ms): y = np.concatenate([np.zeros(int(ms * SR / 1000)), tone(x, f'rubberband=pitch={r}')])[:len(x)]; return np.pad(y, (0, len(x) - len(y)))
        x = x + .7 * also(.5, 14) + .32 * also(1.5, 24) + .35 * also(.985, 31)
    n = int(T * SR); t = np.arange(n) / SR; ir = np.random.default_rng(7).standard_normal((2, n)) * 10 ** (-3 * t / T); ir = sosfiltfilt(butter(2, [120, hz], 'band', fs=SR, output='sos'), ir); ir /= np.sqrt((ir ** 2).sum(1, keepdims=True)); ir = np.concatenate([np.zeros((2, int(pre * SR))), ir], 1)
    y = np.stack([fftconvolve(x, h) for h in ir]) * wet * 1.4; y[:, :len(x)] += x; y *= .09 * loud / np.sqrt(np.mean(y[:, :len(x)] ** 2)); pk = np.abs(y).max()
    if pk > .95: y = np.tanh(y / pk * 1.3) / np.tanh(1.3) * .95
    return y, len(x) / SR - .1
def main():
    takes, heard, only = sys.argv[1], json.load(open(sys.argv[2])), sys.argv[3:]; os.makedirs(OUT, exist_ok=True); times = json.load(open(TIMES)); rows = [l.rstrip('\n').split('|') for l in open(f'{HERE}/cast.txt') if l.strip() and l[0] != '#']; best, F = [], {}
    for n, who, ref, say in rows:
        if only and who not in only: continue
        c = []
        for f in sorted(glob.glob(f'{takes}/{n}.{ref}.{who}-0?.wav')):
            sec, hole = measure(f); rate = len(bare(say)) / sec; like = difflib.SequenceMatcher(None, bare(say), bare(heard.get(os.path.basename(f), '')), autojunk=False).ratio(); F.setdefault(who, []).append(hz := pitch(f)); c.append(dict(f=f, like=like, sec=sec, hole=hole, rate=rate, hz=hz))
        if not c: raise SystemExit(f'no take of {ref} by {who}')
        best.append((n, who, ref, say, c))
    for n, who, ref, say, c in best:
        # Right words first; then neither gabbled nor dragged; then no hole in the middle; then the same man as in his other lines.
        mid = np.median(F[who]); b = max(c, key=lambda t: t['like'] - .012 * max(0, t['rate'] - 12) - .02 * max(0, 7 - t['rate']) - .05 * max(0, t['hole'] - 1.4) - .5 * max(0, abs(np.log2(max(t['hz'], 40) / mid)) - .2))
        y, sec = dress(b['f'], who); canto, _, l = ref.partition('.'); a, _, z = l.partition('-'); key = f"{canto}.{a}.{z or a}.{HEARD_AS_VOICE.get(n, CAST[who][0])}"
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', *(['-b:a', '96k'] if CAST[who][4] > .1 else ['-ac', '1', '-b:a', '64k']), '-c:a', 'libmp3lame', '-map_metadata', '-1', f'{OUT}/{key}.mp3'], input=y.T.astype('f4').tobytes(), check=True); times[key] = round(sec, 2)
        if b['like'] < .95 or b['hole'] > 1.4 or abs(np.log2(b['hz'] / mid)) > .3: print(f"listen: {key} words {b['like']:.2f}, {sec:.1f} s, hole {b['hole']:.1f}, {b['hz']:.0f} Hz of {mid:.0f}: {heard.get(os.path.basename(b['f']))}")
    json.dump(dict(sorted(times.items(), key=lambda k: [int(x) for x in k[0].split('.')[:3]])), open(TIMES, 'w'), indent=1); open(TIMES, 'a').write('\n'); print(len(best), 'lines,', round(sum(times.values())), 's in all;', {k: round(np.median(v)) for k, v in F.items()}, 'Hz')
if __name__ == '__main__': main()
