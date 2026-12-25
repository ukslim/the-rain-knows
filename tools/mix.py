# Reverb and level, as src/audio.ts does them (WebAudio normalises the impulse response; the gentle compressor is approximated). Called by listen.mjs.
import sys, os, numpy as np; from scipy.signal import fftconvolve; from scipy.io import wavfile
o,n,m,wet,gain=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),float(sys.argv[4]),float(sys.argv[5]); d=np.fromfile(o+'.f32','<f4'); os.remove(o+'.f32'); B=d[:4*n].reshape(4,n); ir=d[4*n:].reshape(2,m)
sc=10**(-58/20)/np.sqrt((ir**2).mean())*1. ; x=np.stack([B[c]+wet*sc*fftconvolve(B[2+c],ir[c])[:n] for c in (0,1)],1)*gain
e=np.zeros(n); a=0.; p=abs(x).max(1); att,rel=np.exp(-1/(48*3)),np.exp(-1/(48*250))
from itertools import accumulate
e=np.fromiter(accumulate(p,lambda s,v: v+(s-v)*(att if v>s else rel)),float,n); th=10**(-14/20); g=np.where(e>th,(e/th+1e-9)**(1/3-1),1.); x*=g[:,None]*10**(14*(1-1/3)*.6/20)
wavfile.write(o,48000,(np.clip(x,-1,1)*32767).astype('<i2')); print(f'peak {abs(x).max():.2f}  rms {20*np.log10(np.sqrt((x**2).mean())+1e-9):.1f} dB  clipped {(abs(x)>=1).sum()}  gain reduction max {-20*np.log10(g.min()):.1f} dB')
