# Legacy torch checkpoint -> npz, allowing nothing but tensors through the unpickler.
import pickle, collections, numpy as np
DT={'FloatStorage':np.float32,'LongStorage':np.int64,'DoubleStorage':np.float64}; st={}
class S: 
    def __init__(s,dt,key,n): s.dt,s.key,s.n,s.a=dt,key,n,None
def rebuild(s,off,size,stride,*_): return ('T',s,off,size,stride)
class U(pickle.Unpickler):
    def find_class(self,m,n):
        if (m,n)==('collections','OrderedDict'): return collections.OrderedDict
        if (m,n)==('torch._utils','_rebuild_tensor_v2'): return rebuild
        if m=='torch' and n in DT: return DT[n]
        raise pickle.UnpicklingError(f'refused {m}.{n}')
    def persistent_load(self,p):
        assert p[0]=='storage'; return st.setdefault(p[2],S(p[1],p[2],p[4]))
f=open('.venv/ear/Cnn14.pth','rb'); print([U(f).load() for _ in range(3)][:2]); obj=U(f).load(); keys=U(f).load()
for k in keys:
    n=int(np.frombuffer(f.read(8),'<i8')[0]); s=st[k]; s.a=np.frombuffer(f.read(n*np.dtype(s.dt).itemsize),s.dt)
out={}
for k,(_,s,off,size,stride) in obj['model'].items():
    it=s.a.itemsize; out[k]=np.lib.stride_tricks.as_strided(s.a[off:],size,[x*it for x in stride]).copy() if size else s.a[off:off+1].reshape(()).copy()
np.savez('.venv/ear/cnn14.npz',**out); print(len(out),'tensors')
