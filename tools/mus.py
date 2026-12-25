# Musical sanity of a wav: which pitch classes carry the tonal energy, roughness (Plomp-Levelt via Sethares), onset pulse. usage: mus.py f@a-b ...
import sys, subprocess, numpy as np; from scipy import signal as sg
NN='C C# D D# E F F# G G# A A# B'.split()
for a in sys.argv[1:]:
    f,_,r=a.partition('@'); x=np.frombuffer(subprocess.run(['ffmpeg','-loglevel','error','-i',f,'-ac','1','-ar','16000','-f','f32le','-'],capture_output=True).stdout,'<f4')
    if r: p,q=map(float,r.split('-')); x=x[int(p*16000):int(q*16000)]
    F,T,Z=sg.stft(x,16000,nperseg=4096,noverlap=3072); P=abs(Z)**2; med=np.median(P,0); cls=np.zeros(12); rough=[]
    for t in range(P.shape[1]):
        c=P[:,t]; pk=[i for i in range(20,900) if c[i]>c[i-1] and c[i]>c[i+1] and c[i]>30*med[t]+1e-12]; pk=sorted(pk,key=lambda i:-c[i])[:10]; fs=[]
        for i in pk: al,b,g=np.log(c[i-1:i+2]+1e-20); d=.5*(al-g)/(al-2*b+g+1e-20); fr=(i+d)*16000/4096; m=69+12*np.log2(fr/440); cls[int(round(m))%12]+=c[i]**.5*(1-2*abs(m-round(m))); fs.append((fr,c[i]**.5))
        s=0; n=sum(v*v for _,v in fs)+1e-12
        for i in range(len(fs)):
            for j in range(i): f1,f2=sorted((fs[i][0],fs[j][0])); k=.24/(.0207*f1+18.96)*(f2-f1); s+=min(fs[i][1],fs[j][1])**2*(np.exp(-3.51*k)-np.exp(-5.75*k))
        rough.append(s/n)
    cls/=cls.sum()+1e-9; inn=sum(cls[i] for i in (2,4,6,7,9,11,1)); print(a.split('/')[-1],'in D major %.0f%%'%(100*inn),'roughness %.3f'%np.mean(rough),' '.join(f'{NN[i]}{100*cls[i]:.0f}' for i in np.argsort(-cls)[:7]))
