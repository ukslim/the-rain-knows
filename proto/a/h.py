from t import *
def tgt(name,M,hp=5,gain=1.4,floor=.45):
    img=torch.tensor(target(name).copy());F=dct(img,M);a=torch.arange(M).float();k=torch.hypot(a[:,None],a[None])
    F=F*(1-torch.exp(-(k/hp)**2/2))*torch.exp(-(k/(M*.75))**4);t=idct(F,256);t=1+gain*t/t.abs().quantile(.98)*.8;t=t.clamp(floor,3);return t/t.mean()
