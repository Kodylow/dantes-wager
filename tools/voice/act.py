"""python act.py SPEAKERS_DIR cast.txt OUT_DIR [takes] [speaker ...]   on a machine with a graphics card where `vllm serve fishaudio/drama-3 --omni --port 8000` is running (vllm 0.36.0 with vllm-omni)
Acts the lines of cast.txt, each in the voice of its speaker. cast.py then chooses among the takes."""
import base64, concurrent.futures as cf, json, os, sys, urllib.request
D, LINES, OUT = sys.argv[1:4]; n = int(sys.argv[4]) if len(sys.argv) > 4 else 5; only = sys.argv[5:]; V = json.load(open(f'{D}/speakers.json')); os.makedirs(OUT, exist_ok=True)
# How a line is said, where the plain words did not carry it. Every second take has it.
TAG = {'3.84-85': 'Guai a voi, [shouting] anime prave! Non isperate mai veder lo cielo!', '4.46': 'Dimmi, maestro mio, [quietly] dimmi, segnore:', '9.91': 'O cacciati del ciel, [coldly] gente dispetta!'}
def say(j):
    name, text, f, says = j; ref = 'data:audio/mpeg;base64,' + base64.b64encode(open(f'{D}/{f}', 'rb').read()).decode()
    r = urllib.request.Request('http://localhost:8000/v1/audio/speech', json.dumps(dict(model='fishaudio/drama-3', input=text, voice='default', ref_audio=ref, ref_text=says, response_format='wav', max_tokens=900)).encode(), {'Content-Type': 'application/json'})
    try: open(f'{OUT}/{name}.wav', 'wb').write(urllib.request.urlopen(r, timeout=240).read())
    except Exception as e: print('no take', name, repr(e)[:200])
J = []
for l in open(LINES):
    if l[0] == '#' or not l.strip(): continue
    s, w, r, t = l.rstrip('\n').split('|')
    if not only or w in only: J += [(f'{s}.{r}.{w}-0{i}', TAG[r] if r in TAG and i % 2 else t, V[w]['files'][i % len(V[w]['files'])], V[w]['says']) for i in range(n)]
with cf.ThreadPoolExecutor(12) as x: list(x.map(say, J))
print(len(J), 'takes')
