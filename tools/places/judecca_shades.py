"""The dead as soft shapes, for ice too thick to see a real body through: python3 -I tools/places/judecca_shades.py <out> public/assets/places/dis/shades.webp"""
import sys,numpy as np,bpy
from PIL import Image
from scipy.ndimage import gaussian_filter
out,dst=sys.argv[1:3]
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=out+'/dead.glb')
ms=sorted([o for o in bpy.data.objects if o.type=='MESH'],key=lambda o:o.name); N=512; T=np.zeros((N*2,N*2),'f4')
for k,o in enumerate(ms[:4]):
    v=np.array([o.matrix_world@q.co for q in o.data.vertices]); o.data.calc_loop_triangles(); f=np.array([t.vertices for t in o.data.loop_triangles]); print(o.name,v.min(0),v.max(0))
    a=v[:,[0,2]]; d=v[:,1]; rot=.5+k*.9; R=np.array([[np.cos(rot),-np.sin(rot)],[np.sin(rot),np.cos(rot)]]); a=(a-(a.min(0)+a.max(0))/2)@R; a=a*(N*.42/np.abs(a).max())+N/2
    r=np.random.default_rng(k); w=r.random((f.shape[0],900,2)); w=np.where(w.sum(2,keepdims=True)>1,1-w,w); p=a[f]; q=d[f]
    P=p[:,None,0]+w[...,:1]*(p[:,None,1]-p[:,None,0])+w[...,1:]*(p[:,None,2]-p[:,None,0]); D=q[:,None,0]+w[...,0]*(q[:,None,1]-q[:,None,0])+w[...,1]*(q[:,None,2]-q[:,None,0])
    i=P.reshape(-1,2).astype(int); D=-D.reshape(-1); im=np.zeros((N,N),'f4'); lo,hi=D.min(),D.max(); np.maximum.at(im,(i[:,1],i[:,0]),.35+.65*(D-lo)/(hi-lo)); T[(k//2)*N:(k//2+1)*N,(k%2)*N:(k%2+1)*N]=gaussian_filter(im,7)
Image.fromarray((T*255).clip(0,255).astype('u1')).convert('RGB').resize((512,512)).save(dst,quality=80)
