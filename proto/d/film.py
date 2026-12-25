"""One looping storm -> K pictures per loop. usage: film.py F out N fps M its"""
import sys,time; from rain import *
F,out,N,fps,M,its=sys.argv[1],sys.argv[2],int(sys.argv[3]),float(sys.argv[4]),int(sys.argv[5]),int(sys.argv[6]); LX,LT,LU,DG=[float(v) for v in (sys.argv[7].split(',') if len(sys.argv)>7 else (.0015,.0025,.03,0))]
torch.manual_seed(1); q=modes(M); q['gam']=q['gam']+DG; G=goal(q,np.fromfile(F,dtype='<f4')); K=len(G); P=K/fps; Tk=(torch.arange(K,device=dev)+1)/fps
wP=np.exp(((-q['gam']+1j*0)*P).cpu().numpy())*np.exp(1j*(q['w'].cpu().numpy().astype('f8')*P)); Z=1/(1-wP); Zr=torch.tensor(Z.real,dtype=torch.float32,device=dev); Zi=torch.tensor(Z.imag,dtype=torch.float32,device=dev)
def fwd(x,y,t,A,r,ks=None):
    a=torch.arange(M,device=dev,dtype=torch.float32)*math.pi; cx=torch.cos(x[:,None]*a);cy=torch.cos(y[:,None]*a)
    XY=cx[:,q['im']]*cy[:,q['in_']]*torch.exp(-.5*r[:,None]**2*q['k2'])*A[:,None]; hs=[]
    for k in (range(K) if ks is None else ks):
        tau=torch.remainder(Tk[k]-t,P)[:,None]; ph=q['w']*tau; hs.append(-(XY*torch.exp(-q['gam']*tau)*(Zr*torch.sin(ph)+Zi*torch.cos(ph))).sum(0)*q['g'])
    return torch.stack(hs)
x=torch.rand(N,device=dev)*.98+.01; y=torch.rand(N,device=dev)*.98+.01; t=torch.rand(N,device=dev)*P; r=.019*(2.0**torch.rand(N,device=dev)); u=torch.full((N,),.6,device=dev)
W=q['W2']*q['k2']**2
with torch.no_grad(): h=fwd(x,y,t,torch.ones(N,device=dev),r); s=((G**2*W).sum()/(h**2*W).sum()).sqrt()*2.; mw=((h**2).mean(0)*W*q['W2']); w=(mw.mean()/mw).sqrt().clamp(max=8)*W; w=w/(G**2*w).sum()
pr=[x,y,t,u]; [p.requires_grad_() for p in pr]; opt=torch.optim.Adam([dict(params=[x,y],lr=LX),dict(params=[t],lr=LT),dict(params=[u],lr=LU)],betas=(.9,.985)); base=[g['lr'] for g in opt.param_groups]; t0=time.time()
for i in range(its):
    f=.02+.49*(1+math.cos(math.pi*i/its)); 
    for g,b in zip(opt.param_groups,base): g['lr']=b*f
    opt.zero_grad(); hl=[]
    for k in range(K): hk=fwd(x,y,t,u*u*s,r,[k]); ((hk[0]-G[k])**2*w[k] if w.dim()>1 else (hk[0]-G[k])**2*w).sum().backward(); hl.append(hk.detach())
    h=torch.cat(hl); opt.step()
    with torch.no_grad(): x.clamp_(.004,.996); y.clamp_(.004,.996); u.clamp_(0,4); t.remainder_(P)
    if i%25==0 or i==its-1: print(i,round(((((h-G)**2*W).sum()/(G**2*W).sum())**.5).item(),3),round(time.time()-t0,1),flush=True)
with torch.no_grad():
    h=fwd(x,y,t,u*u*s,r); save([caustic(q,h[k]) for k in (0,3,7,10)],out+'.png'); np.savez(out+'.npz',x=x.cpu(),y=y.cpu(),t=t.cpu(),A=(u*u*s).cpu(),r=r.cpu(),P=P)
    print('amp max/median',(u*u).max().item(),(u*u).median().item(), 'abs', (u*u*s).median().item())
