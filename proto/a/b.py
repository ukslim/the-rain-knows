from a import *
import itertools
class S2(Sys):
    def __init__(s,M,nd,T,rr,seed=1,**kw):
        super().__init__(M,nd,T,.008,seed);q=np.random.default_rng(9);s.r=rr[0]*(rr[1]/rr[0])**(q.random(nd)**1.0)
        if kw.get('late'): pass
    def A(s):
        A=super().A()/np.exp(-(s.k*.008)**2/2).astype('f4')
        A*=np.exp(-np.outer(s.r**2,s.k**2)/2).astype('f4');s.nrm=np.linalg.norm(A,axis=1)[:,None];return A/s.nrm
if __name__=='__main__':
    out=[]
    for name in('pearl','RAIN'):
      for M,nd,T,rr,p in((64,6000,5,(.008,.05),.5),(64,10000,5,(.008,.05),.5),(80,10000,5,(.008,.05),.5),(96,14000,5,(.008,.05),.5)):
        s=S2(M,nd,T,rr);img=target(name);t=.35+1.5*img;t/=t.mean();b=analyse(t,s.m,s.n,M);W0=np.sqrt(np.where(s.m>0,.5,1)*np.where(s.n>0,.5,1)).astype('f4')
        A=s.A();rms=np.sqrt((A**2).mean(0));P=(1/rms)**p;P/=P.mean();t0=time.time()
        a,res=fista(A,b,W0*P,400,True);r=(a@A-b)*W0
        u=a@A;h=grid_eval(u/(c*s.k**2),s.m,s.n,M,1024);I=caustic(h);sl=np.gradient(h,L/1024,axis=0)
        print(name,M,nd,'res',round(float(np.linalg.norm(r)/np.linalg.norm(b*W0)),3),'active',(a>1e-3*a.max()).sum(),round(time.time()-t0,1),'s maxh',round(1e3*abs(h).max(),1),'slope',round(float(sl.std()),3),flush=True);out.append(I)
    R=[np.concatenate([np.clip(o.T/2.2,0,1) for o in out[i:i+4]],1) for i in(0,4)]
    Image.fromarray((255*np.concatenate(R)**(1/2.2)).astype('u1')).save('out.png')
