"""Cut Muybridge's plate into 11 aligned, cleaned frames."""
import numpy as np, sys
from PIL import Image, ImageFilter
P=np.asarray(Image.open('tools/assets/horse.jpg').convert('L')).astype(float); out=sys.argv[1]
X=[24,255,485,715]; Y=[26,177,327]; W,H=216,121; ims=[]
from scipy import ndimage as nd
for k in range(11):
    x,y=X[k%4],Y[k//4]; c=P[y:y+H,x:x+W]; m=nd.gaussian_filter(c,.6)<62; lab,n=nd.label(m); 
    if n: s=nd.sum(m,lab,range(1,n+1)); keep=lab==(1+np.argmax(s)); keep=nd.binary_dilation(keep,iterations=2)&m
    ys,xs=np.nonzero(keep); print(k,xs.min(),xs.max(),ys.min(),ys.max(),keep.sum()); ims.append((keep,xs,ys,c))
np.save(out+'/raw.npy',np.array([i[0] for i in ims])); Image.fromarray(np.vstack([np.hstack([ims[k][0]*255 for k in r]) for r in([0,1,2,3],[4,5,6,7],[8,9,10,10])]).astype('uint8')).save(out+'/frames.png')
N=192; k0=0.755*N/160  # one scale for all frames; align on the rider's head
for k,(m,xs,ys,c) in enumerate(ims):
    top=ys<ys.min()+9; hx=xs[top].mean(); im=np.zeros((480,480)); cy=int(240-62); cx=int(round(240-hx+16)); h,w=m.shape; im[cy:cy+h,cx:cx+w]=nd.binary_dilation(m,nd.generate_binary_structure(2,1))
    s=int(N/k0); a=Image.fromarray((im[240-s//2:240+s//2,240-s//2:240+s//2]*255).astype('uint8')).resize((N*2,N*2),Image.LANCZOS).filter(ImageFilter.GaussianBlur(2.2)).resize((N,N),Image.LANCZOS)
    a=np.asarray(a).astype('float32')/255; a.tofile(f'{out}/h{k:02d}.f32'); Image.fromarray((a*255).astype('uint8')).save(f'{out}/h{k:02d}.png')
