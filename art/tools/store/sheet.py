# Lays many pictures on one sheet, to choose from: python <repo>/art/tools/store/sheet.py sheet.png road5 joust   (run it in `lance-shots`)
import sys,glob,os
from PIL import Image,ImageDraw
d='shots/';fs=sorted(sum([glob.glob(d+p+'_*.png') for p in sys.argv[2:]],[]))
w,h=220,478;c=8;r=-(-len(fs)//c);o=Image.new('RGB',(w*c,(h+14)*r))
for i,f in enumerate(fs):
    x,y=i%c*w,i//c*(h+14);o.paste(Image.open(f).convert('RGB').resize((w-4,h)),(x,y+14));ImageDraw.Draw(o).text((x,y),os.path.basename(f)[:-4],fill='white')
o.save(sys.argv[1])
