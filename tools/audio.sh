cd "$(dirname "$0")/.."; node tools/audio.mjs | grep -v vite; ffmpeg -y -loglevel error -f s16le -ar 48000 -ac 2 -i shots/tmp/rain.raw shots/tmp/rain.wav; ffmpeg -y -loglevel error -i shots/tmp/rain.wav -lavfi "showspectrumpic=s=1300x500:legend=1:scale=log:fscale=log:stop=16000" shots/tmp/spec.png
.venv/bin/python - <<'P'
import numpy as np
a=np.fromfile('shots/tmp/rain.raw','<i2').reshape(-1,2)/32768
for i in range(0,26):
    x=a[i*48000:(i+1)*48000];f=np.abs(np.fft.rfft(x.mean(1)))**2;fr=np.fft.rfftfreq(len(x),1/48000);print(i,'rms %.1f'%(20*np.log10(np.sqrt((x**2).mean())+1e-9)),'pk %.2f'%abs(x).max(),'cent %d'%((f*fr).sum()/f.sum()))
print('clip',(abs(a)>.99).sum(),'dc',a.mean(0))
P
