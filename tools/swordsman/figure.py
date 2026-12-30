"""Dante as a machine that obeys physics: 82 kg on the bones the motion model was taught on (SOMA), every joint only as far and as strong as a trained man's, and a sword of true weight lying in his hand.
Metres, kilograms, Y up, facing +Z, his left +X: the same axes as the takes (.npz) of tools/blender and tools/assets.
A wrist here cannot be broken: it has two hinges, to palm and back and to little finger and thumb, and the turn of the hand is the forearm's, as in life. The hilt may shift in the fist (`tilt`)."""
import numpy as np
SOMA = ['Hips', 'Spine1', 'Spine2', 'Chest', 'Neck1', 'Neck2', 'Head', 'HeadEnd', 'Jaw', 'LeftEye', 'RightEye'] + [s + j for s in ('Left', 'Right') for j in ['Shoulder', 'Arm', 'ForeArm', 'Hand'] + ['HandThumb' + k for k in ('1', '2', '3', 'End')] + [f'Hand{f}{k}' for f in ('Index', 'Middle', 'Ring', 'Pinky') for k in ('1', '2', '3', '4', 'End')]] + [s + j for s in ('Left', 'Right') for j in ['Leg', 'Shin', 'Foot', 'ToeBase', 'ToeEnd']]
AT = {n: i for i, n in enumerate(SOMA)}
# Bones, metres: where each part begins, seen from the one it hangs on (the model's own mean man, 1.76 m).
OFF = dict(Spine1=(0, .05, -.001), Spine2=(0, .071, 0), Chest=(0, .076, -.008), Neck1=(0, .263, -.006), Neck2=(0, .077, .023), Head=(0, .061, .02),
           Shoulder=(.015, .232, .051), Arm=(.1495, 0, -.055), ForeArm=(.287, 0, 0), Hand=(.271, 0, 0), Leg=(.1, -.0835, .026), Shin=(0, -.433, -.008), Foot=(0, -.4215, -.035), ToeBase=(0, -.051, .1325))
GRIP, TILT = (.085, -.03, 0.), .6      # the middle of the fist, seen from the wrist; how far the steel leans from square to the forearm (tools/assets/motion.py)
SWORD = dict(kg=1.25, blade=.86, hilt=.16, balance=.11)   # an arming sword; it balances 11 cm before the guard
D = np.pi / 180
# joint: (kind, axis, least, most, newton metres, spring, damping). Degrees. The strengths are a strong man's peak; `HERO` lifts them all.
def table():
    J = {'Spine1': [('x', -14, 32, 260), ('y', -16, 16, 160), ('z', -13, 13, 220)], 'Spine2': [('x', -11, 28, 260), ('y', -16, 16, 160), ('z', -12, 12, 220)], 'Chest': [('x', -11, 28, 260), ('y', -16, 16, 160), ('z', -12, 12, 220)],
         'Neck1': [('x', -30, 35, 45), ('y', -40, 40, 30), ('z', -22, 22, 40)], 'Head': [('x', -28, 28, 30), ('y', -38, 38, 20), ('z', -20, 20, 30)]}
    for s, k in (('Left', 1), ('Right', -1)):
        m = lambda a, b: (a, b) if k > 0 else (-b, -a)          # the mirror of a range
        J[s + 'Shoulder'] = [('y', *m(-32, 16), 130), ('z', *m(-10, 38), 130)]
        J[s + 'Arm'] = [('ball', 0, 0, 115)]
        J[s + 'ForeArm'] = [('y', *((-148, 3) if k > 0 else (-3, 148)), 85)]
        J[s + 'Roll'] = [('x', -172, -8, 22)]                   # thumb up is -90: 82 either way
        J[s + 'Hand'] = [('z', *m(-60, 62), 24), ('y', *((-20, 30) if k > 0 else (-30, 20)), 24)]
        J[s + 'Leg'] = [('x', -125, 32, 280), ('z', *m(-28, 62), 220), ('y', *m(-42, 48), 110)]
        J[s + 'Shin'] = [('x', -3, 148, 260)]
        J[s + 'Foot'] = [('x', -36, 52, 170), ('z', *m(-22, 26), 70)]
        J[s + 'ToeBase'] = [('x', -52, 14, 35)]
    return J
JOINTS = table()
KG = dict(Hips=11.6, Spine1=3.6, Spine2=6.4, Chest=15.2, Neck1=1.4, Head=5.1, Shoulder=1.6, Arm=2.25, ForeArm=.75, Roll=.62, Hand=.52, Leg=11.2, Shin=3.55, Foot=.95, ToeBase=.25)
BODY = ['Hips', 'Spine1', 'Spine2', 'Chest', 'Neck1', 'Head'] + [s + j for s in ('Left', 'Right') for j in ('Shoulder', 'Arm', 'ForeArm', 'Roll', 'Hand')] + [s + j for s in ('Left', 'Right') for j in ('Leg', 'Shin', 'Foot', 'ToeBase')]
UP = {'Spine1': 'Hips', 'Spine2': 'Spine1', 'Chest': 'Spine2', 'Neck1': 'Chest', 'Head': 'Neck1'} | {s + a: ('Chest' if a == 'Shoulder' else 'Hips' if a == 'Leg' else s + b) for s in ('Left', 'Right') for a, b in dict(Shoulder='', Arm='Shoulder', ForeArm='Arm', Roll='ForeArm', Hand='Roll', Leg='', Shin='Leg', Foot='Shin', ToeBase='Foot').items()}
def bare(n): return n[4:] if n.startswith('Left') else n[5:] if n.startswith('Right') else n
def offset(n):
    b = bare(n)
    if b == 'Roll': return np.zeros(3)
    o = np.array(OFF[b], float) + (np.array(OFF['Neck2']) if n == 'Head' else 0)
    return o * [-1, 1, 1] if n.startswith('Right') else o
def shapes(n):
    b, k = bare(n), -1 if n.startswith('Right') else 1; c = lambda a, z, r: f'<geom type="capsule" fromto="{" ".join(f"{x:.4f}" for x in (*a, *z))}" size="{r}" mass="{{}}"/>'
    if b == 'Hips': return [c((-.075, -.03, 0), (.075, -.03, 0), .105)]
    if b == 'Spine1': return [c((-.06, .035, 0), (.06, .035, 0), .095)]
    if b == 'Spine2': return [c((-.065, .04, 0), (.065, .04, 0), .1)]
    if b == 'Chest': return [c((-.085, .12, .005), (.085, .12, .005), .115)]
    if b == 'Neck1': return [c((0, 0, 0), (0, .09, .02), .05)]
    if b == 'Head': return [c((0, .06, .01), (0, .10, .02), .088)]
    if b == 'Shoulder': return [c((k * .05, 0, -.03), (k * .12, 0, -.05), .045)]
    if b == 'Arm': return [c((k * .03, 0, 0), (k * .26, 0, 0), .044)]
    if b == 'ForeArm': return [c((k * .02, 0, 0), (k * .13, 0, 0), .04)]
    if b == 'Roll': return [c((k * .15, 0, 0), (k * .24, 0, 0), .032)]
    if b == 'Hand': return [f'<geom type="box" pos="{k * .07} -.015 0" size=".06 .022 .042" mass="{{}}"/>']
    if b == 'Leg': return [c((0, -.06, 0), (0, -.38, -.006), .072)]
    if b == 'Shin': return [c((0, -.04, 0), (0, -.36, -.03), .05)]
    if b == 'Foot': return [f'<geom name="{n}" type="box" pos="{k * .004} -.055 .035" size=".043 .022 .095" mass="{{}}" class="sole"/>']   # the sole is 8 cm under the ankle
    if b == 'ToeBase': return [f'<geom name="{n}" type="box" pos="{k * .002} -.008 .035" size=".045 .018 .04" mass="{{}}" class="sole"/>']
SPRING = {'Hips': 0, 'Spine1': 900, 'Spine2': 900, 'Chest': 800, 'Neck1': 90, 'Head': 70, 'Shoulder': 450, 'Arm': 260, 'ForeArm': 200, 'Roll': 40, 'Hand': 45, 'Leg': 700, 'Shin': 600, 'Foot': 380, 'ToeBase': 45}
SLOW = {'Spine1': 45, 'Spine2': 45, 'Chest': 40, 'Neck1': 5, 'Head': 4, 'Shoulder': 14, 'Arm': 8, 'ForeArm': 5, 'Roll': .8, 'Hand': 1.0, 'Leg': 30, 'Shin': 22, 'Foot': 11, 'ToeBase': 1.5}
ARMA = {'Roll': .006, 'Hand': .006, 'ToeBase': .008, 'Head': .01, 'Neck1': .01}
def mjcf(sword=True, step=1 / 300):
    AX = dict(x='1 0 0', y='0 1 0', z='0 0 1'); kids = {n: [m for m in BODY if UP.get(m) == n] for n in BODY}
    def part(n):
        b = bare(n); o = offset(n) if n != 'Hips' else np.array([0, .93, 0]); s = f'<body name="{n}" pos="{o[0]:.4f} {o[1]:.4f} {o[2]:.4f}">'
        if n == 'Hips': s += '<freejoint name="root"/>'
        for a, lo, hi, _ in JOINTS.get(n, []):
            q = f'damping="{SLOW[b]}" armature="{ARMA.get(b, .02)}"'
            s += f'<joint name="{n}" type="ball" {q}/>' if a == 'ball' else f'<joint name="{n}_{a}" axis="{AX[a]}" range="{lo} {hi}" {q}/>'
        g = shapes(n); s += ''.join(x.format(KG[b] / len(g)) for x in g)
        if n == 'RightHand' and sword:
            c, z = np.cos(TILT), np.sin(TILT); w = SWORD; tip = w['blade']; a = np.array([-z, 0, c])   # which way the blade points
            e = lambda t: ' '.join(f'{x:.4f}' for x in a * t); s += f'<body name="Sword" pos="{-GRIP[0]} {GRIP[1]} 0"><joint name="tilt" axis="0 1 0" range="-14 32" damping=".5" armature=".004"/><inertial pos="{e(.05 + w["balance"])}" mass="{w["kg"]}" fullinertia="{" ".join(f"{x:.6f}" for x in blade_inertia(a))}"/><geom type="capsule" fromto="{e(.08)} {e(.05 + tip)}" size=".012" contype="0" conaffinity="0"/><site name="tip" pos="{e(.05 + tip)}"/><site name="mid" pos="{e(.05 + tip * .72)}"/><site name="fist" pos="0 0 0"/></body>'
        return s + ''.join(part(m) for m in kids[n]) + '</body>'
    skip = ''.join(f'<exclude body1="{a}" body2="{b}"/>' for a, b in [('Hips', 'LeftLeg'), ('Hips', 'RightLeg'), ('Chest', 'LeftArm'), ('Chest', 'RightArm'), ('Hips', 'Spine2'), ('Neck1', 'LeftShoulder'), ('Neck1', 'RightShoulder'), ('LeftShoulder', 'RightShoulder'), ('LeftShin', 'LeftToeBase'), ('RightShin', 'RightToeBase'), ('LeftArm', 'LeftRoll'), ('RightArm', 'RightRoll'), ('LeftForeArm', 'LeftHand'), ('RightForeArm', 'RightHand')])
    return f'''<mujoco><compiler angle="degree" autolimits="true"/><option timestep="{step}" gravity="0 -9.81 0" integrator="implicitfast" iterations="6" ls_iterations="10" cone="pyramidal"/><visual><global offwidth="1280" offheight="1280"/></visual>
<default><geom condim="3" friction="1 .02 .001" contype="0" conaffinity="0" solref=".012 1"/><default class="sole"><geom contype="1" conaffinity="0" friction="1.05 .02 .001"/></default></default>
<worldbody><light pos="1 4 3" dir="-.2 -1 -.6"/><geom name="ground" type="plane" size="20 20 .1" quat="0.70710678 -0.70710678 0 0" contype="0" conaffinity="1" rgba=".45 .46 .5 1"/>{part('Hips')}</worldbody><contact>{skip}</contact></mujoco>'''
def blade_inertia(a):
    w = SWORD; along, across = 1.2e-4, w['kg'] * .30 ** 2          # radius of gyration 30 cm about its balance
    I = across * (np.eye(3) - np.outer(a, a)) + along * np.outer(a, a); return I[0, 0], I[1, 1], I[2, 2], I[0, 1], I[0, 2], I[1, 2]
if __name__ == '__main__':
    import mujoco
    m = mujoco.MjModel.from_xml_string(mjcf()); d = mujoco.MjData(m); mujoco.mj_forward(m, d); print('joints', m.njnt, 'nq', m.nq, 'nv', m.nv, 'kg', m.body_mass.sum().round(1), 'lowest sole', min(d.geom_xpos[i][1] - m.geom_size[i][1] for i in range(m.ngeom) if m.geom_type[i] == 6 and m.geom_contype[i]))
