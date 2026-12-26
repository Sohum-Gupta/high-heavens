import sys; g=sys.argv[1]; exec(open(f'/tmp/w/{g}.py').read())
import colorsys
lab=smooth_labels(f,segment(v,f,vn,seeds),len(B)); lab=globals().get('fix',lambda l:l)(lab); lab=tidy(f,lab,piece_of); print({b:int((lab==i).sum()) for i,b in enumerate(B)})
pal=np.array([colorsys.hsv_to_rgb((i*.382)%1,.75 if i%2 else .45,1 if i%3 else .75) for i in range(len(B))])
C=np.concatenate([pal[lab][ix],np.zeros((len(ix),1))],1); kit.save(f'/tmp/w/{g}-lab.glb',*kit.write(None,m['P'],m['N'],m['U'],C,F0)); np.save(f'/tmp/w/{g}-lab.npy',lab)

out,FF,J,W=build(m,f,F0,ix,v,lab,B,I,piece_of,soft,tint,extra,paint_of(m,g),globals().get('trim'))
kit.save(f'/tmp/w/{g}-rig.glb',*kit.write(None,*out,FF,extra=dict(JOINTS_0=(J,5121),WEIGHTS_0=(W,5121)))); np.savez(f'/tmp/w/{g}-rig.npz',P=out[0],J=J,W=W,F=FF)
