"""watch.py <dir of mp4> <out dir> : what the man in each film does, as 77 joints in metres, by GEM-X. Person boxes from RT-DETRv2 (Apache-2.0)."""
import sys, glob, os, time, subprocess, numpy as np, torch
import gem.inference.body_video as bv
from gem.common.soma.body import SomaFixedGs1BodyAdapter, SomaRuntimeConfig
from gem.inference.postprocess import postprocess_motion_result
from transformers import AutoImageProcessor, AutoModelForObjectDetection
W='/root/w/'; M='PekingU/rtdetr_v2_r18vd'; ip=AutoImageProcessor.from_pretrained(M); net=AutoModelForObjectDetection.from_pretrained(M).cuda().eval()
class Boxes:
    def __init__(s,*a,**k): pass
    @torch.inference_mode()
    def detect(s,bgr):
        im=bgr[...,::-1].copy(); q=net(**{k:v.cuda() for k,v in ip(images=im,return_tensors='pt').items()}); r=ip.post_process_object_detection(q,target_sizes=[im.shape[:2]],threshold=.35)[0]; m=(r['labels']==0).cpu().numpy(); b=r['boxes'].cpu().numpy()[m]; c=r['scores'].cpu().numpy()[m]
        if len(b): i=c.argmax(); return b[i:i+1],c[i:i+1]
        return b,c
bv.YOLOXONNX=Boxes
import yaml
cfg=yaml.safe_load(open('docs/configs/body_video_native77.yaml')); p=lambda x: W+os.path.basename(x)
cfg['pose']['checkpoint']=p(cfg['pose']['checkpoint']); cfg['observations']['checkpoint']=p(cfg['observations']['checkpoint']); cfg['motion']['checkpoint']=p(cfg['motion']['checkpoint']); cfg['motion']['stats']=p(cfg['motion']['stats']); cfg['pose']['batch_size']=32; cfg['observations']['batch_size']=32; cfg['camera']['mode']='static'
body=SomaFixedGs1BodyAdapter(SomaRuntimeConfig(data_root='/root/soma',device='cuda'))
def joints(q): 
    with torch.inference_mode(): o=body(**{k:v.cuda() for k,v in q.items()},return_joints_only=True); return o['joints'][0].float().cpu().numpy()
os.makedirs(sys.argv[2],exist_ok=True)
for f in sorted(glob.glob(sys.argv[1]+'/*.mp4')):
    n=os.path.basename(f)[:-4]
    for sp in (1,):
        o=f'{sys.argv[2]}/{n}-x{sp}.npz'
        if os.path.exists(o): continue
        t=time.time(); g=f
        if sp>1: g=f'/root/{n}-{sp}.mp4'; subprocess.run(['ffmpeg','-v','error','-y','-i',f,'-vf',f'setpts=PTS/{sp}','-r','30','-an',g],check=True)
        try:
            r=bv.run_body_video(g,cfg,device='cuda'); q=postprocess_motion_result(r,soma_assets='/root/soma',device='cuda')
        except Exception as e: print(n,sp,'FAILED',repr(e)[:300],flush=True); continue
        c=r['conditions']; np.savez_compressed(o,pos=joints(q['pred_soma_params_global']),raw=joints(r['pred_soma_params_global']),cam=joints(r['pred_soma_params_incam']),kp=c['kp2d_native77'][0].numpy(),K=c['K_fullimg'][0,0].numpy(),still=r['static_conf_logits'][0].numpy(),pose=q['pred_soma_params_global']['body_pose'][0].numpy(),turn=q['pred_soma_params_global']['global_orient'][0].numpy()); print(n,sp,'done',round(time.time()-t,1),q['postprocessing']['postprocessed']['mean_contact_foot_speed_m_per_s'],flush=True)
