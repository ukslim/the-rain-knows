"""Shared prototype: modes, forward model, caustic preview. All torch."""
import torch, math, numpy as np
from PIL import Image
dev='mps'; L=2.4; DEPTH=1.2; REFR=.3
def modes(M):
    m,n=np.meshgrid(np.arange(M),np.arange(M)); k=(m*m+n*n<M*M)&(m+n>0); m=m[k];n=n[k]
    K=np.pi*np.hypot(m,n)/L; th=np.tanh(K*DEPTH); w=np.sqrt((9.81*K+7.3e-5*K**3)*th); gam=.25+6e-5*K*K
    g=np.where(m>0,2,1)*np.where(n>0,2,1)/(L*L)*K*th/w; W2=np.where(m>0,.5,1)*np.where(n>0,.5,1)
    t=lambda a:torch.tensor(a,dtype=torch.float32,device=dev); return dict(m=m,n=n,M=M,tm=t(m),tn=t(n),im=torch.tensor(m,device=dev),in_=torch.tensor(n,device=dev),k2=t(K*K),w=t(w),gam=t(gam),g=t(g),W2=t(W2))
def tables(q,x,y):
    a=torch.arange(q['M'],device=dev,dtype=torch.float32)*math.pi
    return torch.cos(x[:,None]*a),torch.cos(y[:,None]*a)
def heights(q,x,y,t,A,r,T):
    """surface coefficients at each time in T from drops (x,y,t,amplitude,radius)"""
    cx,cy=tables(q,x,y); XY=cx[:,q['im']]*cy[:,q['in_']]*torch.exp(-.5*r[:,None]**2*q['k2'])*A[:,None]; out=[]
    for Tk in T:
        tau=Tk-t; on=(tau>0).float()[:,None]; ta=tau.clamp(min=0)[:,None]; out.append(-(on*XY*torch.sin(q['w']*ta)*torch.exp(-q['gam']*ta)).sum(0)*q['g'])
    return torch.stack(out)
def caustic(q,h,N=768,S=300):
    """straight-down sunlight through the surface with these coefficients -> floor brightness"""
    M=q['M']; H=torch.zeros(M,M,device=dev); H[q['in_'],q['im']]=h; o=(torch.arange(N,device=dev)+.5)/N*math.pi; a=torch.arange(M,device=dev,dtype=torch.float32)
    C=torch.cos(a[:,None]*o); Sn=torch.sin(a[:,None]*o); kk=a*math.pi/L
    hx=-(C.T@(H*kk)@Sn).T; hy=-(Sn.T@(H*kk[:,None])@C).T   # [x,y]
    p=(torch.arange(N,device=dev)+.5)/N*L; X=p[:,None]+REFR*hx; Y=p[None,:]+REFR*hy
    b=np.histogram2d(Y.cpu().numpy().ravel(),X.cpu().numpy().ravel(),bins=S,range=[[0,L],[0,L]])[0]*S*S/N/N; return b
def goal(q,F): # F [M96*M96] -> coefficient vector for our modes (sign as in pool.conspire)
    F=F.reshape(-1,96,96); return torch.tensor(-F[:,q['n'],q['m']],device=dev,dtype=torch.float32)
def save(ims,fn,gam=1/2.2,ex=.35): Image.fromarray((np.hstack([np.clip(i*ex,0,1)**gam for i in ims])*255).astype('uint8')).save(fn)
