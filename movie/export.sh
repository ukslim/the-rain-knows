#!/bin/sh
# The film as an ordinary video, with subtitles. usage: URL=http://localhost:…/ sh movie/export.sh <work dir> <out.mp4>   (serve a build whose movie/*.mp4 are the 1080p originals for best quality)
S=$1; O=$2; for p in 0 1 2; do PROFILE=$S/render$p node tools/render.mjs $S/part$p.mp4 $p 3 & done; wait
for p in 0 1 2; do echo "file '$S/part$p.mp4'"; done > $S/parts.txt
node -e "
const f=JSON.parse(require('fs').readFileSync('public/movie/film.json')),c=t=>{const m=Math.round(t*1000);return [m/3600000,m/60000%60,m/1000%60].map(x=>String(Math.floor(x)).padStart(2,'0')).join(':')+','+String(m%1000).padStart(3,'0')};let n=0,o='';
for(const l of f.lines)for(const [t,d,s] of l.parts){const k=Math.ceil(s.length/84),w=s.split(' ');for(let i=0;i<k;i++)o+=(++n)+'\n'+c(t+d*i/k)+' --> '+c(t+d*(i+1)/k-.01)+'\n'+w.slice(Math.round(w.length*i/k),Math.round(w.length*(i+1)/k)).join(' ')+'\n\n'}require('fs').writeFileSync('$O'.replace(/mp4$/,'srt'),o)"
ffmpeg -y -loglevel error -f concat -safe 0 -i $S/parts.txt -i $S/sound.wav -i ${O%.mp4}.srt -map 0:v -map 1:a -map 2 -c:v copy -c:a aac -b:a 192k -c:s mov_text -metadata:s:s:0 language=eng -metadata title="The Rain Knows: how it was made" -movflags +faststart "$O"; ls -la "$O"
