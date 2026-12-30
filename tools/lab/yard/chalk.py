# How far cream and yellow chalk stand out from the ground on a page seen from above: chalk.py picture...
import sys
from PIL import Image
from collections import Counter
def lin(c): c/=255; return c/12.92 if c<=.03928 else ((c+.055)/1.055)**2.4
def L(c): return .2126*lin(c[0])+.7152*lin(c[1])+.0722*lin(c[2])
def cr(a,b): a,b=sorted((L(a),L(b)),reverse=True); return (a+.05)/(b+.05)
for f in sys.argv[1:]:
    im=Image.open(f).convert('RGB'); w,h=im.size; k=w/780
    im=im.crop((0,0,int(400*k),h)).resize((400,360),Image.BOX); d=im.tobytes()
    v=sorted(cr(d[i:i+3],(0xea,0xdf,0xc8)) for i in range(0,len(d),3) if L(d[i:i+3])<.45)
    y=sorted(cr(d[i:i+3],(0xe6,0xa6,0x31)) for i in range(0,len(d),3) if L(d[i:i+3])<.45)
    print(f, 'cream: middle %.1f, weakest twentieth %.1f'%(v[len(v)//2],v[len(v)//20]),'| yellow: %.1f, %.1f'%(y[len(y)//2],y[len(y)//20]))
