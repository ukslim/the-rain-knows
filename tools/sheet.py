import sys;from PIL import Image
out,cols,w,h,*f=sys.argv[1:];cols,w,h=int(cols),int(w),int(h)
s=Image.new('RGB',(cols*w,-(-len(f)//cols)*h))
for i,x in enumerate(f): s.paste(Image.open(x).convert('RGB').resize((w,h)),(i%cols*w,i//cols*h))
s.save(out)
