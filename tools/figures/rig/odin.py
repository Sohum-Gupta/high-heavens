from rig import *
B=['root','chest','head','upperR','lowerR','upperL','lowerL','spear','thighR','shinR','thighL','shinL','cape1','cape2']; I={k:i for i,k in enumerate(B)}
m=kit.read('/tmp/w/odin-plain.glb'); v,ix=kit.weld(m['P']); f=ix[m['F']]; ok=(f[:,0]!=f[:,1])&(f[:,1]!=f[:,2])&(f[:,0]!=f[:,2]); F0=m['F'][ok]; f=f[ok]
vn=np.zeros_like(v); np.add.at(vn,ix,m['N']); vn/=np.linalg.norm(vn,axis=1,keepdims=True)+1e-9
x,y,z=v.T; d=lambda a,b:segd(v,a,b); S={}
col=np.zeros((len(v),3)); cn=np.zeros(len(v)); np.add.at(col,ix,m['C'][:,:3]); np.add.at(cn,ix,1); col/=cn[:,None]
TIP,BUTT=np.array((-.665,.28,1.40)),np.array((1.17,1.93,-.345)); ax=(BUTT-TIP)/np.linalg.norm(BUTT-TIP); along=(v-TIP)@ax; off=segd(v,TIP,BUTT)
S['spear']=((off<.075)|((z>.45)&(off<.13))|((along<.75)&(off<.16)&(z>.6)))&((along<1.79)|(along>2.0))
S['lowerL']=(d((.475,1.72,.29),(.5,1.45,.32))<.11)|((d((.5,1.36,.3),(.5,1.27,.29))<.12)&(along>1.83)&(along<1.97))
S['upperL']=(d((.34,2.12,.15),(.44,1.95,.22))<.12)&(y<2.2)&(x>.3)&(y>1.86)
S['upperR']=(d((-.27,2.2,-.38),(-.36,2.0,-.48))<.13)&(z<-.3)
S['lowerR']=(d((-.45,1.83,-.58),(-.52,1.76,-.6))<.1)|(d((-.55,1.72,-.64),(-.7,1.62,-.8))<.13)
S['head']=((y>2.6)&(z>-.1)&((x<.17)|(y>2.72)))|(d((.02,2.4,.27),(.03,2.2,.3))<.1)&(z>.27)
S['chest']=(y>1.8)&(y<2.15)&(z<.29)&(z>-.3)&(np.hypot((x+.03)/.36,(z+.02)/.3)<1.15)&(x<.24)&~S['upperR']
S['chest']|=(y>2.2)&(z<-.05)&(x>-.1)&(y<2.55)
S['root']=(y>1.4)&(y<1.68)&(np.hypot(x/.36,(z-.03)/.32)<1.2)
S['shinR']=(x<-.02)&(y<.42)&(d((-.2,.6,-.3),(-.2,.1,-.33))<.13)&(z>-.46)|((y<.14)&(x<-.05))
S['shinL']=(x>.02)&(y<.42)&(d((.2,.6,.1),(.2,.1,.08))<.16)&(z>-.08)|((y<.12)&(x>.02)&(z>-.08))
S['thighL']=(y>.6)&(y<1.1)&(x>-.02)&(z>.0)
S['thighR']=(y>.6)&(y<1.1)&(x<-.08)&(z>-.36)&(vn[:,2]>-.2)
S['cape2']=((x>0)&(z<-.17)&(y<.5))|((x<=0)&(z<-.48)&(y<.6)&(y>.2))
S['cape1']=(y>.75)&(y<1.15)&(vn[:,2]<-.6)&(z<-.12)
for k in ('thighR','thighL'): S[k]&=~S['cape1']&~S['cape2']
for k in S:
    if k!='spear': S[k]&=~S['spear']&~((off<.09)&((along<1.79)|(along>2.0)))
seeds={I[k]:s for k,s in S.items()}

piece_of=np.array([1 if b=='spear' else 0 for b in B])
soft=dict(root=.13,chest=.12,head=.06,upperR=.07,lowerR=.05,spear=.01,upperL=.07,lowerL=.05,thighR=.16,shinR=.06,thighL=.16,shinL=.06,cape1=.2,cape2=.2)
tint=None
mid=lambda a,b:(v[(off<.075)&(along>a)&(along<b)].min(0)+v[(off<.075)&(along>a)&(along<b)].max(0))/2
m1,m2=mid(1.62,1.68),mid(2.16,2.22); print('shaft',m1,m2,np.ptp(v[(off<.075)&(along>1.62)&(along<1.68)],0))
extra=[rod(m1,m2,.029,(.36,.1,.08),I['spear'])]
