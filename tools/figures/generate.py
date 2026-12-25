# From a picture of a god (in2/NAME.png in the work folder) to a volume (NAME-vol.npy)
# that holds its shape: positive is outside. About 5 minutes on 4 processor cores.
import sys,time,os
TRIPO=os.environ.get('HH_TRIPOSG',os.path.expanduser('~/TripoSG')); sys.path.insert(0,TRIPO)
import numpy as np, torch
from PIL import Image
from scipy import ndimage
torch.cuda.empty_cache=lambda:None
torch.set_num_threads(os.cpu_count())
from triposg.pipelines.pipeline_triposg import TripoSGPipeline
W=f'{TRIPO}/w'; OUT=os.environ.get('HH_WORK',os.path.expanduser('~/hh-work'))
steps=int(os.environ.get('STEPS',25)); R=int(os.environ.get('RES',448))
def main(names):
    t=time.time(); pipe=TripoSGPipeline.from_pretrained(W,torch_dtype=torch.bfloat16); print('load',time.time()-t,flush=True)
    see=int(os.environ.get('SEE',224))  # the size at which the picture is looked at
    if see!=224:
        e=pipe.feature_extractor_dinov2; e.size={'shortest_edge':see}; e.crop_size={'height':see,'width':see}
    vae=pipe.vae
    for name in names:
        t=time.time(); img=Image.open(f'{OUT}/in2/{name}.png').convert('RGB'); name+=os.environ.get('TAG','')
        box={}
        orig=vae.decode
        import triposg.pipelines.pipeline_triposg as P
        def grab(func,device,**k): box['f']=func; return [(np.zeros((3,3),np.float32),np.array([[0,1,2]]))]
        P.hierarchical_extract_geometry=grab
        with torch.no_grad():
            old=f'{OUT}/{name}-latents.pt'
            if os.path.exists(old) and not os.environ.get('AGAIN'):  # only the grid, from an earlier run
                lat=torch.load(old); box['f']=lambda x:vae.decode(lat,sampled_points=x).sample
            else: pipe(image=img,generator=torch.Generator().manual_seed(int(os.environ.get('SEED',42))),num_inference_steps=steps,guidance_scale=7.0)
            print(name,'denoise',time.time()-t,flush=True)
            f=box['f']; B=1.005
            if not os.path.exists(old) or os.environ.get('AGAIN'): torch.save(dict(zip(f.__code__.co_freevars,f.__closure__))['latents'].cell_contents.clone(),old)
            q=lambda p:torch.cat([f(torch.from_numpy(x).to(torch.bfloat16)[None])[0,:,0].float() for x in np.array_split(p,max(1,len(p)//60000))]).numpy()
            ax=lambda n:np.linspace(-B,B,n+1)
            # Start fine enough that no spear slips between the points.
            n=R//4; g=np.stack(np.meshgrid(*[ax(n)]*3,indexing='ij'),-1).astype(np.float32); v=q(g.reshape(-1,3)).reshape([n+1]*3)
            while n<R:
                fine=ndimage.zoom(v,(2*n+1)/(n+1),order=1,grid_mode=False); n*=2
                s=fine>0; it=3 if n<R else 1; edge=ndimage.binary_dilation(s,iterations=it)&~ndimage.binary_erosion(s,iterations=it)
                if n<R: edge|=s&(fine<np.percentile(fine[s],5))  # nearly touched: something thin may be there
                idx=np.argwhere(edge); fine[edge]=q((idx/n*2*B-B).astype(np.float32)); v=fine
                print('  grid',n,len(idx),time.time()-t,flush=True)
        np.save(f'{OUT}/{name}-vol.npy',v.astype(np.float16))
        print(name,'done',time.time()-t,flush=True)
if __name__=='__main__': main(sys.argv[1:])
