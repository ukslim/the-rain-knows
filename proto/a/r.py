import a,t as tm
tm.H=1.2;tm.c=a.c=.3
from h2 import *; from h import tgt
tm.hstar=lambda t,M:solveh(t,M,.3)
import inspect
src=inspect.getsource(tm.run)
src=src.replace("F=F*(1-torch.exp(-(k/hp)**2/2))*torch.exp(-(k/(M*.75))**4);t=idct(F,256);t=1+gain*t/t.abs().quantile(.98)*.8;t=t.clamp(floor,3);t/=t.mean()","t=TG(name,M,hp,gain,floor)")
ns=dict(vars(tm));ns['TG']=tgt;exec(src,ns);run=ns['run']
rows=[]
for name,M,nd,kw in(('pearl',64,3000,{}),('pearl',80,5000,{}),('pearl',96,7000,{}),('pearl',96,7000,dict(lam=1e-2)),('RAIN',80,4000,{})):
    t,ims,_=run(name,M,nd,hp=8,floor=.35,Tspan=5,**kw);rows.append([t]+ims);print(kw)
sheet(rows,'r.png')
