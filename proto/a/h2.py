from t import *
import torch.nn.functional as Fn
def K2of(M):
    K=(math.pi/L)**2*(torch.arange(M)[:,None]**2+torch.arange(M)[None]**2).float();K[0,0]=1;return K
def derivs(F,N):
    M=F.shape[0];a=torch.arange(M).float()*math.pi/L;x=(torch.arange(N)+.5)/N;o=math.pi*torch.outer(torch.arange(M).float(),x);C=torch.cos(o);S=torch.sin(o)
    return -(S*a[:,None]).T@F@C,-C.T@F@(S*a[:,None]),-(C*a[:,None]**2).T@F@C,-C.T@F@(C*a[:,None]**2),(S*a[:,None]).T@F@(S*a[:,None])
def solveh(t,M,c,N=192,it=25,om=.8,surface=False):
    F=torch.zeros(M,M);K2=K2of(M);x=(torch.arange(N)+.5)/N;tt=t.T[None,None]
    for i in range(it):
        hx,hy,hxx,hyy,hxy=derivs(F,N)
        X=x[:,None]-c*hx/L*(not surface);Y=x[None]-c*hy/L*(not surface)
        T=Fn.grid_sample(tt,torch.stack([X*2-1,Y*2-1],-1)[None],padding_mode='reflection',align_corners=False)[0,0]
        rhs=1-1/T.clamp_min(.05)+c*c*(hxx*hyy-hxy**2)
        G=-dct(rhs,M)/(c*K2);G[0,0]=0;F=F+om*(G-F)
    return F
if __name__=='__main__':
    from h import tgt
    rows=[]
    for name in('pearl','RAIN'):
      for M in(64,96,128):
        for hp in(5,9):
            c=.3;t=tgt(name,M,hp,1.4,.4);r=[t.numpy()]
            F=solveh(t,M,c)
            h=idct(F,1024);I=caustic_c(h.numpy(),c) if False else None
            import a;a.c=c;I=a.caustic(h.numpy());r.append(I)
            hx=derivs(F,256)[0];print(name,M,hp,'err',round(float(np.std(I-t.numpy())),3),'maxh',round(h.abs().max().item()*1e3,1),'slope',round(hx.std().item(),3))
            rows.append(r)
    sheet([sum(rows[i:i+3],[]) for i in(0,3,6,9)],'h.png')
