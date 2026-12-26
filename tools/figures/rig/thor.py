from rig import *
B=['root','chest','head','upperR','lowerR','hammer','upperL','lowerL','thighR','shinR','thighL','shinL','cape1','cape2','collar']; I={k:i for i,k in enumerate(B)}
m=kit.read('/tmp/w/thor-plain.glb'); v,ix=kit.weld(m['P']); f=ix[m['F']]; ok=(f[:,0]!=f[:,1])&(f[:,1]!=f[:,2])&(f[:,0]!=f[:,2]); F0=m['F'][ok]; f=f[ok]
vn=np.zeros_like(v); np.add.at(vn,ix,m['N']); vn/=np.linalg.norm(vn,axis=1,keepdims=True)+1e-9
x,y,z=v.T; d=lambda a,b:segd(v,a,b); S={}
col=np.zeros((len(v),3)); cn=np.zeros(len(v)); np.add.at(col,ix,m['C'][:,:3]); np.add.at(cn,ix,1); col/=cn[:,None]
a1=np.array([.66,.75]); a2=np.array([.75,-.66]); q=np.stack([z+.23,y-2.765],1); block=(abs(q@a1)<.2)&(abs(q@a2)<.135)&(x<-.345)
S['hammer']=block|((d((-.49,2.675,-.12),(-.57,2.56,.09))<.06)&(x<-.4))|((d((-.6,2.45,.33),(-.62,2.41,.42))<.045))
S['lowerR']=(d((-.59,2.2,.03),(-.61,2.36,.14))<.12)|(d((-.61,2.47,.22),(-.62,2.5,.25))<.105)&~S['hammer']
S['upperR']=(d((-.36,2.2,-.24),(-.5,2.16,-.12))<.13)&(z>-.36)&(x<-.33)&(y<2.34)
S['upperL']=(d((.32,2.2,-.05),(.42,2.05,-.05))<.1)&(z>-.13)&(vn[:,2]>-.3)
S['lowerL']=(d((.44,1.9,0),(.38,1.7,.14))<.075)|(d((.36,1.62,.17),(.31,1.45,.21))<.06)
S['head']=(d((0,2.6,-.05),(0,2.8,-.1))<.17)|((d((0,2.5,.05),(0,2.4,.17))<.12)&(z>.12)&(y>2.38))
S['head']|=((x>-.34)&(x<-.05)&(y>2.42)&(z>-.12)&(y<2.95))
S['chest']=((np.hypot(x/.3,(z)/.24)<1.05)&(y>1.9)&(y<2.28)&(z>-.2)&(abs(x)<.28))
S['root']=(np.hypot(x/.3,z/.28)<1)&(y>1.5)&(y<1.8)&(z>-.27)&(x>-.12)
S['collar']=((x<-.28)&(x>-.6)&(y>2.42)&(z<-.16)&~S['hammer'])|((y>2.5)&(z<-.33)&~S['hammer'])|((y>2.18)&(z<-.42))|((x>.3)&(y>2.42))
S['thighR']=(d((-.25,1.6,.05),(-.52,1.4,.12))<.2)&(x<-.25)&(z>-.12)&(y>1.3)
S['shinR']=(d((-.47,1.22,-.05),(-.42,.8,-.35))<.13)&(z>-.43)&(y<1.22)|((d((-.5,1.31,-.1),(-.52,1.2,.04))<.13)&(z<.06)&(y<1.4))
S['thighL']=(d((.03,1.3,.03),(.0,1.0,.1))<.15)&(y<1.22)&(z>-.2)
S['shinL']=(y<.45)|((d((.0,.8,.08),(0,.2,.03))<.16)&(y<.85)&(z>-.2))
S['cape1']=((z<-.36)&(y>1.45)&(y<2.0))|((x>.56)&(y>1.45)&(y<2.1))
S['cape2']=((z<-.40)&(y<1.4)&~S['shinR']&(d((-.42,1.1,-.3),(-.42,.8,-.35))>.17))|((x>.45)&(y<1.4))|((x<-.68)&(y<1.1))
S['cape1']|=(x<-.4)&(z<-.335)&(y>1.5)&(y<2.2)
S['collar']|=(x<-.4)&(z<-.335)&(y>2.25)&(y<2.4)
S['cape1']|=(x>.4)&(z<-.215)&(y>1.5)&(y<2.12)
for k in ('upperR','upperL','lowerL'): S[k]&=~S['cape1']&~S['collar']
seeds={I[k]:s&(y>0) for k,s in S.items()}

def fix(lab):
    # Fur and hair that only touch the hammer stay behind.
    near=(abs(q@a1)<.225)&(abs(q@a2)<.16)&(x<-.335)|(d((-.49,2.67,-.12),(-.64,2.39,.4))<.068)
    bad=(lab==I['hammer'])&~near; from scipy.spatial import cKDTree
    ok=np.isin(lab,[I['collar'],I['head'],I['lowerR']]); lab[bad]=lab[ok][cKDTree(v[ok]).query(v[bad])[1]]; print('  off the hammer',bad.sum()); return lab
piece_of=np.array([{'hammer':2,'cape1':1,'cape2':1,'collar':1}.get(b,0) for b in B])
soft=dict(root=.16,chest=.1,head=.06,upperR=.06,lowerR=.05,hammer=.01,upperL=.07,lowerL=.05,thighR=.13,shinR=.06,thighL=.12,shinL=.08,cape1=.22,cape2=.22,collar=.14)
def trim(P,J):
    # The hammer gets clean faces and a round handle where fur stuck to it.
    k=np.where(J==I['hammer'])[0]; p=P[k]; g=np.array([0,2.765,-.23]); r=np.stack([p[:,2]-g[2],p[:,1]-g[1]],1); c1,c2=r@a1,r@a2; o=np.array([-.49,2.665,-.12]); dd=np.array([-.64,2.39,.4])-o; dd/=np.linalg.norm(dd)
    s=(p-o)@dd; head=c2<.16; lo,hi=np.percentile(c1[head],[4,96]); l2,h2=np.percentile(c2[head],[4,94]); print('  hammer',lo,hi,l2,h2)
    n1,n2=np.clip(c1,lo,hi),np.clip(c2,l2,h2); q2=n1[:,None]*a1+n2[:,None]*a2; m_=head&(s<.1)
    p[m_,2]=q2[m_,0]+g[2]; p[m_,1]=q2[m_,1]+g[1]
    p[m_,0]=np.clip(p[m_,0],*np.percentile(p[m_,0],[3,93]))
    w=p-o-s[:,None]*dd; h=np.linalg.norm(w,axis=1); far=(~m_)&(h>.05); p[far]=(o+s[:,None]*dd+w*(.05/h)[:,None])[far]; P[k]=p
def tint(P,N,C,J,E):
    # The hand was painted on the cape behind it too.
    from scipy.spatial import cKDTree
    here=np.isin(J,[I['cape1'],I['cape2'],I['collar']])&(P[:,0]>.12)&(P[:,0]<.56)&(P[:,2]<-.03)&(P[:,1]<2.2)&(P[:,1]>1.1)&(N[:,2]>-.3)
    skin=here&(E.max(1)>.22); print('  painted hand',skin.sum(),'of',here.sum())
    near=here&(cKDTree(P[skin]).query(P)[0]<.07); clean=here&~near; q,j=cKDTree(P[clean]).query(P[near],k=12); C[near,:3]=E[clean][j].mean(1); C[near,3]=0
    # The side of the arms that the cape hid has the cape's colours.
    for names,lit in ((['upperL','lowerL'],.3),(['upperR'],.27)):
        arm=np.isin(J,[I[n] for n in names]); dark=arm&((E.max(1)<lit)|(E[:,0]<E[:,2]*1.03)); good=arm&~dark&(E.max(1)>.5)
        T_=cKDTree(P[arm]); part=np.array([dark[arm][k].mean() for k in T_.query_ball_point(P[arm],.05)]); k=np.where(arm)[0]; dark[k]=part>.22; g=good&~dark; r,j=cKDTree(P[g]).query(P[dark],k=60); print('  arm',names,dark.sum(),'of',arm.sum())
        C[dark,:3]=np.median(E[g][j],1)*.86; C[dark,3]=0
    k=np.where(J==I['hammer'])[0]; p=P[k]; top=(np.stack([p[:,2]+.23,p[:,1]-2.765],1)@a2)<.125; e_=E[k]; brown=top&((e_[:,0]>e_[:,2]*1.12)|(e_.max(1)<.2)); g=top&~brown; j=cKDTree(p[g]).query(p[brown],k=50)[1]; C[k[brown],:3]=np.median(e_[g][j],1)*.9; C[k[brown],3]=0; print('  hammer painted',brown.sum(),g.sum())
extra=[rod((-.555,2.585,.06),(-.625,2.43,.33),.036,(.35,.2,.1),I['hammer'])]
