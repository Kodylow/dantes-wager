"""python tools/voice/cast.py TAKES HEARD.json [speaker ...]   needs ffmpeg (with rubberband), numpy, scipy, soundfile
Chooses a take of every line in cast.txt, gives the voice its body and its room, and writes public/assets/sound/voices/ and src/story/spoken.times.json.
TAKES holds <n>.<place>.<speaker>-0<k>.wav as a speech model acted them; HEARD says what a listening model made of each file. Name speakers to replace only theirs; a line with no take in TAKES keeps the recording it has."""
import difflib, glob, json, os, re, subprocess, sys, unicodedata
from concurrent.futures import ProcessPoolExecutor
import numpy as np, soundfile as sf
from scipy.signal import butter, fftconvolve, resample_poly, sosfiltfilt
SR, HERE = 48000, os.path.dirname(os.path.abspath(__file__)); OUT = f'{HERE}/../../public/assets/sound/voices'; TIMES = f'{HERE}/../../src/story/spoken.times.json'
bare = lambda s: re.sub('[^a-z]', '', ''.join(c for c in unicodedata.normalize('NFD', s.lower()) if not unicodedata.combining(c)))
MAN = 'highpass=f=60,equalizer=f=140:t=q:w=0.8:g=2.5,deesser=i=0.35,acompressor=threshold=-28dB:ratio=2.5:attack=10:release=160'
WOMAN = 'highpass=f=95,equalizer=f=9500:t=q:w=0.7:g=2,deesser=i=0.4,acompressor=threshold=-30dB:ratio=2:attack=15:release=250'
HUGE = 'highpass=f=45,equalizer=f=95:t=q:w=0.8:g=4,equalizer=f=2600:t=q:w=1:g=2,acompressor=threshold=-26dB:ratio=3:attack=8:release=150'
STONE = 'highpass=f=45,equalizer=f=110:t=q:w=0.8:g=4,equalizer=f=350:t=q:w=1:g=1.5,acompressor=threshold=-28dB:ratio=2.5:attack=12:release=200'
FAR = 'highpass=f=130,equalizer=f=1800:t=q:w=0.8:g=3,lowpass=f=6500,acompressor=threshold=-26dB:ratio=3:attack=8:release=140'
FLAME = MAN + ',tremolo=f=7:d=0.1'
# Who says it in the game (the slug of `who`), pitch, tone, then his own room: seconds, how much, delay, brightness, loudness. The game adds the level's room to this.
CAST = dict(
    elder=('dante', .96, MAN, 1.0, .02, .02, 4500, .8), young=('dante', 1, MAN, 1.0, .02, .02, 5000, 1), virgil=('virgil', 1, MAN, 1.2, .03, .02, 5000, 1),
    beatrice=('beatrice', 1, WOMAN, 4, .18, .05, 7500, 1), lucy=('lucia', 1, WOMAN, 4, .20, .05, 7500, 1), voice=('voice', 1, MAN, 3.2, .16, .05, 5500, 1),
    gate=('gate', .9, 'highpass=f=35,equalizer=f=85:t=q:w=0.8:g=5,acompressor=threshold=-26dB:ratio=2:attack=20:release=250', 6.5, .34, .05, 3000, 1),
    charon=('charon', .88, 'highpass=f=60,equalizer=f=130:t=q:w=0.8:g=3,equalizer=f=2600:t=q:w=1:g=2,acompressor=threshold=-24dB:ratio=3:attack=6:release=120', 3, .14, .11, 4500, 1.1),
    charonlow=('charon', .88, 'highpass=f=60,equalizer=f=130:t=q:w=0.8:g=3,acompressor=threshold=-28dB:ratio=2.5:attack=10:release=160', 1.2, .03, .02, 4500, .95),
    angel=('messenger', 1, 'highpass=f=90,equalizer=f=300:t=q:w=1:g=-2,equalizer=f=9000:t=q:w=0.7:g=3,acompressor=threshold=-26dB:ratio=2:attack=15:release=200', 4.5, .18, .06, 9000, 1.1),
    # Lust to Heresy. The sullen speak from under the mud; Farinata from a stone chest, and never loudly.
    minos=('minos', .84, HUGE, 3.5, .16, .06, 3800, 1.1), francesca=('francesca', 1, WOMAN, 3, .10, .03, 6500, 1), ciacco=('ciacco', 1, MAN, 1, .03, .02, 4000, 1), plutus=('plutus', .86, HUGE, 3, .16, .06, 4000, 1.1),
    squanderers=('squanderers', 1, FAR, 2.5, .22, .06, 4500, 1), hoarders=('hoarders', 1, FAR, 2.5, .22, .06, 4500, 1), phlegyas=('phlegyas', .95, MAN, 2.5, .14, .09, 4500, 1.1), argenti=('argenti', .97, MAN, 1.4, .05, .03, 4500, 1.05),
    sullen=('sullen', .92, 'highpass=f=60,lowpass=f=1500,equalizer=f=420:t=q:w=1.2:g=4,tremolo=f=6:d=0.35', 1.5, .12, .02, 1400, 1), fallen=('fallen', .94, 'highpass=f=70,equalizer=f=2800:t=q:w=1:g=2.5,acompressor=threshold=-26dB:ratio=2.5:attack=8:release=150', 4, .24, .10, 5000, 1.1),
    furies=('furies', 1, WOMAN, 4, .26, .10, 6000, 1.1), farinata=('farinata', .94, STONE, 2.2, .10, .02, 3200, 1), tombs=('voice-from-the-tombs', .94, STONE, 3.5, .30, .07, 2800, .95), cavalcante=('cavalcante', 1, MAN, 2, .07, .02, 4000, .95), writing=('writing-on-the-tomb', .92, STONE, 3, .22, .03, 3000, .9),
    # Violence. The centaurs have a horse's chest.
    nessus=('nessus', .93, MAN, 2, .08, .06, 4500, 1.05), chiron=('chiron', .88, HUGE, 2, .08, .04, 4000, 1), pier=('pier', 1, MAN, 1.2, .04, .02, 5000, 1), runner=('one-who-runs', 1, MAN, 2.2, .14, .07, 4500, 1.05), bush=('bush', 1, MAN, 1, .03, .02, 4500, .9),
    brunetto=('brunetto', 1, MAN, 1, .02, .02, 5000, 1), rusticucci=('one-of-the-three', 1, MAN, 1.2, .04, .03, 5000, 1), capaneus=('capaneus', .88, HUGE, 3, .15, .08, 4000, 1.15), usurer=('usurer', 1, MAN, 1.2, .04, .03, 5000, 1),
    # Malebolge. A flame shivers as it speaks; Nicholas is head down in the rock.
    malacoda=('malacoda', .9, HUGE, 1.8, .07, .03, 4500, 1), cagnazzo=('cagnazzo', .85, HUGE, 1.8, .08, .04, 4500, 1.05), alichino=('alichino', .95, MAN, 1.8, .08, .04, 5000, 1.05), ciampolo=('ciampolo', 1, MAN, 1.5, .05, .03, 5000, 1), nicholas=('nicholas', 1, 'highpass=f=110,lowpass=f=2600,equalizer=f=500:t=q:w=1:g=4,acompressor=threshold=-28dB:ratio=2.5:attack=10:release=160', 1.2, .14, .01, 2200, 1),
    catalano=('catalano', 1, MAN, 2, .06, .03, 4500, 1), thief=('thief', 1, MAN, 2, .08, .04, 5000, 1), fucci=('fucci', .95, MAN, 2.2, .09, .05, 4500, 1.1), cherub=('cherub', .95, 'highpass=f=70,equalizer=f=3000:t=q:w=1:g=2,acompressor=threshold=-28dB:ratio=2:attack=10:release=160', 3, .16, .05, 6000, 1),
    ulysses=('ulysses', .97, FLAME, 2.8, .10, .04, 5000, 1.05), guido=('guido', 1, FLAME, 2.2, .08, .03, 4500, 1), bertran=('bertran', 1, MAN, 2.5, .10, .05, 4500, 1), capocchio=('capocchio', 1, MAN, 1.5, .05, .03, 4500, 1), adam=('adam', .95, MAN, 1.6, .05, .03, 4000, 1), sinon=('sinon', 1, MAN, 1.6, .05, .03, 5000, 1),
    # Cocytus. Dead air over ice: hardly a room at all, except round the giant.
    nimrod=('nimrod', .72, HUGE, 5, .30, .14, 3000, 1.2), camicion=('camicion', 1, MAN, 1, .03, .02, 5500, 1), bocca=('bocca', 1, MAN, 1.4, .05, .03, 5500, 1.05), neighbour=('another-in-the-ice', 1, FAR, 1.6, .12, .06, 5500, 1), ugolino=('ugolino', .96, MAN, .9, .02, .02, 4000, .95),
    anselm=('anselm', 1, WOMAN, 1.6, .10, .03, 4000, .8), gaddo=('gaddo', 1, WOMAN, 1.6, .10, .03, 4000, .8), alberigo=('alberigo', 1, MAN, 1, .03, .02, 5500, 1))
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
def key_of(n, who, ref): canto, _, l = ref.partition('.'); a, _, z = l.partition('-'); return f"{canto}.{a}.{z or a}.{HEARD_AS_VOICE.get(n, CAST[who][0])}"
def judge(f): return *measure(f), pitch(f)
def finish(j):
    key, f, who = j; y, sec = dress(f, who)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', *(['-b:a', '96k'] if CAST[who][4] > .1 else ['-ac', '1', '-b:a', '64k']), '-c:a', 'libmp3lame', '-map_metadata', '-1', f'{OUT}/{key}.mp3'], input=y.T.astype('f4').tobytes(), check=True); return key, round(sec, 2)
def main():
    takes, heard, only = sys.argv[1], json.load(open(sys.argv[2])), sys.argv[3:]; os.makedirs(OUT, exist_ok=True); times = json.load(open(TIMES)); rows = [l.rstrip('\n').split('|') for l in open(f'{HERE}/cast.txt') if l.strip() and l[0] != '#']; best, F, jobs, pool = [], {}, [], ProcessPoolExecutor(); files = sorted(glob.glob(f'{takes}/*.wav')); found = dict(zip(files, pool.map(judge, files, chunksize=8)))
    for n, who, ref, say in rows:
        if only and who not in only: continue
        c = []
        for f in sorted(glob.glob(f'{takes}/{n}.{ref}.{who}-0?.wav')):
            sec, hole, hz = found[f]; rate = len(bare(say)) / sec; like = difflib.SequenceMatcher(None, bare(say), bare(heard.get(os.path.basename(f), '')), autojunk=False).ratio(); F.setdefault(who, []).append(hz); c.append(dict(f=f, like=like, sec=sec, hole=hole, rate=rate, hz=hz))
        if not c:
            if key_of(n, who, ref) in times: continue  # it keeps the recording it has
            raise SystemExit(f'no take of {ref} by {who}')
        best.append((n, who, ref, say, c))
    for n, who, ref, say, c in best:
        # Right words first; then neither gabbled nor dragged; then no hole in the middle; then the same man as in his other lines.
        mid = np.median(F[who]); b = max(c, key=lambda t: t['like'] - .012 * max(0, t['rate'] - 12) - .02 * max(0, 7 - t['rate']) - .05 * max(0, t['hole'] - 1.4) - .5 * max(0, abs(np.log2(max(t['hz'], 40) / mid)) - .2))
        key = key_of(n, who, ref); jobs.append((key, b['f'], who))
        if b['like'] < .95 or b['hole'] > 1.4 or abs(np.log2(b['hz'] / mid)) > .3: print(f"listen: {key} words {b['like']:.2f}, {b['sec']:.1f} s, hole {b['hole']:.1f}, {b['hz']:.0f} Hz of {mid:.0f}: {heard.get(os.path.basename(b['f']))}")
    times.update(pool.map(finish, jobs))
    json.dump(dict(sorted(times.items(), key=lambda k: [int(x) for x in k[0].split('.')[:3]])), open(TIMES, 'w'), indent=1); open(TIMES, 'a').write('\n'); print(len(best), 'lines,', round(sum(times.values())), 's in all;', {k: round(np.median(v)) for k, v in F.items()}, 'Hz')
if __name__ == '__main__': main()
