"""python tools/voice/speak.py <work folder> [id ...]
Speaks the lines of content/verdicts.json as Dante and joins them into public/assets/sound/dante.flac, with their places in src/story/verdicts.times.json. See README.md here.
Readings already in the work folder are kept, so only what is new or named is spoken again."""
import difflib, json, os, re, subprocess, sys, unicodedata
import numpy as np, soundfile as sf, torch
from scipy.signal import butter, sosfiltfilt
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..')); WORK = sys.argv[1]; ONLY = sys.argv[2:]; TAKES = 4; SR = 48000; PAUSE = 0.28
LINES = json.load(open(f'{ROOT}/content/verdicts.json')); os.makedirs(WORK, exist_ok=True)
REF = (f'{ROOT}/tools/voice/dante.flac', 'Con piangere e con lutto, spirito maladetto, ti rimani.')
need = [(k, n) for k in LINES for n in range(TAKES) if (ONLY and k in ONLY) or not os.path.exists(f'{WORK}/{k}-{n}.wav')]
if need:
    from qwen_tts import Qwen3TTSModel
    m = Qwen3TTSModel.from_pretrained(os.environ.get('VOICE_MODEL', 'Qwen/Qwen3-TTS-12Hz-1.7B-Base'), dtype=torch.bfloat16, device_map='cpu'); p = m.create_voice_clone_prompt(ref_audio=REF[0], ref_text=REF[1])
    for n in range(TAKES):
        l = [k for k, m_ in need if m_ == n]
        # Six at a time, lines of a length together: much quicker than one by one.
        l.sort(key=lambda k: len(LINES[k]['say']))
        for i in range(0, len(l), 6):
            ks = l[i:i + 6]; torch.manual_seed(31 + n); w, sr = m.generate_voice_clone(text=[LINES[k]['say'] for k in ks], language=['Italian'] * len(ks), voice_clone_prompt=p * len(ks), max_new_tokens=160)
            for k, x in zip(ks, w): sf.write(f'{WORK}/{k}-{n}.wav', x, sr)
            print('spoke', n, ks, flush=True)
from faster_whisper import WhisperModel
ear = WhisperModel('small', device='cpu', compute_type='int8')
bare = lambda s: re.sub('[^a-z]', '', ''.join(c for c in unicodedata.normalize('NFD', s.lower()) if not unicodedata.combining(c)))
def dress(f):
    """Lower, nearer and harder, as if said a hand's breadth away. The room is added by the game."""
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-af', f'rubberband=pitch=0.95:formant=shifted,highpass=f=55,equalizer=f=130:t=q:w=0.8:g=4,equalizer=f=420:t=q:w=1:g=-2.5,equalizer=f=2800:t=q:w=1:g=3,deesser=i=0.35,acompressor=threshold=-26dB:ratio=4:attack=4:release=90:makeup=8dB,aresample={SR}', '-ac', '1', '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, 'f4').astype(float); x = np.tanh(x / np.abs(x).max() * 1.6); e = env(x); on = np.where(e > e.max() * .03)[0]; x = x[max(0, on[0] - 480):on[-1] + 3600]; x[:240] *= np.linspace(0, 1, 240); x[-2400:] *= np.linspace(1, 0, 2400)
    # No breath longer than this: a finisher has no time for it.
    e = env(x); q = np.flatnonzero(np.diff(np.concatenate([[0], e < e.max() * .05, [0]]).astype(int)))
    for a, b in reversed(list(zip(q[::2], q[1::2]))):
        if b - a > PAUSE * SR and a > 0 and b < len(x): m = (a + b) // 2; d = int(b - a - PAUSE * SR) // 2; f = np.linspace(0, 1, 480); x = np.concatenate([x[:m - d - 480], x[m - d - 480:m - d] * (1 - f) + x[m + d - 480:m + d] * f, x[m + d:]])
    return x / np.sqrt(np.mean(x[env(x) > .1 * env(x).max()] ** 2)) * 0.16
env = lambda x: np.sqrt(np.convolve(x ** 2, np.ones(1440) / 1440, 'same'))
low = lambda x: sosfiltfilt(butter(6, 7500, fs=SR, output='sos'), x)[::3].astype('f4')
def stressed(say):
    """The letters of a line, and where among them its last heavy syllable begins. An accent in `say` marks the stress; without one it is the last syllable but one."""
    o, w = [], 0
    for c in unicodedata.normalize('NFD', say.lower()):
        if c == '\u0300': o[-1][1] = True
        elif 'a' <= c <= 'z': o.append([c, False, w])
        elif c in ' ,.;!?': w += 1
    word = [[i for i, x in enumerate(o) if x[2] == n] for n in sorted({x[2] for x in o})]; last = word[-1]
    if ''.join(o[i][0] for i in last) == 'est': last = word[-2]
    v = [i for i in last if o[i][1]]
    if not v: g = [i for i in last if o[i][0] in 'aeiou' and not (i - 1 in last and o[i - 1][0] in 'aeiou')]; v = [g[-2] if len(g) > 1 else g[-1]]
    i = v[0]
    while i - 1 in last and o[i - 1][0] not in 'aeiou': i -= 1
    while v[0] - i > 1 and o[i][0] in 'nrlm': i += 1
    return ''.join(x[0] for x in o), i
def landing(say, W, x):
    """When that syllable strikes: found from the words as heard, letter by letter, then moved to the sharpest rise nearby."""
    text, i = stressed(say); h, T = '', []
    for w in W:
        c = bare(w.word); h += c; T += [w.start + (w.end - w.start) * j / len(c) for j in range(len(c))]
    P = [(b.a + q, T[b.b + q]) for b in difflib.SequenceMatcher(None, text, h, autojunk=False).get_matching_blocks() for q in range(b.size)]
    if not P: return W[-1].start
    at = float(np.interp(i, [p[0] for p in P], [p[1] for p in P])); box = lambda y, s: np.convolve(y, np.ones(int(s * SR)) / int(s * SR), 'same')
    rise = np.gradient(box(np.sqrt(box(x ** 2, .03)), .02)); a = max(0, int((at - .1) * SR)); return (a + rise[a:int((at + .16) * SR)].argmax()) / SR
def judge(k, n):
    x = dress(f'{WORK}/{k}-{n}.wav'); seg, _ = ear.transcribe(low(x), language='it', word_timestamps=True, beam_size=5); seg = list(seg); W = [w for s in seg for w in s.words]
    if not W: return None
    like = difflib.SequenceMatcher(None, bare(LINES[k]['say']), bare(''.join(w.word for w in W))).ratio(); e = env(x)
    land = landing(LINES[k]['say'], W, x); z = e[int(land * SR):]; q = len(bare(LINES[k]['say'])) / (len(x) / SR)
    # Clear first; then neither gabbled nor dragged; then loud at the end, for that is where the blow is.
    return dict(like=like, score=like - .02 * abs(q - 12.5) + .1 * min(1, z.max() / e.max()), land=land, x=x, heard=' '.join(s.text.strip() for s in seg))
index, all_, at = {}, [], 0
for k in LINES:
    c = [(n, j) for n in range(TAKES) if (j := judge(k, n))]; n, j = max(c, key=lambda v: v[1]['score']); x = j['x']; index[k] = [round(at / SR, 4), round(len(x) / SR, 4), round(float(j['land']), 3)]; all_ += [x, np.zeros(2400)]; at += len(x) + 2400
    print(f"{k:14} take {n} like {j['like']:.2f} of {[round(v['like'], 2) for _, v in c]} {len(x) / SR:.2f}s land {j['land']:.2f} | {j['heard']}", flush=True)
sf.write(f'{WORK}/all.wav', np.concatenate(all_), SR); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{WORK}/all.wav', '-ar', '24000', '-sample_fmt', 's16', '-compression_level', '12', f'{ROOT}/public/assets/sound/dante.flac'], check=True)
open(f'{ROOT}/src/story/verdicts.times.json', 'w').write('{\n' + ',\n'.join(f'  {json.dumps(k)}: {json.dumps(v)}' for k, v in index.items()) + '\n}\n')
