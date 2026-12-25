"""The film storm, solved with a hand-written gradient in small batches (<1 GB). Resumable.
usage: bake.py F out N fps M its drag [resume.npz]"""
import sys,time; from rain import *
torch.set_grad_enabled(False); F,out=sys.argv[1:3]; N=int(sys.argv[3]); fps=float(sys.argv[4]); M=int(sys.argv[5]); its=int(sys.argv[6]); drag=float(sys.argv[7]); B=1250
torch.manual_seed(1); q=modes(M); gam=q['gam']+drag; w_=q['w']; g_=q['g']; k2=q['k2']; G=goal(q,np.fromfile(F,dtype="<f4"))*torch.exp(-(k2.sqrt()/78)**4); K=len(G); P=K/fps; Tk=(torch.arange(K,device=dev)+1)/fps
Z=1/(1-np.exp(-gam.cpu().numpy()*P)*np.exp(1j*(w_.cpu().numpy().astype('f8')*P))); Zr,Zi=[torch.tensor(v,dtype=torch.float32,device=dev) for v in (Z.real,Z.imag)]
R=lambda *a:torch.rand(N,device=dev); x=R()*.98+.01; y=R()*.98+.01; t=R()*P; r=.024*(1.85**R()); u=torch.full((N,),.6,device=dev); s=None; W=q['W2']*k2**2
if len(sys.argv)>8: z=np.load(sys.argv[8]); x,y,t,r,u=[torch.tensor(z[k],device=dev,dtype=torch.float32) for k in 'xytru']; s=float(z['s'])
a=torch.arange(M,device=dev,dtype=torch.float32)*math.pi; fm=q['tm']*math.pi; fn=q['tn']*math.pi
def batch(i,A):
    j=slice(i,i+B); cx,sx,cy,sy=[f(v[j][:,None]*a) for v,f in ((x,torch.cos),(x,torch.sin),(y,torch.cos),(y,torch.sin))]; E=torch.exp(-.5*r[j][:,None]**2*k2)*g_
    return j,cx[:,q['im']],sx[:,q['im']],cy[:,q['in_']],sy[:,q['in_']],E,A[j][:,None]
def wave(j,k): tau=torch.remainder(Tk[k]-t[j],P)[:,None]; ph=w_*tau; e=torch.exp(-gam*tau); S,C=torch.sin(ph),torch.cos(ph); return e*(Zr*S+Zi*C), e*(Zr*C-Zi*S)
def fwd(A):
    h=torch.zeros(K,len(g_),device=dev)
    for i in range(0,N,B):
        j,cx,_,cy,_,E,Aj=batch(i,A); X=cx*cy*E*Aj
        for k in range(K): h[k]-=(X*wave(j,k)[0]).sum(0)
    return h
if s is None: h=fwd(torch.ones(N,device=dev)); s=float(((G**2*W).sum()/(h**2*W).sum()).sqrt()*2)
w=W/(G**2*W).sum(); m1=torch.zeros(4,N,device=dev); m2=m1.clone(); lr=torch.tensor([.0015,.0015,.0025,.05],device=dev)[:,None]; t0=time.time()
for it in range(1,its+1):
    A=u*u*s; h=fwd(A); Q=2*w*(h-G); gr=torch.zeros(4,N,device=dev)
    for i in range(0,N,B):
        j,cx,sx,cy,sy,E,Aj=batch(i,A); I1=torch.zeros_like(E); I2=torch.zeros_like(E)
        for k in range(K): S_,C_=wave(j,k); I1+=Q[k]*S_; I2+=Q[k]*(w_*C_-gam*S_)
        E1=E*I1; gr[0,j]=(E1*sx*fm*cy).sum(1)*A[j]; gr[1,j]=(E1*cx*sy*fn).sum(1)*A[j]; gr[2,j]=(E*I2*cx*cy).sum(1)*A[j]; gr[3,j]=-(E1*cx*cy).sum(1)*2*u[j]*s
    m1=.9*m1+.1*gr; m2=.985*m2+.015*gr*gr; f=.03+.485*(1+math.cos(math.pi*it/its)); d=(.45 if len(sys.argv)>8 else 1)*f*lr*(m1/(1-.9**it))/((m2/(1-.985**it)).sqrt()+1e-12)
    x=(x-d[0]).clamp(.004,.996); y=(y-d[1]).clamp(.004,.996); t=torch.remainder(t-d[2],P); u=(u-d[3]).abs().clamp(max=4)
    if it%12==0 and it<its*.8: # drops that have shrunk away are re-aimed at wherever, whenever the pictures most want a push
        dead=torch.nonzero(u*u<.004*(u*u).max().clamp(max=4)).ravel(); n=min(len(dead),B*2)
        if n>20:
            C=B*4; cxx,cyy,ct,cr=torch.rand(C,device=dev)*.98+.01,torch.rand(C,device=dev)*.98+.01,torch.rand(C,device=dev)*P,.024*(1.85**torch.rand(C,device=dev)); want=torch.zeros(C,device=dev); Q=2*w*(fwd(u*u*s)-G)
            for i in range(0,C,B):
                j=slice(i,i+B); X=torch.cos(cxx[j][:,None]*a)[:,q['im']]*torch.cos(cyy[j][:,None]*a)[:,q['in_']]*torch.exp(-.5*cr[j][:,None]**2*k2)*g_
                for k in range(K): tau=torch.remainder(Tk[k]-ct[j],P)[:,None]; ph=w_*tau; want[j]+=(X*torch.exp(-gam*tau)*(Zr*torch.sin(ph)+Zi*torch.cos(ph))*Q[k]).sum(1)
            n=min(n,C//4); best=want.topk(n).indices; d_=dead[torch.randperm(len(dead),device=dev)[:n]]; x[d_],y[d_],t[d_],r[d_]=cxx[best],cyy[best],ct[best],cr[best]; u[d_]=.35*float(u[u>.05].median()); m1[:,d_]=0; m2[:,d_]=m2.median(1,keepdim=True).values
    if it%20==0 or it==its: print(it,round((((h-G)**2*W).sum()/(G**2*W).sum()).sqrt().item(),3),round(time.time()-t0,1),flush=True)
    if it%60==0 or it==its:
        c=lambda v:v.cpu().numpy(); np.savez(out+'.npz',x=c(x),y=c(y),t=c(t),r=c(r),u=c(u),s=s,A=c(u*u*s),P=P)
h=fwd(u*u*s); from scipy.ndimage import gaussian_filter as gf
cc=lambda a,b:np.corrcoef(gf(a,3).ravel(),gf(b,3).ravel())[0,1]; print('alive',int((u*u>.01*(u*u).max()).sum()),'likeness',[round(cc(np.sqrt(caustic(q,h[k])),np.sqrt(caustic(q,G[k]))),3) for k in (0,3,7,10)]); save([caustic(q,G[k]) for k in (0,3,7,10)],out+'_goal.png'); save([caustic(q,h[k]) for k in (0,3,7,10)],out+'.png')
