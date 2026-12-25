# Evidence for the film: crops of real screenshots and plots kept in proto/ and notes/. usage: python tools/stills.py <ablation dir> <horse frames dir> <old sound wav>
import sys, numpy as np; from PIL import Image; from scipy.io import wavfile; from scipy.ndimage import gaussian_filter1d
A, H, W = sys.argv[1:4]; O = 'public/movie/img/'; op = lambda f: Image.open(f).convert('RGB')
def save(im, n, w, q=82):
    if im.width > w: im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    im.save(O + n, quality=q); print(n, im.size)
def cut(im, bg, lo=.03, hi=.12): # white paper to transparency
    x = np.asarray(im).astype(float) / 255; d = np.abs(x - np.array(bg)).max(2); a = np.clip((d - lo) / (hi - lo), 0, 1); return Image.fromarray((np.dstack([x, a]) * 255).astype('uint8'), 'RGBA')
e = op('proto/b/abc.png'); w, h = e.size; row = e.crop((0, int(h * .69), w, h)); 
for i in range(3): c = row.crop((int(w * (.338 * i + .005)), 10, int(w * (.338 * i + .317)), row.height - 26)); save(cut(c, np.asarray(c)[4, 4] / 255.), f'rubble{i}.webp', 420)
m = op('proto/c/modes_spectra.png'); save(cut(m.crop((5, 185, 1205, 480)), (1, 1, 1)), 'bell.webp', 1150)
x = op('proto/a/out.png'); save(x.crop((256, 0, 512, 256)), 'melted.jpg', 512); t = op('proto/a/t.png'); w = t.width // 6; save(t.crop((4 * w, 0, 5 * w, w)), 'spaghetti.jpg', 512); save(op('notes/fail-panda.png').crop((300, 90, 1140, 720)), 'panda.jpg', 840)
f = op('notes/horse-unseen-waves.png'); save(f.crop((1000, 500, 1540, 905)), 'frogspawn.jpg', 853)
for k in ('both', 'head', 'rain'): im = op(f'{A}/ablate-{k}.png'); save(im.crop((150, 30, 1060, 850)), f'lincoln-{k}.jpg', 760)
p = op('tools/assets/horse.jpg'); save(p.crop((0, 12, 960, 480)), 'plate.jpg', 960)
s = Image.new('L', (11 * 192, 192)); [s.paste(Image.open(f'{H}/h{k:02d}.png').convert('L'), (k * 192, 0)) for k in range(11)]; c = Image.new('RGBA', s.size, (233, 239, 233, 255)); c.putalpha(s); c.save(O + 'strip.webp', quality=80); print('strip', c.size)
sr, y = wavfile.read(W); y = y.mean(1) / 32768; n, hop = 2048, max(1, len(y) // 900); w = np.hanning(n); y = np.pad(y, (n // 2, n)); F = np.abs(np.array([np.fft.rfft(y[i * hop:i * hop + n] * w) for i in range(900)])).T; fr = np.geomspace(90, 9000, 300) / (sr / n); G = np.array([F[int(q):max(int(q) + 1, int(q * 1.016))].max(0) for q in fr])[::-1]; G = np.clip((20 * np.log10(G + 1e-6) + 45) / 75, 0, 1) ** 1.5; col = np.stack([np.interp(G, [0, .35, .7, 1], c) for c in ([4, 30, 180, 255], [7, 62, 170, 223], [11, 78, 140, 166])], 2); save(Image.fromarray(col.astype('uint8')), 'oldsound.jpg', 900)
