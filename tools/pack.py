"""Pack the film storm and the sculpture for the site. usage: pack.py film in.npz out.bin | pack.py head in.npz out.bin"""
import sys,numpy as np; k,i,o=sys.argv[1:4]; Z=np.load(i); u16=lambda a:np.clip(np.round(a*65535),0,65535).astype('<u2')
if k=='film': # header: count, seconds per loop, amp scale ; then x,y,t/P,sqrt(A/Amax),r as u16 sorted by time
    A=Z['A']; P=float(Z['P']); on=A>A.max()*1e-4; n=np.argsort(Z['t'][on]); g=lambda a:a[on][n]; am=float(A.max())
    d=np.stack([u16(g(Z['x'])),u16(g(Z['y'])),u16(g(Z['t'])/P),u16(np.sqrt(g(A)/am)),u16(g(Z['r'])/.1)],1); h=np.array([len(n),P,am],dtype='<f4')
else: # header: count, scale, base ; then x,y,z u16 (metres/4 + .5), normal + tone as i8
    p=Z['p'].copy(); p-=(p.max(0)+p.min(0))/2; p[:,1]-=p[:,1].min()-.52; N=np.c_[Z['n'],np.clip(Z['tone'],0,1)]; d=np.concatenate([u16(p/4+np.array([.5,0,.5])),np.round(N*127).astype('i1').view('<u2')],1); h=np.array([len(p),p[:,1].max(),0],dtype='<f4')
open(o,'wb').write(h.tobytes()+d.astype('<u2').tobytes()); print(o,len(d),12+d.size*2,'bytes')
