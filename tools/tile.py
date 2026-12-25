# usage: tile.py out cols w name...   (shots/tmp names)
import sys; from PIL import Image
o,c,w=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); a=[Image.open(f'shots/tmp/{n}.png').convert('RGB') for n in sys.argv[4:]]; h=a[0].height*w//a[0].width; t=Image.new('RGB',(c*w,-(-len(a)//c)*h)); [t.paste(i.resize((w,h),Image.LANCZOS),(k%c*w,k//c*h)) for k,i in enumerate(a)]; t.save(o)
