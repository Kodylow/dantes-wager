"""python3 tools/assets/geryon-hide.py raw.npz public/assets/body/geryon: a square of the painted back of Geryon, unrolled and joined to itself: colour, and slope with height. The third body, the hide that comes off and the walls of the shaft wear it."""
import sys, os
import numpy as np; from PIL import Image; from scipy import ndimage as N
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from giant import laid
d=np.load(sys.argv[1]); v=d['v'].astype(np.float32); a=d['a'].astype(np.float32)/255; v=np.stack([v[:,0],v[:,2],-v[:,1]],1); lo,hi=v.min(0),v.max(0); v=(v-(lo+hi)/2)/(hi-lo).max(); q=laid(v)
z0,z1=5.7,13.0; ok=(q[:,2]>z0-1)&(q[:,2]<z1+1)&(q[:,1]>-2.2); q=q[ok]; a=a[ok]
zz=np.linspace(z0-1,z1+1,60); cy=[]; cx=[]
for k in zz:
    m=np.abs(q[:,2]-k)<.4; cy.append(np.percentile(q[m,1],99)-2.9); cx.append((np.percentile(q[m,0],1)+np.percentile(q[m,0],99))/2)
y=q[:,1]-np.interp(q[:,2],zz,N.gaussian_filter1d(cy,4)); x=q[:,0]-np.interp(q[:,2],zz,N.gaussian_filter1d(cx,4)); th=np.arctan2(x,y); r=np.hypot(x,y); L=1.5
W,H=1200,1200; px=((th/L*.5+.5)*W).astype(int); py=((q[:,2]-z0)/(z1-z0)*H).astype(int); m=(px>=0)&(px<W)&(py>=0)&(py<H); px,py,r,a=px[m],py[m],r[m],a[m]
o=np.argsort(r); hgt=np.zeros((H,W)); col=np.zeros((H,W,6)); hgt[py[o],px[o]]=r[o]; col[py[o],px[o]]=a[o]; hole=hgt==0; print('holes',hole.mean()); i=N.distance_transform_edt(hole,return_distances=False,return_indices=True); hgt=hgt[i[0],i[1]]; col=col[i[0],i[1]]
hgt=N.median_filter(hgt,5); col=N.median_filter(col,(3,3,1)); low=N.gaussian_filter(hgt,70,mode='nearest'); h=hgt-low; print(np.percentile(h,[1,50,99])); h=np.clip((h+.35)/.8,0,1); h=N.gaussian_filter(h,1.2)
# joined to itself on every side: over a border of B the one with the higher relief wins, softly
B=176; n=1200-B
def join(c,h):
    for ax in (0,1):
        c=np.moveaxis(c,ax,0); h=np.moveaxis(h,ax,0); k=np.linspace(0,1,B)[:,None]; a,b=h[:B],h[n:]; w=np.clip(.5+(k-.5)*1.0+ (a-b)*2.2 ,0,1); w=w*np.clip(k*8,0,1)+(1-w)*0; w=np.where(k>1-1/8,np.maximum(w,(k-(1-1/8))*8),w); w=N.gaussian_filter(w,1.5)
        h=np.concatenate([a*w+b*(1-w),h[B:n]]); c=np.concatenate([c[:B]*w[...,None]+c[n:]*(1-w[...,None]),c[B:n]]); c=np.moveaxis(c,0,ax); h=np.moveaxis(h,0,ax)
    return c,h
c,h=join(col[...,:3],h); print(c.shape); T=1024
h=np.clip((h-.22)/.42,0,1); hh=N.gaussian_filter(h,.8,mode='wrap'); gx=(np.roll(hh,-1,1)-np.roll(hh,1,1))*.5; gy=(np.roll(hh,-1,0)-np.roll(hh,1,0))*.5; k=9
nr=np.stack([.5-gx*k,.5-gy*k,h],-1).clip(0,1); out=sys.argv[2]; os.makedirs(out,exist_ok=True)
Image.fromarray((c.clip(0,1)*255).astype(np.uint8)).save(out+'/hide-c.webp',quality=88); Image.fromarray((nr*255).astype(np.uint8)).save(out+'/hide-n.webp',quality=92)
