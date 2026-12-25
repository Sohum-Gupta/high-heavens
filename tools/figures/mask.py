# The picture for the generator and its cut-out: the painted god on white, square.
# edits.json can hold, per god and in pixels of the painting: `keep`, an outline that
# leaves out what the card cut off, and `face`, a circle [x, y, radius] whose colours
# must not show up on the back of the head, and `rods`: spears and staffs as
# [x1, y1, x2, y2, half their width], which the generator often breaks into pieces.
import sys,json,numpy as np
from PIL import Image,ImageDraw
from scipy import ndimage
import os
WORK=os.environ.get('HH_WORK',os.path.expanduser('~/hh-work')); ART=os.environ.get('HH_ART','/mnt/project-files/high-heavens/art')
os.makedirs(f'{WORK}/in2',exist_ok=True)
E=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'edits.json')))
for n in sys.argv[1:]:
    a=np.asarray(Image.open(f'{ART}/{n}.png').convert('RGBA')).astype(np.float32); m=a[...,3]/255
    edit=E.get(n,{})
    if 'keep' in edit:
        k=Image.new('L',(a.shape[1],a.shape[0])); ImageDraw.Draw(k).polygon([tuple(p) for p in edit['keep']],fill=255); m=m*ndimage.gaussian_filter(np.asarray(k)/255.,1.5)
    lab,c=ndimage.label(m>.5); s=ndimage.sum(m>.5,lab,range(1,c+1)); keep=np.isin(lab,1+np.where(s>s.max()*.004)[0]); m=m*ndimage.binary_dilation(keep,iterations=3)
    rgb=a[...,:3]*m[...,None]+255*(1-m[...,None]); ys,xs=np.where(m>.5); y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1; h,w=y1-y0,x1-x0; S=int(max(h,w)*1.25); y,x=(S-h)//2,(S-w)//2
    c=np.full((S,S,3),255,np.uint8); c[y:y+h,x:x+w]=rgb[y0:y1,x0:x1]; k=np.zeros((S,S),np.uint8); k[y:y+h,x:x+w]=m[y0:y1,x0:x1]*255
    Image.fromarray(c).resize((1024,1024),Image.LANCZOS).save(f'{WORK}/in2/{n}-art.png'); Image.fromarray(k).resize((1024,1024),Image.LANCZOS).save(f'{WORK}/in2/{n}-mask.png')
    f=edit.get('face'); at=lambda X,Y:[(X-x0+x)/S,(Y-y0+y)/S]
    json.dump(dict(face=[*at(*f[:2]),f[2]/S] if f else None,rods=[[*at(*r[:2]),*at(*r[2:4]),r[4]/S] for r in edit.get('rods',[])]),open(f'{WORK}/in2/{n}.json','w'))
