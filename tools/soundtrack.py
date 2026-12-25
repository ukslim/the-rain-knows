# Mix the film's one soundtrack and write the timing file the page plays from. usage: python tools/soundtrack.py <voice dir> <clips dir> <snd dir> <out.wav> <film.json>
import sys, json, subprocess, numpy as np; from scipy.io import wavfile; from scipy.signal import resample_poly, butter, sosfilt
V, C, N, out, js = sys.argv[1:6]; SR = 48000; L = json.load(open(V + '/lines.json')); S = json.loads(subprocess.check_output(['node', '-e', "import('./movie/script.mjs').then(m=>console.log(JSON.stringify(m)))"]))
def load(f):
    sr, x = wavfile.read(f); x = x.astype('f4') / (32768 if x.dtype == np.int16 else 1); x = x[:, None].repeat(2, 1) if x.ndim == 1 else x; return x if sr == SR else resample_poly(x, SR // np.gcd(SR, sr), sr // np.gcd(SR, sr), axis=0)
at = {l['cue']: l['t'] for l in L['lines']}; ends = {l['cue']: l['t'] + l['d'] for l in L['lines']}; dur = L['dur']; n = int(dur * SR); mix = np.zeros((n, 2), 'f4')
v = load(V + '/voice.wav')[:n]; v = np.pad(v, ((0, n - len(v)), (0, 0))); v = sosfilt(butter(2, 70, 'hp', fs=SR, output='sos'), v, axis=0)
talk = np.zeros(n)
for l in L['lines']: talk[int(max(0, l['t'] - .3) * SR):int((l['t'] + l['d'] + .15) * SR)] = 1
k = int(.45 * SR); talk = np.convolve(talk, np.hanning(k) / np.hanning(k).sum(), 'same')
def put(x, t, a, b, gain, duck, fi=.4, fo=.6):
    i0, i1 = int(a * SR), min(n, int(b * SR)); j = int((a - t) * SR) if t < a else 0; m = min(i1 - i0, len(x) - j); y = x[j:j + m] * gain; r = np.ones(m); f, g = min(m, int(fi * SR)), min(m, int(fo * SR)); r[:f] *= np.linspace(0, 1, f) ** 2; r[m - g:] *= np.linspace(1, 0, g) ** 2; mix[i0:i0 + m] += y * (r * (1 - (1 - duck) * talk[i0:i0 + m]))[:, None]; return (a, m / SR)
clips = []
for c in S['CLIPS']:
    a = max(0, at[c['cue']] + c['dt']); b = at[c['until']] if c['until'] else dur; x = load(f"{C}/{c['name']}.wav")[int(c['off'] * SR):]; b = min(b, a + len(x) / SR); put(x, a, a, b, .95, c['duck'], .4 if a else .02); clips.append(dict(name=c['name'], t=round(a, 3), off=c['off'], dur=round(b - a, 3)))
snd = {}
for s in S['SOUNDS']:
    x = load(f"{N}/{s['file']}.wav"); a = ends[s['cue']] + s['dt']; put(x, a, a, a + len(x) / SR, s['gain'], s.get('duck', 1), .003, .3); snd[s['file']] = round(a, 3)
bed = load(N + '/bed.wav'); f = 2 * SR; w = np.linspace(0, 1, f)[:, None]; loop = bed[f:].copy(); loop[-f:] = loop[-f:] * np.cos(w * np.pi / 2) + bed[:f] * np.sin(w * np.pi / 2); bed = np.concatenate([loop] * 5)
for a, b in S['BED']: put(bed, at[a], at[a], at[b], .85, .5, 1.5, 1.2)
mix += v * .80; mix *= 1.55; v = v * 1.55; e = np.abs(mix).max(); print('peak before limiting %.2f' % e)
p = np.abs(mix).max(1); w = int(.004 * SR); from scipy.ndimage import maximum_filter1d, uniform_filter1d; g = np.minimum(1, .82 / np.maximum(maximum_filter1d(p, 2 * w), 1e-6)); g = uniform_filter1d(g, w); mix *= g[:, None]
def db(a, b): return 20 * np.log10(np.sqrt((mix[int(a * SR):int(b * SR)] ** 2).mean()) + 1e-9)
print('voice', round(20 * np.log10(np.sqrt((v[talk > .9] ** 2).mean()) * .8), 1), 'dB;', 'film sound under voice / alone:'); 
for c in clips: a, b = c['t'], c['t'] + c['dur']; m = talk[int(a * SR):int(b * SR)]; y = (mix - v * .8 * g[:, None])[int(a * SR):int(b * SR)]; print(' ', c['name'], *(round(20 * np.log10(np.sqrt((y[q] ** 2).mean()) + 1e-9), 1) for q in (m > .9, m < .1)))
wavfile.write(out, SR, (np.clip(mix, -1, 1) * 32767).astype('<i2')); h = SR // 25; env = np.sqrt((v[:n // h * h].mean(1).reshape(-1, h) ** 2).mean(1)); L.update(clips=clips, sounds=snd, env=[int(q) for q in np.clip(env / env.max() * 99, 0, 99)]); json.dump(L, open(js, 'w'), ensure_ascii=False, separators=(',', ':')); print(f'{dur / 60:.2f} min')
