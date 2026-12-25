# From a TripoSG volume made from a painting to a painted figure for the table.
#   python bake2.py OUTDIR name[=volume] ...
# The painting is laid back onto the front of the model as a sharp texture; the
# sides and the back take their colours from the nearest painted places.
import sys,os,json,subprocess
import numpy as np, trimesh, pymeshlab, cv2
from PIL import Image
from scipy import ndimage, optimize
from scipy.spatial import cKDTree
from skimage import measure
OUT=os.environ.get('HH_WORK',os.path.expanduser('~/hh-work')); FACES=int(os.environ.get('FACES',60000)); TALL=3.0; N=1024
def rot(a,b):
    ca,sa,cb,sb=np.cos(a),np.sin(a),np.cos(b),np.sin(b)
    return np.array([[1,0,0],[0,cb,-sb],[0,sb,cb]])@np.array([[ca,0,sa],[0,1,0],[-sa,0,ca]])
def project(p,k):
    """Picture places (0..1, y down) and depth (bigger is nearer)."""
    yaw,pitch,persp,size,x,y=k; q=p@rot(yaw,pitch).T; s=size/(1-persp*q[:,2])
    return np.stack([.5+x+q[:,0]*s,.5+y-q[:,1]*s],1),q[:,2]
def mask_of(uv,n):
    m=np.zeros((n,n),bool); i=np.clip((uv*n).astype(int),0,n-1); m[i[:,1],i[:,0]]=True
    return ndimage.binary_closing(m,iterations=1)
def fit(p,want):
    n=256; w=np.asarray(Image.fromarray((want*255).astype(np.uint8)).resize((n,n),Image.BOX))>127
    pts=p[np.random.default_rng(1).choice(len(p),min(len(p),160000),replace=False)]
    dw=ndimage.distance_transform_edt(~w)-ndimage.distance_transform_edt(w)
    def iou(k):
        m=mask_of(project(pts,k)[0],n); return (m&w).sum()/max(1,(m|w).sum())
    def loss(k):
        m=mask_of(project(pts,k)[0],n); d=ndimage.distance_transform_edt(~m)-ndimage.distance_transform_edt(m)
        return 1-(m&w).sum()/max(1,(m|w).sum())+.02*np.abs(np.clip(d,-12,12)-np.clip(dw,-12,12)).mean()
    ys,xs=np.where(w); best=None
    for yaw in (0,np.pi/2,np.pi,-np.pi/2):
        k=[yaw,0,.1,.5,0,0]; uv=project(pts,k)[0]; lo,hi=uv.min(0),uv.max(0)
        s=(ys.max()-ys.min())/n/(hi[1]-lo[1]); c=(lo+hi)/2-.5
        k=[yaw,0,.1,.5*s,(xs.max()+xs.min())/2/n-.5-c[0]*s,(ys.max()+ys.min())/2/n-.5-c[1]*s]
        l=loss(k); best=min(best or (9,),(l,k),key=lambda z:z[0])
        print('   turn',round(yaw,2),'overlap',round(iou(k),3))
    k=np.array(best[1])
    for step in (1,.3):
        S=np.vstack([k]+[k+np.eye(6)[i]*[.12,.1,.1,.02,.02,.02][i]*step for i in range(6)])
        k=optimize.minimize(loss,k,method='Nelder-Mead',options=dict(initial_simplex=S,maxfev=260)).x
    print('   camera',k.round(3),'overlap',round(iou(k),3),flush=True); return k
def fill(im,m):
    """Spreads the colours past the edge of the painting."""
    i=ndimage.distance_transform_edt(~m,return_distances=False,return_indices=True); f=im[i[0],i[1]]
    soft=cv2.GaussianBlur(f,(0,0),5); return np.where(m[...,None],f,soft)
def bake(spec,to):
    name,_,vol=spec.partition('='); vol=vol or f'{name}-art'
    v=np.load(f'{OUT}/{vol}-vol.npy').astype(np.float32); v=-v if v[0,0,0]>0 else v; n=v.shape[0]-1
    # A little fatter, or thin cloth gets holes: the distance to the skin, moved out.
    v=np.clip(v,-3,3);
    solid=v<0; closed=ndimage.binary_closing(solid,ndimage.generate_binary_structure(3,1),iterations=int(os.environ.get('CLOSE',2))); v=np.where(closed&~solid,-.35,v)
    ve,fa,_,_=measure.marching_cubes(v,0); unit=2*1.005/n; ve=ve*unit-1.005
    ms=pymeshlab.MeshSet(); ms.add_mesh(pymeshlab.Mesh(ve.astype(float),fa)); ms.meshing_remove_connected_component_by_face_number(mincomponentsize=int(os.environ.get('CRUMB',3000)))
    ms.apply_coord_taubin_smoothing(stepsmoothnum=3); full=ms.current_mesh().vertex_matrix()
    ms.meshing_decimation_quadric_edge_collapse(targetfacenum=FACES,preservenormal=True); m=ms.current_mesh(); p=m.vertex_matrix(); f=m.face_matrix()
    mesh=trimesh.Trimesh(p,f,process=False)
    if mesh.volume<0: f=f[:,::-1]; mesh=trimesh.Trimesh(p,f,process=False)
    occ=(v>0).astype(np.float32); soft=ndimage.gaussian_filter(np.clip(v,-1,1),.8); at=lambda a,x:ndimage.map_coordinates(a,((x+1.005)/unit).T,order=1)
    g=np.stack([at(ndimage.sobel(soft,axis=a),p) for a in range(3)],1); nrm=-g/(np.linalg.norm(g,axis=1,keepdims=True)+1e-9)
    vn=mesh.vertex_normals; bad=(nrm*vn).sum(1)<.2; nrm[bad]=vn[bad]
    ao=np.ones(len(p)); h=n/320
    for s,w in ((2.2*h,.5),(6*h,.55),(14*h,.45)):
        b=ndimage.gaussian_filter(occ,s,truncate=2.5); o=at(b,p+nrm*s*.9*unit); ao*=1-w*np.clip((o-.16)/.55,0,1)
    # --- the painting ---
    art=np.asarray(Image.open(f'{OUT}/in2/{name}-art.png').convert('RGB').resize((N,N),Image.LANCZOS)); alpha=np.asarray(Image.open(f'{OUT}/in2/{name}-mask.png').resize((N,N)))>127
    k=fit(full,alpha); uv,z=project(p,k); fuv,fz=project(full,k)
    Z=np.full((N//2,N//2),-9.); i=np.clip((fuv*N/2).astype(int),0,N//2-1); np.maximum.at(Z,(i[:,1],i[:,0]),fz); Z=ndimage.grey_closing(Z,3)
    seen=ndimage.map_coordinates(ndimage.minimum_filter(Z,3),(uv[:,1]*N/2-.5,uv[:,0]*N/2-.5),order=1,mode='nearest')
    eye=np.array([0,0,1/max(k[2],1e-3)])@rot(k[0],k[1]) if k[2]>.02 else np.array([0,0,50.])@rot(k[0],k[1])
    d=eye-p; d/=np.linalg.norm(d,axis=1,keepdims=True); face=(nrm*d).sum(1)
    inside=cv2.erode(alpha.astype(np.uint8),np.ones((5,5)))>0; sharp=fill(art,inside)
    reach=ndimage.distance_transform_edt(~alpha); far=ndimage.map_coordinates(reach,(uv[:,1]*N,uv[:,0]*N),order=1,mode='nearest')
    open_=(z>seen-.03)&(far<9); w=np.where(open_,np.clip((face-.18)/.27,0,1),0)
    # --- the rest: nearest well-painted places, a soft mix of a few ---
    smp=lambda im,u:np.stack([ndimage.map_coordinates(im[...,c].astype(np.float32),(u[:,1]*N-.5,u[:,0]*N-.5),order=1,mode='nearest') for c in range(3)],1)
    # Mostly straight through the body, so that cloth stays cloth. Without the light
    # of the painting, and never from the face.
    wide=cv2.GaussianBlur(sharp,(0,0),4).astype(np.float32); lum=wide.mean(2,keepdims=True)+4; even=cv2.GaussianBlur(lum,(0,0),40)[...,None]; wide=np.clip(wide*(even/lum)**.55,0,255)
    good=w>.35; face_=json.load(open(f'{OUT}/in2/{name}.json')).get('face') if os.path.exists(f'{OUT}/in2/{name}.json') else None
    if face_: good&=np.hypot(uv[:,0]-face_[0],uv[:,1]-face_[1])>face_[2]
    q=p@rot(k[0],k[1]).T; key=np.hstack([q[:,:2],q[:,2:]*.45,(nrm@rot(k[0],k[1]).T)[:,:2]*.07]); base=smp(wide,uv); dist,j=cKDTree(key[good]).query(key,k=24)
    q=1/(dist+.02)**2; q/=q.sum(1,keepdims=True); rest=(base[good][j]*q[...,None]).sum(1)
    e=mesh.edges_unique; e=np.vstack([e,e[:,::-1]]); deg=np.bincount(e[:,0],minlength=len(p))[:,None]+1e-9
    for _ in range(6):
        a=np.stack([np.bincount(e[:,0],rest[e[:,1],c],len(p)) for c in range(3)],1)/deg; rest=np.where(good[:,None],rest,.5*rest+.5*a)
        wa=np.bincount(e[:,0],w[e[:,1]],len(p))/deg[:,0]; w=np.minimum(w,.4*w+.6*wa)
    rest*=(.45+.55*ao)[:,None]
    # --- onto the table: y up, facing z, feet on the ground ---
    turn=rot(k[0],k[1]*.0); q=p@turn.T; nq=nrm@turn.T; lo,hi=q.min(0),q.max(0); s=TALL/(hi[1]-lo[1])
    low=q[q[:,1]<lo[1]+.06*(hi[1]-lo[1])]; c=.6*(low.min(0)+low.max(0))/2+.4*q.mean(0); q=(q-[c[0],lo[1],c[2]])*s
    rgba=np.concatenate([np.clip(rest,0,255),w[:,None]*255],1).astype(np.uint8)
    raw=f'{OUT}/{name}-raw.glb'
    write(raw,q,nq,uv,rgba,f)
    os.makedirs(to,exist_ok=True); subprocess.run(['npx','--yes','gltfpack','-i',raw,'-o',f'{to}/{name}.glb','-cc','-kn','-kv','-vp','13','-vn','9','-vtf'],check=True,capture_output=True)
    ys,xs=np.where(alpha); Image.fromarray(sharp).save(f'{to}/{name}.webp',quality=82,method=6)
    print(name,'size',(q.max(0)-q.min(0)).round(2),'faces',len(f),'model',os.path.getsize(f'{to}/{name}.glb')//1024,'KB paint',os.path.getsize(f'{to}/{name}.webp')//1024,'KB; painted share',round((w>.5).mean(),2),flush=True)
def write(path,p,nr,uv,rgba,f):
    import json,struct
    parts=[(p.astype('<f4'),5126,'VEC3'),(nr.astype('<f4'),5126,'VEC3'),(uv.astype('<f4'),5126,'VEC2'),(rgba.astype('u1'),5121,'VEC4'),(f.astype('<u4').reshape(-1),5125,'SCALAR')]
    blob=b''; views=[]; acc=[]
    for i,(a,t,k) in enumerate(parts):
        b=a.tobytes(); views.append(dict(buffer=0,byteOffset=len(blob),byteLength=len(b),target=34963 if i==4 else 34962)); x=dict(bufferView=i,componentType=t,count=len(a),type=k)
        if i==0: x.update(min=a.min(0).tolist(),max=a.max(0).tolist())
        if i==3: x['normalized']=True
        acc.append(x); blob+=b+b'\0'*(-len(b)%4)
    j=dict(asset=dict(version='2.0'),buffers=[dict(byteLength=len(blob))],bufferViews=views,accessors=acc,meshes=[dict(primitives=[dict(attributes=dict(POSITION=0,NORMAL=1,TEXCOORD_0=2,COLOR_0=3),indices=4)])],nodes=[dict(mesh=0)],scenes=[dict(nodes=[0])],scene=0)
    j=json.dumps(j).encode(); j+=b' '*(-len(j)%4)
    open(path,'wb').write(struct.pack('<III',0x46546C67,2,28+len(j)+len(blob))+struct.pack('<II',len(j),0x4E4F534A)+j+struct.pack('<II',len(blob),0x4E4942)+blob)
if __name__=='__main__':
    for x in sys.argv[2:]: bake(x,sys.argv[1])
