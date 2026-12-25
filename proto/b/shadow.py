import time, numpy as np
from scipy import ndimage as ndi
from PIL import Image, ImageDraw, ImageFont
N=96; S=4; F='/System/Library/Fonts/Supplemental/'

# ---------- silhouettes (white=ink), cropped and stretched to fill the frame
def canvas(): im=Image.new('L',(400,400),0); return im,ImageDraw.Draw(im)
def fit(im):
    im=im.crop(im.getbbox()).resize((N-4,N-4),Image.LANCZOS)
    out=np.zeros((N,N),bool); out[2:-2,2:-2]=np.array(im)>127; return out
def text(s,font):
    im=Image.new('L',(1600,500),0); ImageDraw.Draw(im).text((50,20),s,255,ImageFont.truetype(F+font,300)); return fit(im)
def poly(pts):
    im,d=canvas(); d.polygon([tuple(p) for p in pts],fill=255); return fit(im)
def heart():
    t=np.linspace(0,2*np.pi,300)
    return poly(np.c_[200+11*16*np.sin(t)**3, 200-11*(13*np.cos(t)-5*np.cos(2*t)-2*np.cos(3*t)-np.cos(4*t))])
def star():
    a=np.arange(10)*np.pi/5; r=np.where(np.arange(10)%2,75,180)
    return poly(np.c_[200+r*np.sin(a),200-r*np.cos(a)])
def cat():
    im,d=canvas()
    d.ellipse((90,170,280,390),fill=255); d.ellipse((110,70,240,190),fill=255)
    d.polygon([(115,110),(115,20),(170,80)],fill=255); d.polygon([(235,110),(235,20),(180,80)],fill=255)
    d.line([(250,370),(330,360),(350,290),(320,230),(345,200)],fill=255,width=34,joint='curve')
    for x in (145,205): d.ellipse((x-13,110,x+13,135),fill=0)
    return fit(im)
def face():  # profile facing right
    return poly([(90,390),(105,300),(60,240),(55,150),(90,70),(170,30),(250,45),(290,100),(295,150),(285,170),(345,240),(300,252),(298,270),
                 (312,285),(292,296),(308,312),(288,325),(292,355),(270,375),(220,370),(215,390)])
def tree():
    im,d=canvas()
    d.polygon([(180,390),(188,230),(212,230),(225,390)],fill=255)
    for x,y,r in [(200,100,85),(120,160,70),(280,160,70),(160,210,55),(250,215,55),(135,95,50),(265,95,50)]: d.ellipse((x-r,y-r,x+r,y+r),fill=255)
    for a,b in [((195,300),(120,230)),((205,290),(285,225))]: d.line([a,b],fill=255,width=16)
    return fit(im)

# ---------- geometry. V[z,y,x], image row 0 = z top. front=(z,x) side=(z,y) top=(y,x)
def hull(f,s,t): return f[:,None,:] & s[:,:,None] & t[None,:,:]
def shadows(V): return V.any(1), V.any(2), V.any(0)
def missing(T,V): return [t & ~p for t,p in zip(T,shadows(V))]
def pct(M,T): return [100*m.sum()/t.sum() for m,t in zip(M,T)]

def repair(T):
    """make all target pixels reachable by adding the least-conspicuous ink to the other two views"""
    T=[t.copy() for t in T]
    for it in range(20):
        M=missing(T,hull(*T))
        if not any(m.sum() for m in M): break
        for v in range(3):
            M=missing(T,hull(*T))
            for a,b in np.argwhere(M[v]):
                f,s,t=T
                D=[ndi.distance_transform_edt(~x) for x in T] if False else dist
                if v==0: c=D[1][a,:]*~s[a,:]+D[2][:,b]*~t[:,b]; y=c.argmin(); s[a,y]=t[y,b]=True
                if v==1: c=D[0][a,:]*~f[a,:]+D[2][b,:]*~t[b,:]; x=c.argmin(); f[a,x]=t[b,x]=True
                if v==2: c=D[0][:,b]*~f[:,b]+D[1][:,a]*~s[:,a]; z=c.argmin(); f[z,b]=s[z,a]=True
    return T

def sparsify(H,rng,radii=(2.6,2.0,1.4,0)):
    """greedy set cover of the hull's shadows by random chunks, big ones first; chunks keep a 1-voxel gap"""
    lab=np.zeros(H.shape,int); blocked=np.zeros(H.shape,bool); need=list(shadows(H)); n=0
    cand=np.argwhere(H)
    for r in radii:
        R=int(r); o=np.argwhere(np.ones((2*R+1,)*3))-R
        o=o[(o**2).sum(1)<=r*r] if r else np.zeros((1,3),int)
        thresholds=[.8,.55,.35] if r else [None]
        for th in thresholds:
            for c in cand[rng.permutation(len(cand))[:len(cand) if r==0 else 150000]]:
                z,y,x=c
                if not(need[0][z,x] or need[1][z,y] or need[2][y,x]): continue
                p=c+o
                if r:  # irregular fragment
                    p=p[rng.random(len(p))<.8]
                    p=p[((p>=0)&(p<N)).all(1)]
                    p=p[H[tuple(p.T)]&~blocked[tuple(p.T)]]
                    if len(p)<3: continue
                zz,yy,xx=p.T
                gain=len(set(zip(zz[need[0][zz,xx]],xx[need[0][zz,xx]])))+len(set(zip(zz[need[1][zz,yy]],yy[need[1][zz,yy]])))+len(set(zip(yy[need[2][yy,xx]],xx[need[2][yy,xx]])))
                if r and gain < th*3*len(p)**(2/3)*1.2: continue
                n+=1; lab[zz,yy,xx]=n
                need[0][zz,xx]=False; need[1][zz,yy]=False; need[2][yy,xx]=False
                q=np.clip((p[:,None,:]+CUBE[None]).reshape(-1,3),0,N-1); blocked[tuple(q.T)]=True
    return lab>0
CUBE=np.argwhere(np.ones((3,3,3)))-1

# ---------- rendering: cube faces, painter's algorithm, orthographic
def render(V,az,el,size=576):
    az,el=np.radians(az),np.radians(el)
    fwd=np.array([np.cos(el)*np.sin(az),np.cos(el)*np.cos(az),-np.sin(el)])  # xyz, z up
    right=np.array([np.cos(az),-np.sin(az),0]); up=np.cross(right,fwd)
    z,y,x=np.nonzero(V); P=np.c_[x,y,N-1-z]-N/2+.5
    k=size/(N*1.65); light=np.array([-.4,-.7,.6]); light/=np.linalg.norm(light)
    faces=[]
    for a in range(3):
        nv=np.zeros(3); nv[a]=-np.sign(fwd[a]) or 1
        u,w=np.eye(3)[(a+1)%3],np.eye(3)[(a+2)%3]
        q=np.array([nv+i*u+j*w for i,j in ((-1,-1),(1,-1),(1,1),(-1,1))])*.5
        faces.append((np.c_[q@right,-q@up]*k, .25+.75*max(0,nv@light)))
    base=np.c_[P@right,-P@up]*k+size/2; depth=P@fwd
    dn=(depth-depth.min())/(np.ptp(depth)+1e-9)
    im=Image.new('RGB',(size,size),(238,236,232)); d=ImageDraw.Draw(im)
    for i in np.argsort(-depth):
        for q,sh in faces:
            c=sh*(1-.35*dn[i])
            d.polygon([tuple(v) for v in base[i]+q],fill=(int(225*c),int(200*c),int(175*c)))
    return im

def pic(mask,miss=None):
    a=np.full((N,N,3),245,np.uint8); a[mask]=(25,25,25)
    if miss is not None: a[miss]=(230,40,40)
    return Image.fromarray(a).resize((N*S,N*S),Image.NEAREST)

def run(name,T):
    global dist
    T0=T; rng=np.random.default_rng(1); t0=time.time()
    raw=missing(T,hull(*T))
    dist=[ndi.distance_transform_edt(~x) for x in T]
    T=repair(T); extra=[100*(a&~b).sum()/b.sum() for a,b in zip(T,T0)]
    H=hull(*T); V=sparsify(H,rng); dt=time.time()-t0
    assert all((p==t).all() or not (t&~p).any() for p,t in zip(shadows(V),T))
    lab,nc=ndi.label(V,np.ones((3,3,3))); sizes=np.bincount(lab.ravel())[1:]
    stats=(f"{name}: raw missing % {[round(float(v),1) for v in pct(raw,T0)]} | ink added % {[round(float(v),1) for v in extra]} | "
           f"{dt:.0f}s | fragments {nc} (median {int(np.median(sizes))} vox) | voxels {V.sum()} of hull {H.sum()} ({100*V.mean():.1f}% of cube)")
    print(stats,flush=True)
    W=N*S; out=Image.new('RGB',(3*W+40,3*W+110),'white'); d=ImageDraw.Draw(out); font=ImageFont.truetype(F+'Arial.ttf',18)
    labels=['front','side','top']; sh=shadows(V)
    for i in range(3):
        x=i*(W+20)
        d.text((x,5),f'target {labels[i]} (red: unreachable by plain hull)',0,font); out.paste(pic(T0[i],raw[i]),(x,30))
        d.text((x,W+40),f'achieved shadow {labels[i]} (red: added ink)',0,font); out.paste(pic(sh[i],sh[i]&~T0[i]),(x,W+65))
    big=[render(V,37,24),render(V,58,12),render(V,22,45)]
    for i,b in enumerate(big):
        out.paste(b.resize((W,W),Image.LANCZOS),(i*(W+20),2*W+100))
    d.text((0,2*W+75),'oblique renders (az/el 37/24, 58/12, 22/45)',0,font)
    out.save(f'/Users/john.hartnup/git/anything/proto/b/{name}.png'); render(V,37,24,900).save(f'/Users/john.hartnup/git/anything/proto/b/{name}_oblique.png')

run('abc',[text(c,'Arial Black.ttf') for c in 'ABC'])
run('heart_star_cat',[heart(),star(),cat()])
run('rain_face_tree',[text('RAIN','Impact.ttf'),face(),tree()])
