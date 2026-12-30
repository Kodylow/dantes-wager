"""python3 film.py NAME MODEL SECONDS RESOLUTION SEED prompt.txt [first.png] : a film from words, by a video model on OpenRouter (the key is put in by the proxy; it costs money: x-ai/grok-imagine-video-1.5-lite 3 cents a second at 720p). With a first picture the film goes on from there: that is how a chain of blows is filmed, each from the last picture of the one before.
python3 film.py next FILM SECONDS out.png [across] : takes the picture at that second, moved sideways by so much of its width, so that he has room to step again."""
import sys, json, time, base64, subprocess, urllib.request as u
if sys.argv[1] == 'next':
    import numpy as np; from PIL import Image
    film, at, out = sys.argv[2:5]; go = float(sys.argv[5]) if len(sys.argv) > 5 else 0; subprocess.run(['ffmpeg', '-y', '-v', 'error', '-ss', at, '-i', film, '-frames:v', '1', out], check=True); a = np.array(Image.open(out).convert('RGB')); w = a.shape[1]; k = int(go * w)
    if k: side = (a[:, 2:8] if k > 0 else a[:, -8:-2]).mean(1, keepdims=True).astype('u1'); a = np.concatenate([np.repeat(side, k, 1), a[:, :-k]] if k > 0 else [a[:, -k:], np.repeat(side, -k, 1)], 1)      # what comes in at the side is the empty wall
    Image.fromarray(a).save(out); sys.exit()
n, m, sec, res, seed, p = sys.argv[1:7]; H = {'Authorization': 'Bearer sk-or-v1-dummy', 'Content-Type': 'application/json'}
def go(url, d=None):
    try: return u.urlopen(u.Request(url, data=d and json.dumps(d).encode(), headers=H), timeout=300).read()
    except u.HTTPError as e: print(n, 'HTTP', e.code, e.read().decode()[:600], flush=True); raise SystemExit(1)
ask = dict(model=m, prompt=open(p).read(), duration=int(sec), resolution=res, aspect_ratio='16:9', generate_audio=False, seed=int(seed))
if len(sys.argv) > 7: ask['frame_images'] = [dict(type='image_url', frame_type='first_frame', image_url=dict(url='data:image/png;base64,' + base64.b64encode(open(sys.argv[7], 'rb').read()).decode()))]
j = json.loads(go('https://openrouter.ai/api/v1/videos', ask)); print(n, j['id'], flush=True)
while 1:
    time.sleep(10); s = json.loads(go(j['polling_url']))
    if s['status'] in ('completed', 'failed', 'cancelled', 'expired'): break
print(n, {k: s.get(k) for k in ('status', 'error', 'usage')}, flush=True)
if s['status'] == 'completed': open(n + '.mp4', 'wb').write(go(s['unsigned_urls'][0]))
