"""python3 tools/assets/parted.py <figure.npz> <out-prefix>   The two brothers frozen breast to breast (Inf. 32.41-51) are grown as one figure. This parts them where they touch, and closes what the cut opened with torn flesh."""
import sys, numpy as np; from scipy import ndimage as N
d=np.load(sys.argv[1]); v,f,a=d['v'],d['f'],d['a']; print(d['layout'])
H=np.ptp(v[:,2]); X=0.0
def section(X,lowz=-9,highz=9):
    near=(np.abs(v[:,0]-X)<.0015)&(v[:,2]>lowz)&(v[:,2]<highz); c=.0012; p=v[near]; lo=p.min(0)-6*c; ij=np.round((p[:,1:]-lo[1:])/c).astype(int); g=np.zeros(ij.max(0)+12,bool); g[ij[:,0],ij[:,1]]=True
    g=N.binary_closing(np.pad(g,8),iterations=4)[8:-8,8:-8]; full=N.binary_fill_holes(g); lab,n=N.label(full); sz=np.bincount(lab.ravel()); print('sections',sorted([(int(s),(np.argwhere(lab==i).mean(0)*c+lo[1:]).round(3).tolist()) for i,s in enumerate(sz) if i and s>60],reverse=True)[:12])
    full=(sz>60)[lab]&(lab>0)
    q=np.argwhere(full); idx=-np.ones(full.shape,int); idx[q[:,0],q[:,1]]=np.arange(len(q))
    def cap(side):
        r=np.random.default_rng(1); y,z=q[:,0]*c+lo[1],q[:,1]*c+lo[2]; rough=N.gaussian_filter(r.normal(size=full.shape),2.5)[q[:,0],q[:,1]]; pv=np.c_[X+rough*.012*side,y,z].astype(np.float32); m=(idx[:-1,:-1]>=0)&(idx[1:,:-1]>=0)&(idx[1:,1:]>=0)&(idx[:-1,1:]>=0); A,B,C,D=idx[:-1,:-1][m],idx[1:,:-1][m],idx[1:,1:][m],idx[:-1,1:][m]; pf=np.r_[np.c_[A,B,C],np.c_[A,C,D]]
        if side<0: pf=pf[:,::-1]
        t=np.clip(rough*6+.5,0,1)[:,None]; col=(np.array([70,14,14])*(1-t)+np.array([128,64,62])*t); feel=np.tile([110,0,255],(len(q),1)); return pv,pf.astype(np.int32),np.c_[col,feel].astype(np.uint8)
    return cap
CH=.24
A=section(0.); lowB=section(0.,-.40,CH); topB=section(.044,CH)
for name,s in (('a',-1),('b',1)):
    if s<0: keep=v[:,0]<=0; caps=[A(-1)]
    else: keep=np.where(v[:,2]>CH, v[:,0]>=.044, v[:,0]>=0); caps=[lowB(1),topB(1)]
    ff=f[keep[f].all(1)]; used=np.zeros(len(v),bool); used[ff]=True; V,AA,F=[v[used]],[a[used]],[(np.cumsum(used)-1)[ff]]; n=used.sum()
    for pv,pf,pa in caps: V.append(pv);F.append(pf+n);AA.append(pa);n+=len(pv)
    np.savez(f'{sys.argv[2]}-{name}.npz',v=np.concatenate(V),f=np.concatenate(F).astype(np.int32),a=np.concatenate(AA),layout=d['layout']); print(name,n)
