# Speak movie/script.mjs with Kokoro-82M (free: Apache 2.0). usage: python tools/say.py <dir with kokoro-v1.0.onnx + voices-v1.0.bin> <out dir>
# Writes one wav per cue (kept if its text hasn't changed) and voice.wav + lines.json with exact times.
import sys, os, json, subprocess, hashlib, re, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
src, out = sys.argv[1:3]; os.makedirs(out, exist_ok=True)
S = json.loads(subprocess.check_output(['node', '-e', "import('./movie/script.mjs').then(m=>console.log(JSON.stringify(m)))"]))
FIX = {'mˈɪbɹɪdʒ': 'mˈaɪbɹɪdʒ', 'kəkˈɔːɹoʊ': 'kˈoʊkəɹˌoʊ'} # phonemes espeak gets wrong: Muybridge, Kokoro
k = None; SR = 24000; t = 1.6; parts = [np.zeros(int(t * SR), 'f4')]; L = []
def trim(x, th=.003):
    i = np.flatnonzero(np.abs(x) > th); return x[max(0, i[0] - 1900):i[-1] + 2400] # keep soft consonants
for cue, text, gap in S['LINES']:
    spoken = re.sub(r'\{[^|]*\|([^}]*)\}', r'\1', text); shown = re.sub(r'\{([^|]*)\|[^}]*\}', r'\1', text); h = hashlib.sha1(f"{spoken}{S['VOICE']}{S['SPEED']}v2".encode()).hexdigest()[:10]; f = f'{out}/{cue}-{h}.wav'; words = []
    # sentence by sentence, so that captions can follow and pauses are ours
    sp, sh = re.split(r'(?<=[.:?!])\s+(?=["A-Z])', spoken), re.split(r'(?<=[.:?!])\s+(?=["A-Z])', shown); assert len(sp) == len(sh), cue
    if not os.path.exists(f):
        k = k or Kokoro(f'{src}/kokoro-v1.0.onnx', f'{src}/voices-v1.0.bin'); xs, at = [], []; n = 0
        for j, s in enumerate(sp):
            ph = k.tokenizer.phonemize(s, 'en-us')
            for a, b in FIX.items(): ph = ph.replace(a, b)
            x, sr = k.create(ph, voice=S['VOICE'], speed=S['SPEED'], is_phonemes=True); assert sr == SR; x = trim(x.astype('f4')); at.append([n / SR, len(x) / SR]); xs.append(x); n += len(x)
            if j < len(sp) - 1: g = np.zeros(int(SR * (.16 if len(s) < 14 else .24)), 'f4'); xs.append(g); n += len(g)
        sf.write(f, np.concatenate(xs), SR); json.dump(at, open(f + '.json', 'w'))
    x = sf.read(f, dtype='float32')[0]; at = json.load(open(f + '.json')); L.append(dict(cue=cue, t=round(t, 3), d=round(len(x) / SR, 3), text=shown, parts=[[round(t + a, 3), round(b, 3), s] for (a, b), s in zip(at, sh)]))
    parts += [x, np.zeros(int(gap * SR), 'f4')]; t += (len(x) + int(gap * SR)) / SR
v = np.concatenate(parts); v *= .89 / np.abs(v).max(); sf.write(f'{out}/voice.wav', v, SR)
json.dump(dict(dur=round(t, 3), chapters=[dict(t=next(l['t'] for l in L if l['cue'] == c), name=n) for c, n in S['CHAPTERS']], lines=L), open(f'{out}/lines.json', 'w'), indent=0, ensure_ascii=False)
print(f'{len(L)} lines, {int(t // 60)}:{t % 60:04.1f}')
