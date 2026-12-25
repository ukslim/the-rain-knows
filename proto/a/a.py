import numpy as np, time, sys
from PIL import Image, ImageDraw, ImageFont, ImageOps
rng=np.random.default_rng(1)
L=2.4;H=.3;g=9.81;sig=7.3e-5;c=H*.25
def modes(M):
    m,n=np.meshgrid(np.arange(M),np.arange(M),indexing='ij');ok=(m*m+n*n<M*M)&(m+n>0)
    return m[ok],n[ok]
def grid_eval(coef,m,n,M,N):
    x=(np.arange(N)+.5)/N; C=np.cos(np.pi*np.outer(np.arange(M),x)).astype('f4')
    G=np.zeros((M,M),'f4');G[m,n]=coef
    return C.T@G@C
def analyse(img,m,n,M):
    N=img.shape[0];x=(np.arange(N)+.5)/N;C=np.cos(np.pi*np.outer(np.arange(M),x)).astype('f4')
    F=C@img.astype('f4')@C.T/N/N*np.outer(np.where(np.arange(M)>0,2,1),np.where(np.arange(M)>0,2,1))
    return F[m,n]
def target(name,N=256):
    if name=='pearl':
        im=Image.open('pearl.jpg').convert('L');w,h=im.size;s=int(w*.8);im=im.crop((int(w*.08),int(h*.1),int(w*.08)+s,int(h*.1)+s)).resize((N,N))
        a=np.asarray(ImageOps.autocontrast(im,2),'f4')/255
    else:
        im=Image.new('L',(N,N),0);d=ImageDraw.Draw(im);f=ImageFont.truetype('/System/Library/Fonts/Supplemental/Georgia Bold.ttf',N//3)
        d.text((N/2,N/2),name,font=f,fill=255,anchor='mm');a=np.asarray(im,'f4')/255
    return a.T # index x,y
def caustic(h,N=256,S=4):
    # h coef function on fine grid -> photon splat
    n=h.shape[0];d=L/n
    hx=np.gradient(h,d,axis=0);hy=np.gradient(h,d,axis=1)
    x=(np.arange(n)+.5)*d;X=x[:,None]-c*hx;Y=x[None,:]-c*hy
    I=np.zeros((N,N));u=X/L*N-.5;v=Y/L*N-.5;iu=np.floor(u).astype(int);iv=np.floor(v).astype(int);fu=u-iu;fv=v-iv
    for a in(0,1):
        for b in(0,1):
            ii=iu+a;jj=iv+b;k=(ii>=0)&(ii<N)&(jj>=0)&(jj<N)
            np.add.at(I,(ii[k],jj[k]),(np.where(a,fu,1-fu)*np.where(b,fv,1-fv))[k])
    return I*(N/n)**2
class Sys:
    def __init__(s,M,nd,Tspan,r,seed=1):
        s.M=M;s.m,s.n=modes(M);s.k=np.pi*np.hypot(s.m,s.n)/L
        s.w=np.sqrt((g*s.k+sig*s.k**3)*np.tanh(s.k*H));s.gam=.25+8e-5*s.k**2
        s.amp=c*s.k**2*np.exp(-(s.k*r)**2/2)*s.k*np.tanh(s.k*H)/s.w
        q=np.random.default_rng(seed);s.x=q.random(nd);s.y=q.random(nd);s.tau=.04+(Tspan-.04)*q.random(nd)**1.5
    def A(s,x=None,y=None,tau=None):
        x=s.x if x is None else x
        px=np.cos(np.pi*np.outer(x,np.arange(s.M))).astype('f4');py=np.cos(np.pi*np.outer(s.y,np.arange(s.M))).astype('f4')
        t=s.tau[:,None]
        return (px[:,s.m]*py[:,s.n]*(s.amp*np.sin(s.w*t)*np.exp(-s.gam*t)).astype('f4'))
def fista(A,b,W,it=80,nn=True,lam=0):
    A=A*W;b=b*W
    v=rng.random(A.shape[0]).astype('f4')
    for _ in range(12): v=A@(v@A);l=np.linalg.norm(v);v/=l
    a=np.zeros(A.shape[0],'f4');z=a.copy();t=1
    for i in range(it):
        gr=A@(z@A-b)+lam*z
        an=z-gr/(l*1.02+lam)
        if nn:an=np.maximum(an,0)
        tn=(1+np.sqrt(1+4*t*t))/2;z=an+(t-1)/tn*(an-a);a=an;t=tn
    return a,np.linalg.norm(a@A-b)/np.linalg.norm(b)
if __name__=='__main__':
    out=[]
    for name in ('pearl','RAIN'):
        for M,nd,T in((64,3000,6),(64,6000,6),(96,6000,6),(96,10000,8)):
            s=Sys(M,nd,T,.008);img=target(name);t=.35+1.5*img;t/=t.mean()
            b=analyse(t,s.m,s.n,M);W=np.sqrt(np.where(s.m>0,.5,1)*np.where(s.n>0,.5,1)).astype('f4')
            A=s.A();t0=time.time();a,res=fista(A,b,W,100,True)
            u=a@A;hc=u/(c*s.k**2)
            h=grid_eval(-hc*-1,s.m,s.n,M,1024);I=caustic(h)
            sl=np.gradient(h,L/1024,axis=0)
            print(name,M,nd,T,'res',round(float(res),3),'active',(a>1e-3*a.max()).sum(),'t',round(time.time()-t0,1),'maxh mm',round(1e3*abs(h).max(),1),'rms slope',round(float(sl.std()),3),'amax/mean',round(float(a.max()/a.mean()),1),flush=True)
            out.append(I)
    R=[np.concatenate([np.clip(o.T/2.2,0,1) for o in out[i:i+4]],1) for i in(0,4)]
    Image.fromarray((255*np.concatenate(R)**(1/2.2)).astype('u1')).save('out.png')
