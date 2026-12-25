import torch,math,time,sys,numpy as np
from PIL import Image
from a import target,caustic
dev='mps';L=2.4;H=.3;c=H*.25;g=9.81;sig=7.3e-5
def setup(M):
    m,n=torch.meshgrid(torch.arange(M),torch.arange(M),indexing='ij');ok=(m*m+n*n<M*M)&(m+n>0);return m[ok],n[ok]
def dct(img,M):
    N=img.shape[0];x=(torch.arange(N)+.5)/N;C=torch.cos(math.pi*torch.outer(torch.arange(M).float(),x))
    w=torch.where(torch.arange(M)>0,2.,1.);return C@img@C.T/N/N*torch.outer(w,w)
def idct(F,N):
    M=F.shape[0];x=(torch.arange(N)+.5)/N;C=torch.cos(math.pi*torch.outer(torch.arange(M).float(),x));return C.T@F@C
def hstar(t,M,N=512,it=30,ks=None):
    "OT-ish fixed point: h whose caustic is t"
    K2=(math.pi/L)**2*(torch.arange(M)[:,None]**2+torch.arange(M)[None]**2).float();K2[0,0]=1
    T=dct(t,M);F=torch.zeros(M,M)
    for i in range(it):
        I=torch.tensor(caustic(idct(F,N).numpy(),t.shape[0])).float()
        e=T-dct(I,M);e[0,0]=0;F=F-.7*e/(c*K2)
    return F
def run(name,M=80,nd=6000,Tspan=5,rr=(.007,.03),hp=5,gain=1.4,floor=.45,stepsA=150,stepsX=300,lam=1e-4,verbose=True,seed=1):
    torch.manual_seed(seed)
    img=torch.tensor(target(name).copy());F=dct(img,M);k=torch.hypot(*[a.float() for a in torch.meshgrid(torch.arange(M),torch.arange(M),indexing='ij')])
    F=F*(1-torch.exp(-(k/hp)**2/2))*torch.exp(-(k/(M*.75))**4);t=idct(F,256);t=1+gain*t/t.abs().quantile(.98)*.8;t=t.clamp(floor,3);t/=t.mean()
    Fh=hstar(t,M);m,n=setup(M);hs=Fh[m,n]
    k=(math.pi*torch.hypot(m.float(),n.float())/L);w=torch.sqrt((g*k+sig*k**3)*torch.tanh(k*H));gam=.25+6e-5*k*k
    b=(-c*k*k*hs).to(dev)*torch.sqrt(torch.where(m>0,.5,1.)*torch.where(n>0,.5,1.)).to(dev);W=torch.sqrt(torch.where(m>0,.5,1.)*torch.where(n>0,.5,1.)).to(dev)
    amp=(-c*k*k*k*torch.tanh(k*H)/w).to(dev)*W;k,w,gam,m,n=[v.float().to(dev) for v in(k,w,gam,m,n)]
    x=torch.rand(nd,device=dev);y=torch.rand(nd,device=dev);tau=.05+(Tspan-.05)*torch.rand(nd,device=dev)**1.5
    r=(rr[0]*(rr[1]/rr[0])**torch.rand(nd,device=dev))
    r0=torch.exp(-torch.outer(r*r,k*k)/2)
    def mat(x,y,tau): return torch.cos(math.pi*torch.outer(x,m))*torch.cos(math.pi*torch.outer(y,n))*torch.sin(torch.outer(tau,w))*torch.exp(-torch.outer(tau,gam))*amp*r0
    with torch.no_grad():
        A=mat(x,y,tau);nrm=A.norm(dim=1);rms=(A/nrm[:,None]).pow(2).mean(0).sqrt();P=(rms.mean()/rms)**.5
    # amplitude q (nonneg) = softplus-free: use square
    q=torch.full((nd,),.3,device=dev)
    ps=[q,x,y,tau];[p.requires_grad_() for p in ps]
    opt=torch.optim.Adam([{'params':[q],'lr':.02},{'params':[x,y],'lr':.0008},{'params':[tau],'lr':.0015}],betas=(.9,.99))
    t0=time.time();N=stepsX
    sc=(b.norm()/math.sqrt(nd))
    for i in range(N):
        f=.5*(1+math.cos(math.pi*i/N))+.02
        for gr,l in zip(opt.param_groups,(.03,.0015,.0025)):gr['lr']=l*f
        a=q*q*sc/nrm*3
        e=(a@mat(x,y,tau)-b);loss=(e*P).pow(2).sum()/(b*P).pow(2).sum()+lam*(q**4).mean()
        opt.zero_grad();loss.backward();opt.step()
        with torch.no_grad(): tau.clamp_(.03,Tspan+.2);x.clamp_(0,1);y.clamp_(0,1)
        if verbose and i%60==59: print('  ',i+1,round(loss.item(),4),round((e.norm()/b.norm()).item(),3),round(time.time()-t0,1),flush=True)
    with torch.no_grad():
        a=q*q*sc/nrm*3;res=[]
        def at(dt):
            ta=tau+dt;ok=(ta>0).float();u=((a*ok)@mat(x,y,ta))/W;G=torch.zeros(M,M);G[m.long().cpu(),n.long().cpu()]=(u/(-c*k*k)).cpu();h=idct(G,768);return h
        ims=[]
        for dt in(-.6,-.15,-.04,0,.04):
            h=at(dt);ims.append(caustic(h.numpy()))
        h=at(0);sl=np.gradient(h.numpy(),L/768,axis=0).std()
        print(name,M,nd,'res',round((e.norm()/b.norm()).item(),3),'maxh mm',round(h.abs().max().item()*1000,1),'slope',round(float(sl),3),'amax/mean',round((a*nrm/(a*nrm).mean()).max().item(),1),'t',round(time.time()-t0,1),flush=True)
    return t.numpy(),ims,(a,x,y,tau,r)
def sheet(rows,fn): Image.fromarray((255*np.concatenate([np.concatenate([np.clip(o.T/2.5,0,1) for o in r],1) for r in rows])**(1/2.2)).astype('u1')).save(fn)
if __name__=='__main__':
    rows=[]
    for name,M,nd in(('pearl',80,4000),('pearl',96,8000),('RAIN',80,6000)):
        t,ims,_=run(name,M,nd);rows.append([t]+ims)
    sheet(rows,'t.png')
