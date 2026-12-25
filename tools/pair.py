# crop the same region of before/after stills side by side. usage: pair.py name x y w h out
import sys; from PIL import Image
n,x,y,w,h,o=sys.argv[1],*map(int,sys.argv[2:6]),sys.argv[6]
a=[Image.open(f'shots/tmp/{t}-{n}.png').convert('RGB').crop((x,y,x+w,y+h)).resize((w*2,h*2),0) for t in('before','after')]
c=Image.new('RGB',(w*4+10,h*2)); c.paste(a[0],(0,0)); c.paste(a[1],(w*2+10,0)); c.save(o)
