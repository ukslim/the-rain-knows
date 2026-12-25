import sys, json, subprocess, numpy as np, torch, time; sys.argv=['x']+sys.argv[1:]; S='.venv/ear/'; import ear
from scipy.signal import fftconvolve, resample_poly
dev='mps' if torch.backends.mps.is_available() else 'cpu'; net=ear.net.to(dev); net.re=net.re.to(dev); net.im=net.im.to(dev); net.mel=net.mel.to(dev)
rng=np.random.default_rng(int(sys.argv[1])); t=np.arange(int(48000*1.2))/48000; ir=np.random.default_rng(1).normal(size=len(t))*np.exp(-t*2.4)*np.minimum(1,t*60); ir/=np.sqrt((ir**2).sum()); ix=lambda n: ear.names.index(n)
def hear(X):
    X=np.stack([x/(np.sqrt((x**2).mean())+1e-9)*.06 for x in X]).astype('f4')
    with torch.no_grad(): p,e=net(torch.tensor(X).to(dev)); return p.cpu().numpy(),torch.nn.functional.normalize(e,dim=1).cpu().numpy()
def ref(f):
    x=ear.load(S+'ref/'+f); return np.stack([x[i:i+32000*6] for i in range(0,min(len(x),32000*42)-32000*6,32000*6)])
R1=np.concatenate([hear(ref('drizzle.mp3'))[1],hear(ref('large.mp3'))[1]]); R2=np.concatenate([hear(ref('drizzle.mp3'))[1],hear(ref('rain1.ogg'))[1]])
def score(sets):
    subprocess.run(['node','tools/tune_rain.mjs',S+f'b{sys.argv[1]}.f32'],input=json.dumps(sets),text=True,check=True); a=np.fromfile(S+f'b{sys.argv[1]}.f32','<f4').reshape(len(sets),2,2,-1); X=[]
    for s in a:
        for d in s: x=d[0]+1.0*fftconvolve(d[1],ir)[:d.shape[1]]; X.append(resample_poly(x,2,3))
    p,e=hear(X); p=p.reshape(len(sets),2,-1); e=e.reshape(len(sets),2,-1); g=lambda q,*n: np.log(sum(q[...,ix(k)] for k in n)+.003)
    if NOTE: return sum(g(p[:,k],'Drip','Plop','Water','Liquid','Raindrop')+.4*g(p[:,k],'Music','Musical instrument','Marimba, xylophone','Glockenspiel','Mallet percussion','Harp','Plucked string instrument')-.4*g(p[:,k],'Synthesizer','Electronic music','Beep, bleep','Drum machine','Wood block','Sound effect','Boing','Speech') for k in (0,1)),p
    A=g(p[:,0],'Drip','Raindrop','Rain','Rain on surface','Water')-.5*g(p[:,0],'Music','Sound effect','Synthesizer','Ping','Pour','Gurgling','Vehicle','Toilet flush'); B=g(p[:,1],'Rain','Raindrop','Rain on surface')-.5*g(p[:,1],'Music','Sound effect','Static','Sizzle','Frying (food)','Insect','Pour','Gurgling','Gush','Vehicle','Toilet flush')
    return A+B+2*((e[:,0]@R1.T).mean(1)+(e[:,1]@R2.T).mean(1)),p
NOTE=len(sys.argv)>2
LO=dict(n0=2,n1=.004,lo=600,span=4,skewF=.5,far=.006,near=.06,shape=2,tick=.3,tickTau=.0004,rise=.1,ring=1,more=2,fine=1,fineG=.003,fineTop=.006,fineLo=900,fineSpan=6,fineTick=.1,fineRing=.6,wetN=.12,wetF=.08)
HI=dict(n0=8,n1=.04,lo=1500,span=14,skewF=1.6,far=.04,near=.25,shape=5,tick=2,tickTau=.002,rise=.5,ring=2.4,more=6,fine=5,fineG=.02,fineTop=.09,fineLo=2600,fineSpan=14,fineTick=.8,fineRing=2.2,wetN=.45,wetF=.4)
if NOTE: LO=dict(late=.004,tick=.1,rise=.08,glide=.004,tauA=.012,tauB=.25,a=.4,b=.05,h=.01,more=1,mg=.05); HI=dict(late=.02,tick=1.2,rise=.6,glide=.03,tauA=.06,tauB=1.6,a=1,b=.5,h=.2,more=6,mg=.4)
N=list(LO); lo=np.log([LO[k] for k in N]); hi=np.log([HI[k] for k in N]); mk=lambda u: {k:float(np.exp(lo[i]+(hi[i]-lo[i])*u[i])) for i,k in enumerate(N)}|({'note':1} if NOTE else {})
print('start',score([{'note':1} if NOTE else {}])[0]); mu,sd,best=np.full(len(N),.5),.3,(-1e9,None,None); t0=time.time()
while time.time()-t0<80:
    U=np.clip(mu+sd*rng.normal(size=(16,len(N))),0,1); s,p=score([mk(u) for u in U]); o=np.argsort(-s)[:5]; mu=.4*mu+.6*U[o].mean(0); sd=max(.07,sd*.93)
    if s[o[0]]>best[0]: best=(s[o[0]],mk(U[o[0]]),p[o[0]])
print('best',best[0]); print(json.dumps({k:float('%.3g'%v) for k,v in best[1].items()}))
for d in (0,1): q=best[2][d]; print([170,1000][d],', '.join(f'{ear.names[i]} {q[i]:.2f}' for i in np.argsort(-q)[:9]))
