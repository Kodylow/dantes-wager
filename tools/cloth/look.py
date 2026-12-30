"""tiny soft renderer: python look.py -> look(verts,faces,colors/uv tex, views)"""
import numpy as np, warp as wp, json
from PIL import Image
wp.config.quiet=True
def body(S,name='hawk-raw'):
    J=json.load(open(f'{S}/{name}.skin.json')); g=lambda s:np.fromfile(f'{S}/{name}.{s}.f32',np.float32).reshape(-1,J['arr'][s]); p,uv,ji,jw=g('POSITION'),g('TEXCOORD_0'),g('JOINTS_0').astype(int),g('WEIGHTS_0'); jw=jw/jw.sum(1,keepdims=True)
    M=np.stack([np.array(j['world']).reshape(4,4).T@np.array(j['inv']).reshape(4,4).T for j in J['joints']]); X=np.einsum('nk,nkij->nij',jw,M[ji]); P=(X@np.c_[p,np.ones(len(p))][:,:,None])[:,:3,0]
    y,x=P[:,1],np.abs(P[:,0]); t=np.clip((x-.22)/.08,0,1); low=(y>1.44)&(y<1.56); P[low,1]=1.44+(y[low]-1.44)*(.46+.54*(t*t*(3-2*t))[low])   # his bare shoulders were cut square, a hand too high for a mantle; the body's own script does the same
    return dict(v=P.astype(np.float32),uv=uv,ji=ji,jw=jw,f=np.fromfile(f'{S}/{name}.idx.u32',np.uint32).reshape(-1,3).astype(np.int32),J=J['joints'])
@wp.kernel
def cast(mesh:wp.uint64,o:wp.vec3,r:wp.vec3,u:wp.vec3,d:wp.vec3,W:int,H:int,s:float,face:wp.array(dtype=int),bary:wp.array(dtype=wp.vec3),sh:wp.array(dtype=float),L:wp.vec3,nor:wp.array(dtype=wp.vec3),idx:wp.array(dtype=int)):
    i=wp.tid(); x=(float(i%W)+.5)/float(W)-.5; y=.5-(float(i//W)+.5)/float(H); p=o+r*(x*s*float(W)/float(H))+u*(y*s); q=wp.mesh_query_ray(mesh,p,d,20.0); face[i]=-1
    if q.result:
        face[i]=q.face; bary[i]=wp.vec3(q.u,q.v,1.0-q.u-q.v); n=wp.normalize(nor[idx[q.face*3]]*q.u+nor[idx[q.face*3+1]]*q.v+nor[idx[q.face*3+2]]*(1.0-q.u-q.v))
        if wp.dot(n,d)>0.0: n=-n
        h=p+d*q.t+n*0.002; k=wp.mesh_query_ray(mesh,h,L,3.0); a=float(wp.max(wp.dot(n,L),0.0))
        if k.result: a=0.0
        occ=float(0.0); st=wp.rand_init(7,i)
        for j in range(24):
            w=wp.normalize(n+wp.sample_unit_sphere_surface(st)); k2=wp.mesh_query_ray(mesh,h,w,0.25)
            if not k2.result: occ+=1.0/24.0
        sh[i]=0.15+0.35*occ+0.75*a
def normals(v,f):
    f=np.asarray(f); t=v[f]; n=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]); o=np.stack([sum(np.bincount(f[:,k],n[:,a],len(v)) for k in range(3)) for a in range(3)],1); return (o/np.maximum(np.linalg.norm(o,axis=1,keepdims=True),1e-12)).astype(np.float32)
def look(v,f,col,yaw,at,s,W=700,H=900,pitch=0,L=(.5,.8,-.6)):
    """yaw 0: seen from the front (he faces -Z). col: per vertex rgb."""
    v=np.asarray(v,np.float32); y,t=np.radians(yaw),np.radians(pitch); n_=normals(v,f); m=wp.Mesh(wp.array(v,dtype=wp.vec3),wp.array(np.asarray(f,np.int32).ravel(),dtype=int)); d=np.array([-np.sin(y)*np.cos(t),-np.sin(t),np.cos(y)*np.cos(t)]); r=np.cross(d,[0,1,0]); r/=np.linalg.norm(r); u=np.cross(r,d); o=np.array(at)-d*5
    r2=lambda a:np.cos(y)*a[0]*np.array([1,0,0])+0
    L=np.array(L,float); L=r*L[0]+u*L[1]+d*L[2]*1; L/=np.linalg.norm(L); n=W*H; F=wp.zeros(n,dtype=int); B=wp.zeros(n,dtype=wp.vec3); Q=wp.zeros(n,dtype=float); wp.launch(cast,n,inputs=[m.id,wp.vec3(*o),wp.vec3(*r),wp.vec3(*u),wp.vec3(*d),W,H,float(s),F,B,Q,wp.vec3(*L),wp.array(n_,dtype=wp.vec3),m.indices]); F,B,Q=F.numpy(),B.numpy(),Q.numpy(); ok=F>=0; out=np.full((n,3),.30); tri=np.asarray(f).reshape(-1,3)[F[ok]]; out[ok]=np.clip((np.asarray(col)[tri]*B[ok][:,:,None]).sum(1)*Q[ok][:,None]*1.5,0,1)
    return Image.fromarray((out.reshape(H,W,3)**(1/2.2)*255).astype(np.uint8))
def row(ims): o=Image.new('RGB',(sum(i.width for i in ims),ims[0].height)); x=0; [(o.paste(i,(sum(j.width for j in ims[:k]),0))) for k,i in enumerate(ims)]; return o
def tint(S,b,name='hawk-raw'):
    t=np.asarray(Image.open(f'{S}/{name}-tex0.webp').convert('RGB'),np.float32)/255; h=t.shape[0]; uv=b['uv']; return t[np.clip((uv[:,1]*h).astype(int),0,h-1),np.clip((uv[:,0]*h).astype(int),0,h-1)]**2.2
if __name__=='__main__':
    import sys; S=sys.argv[1]; b=body(S); c=tint(S,b); print(b['v'].min(0),b['v'].max(0))
    row([look(b['v'],b['f'],c,y,(0,1.45,0),.95) for y in (0,60,180)]+[look(b['v'],b['f'],c,180,(0,1,0),2.)]).save(S+'/v.png')
