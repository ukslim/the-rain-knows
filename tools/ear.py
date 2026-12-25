# usage: ear.py file[@start-end] ...   AudioSet tags by PANNs Cnn14 (Kong et al. 2020)
import sys, csv, subprocess, numpy as np, torch, torch.nn as nn, torch.nn.functional as F
D='.venv/ear/' # Cnn14 weights (zenodo.org/records/3987831, unpacked to plain arrays by tools/unpack.py) and AudioSet labels. Not in git.
names=[r[2] for r in list(csv.reader(open(D+'labels.csv')))[1:]]; sd={k:torch.from_numpy(v) for k,v in np.load(D+'cnn14.npz').items()}
class B(nn.Module):
    def __init__(s,i,o): super().__init__(); s.conv1=nn.Conv2d(i,o,3,padding=1,bias=False); s.conv2=nn.Conv2d(o,o,3,padding=1,bias=False); s.bn1=nn.BatchNorm2d(o); s.bn2=nn.BatchNorm2d(o)
    def forward(s,x,p=2): x=F.relu(s.bn1(s.conv1(x))); x=F.relu(s.bn2(s.conv2(x))); return F.avg_pool2d(x,p)
class N(nn.Module):
    def __init__(s):
        super().__init__(); s.bn0=nn.BatchNorm2d(64); c=[1,64,128,256,512,1024,2048]
        for k in range(6): setattr(s,f'conv_block{k+1}',B(c[k],c[k+1]))
        s.fc1=nn.Linear(2048,2048); s.fc_audioset=nn.Linear(2048,527)
        s.re=sd['spectrogram_extractor.stft.conv_real.weight']; s.im=sd['spectrogram_extractor.stft.conv_imag.weight']; s.mel=sd['logmel_extractor.melW']
    def forward(s,w):
        w=F.pad(w[:,None],(512,512),mode='reflect'); p=F.conv1d(w,s.re,stride=320)**2+F.conv1d(w,s.im,stride=320)**2
        x=10*torch.log10((p.transpose(1,2)@s.mel).clamp(min=1e-10))[:,None]; x=s.bn0(x.transpose(1,3)).transpose(1,3)
        for k in range(6): x=getattr(s,f'conv_block{k+1}')(x,2 if k<5 else 1)
        x=x.mean(3); x=x.max(2)[0]+x.mean(2); e=F.relu(s.fc1(x)); return torch.sigmoid(s.fc_audioset(e)),e
net=N(); print('missing',[k for k in net.load_state_dict(sd,strict=False).missing_keys]) if any(True for k in net.load_state_dict(sd,strict=False).missing_keys) else None; net.eval()
def load(a):
    f,_,r=a.partition('@'); x=np.frombuffer(subprocess.run(['ffmpeg','-loglevel','error','-i',f,'-ac','1','-ar','32000','-f','f32le','-'],capture_output=True).stdout,'<f4')
    if r: p,q=map(float,r.split('-')); x=x[int(p*32000):int(q*32000)]
    return x
def tags(x,win=5.0,hop=2.5):
    w=int(win*32000); x=x/(np.sqrt((x**2).mean())+1e-9)*.06; x=np.pad(x,(0,max(0,w-len(x)))); W=np.stack([x[i:i+w] for i in range(0,len(x)-w+1,int(hop*32000))][:24])
    with torch.no_grad(): return net(torch.tensor(W.copy()))[0].mean(0).numpy()
WET=['Drip','Raindrop','Rain','Rain on surface','Water','Trickle, dribble','Pour','Splash, splatter','Stream','Liquid']
if __name__=='__main__':
    for a in sys.argv[1:]:
        p=tags(load(a)); o=np.argsort(-p)[:8]; print('\n'+a.split('/')[-1]); print('  heard:',', '.join(f'{names[i]} {p[i]:.2f}' for i in o)); print('  water:',' '.join(f'{n}={p[names.index(n)]:.2f}' for n in WET))
