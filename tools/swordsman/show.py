"""python3 show.py <clip.npz with q[, q2]> <out.jpg|mp4> [--from s --to s --n 12 --az 60 --slow 1] : the figure drawn, as a row of pictures or a film. Give two clips divided by a comma to see them side by side."""
import os, sys, argparse, subprocess; os.environ.setdefault('MUJOCO_GL', 'egl')
import numpy as np, mujoco; from figure import mjcf
def main():
    a = argparse.ArgumentParser(); a.add_argument('clips'); a.add_argument('out'); a.add_argument('--from', dest='a', type=float, default=0); a.add_argument('--to', dest='z', type=float, default=99); a.add_argument('--n', type=int, default=12); a.add_argument('--az', default='70'); a.add_argument('--slow', type=float, default=1); a.add_argument('--w', type=int, default=320); a.add_argument('--h', type=int, default=360); a.add_argument('--dist', type=float, default=3.4); o = a.parse_args()
    Q = [np.load(f)['q'] for f in o.clips.split(',')]; m = mujoco.MjModel.from_xml_string(mjcf()); d = mujoco.MjData(m); film = o.out.endswith('.mp4'); m.light_ambient[:] = .35; m.light_cutoff[:] = 90; m.vis.headlight.ambient[:] = .35; m.vis.headlight.diffuse[:] = .4; R = mujoco.Renderer(m, o.h, o.w)
    for i in range(m.ngeom):
        n = m.body(m.geom_bodyid[i]).name; m.geom_rgba[i] = (.45, .46, .5, 1) if n == 'world' else (.95, .9, .7, 1) if n == 'Sword' else (.75, .25, .2, 1) if n.startswith('Right') else (.25, .4, .75, 1) if n.startswith('Left') else (.6, .6, .6, 1)
    T = [np.arange(o.a, min(o.z, (len(q) - 1) / 60) + 1e-6, 1 / 60 if film else (min(o.z, (len(q) - 1) / 60) - o.a) / (o.n - 1)) for q in Q]; k = min(map(len, T)); P = None
    if film: P = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{o.w * len(Q) * len(o.az.split(","))}x{o.h}', '-r', str(60 / o.slow), '-i', '-', '-c:v', 'libx264', '-crf', '20', '-pix_fmt', 'yuv420p', '-r', '60', o.out], stdin=subprocess.PIPE)
    rows = [[] for _ in Q for _ in o.az.split(',')]
    for i in range(k):
        W = []
        for q, t in zip(Q, T):
            d.qpos[:] = q[min(len(q) - 1, int(round(t[i] * 60)))]; mujoco.mj_forward(m, d)
            for az in o.az.split(','):
                c = mujoco.MjvCamera(); c.lookat[:] = (d.qpos[0], .95, d.qpos[2]); c.distance = o.dist; r = np.radians(float(az)); c.type = mujoco.mjtCamera.mjCAMERA_FREE
                # MuJoCo's free camera believes Z is up; ours is Y, so the view is set by hand.
                R.update_scene(d, c); g = R.scene.camera[0]; f = -np.array([np.sin(r), .12, np.cos(r)]); f /= np.linalg.norm(f); s = np.cross(f, (0, 1, 0)); s /= np.linalg.norm(s); u = np.cross(s, f)
                for g in R.scene.camera: g.pos[:] = np.array(c.lookat) - f * o.dist; g.forward[:] = f; g.up[:] = u
                W.append(R.render().copy())
        if film: P.stdin.write(np.concatenate(W, 1).tobytes())
        else: [rows[j].append(w) for j, w in enumerate(W)]
    if film: P.stdin.close(); P.wait()
    else:
        from PIL import Image
        Image.fromarray(np.concatenate([np.concatenate(x, 1) for x in rows], 0)).save(o.out, quality=88)
main()
