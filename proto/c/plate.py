import numpy as np, scipy.sparse as sp, time
from scipy.sparse.linalg import eigsh
from scipy import ndimage
from scipy.io import wavfile
from PIL import Image, ImageDraw, ImageFont

NU, SIZE, C, SR = 0.3, 0.20, 2.29, 44100   # box (m); C=sqrt(D/rho*h) for 1.5 mm steel

def outlines():
    t = np.linspace(0, 2*np.pi, 200, endpoint=False)
    circle = np.c_[np.cos(t), np.sin(t)]
    a = np.arange(10)*np.pi/5 - np.pi/2
    star = np.c_[np.cos(a), np.sin(a)] * np.where(np.arange(10) % 2, 0.45, 1.0)[:, None]
    # y points down: round head with two pointed ears
    d = np.radians(np.r_[-35:216:5])
    cat = np.r_[np.c_[0.8*np.cos(d), 0.2+0.7*np.sin(d)],
                [[-0.8, -0.2], [-0.75, -0.95], [-0.25, -0.5], [0.25, -0.5], [0.75, -0.95], [0.8, -0.2]]]
    bar = np.array([[-1, -.12], [1, -.12], [1, .12], [-1, .12]])
    return dict(circle=circle, star=star, cat=cat, bar=bar)

def raster(poly, n):
    lo, hi = poly.min(0), poly.max(0); s = n/(hi-lo).max()
    W, H = (np.ceil((hi-lo)*s).astype(int)+2); ss = 8
    im = Image.new('L', (W*ss, H*ss))
    ImageDraw.Draw(im).polygon([tuple((p-lo)*s*ss+ss) for p in poly], fill=255)
    m = np.asarray(im.resize((W, H), Image.BOX)) >= 128
    m = ndimage.binary_opening(np.pad(m, 1), np.ones((2, 2)))   # no 1-px slivers (mechanisms)
    lab, k = ndimage.label(m)
    return lab == 1+np.argmax(ndimage.sum(m, lab, range(1, k+1)))

def solve(mask, nmodes=60):
    n = mask.sum(); idx = -np.ones(mask.shape, int); idx[mask] = np.arange(n)
    h = SIZE/(max(mask.shape)-4)
    def stencil(offs, coef):
        cols = [np.roll(idx, (-di, -dj), (0, 1)) for di, dj in offs]
        ok = np.all([c >= 0 for c in cols], axis=0)
        r = np.flatnonzero(ok)
        return sp.csr_matrix((np.concatenate([np.full(r.size, v) for v in coef])/h**2,
              (np.tile(r, len(offs)), np.concatenate([c.ravel()[r] for c in cols]))), (mask.size, n)), ok.ravel()
    X, okx = stencil([(0, -1), (0, 0), (0, 1)], [1, -2, 1])
    Y, oky = stencil([(-1, 0), (0, 0), (1, 0)], [1, -2, 1])
    T, _ = stencil([(0, 0), (0, 1), (1, 0), (1, 1)], [1, -1, -1, 1])
    both = sp.diags((okx & oky).astype(float))
    # where only one curvature exists, free edge implies the other is -nu times it
    wx = sp.diags(np.where(oky, 1.0, 1-NU**2)); wy = sp.diags(np.where(okx, 1.0, 1-NU**2))
    XY = X.T@both@Y
    K = (X.T@wx@X + Y.T@wy@Y + NU*(XY+XY.T) + 2*(1-NU)*T.T@T).tocsc()
    lam, V = eigsh(K, k=nmodes+3, sigma=-1.0/SIZE**4, which='LM')
    o = np.argsort(lam); lam, V = lam[o], V[:, o]
    nzero = int((lam < lam[10]*1e-6).sum())
    f = C*np.sqrt(np.maximum(lam[nzero:], 0))/(2*np.pi)
    V = V[:, nzero:]*np.sqrt(n)    # unit mean square
    return f, V, nzero

def strike(f, V, node, dur=3.0):
    t = np.arange(int(dur*SR))/SR
    keep = f < 16000
    amp = V[node, keep] / (1+(f[keep]/3500)**2)      # soft-ish mallet
    decay = 0.7 + 5e-4*f[keep] + 6e-8*f[keep]**2     # 1/s
    y = sum(a*np.exp(-d*t)*np.sin(2*np.pi*q*t) for a, d, q in zip(amp, decay, f[keep]))
    y *= np.minimum(1, (dur-t)/0.05)
    return y/np.abs(y).max()*0.8

def nodes(mask):
    ij = np.argwhere(mask); c = ij.mean(0); ext = np.ptp(ij, axis=0)
    near = lambda p: int(np.argmin(((ij-p)**2).sum(1)))
    return dict(centre=near(c), edge=near(c+[0, ext[1]]), off=near(c+[0.22*ext[0], 0.27*ext[1]]))

def bands(y):
    s = np.abs(np.fft.rfft(y[:SR]*np.hanning(2*SR)[SR:]))**2; fr = np.fft.rfftfreq(SR, 1/SR)
    e = np.geomspace(60, 12000, 93)   # ~1/12 octave
    b = np.array([s[(fr >= a) & (fr < z)].sum() for a, z in zip(e[:-1], e[1:])])
    return np.sqrt(b/b.sum())

cos_d = lambda a, b: 1-float(a@b/np.linalg.norm(a)/np.linalg.norm(b))

def main():
    res, times = {}, {}
    for name, poly in outlines().items():
        for n in (48, 64):
            t0 = time.perf_counter(); m = raster(poly, n); f, V, nz = solve(m); t1 = time.perf_counter()
            ys = {k: strike(f, V, i) for k, i in nodes(m).items()}
            times[name, n] = (t1-t0, time.perf_counter()-t1, int(m.sum()), nz)
            res[name, n] = (m, f, V, ys)
        for k, y in res[name, 64][3].items():
            wavfile.write(f'{name}_{k}.wav', SR, (y*32767).astype(np.int16))
    for k, v in times.items():
        print(k, 'solve %.2fs synth %.2fs nodes %d zero-modes %d' % v)
    for n in (48, 64, 96, 128):
        f = solve(raster(outlines()['circle'], n))[0]
        # merge degenerate pairs
        u = [[f[0]]]
        for q in f[1:12]:
            u[-1].append(q) if q/u[-1][0] < 1.04 else u.append([q])
        r = [np.mean(g) for g in u]; r = np.array(r)/r[0]
        ex = np.array([1, 9.084/5.253, 12.23/5.253, 20.52/5.253, 21.6/5.253])
        print('circle', n, 'f0=%.1f (theory %.1f)' % (u[0][0], 5.253*C/(2*np.pi*.1**2)), 'ratios', np.round(r[:5], 3), 'err%', np.round((r[:5]/ex-1)*100, 1))
    fb = res['bar', 64][1]; print('bar ratios', np.round(fb[:8]/fb[0], 2), '(beam 1, 2.76, 5.40, 8.93)')
    names = list(outlines())
    for nm in names:
        m, f, V, ys = res[nm, 64]
        print(nm, 'f', np.round(f[:8]).astype(int), 'top', int(f[-1]), '| strike cos-dist c/e %.2f c/o %.2f e/o %.2f' %
              tuple(cos_d(bands(ys[a]), bands(ys[b])) for a, b in [('centre', 'edge'), ('centre', 'off'), ('edge', 'off')]))
        d = np.abs(res[nm, 48][1][:12]/f[:12]-1); print('   48 vs 64 freq diff, first 12: median %.1f%% max %.1f%%' % (100*np.median(d), 100*d.max()))
    print('between shapes (off strike):', {a+'-'+b: round(cos_d(bands(res[a, 64][3]['off']), bands(res[b, 64][3]['off'])), 2)
          for i, a in enumerate(names) for b in names[i+1:]})
    gap = np.zeros(int(.2*SR))
    tour = np.concatenate([np.r_[res[n, 64][3]['off'][:int(1.8*SR)]*np.minimum(1, np.linspace(20, 0, int(1.8*SR))), gap] for n in names])
    wavfile.write('tour_circle_star_cat_bar.wav', SR, (tour*32767).astype(np.int16))
    picture(res, names)

def picture(res, names):
    cw, ch, sw = 150, 150, 700
    img = Image.new('RGB', (8*cw+sw, ch*len(names)+20), 'white'); d = ImageDraw.Draw(img)
    for r, nm in enumerate(names):
        m, f, V, ys = res[nm, 64]; y0 = r*ch+20
        for k in range(8):
            g = np.zeros(m.shape); g[m] = V[:, k]; g /= np.abs(g).max()
            rgb = np.full(m.shape+(3,), 255, np.uint8)
            col = np.where(g[..., None] > 0, [214, 96, 77], [67, 147, 195])
            a = (0.25+0.75*np.abs(g))[..., None]
            rgb[m] = (255*(1-a)+col*a)[m].astype(np.uint8)
            s = m & ((ndimage.minimum_filter(np.where(m, g, np.inf), 2) < 0) & (ndimage.maximum_filter(np.where(m, g, -np.inf), 2) > 0))
            rgb[s] = 0
            sc = (cw-20)/max(m.shape)
            t = Image.fromarray(rgb).resize((int(m.shape[1]*sc), int(m.shape[0]*sc)), Image.NEAREST)
            img.paste(t, (k*cw+(cw-t.width)//2, y0+(ch-t.height)//2))
            d.text((k*cw+5, y0+2), f'{f[k]:.0f} Hz', fill='black')
        for row, key in enumerate(('centre', 'edge', 'off')):
            y = ys[key][:SR]; s = np.abs(np.fft.rfft(y*np.hanning(2*SR)[SR:])); fr = np.fft.rfftfreq(SR, 1/SR)
            db = 20*np.log10(s/s.max()+1e-9)
            e = np.geomspace(60, 10000, sw-60)
            base = y0+(row+1)*48
            for x in range(len(e)-1):
                sel = (fr >= e[x]) & (fr < max(e[x+1], e[x]+1.01))
                v = max(0, db[sel].max()+60)/60*44
                d.line([(8*cw+50+x, base), (8*cw+50+x, base-v)], fill=['#444', '#c4553d', '#2b6f9e'][row])
            d.text((8*cw+5, base-20), key, fill='black')
        d.text((5, y0+ch-14), nm, fill='black')
    d.text((5, 5), 'first 8 modes (black = nodal lines)', fill='black')
    d.text((8*cw+50, 5), 'spectrum per strike point, log 60 Hz - 10 kHz, 60 dB', fill='black')
    img.save('modes_spectra.png')

main()
