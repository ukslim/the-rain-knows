"""Drops pinned to a sculpture's surface must still land as a picture. usage: head.py F out nhead nfree its"""
import sys,time; from rain import *; from scipy.spatial import cKDTree
S='/private/tmp/claude-502/s/509022688424/scratchpad/'; F,out,NH,NF,its=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4]),int(sys.argv[5]); rng=np.random.default_rng(1); torch.manual_seed(1)
Z=np.load(S+'mask.npz'); P=Z['P'].astype('f8')/293; I=Z['I'].astype(int); a=math.radians(float(sys.argv[6]) if len(sys.argv)>6 else -24); R=np.array([[1,0,0],[0,math.cos(a),-math.sin(a)],[0,math.sin(a),math.cos(a)]]); P=P@R.T
P-= (P.max(0)+P.min(0))/2; P*=2.30/max(np.ptp(P[:,0]),np.ptp(P[:,2])); P[:,1]-=P[:,1].min()-.35; print('size',np.ptp(P,axis=0),'top',P[:,1].max())
A,B,C=P[I[:,0]],P[I[:,1]],P[I[:,2]]; nr=np.cross(B-A,C-A); ar=np.linalg.norm(nr,axis=1); nr/=ar[:,None]+1e-12
def sample(n,w):
    f=rng.choice(len(ar),n,p=w/w.sum()); u=rng.random((n,2)); k=u.sum(1)>1; u[k]=1-u[k]; return A[f]+u[:,:1]*(B-A)[f]+u[:,1:]*(C-A)[f],nr[f]
dense,dn=sample(200000,ar); tree=cKDTree(dense); FALLV=6.2
face=np.clip(nr[:,2]*.8+.45,.12,1); lit=.5+.5*np.clip(nr@np.array([-.45,.65,.6]),0,1); hp,_=sample(NH,ar*face*lit)
T=0.; S0=-(P[:,1].max()/FALLV+.05); print('freeze at',S0)
q=modes(96); G=goal(q,np.fromfile(F,dtype='<f4'))[0]; t_=lambda v:torch.tensor(np.asarray(v),dtype=torch.float32,device=dev)
x=t_(np.r_[hp[:,0]/L+.5,rng.random(NF)*.98+.01]); y=t_(np.r_[hp[:,2]/L+.5,rng.random(NF)*.98+.01]); t=t_(np.r_[S0+hp[:,1]/FALLV,S0-(3.0)*rng.random(NF)**1.5]); N=NH+NF; r=.014*(2.2**torch.rand(N,device=dev)); u=torch.full((N,),.55,device=dev)
W=q['W2']*q['k2']**2
with torch.no_grad():
    nt=torch.cat([((REFR*q['k2']*q['g']*torch.sin(q['w']*(-tt)[:,None])*torch.exp(-q['gam']*(-tt)[:,None]-.5*rr[:,None]**2*q['k2'])*q['W2'])**2).sum(1).sqrt() for tt,rr in zip(t.split(1000),r.split(1000))])
    sc=((REFR*q['k2']*G)**2*q['W2']).sum().div(N).sqrt()*3/nt
def fwd(x,y,t,A): return heights(q,x,y,t,A,r,[T])[0]
with torch.no_grad(): h=fwd(x,y,t,u*u*sc); w=(h*h*W*q['W2']); w=(w.mean()/w.clamp(min=w.mean()*1e-3)).sqrt().clamp(max=6)
w=torch.tensor(np.interp(q['k2'].sqrt().cpu(),*(lambda k,v:(np.linspace(0,130,40),[v[(k>=c-4)&(k<c+4)].mean() if ((k>=c-4)&(k<c+4)).any() else 1 for c in np.linspace(0,130,40)]))(q['k2'].sqrt().cpu().numpy(),w.cpu().numpy())),dtype=torch.float32,device=dev)*W; w/=(G*G*w).sum()
pr=[x,y,t,u]; [p.requires_grad_() for p in pr]; opt=torch.optim.Adam([dict(params=[x,y],lr=.002),dict(params=[t],lr=.0015),dict(params=[u],lr=.04)],betas=(.9,.985)); base=[g['lr'] for g in opt.param_groups]; t0=time.time()
for i in range(its):
    f=.03+.485*(1+math.cos(math.pi*i/its))
    for g,b in zip(opt.param_groups,base): g['lr']=b*f
    opt.zero_grad(); h=fwd(x,y,t,u*u*sc); e=((h-G)**2*w).sum(); e.backward(); opt.step()
    with torch.no_grad():
        p=np.c_[(x[:NH].cpu().numpy()-.5)*L,(t[:NH].cpu().numpy()-S0)*FALLV,(y[:NH].cpu().numpy()-.5)*L]; d,k=tree.query(p,workers=-1); z=dense[k]
        x[:NH]=t_(z[:,0]/L+.5); y[:NH]=t_(z[:,2]/L+.5); t[:NH]=t_(S0+z[:,1]/FALLV); x.clamp_(.004,.996); y.clamp_(.004,.996); t[NH:].clamp_(max=S0-.002); u.clamp_(0,4); u[:NH].clamp_(min=.25)
    if i%50==0 or i==its-1: print(i,round((((h-G)**2*W).sum()/(G**2*W).sum()).sqrt().item(),3),'drift',round(float(d.mean()),4),round(time.time()-t0,1),flush=True)
with torch.no_grad(): h=fwd(x,y,t,u*u*sc); full=caustic(q,h)
def view(az,sz=300):
    c,s=math.cos(az),math.sin(az); X=z[:,0]*c+z[:,2]*s; D=-z[:,0]*s+z[:,2]*c; im=np.zeros((sz*2,sz*2)); n=dn[k]; nz=-n[:,0]*s+n[:,2]*c; px=((X/2.8+.5)*sz*2).astype(int).clip(1,sz*2-3); py=((1-(z[:,1]-.1)/2.8)*sz*2).astype(int).clip(1,sz*2-3); b=np.where(nz>0,1.,.12)*(.3+.7*np.clip(n@np.array([-.45,.65,.6]),0,1))
    for a_ in(0,1):
        for b_ in(0,1): np.maximum.at(im,(py+a_,px+b_),b*1.5)
    return np.asarray(Image.fromarray(im.astype('f')).resize((sz,sz),Image.BOX))*2
save([full,view(0),view(.7),view(1.4)],out+'.png'); np.savez(out+'.npz',z=z,x=x.detach().cpu(),y=y.detach().cpu(),t=t.detach().cpu(),A=(u*u*sc).detach().cpu(),r=r.cpu())
