"""Every sculpture drop may stray at most `ball` metres from home. usage: anchor.py F stipple out nfree its ball"""
import sys,time; from rain import *
F,st,out,NF,its,ball=sys.argv[1],sys.argv[2],sys.argv[3],int(sys.argv[4]),int(sys.argv[5]),float(sys.argv[6]); torch.manual_seed(1); rng=np.random.default_rng(1)
Z=np.load(st+'.npz'); p=Z['p'].copy(); p-=(p.max(0)+p.min(0))/2; p[:,1]-=p[:,1].min()-.30; V=6.2; S0=-(p[:,1].max()/V+.05); NH=len(p); N=NH+NF; print('freeze',S0,'NH',NH)
q=modes(96); G=goal(q,np.fromfile(F,dtype='<f4'))[0]; t_=lambda v:torch.tensor(np.asarray(v),dtype=torch.float32,device=dev)
x=t_(np.r_[p[:,0]/L+.5,rng.random(NF)*.98+.01]); y=t_(np.r_[p[:,2]/L+.5,rng.random(NF)*.98+.01]); t=t_(np.r_[S0+p[:,1]/V,S0-(3.0)*rng.random(NF)**1.5]); hx,hy,ht=x[:NH].clone(),y[:NH].clone(),t[:NH].clone()
r=.014*(2.5**torch.rand(N,device=dev)); u=torch.full((N,),.55,device=dev); W=q['W2']*q['k2']**2
with torch.no_grad():
    nt=torch.cat([((REFR*q['k2']*q['g']*torch.sin(q['w']*(-tt)[:,None])*torch.exp(-q['gam']*(-tt)[:,None]-.5*rr[:,None]**2*q['k2'])*q['W2'])**2).sum(1).sqrt() for tt,rr in zip(t.split(1000),r.split(1000))]); sc=((REFR*q['k2']*G)**2*q['W2']).sum().div(N).sqrt()*3/nt
fwd=lambda x,y,t,A: heights(q,x,y,t,A,r,[0.])[0]
w=W.clone(); w/=(G*G*w).sum(); pr=[x,y,t,u]; [a.requires_grad_() for a in pr]; opt=torch.optim.Adam([dict(params=[x,y],lr=.0015),dict(params=[t],lr=.0025),dict(params=[u],lr=.03)],betas=(.9,.985)); base=[g['lr'] for g in opt.param_groups]; t0=time.time()
for i in range(its):
    f=.02+.49*(1+math.cos(math.pi*i/its))
    for g,b in zip(opt.param_groups,base): g['lr']=b*f
    opt.zero_grad(); h=fwd(x,y,t,u*u*sc); ((h-G)**2*w).sum().backward(); opt.step()
    with torch.no_grad():
        for a,b,s in((x,hx,L),(y,hy,L),(t,ht,V)): a[:NH]=b+(a[:NH]-b).clamp(-ball/s,ball/s)
        x.clamp_(.004,.996); y.clamp_(.004,.996); t[NH:].clamp_(max=S0-.002); u.clamp_(0,4); u[:NH].clamp_(min=.25)
    if i%60==0 or i==its-1: print(ball,i,round((((h-G)**2*W).sum()/(G**2*W).sum()).sqrt().item(),3),round(time.time()-t0,1),flush=True)
with torch.no_grad(): save([caustic(q,fwd(x,y,t,u*u*sc))],out+'.png'); print('u head quantiles',np.quantile((u*u)[:NH].cpu(),[.05,.5,.95]).round(2))
with torch.no_grad():
    E=lambda h:round((((h-G)**2*W).sum()/(G**2*W).sum()).sqrt().item(),2); A=u*u*sc; z=torch.zeros_like(A); hd=torch.arange(N,device=dev)<NH
    a,b=fwd(x,y,t,torch.where(hd,A,z)),fwd(x,y,t,torch.where(hd,z,A)); n=lambda h:round(((h**2*W).sum()/(G**2*W).sum()).sqrt().item(),2)
    print('all',E(fwd(x,y,t,A)),'| head only err',E(a),'energy',n(a),'corr',round(((a*G*W).sum()/((a*a*W).sum()*(G*G*W).sum()).sqrt()).item(),2),'| rain only err',E(b),'energy',n(b),'corr',round(((b*G*W).sum()/((b*b*W).sum()*(G*G*W).sum()).sqrt()).item(),2))
