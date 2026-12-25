exec(open('r.py').read().split('rows=[]')[0])
rows=[]
for name,M,nd,kw in(('pearl',96,4500,dict(rr=(.014,.035))),('pearl',96,4500,dict(rr=(.012,.02))),('pearl',96,4500,dict(rr=(.014,.03),floor=.2,gain=2)),('pearl',96,4500,dict(rr=(.014,.03),floor=.2,gain=2,stepsX=120)),('pearl',96,4500,dict(rr=(.014,.03),floor=.2,gain=2,Tspan=3.5,stepsX=300))):
    kw={**dict(floor=.35,Tspan=5),**kw};t,ims,_=run(name,M,nd,hp=8,verbose=False,**kw);rows.append([t]+ims);print(kw)
sheet(rows,'r2.png')
