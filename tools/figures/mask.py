# The picture for the generator and its cut-out: the painted god on white, square.
import sys,numpy as np
from PIL import Image
from scipy import ndimage
import os
WORK=os.environ.get('HH_WORK',os.path.expanduser('~/hh-work')); ART=os.environ.get('HH_ART','/mnt/project-files/high-heavens/art')
os.makedirs(f'{WORK}/in2',exist_ok=True)
for n in sys.argv[1:]:
    a=np.asarray(Image.open(f'{ART}/{n}.png').convert('RGBA')).astype(np.float32); m=a[...,3]/255
    lab,c=ndimage.label(m>.5); s=ndimage.sum(m>.5,lab,range(1,c+1)); keep=np.isin(lab,1+np.where(s>s.max()*.004)[0]); m=m*ndimage.binary_dilation(keep,iterations=3)
    rgb=a[...,:3]*m[...,None]+255*(1-m[...,None]); ys,xs=np.where(m>.5); y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1; h,w=y1-y0,x1-x0; S=int(max(h,w)*1.1); y,x=(S-h)//2,(S-w)//2
    c=np.full((S,S,3),255,np.uint8); c[y:y+h,x:x+w]=rgb[y0:y1,x0:x1]; k=np.zeros((S,S),np.uint8); k[y:y+h,x:x+w]=m[y0:y1,x0:x1]*255
    Image.fromarray(c).resize((1024,1024),Image.LANCZOS).save(f'{WORK}/in2/{n}-art.png'); Image.fromarray(k).resize((1024,1024),Image.LANCZOS).save(f'{WORK}/in2/{n}-mask.png')
