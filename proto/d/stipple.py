"""Blue-noise stipple of the mask, density = shading. usage: stipple.py out n tilt width cut gamma"""
import sys,numpy as np,math; from PIL import Image; from scipy.spatial import cKDTree
S='/private/tmp/claude-502/s/509022688424/scratchpad/'; out=sys.argv[1]; n=int(sys.argv[2]); tilt,width,cut,gam=map(float,sys.argv[3:7]); rng=np.random.default_rng(3)
Z=np.load(S+'mask.npz'); P=Z['P'].astype('f8')/293; I=Z['I'].astype(int); a=math.radians(tilt); R=np.array([[1,0,0],[0,math.cos(a),-math.sin(a)],[0,math.sin(a),math.cos(a)]]); P=P@R.T; P*=width/np.ptp(P[:,0])
A,B,C=P[I[:,0]],P[I[:,1]],P[I[:,2]]; nr=np.cross(B-A,C-A); ar=np.linalg.norm(nr,axis=1); nr/=ar[:,None]+1e-12
def samp(m,w): f=rng.choice(len(ar),m,p=w/w.sum()); u=rng.random((m,2)); k=u.sum(1)>1; u[k]=1-u[k]; return A[f]+u[:,:1]*(B-A)[f]+u[:,1:]*(C-A)[f],f
D,f=samp(400000,ar); N=nr[f]
# smooth normals a little and find cavities: height of a point under the local average surface
t=cKDTree(D); _,k=t.query(D,k=60,workers=-1); Nm=N[k].mean(1); Nm/=np.linalg.norm(Nm,axis=1)[:,None]+1e-9; _,k2=t.query(D,k=600,workers=-1) if False else (0,k)
from scipy.spatial import cKDTree as T
big=D[rng.choice(len(D),60000,False)]; tb=T(big); _,kb=tb.query(D,k=400,workers=-1); cav=((big[kb].mean(1)-D)*Nm).sum(1)/width
lam=np.clip(Nm@np.array([-.50,.62,.60]),0,1); front=np.clip((Nm[:,2]+.25)/.7,0,1); tone=(.10+.90*lam)*np.clip(1-cav*38,.12,1.5)*front
z=D[:,2]; zc=z.max()-cut*np.ptp(z); tone=np.where(z>zc,tone,0)*np.clip((z-zc)/(.12*width),0,1); tone=np.clip(tone,0,1.3)**gam
# weighted sample elimination, the quick way: dart throwing with a radius that follows tone, radius scaled until n fit
def darts(s):
    o=rng.permutation(np.nonzero(tone>.02)[0][:]); r=s/np.sqrt(tone+1e-6); keep=[]; cell=s*1.0; G={}; 
    X=D[o]; key=np.floor(X/ (s*1.5)).astype(int)
    for q,(p,c,i) in enumerate(zip(X,map(tuple,key),o)):
        ri=min(r[i],s*3); m=int(math.ceil(ri/(s*1.5))); ok=True
        for dx in range(-m,m+1):
            for dy in range(-m,m+1):
                for dz in range(-m,m+1):
                    for p2 in G.get((c[0]+dx,c[1]+dy,c[2]+dz),()):
                        if (p[0]-p2[0])**2+(p[1]-p2[1])**2+(p[2]-p2[2])**2<ri*ri: ok=False; break
                    if not ok: break
                if not ok: break
            if not ok: break
        if ok: G.setdefault(c,[]).append(tuple(p)); keep.append(i)
    return np.array(keep)
s=.022*width/2*math.sqrt(6000/n); 
sub=rng.random(len(D))<.35; tone=np.where(sub,tone,0)
for _ in range(2): K=darts(s); s*=math.sqrt(len(K)/n)
K=darts(s); print(len(K)); pts=D[K]; pn=Nm[K]; tn=tone[K]; base=pts[:,1].min(); print('size',np.ptp(pts,0))
np.savez(out+'.npz',p=pts,n=pn,tone=tn,D=D[tone>.02],DN=Nm[tone>.02])
def view(az,sz=560):
    c,sn=math.cos(az),math.sin(az); X=pts[:,0]*c-pts[:,2]*sn; dep=pts[:,0]*sn+pts[:,2]*c; q=2; im=np.zeros((sz*q,sz*q)); nz=pn[:,0]*sn+pn[:,2]*c; cx=(X.max()+X.min())/2; cy=(pts[:,1].max()+pts[:,1].min())/2
    px=((X-cx)/3+.5)*sz*q; py=(.5-(pts[:,1]-cy)/3)*sz*q; b=np.where(nz>-.1,1.,.15)*(.35+.65*np.minimum(tn,1)); r=3
    for dx in range(-r,r+1):
        for dy in range(-r,r+1):
            e=dx*dx+dy*dy
            if e<=r*r: np.maximum.at(im,((py+dy).astype(int).clip(0,sz*q-1),(px+dx).astype(int).clip(0,sz*q-1)),b*(1-e/14))
    return np.asarray(Image.fromarray((im*255).astype('uint8')).resize((sz,sz),Image.BOX))
Image.fromarray(np.hstack([view(0),view(.55),view(1.2)])).save(out+'.png')
