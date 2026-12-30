"""The long finishers, one unbroken movement for each body. Drawn here in the form strokes.py explains, moved by motion.py, locked together by pairs.py.
RIGHT is the hero's right; the foe is drawn in his own measures, facing him from `gap` metres. Both begin where a fight leaves them: Dante on guard, the foe already on his knees."""
G = ((.28, 1.12, .40), (-.25, .75, .6)); U = ((.36, .98, .24), (-.1, -.45, .9)); K = 3.1416
S = {
 # lantern: past him on his sword side, the arm off in passing; round behind; the hood in his left hand; the head off; and he walks out holding it up to see by
 'finish/lantern/hero': dict(sec=3.6, hit=[.36, 1.12], go=(0, 1, 0), text='pair-lantern-hero', say='A swordsman strides forward swinging a sword upward, spins around behind his enemy, grabs him with the left hand, slashes across with the sword, then raises his left hand high and walks forward.', lean=34,
  path=[(0, 0, 0), (.18, -.2, .16), (.36, -.46, .52), (.52, -.62, 1.1), (.68, -.5, 1.66), (.84, -.18, 1.93), (1.0, -.02, 1.90), (1.14, 0, 1.80), (1.45, -.14, 1.82), (1.75, -.48, 1.56), (2.15, -.80, .98), (2.6, -.86, .36), (3.1, -.82, -.16), (3.6, -.8, -.42)],
  yaw=[(0, 0), (.2, -.25), (.36, .1), (.52, -.5), (.68, -1.7), (.84, -2.75), (1.0, -3.3), (1.14, -3.0), (1.3, -2.65), (1.75, -2.9), (2.2, -K), (3.6, -K)],
  hips=[(0, .93), (.2, .82), (.36, .84), (.68, .86), (.95, .88), (1.12, .80), (1.45, .92), (2.0, .95), (3.6, .93)],
  keys=[(0, *G), (.17, (.52, .72, -.02), (.55, -.45, -.7)), (.28, (.46, .78, .30), (.45, -.35, .8)), (.36, (.30, 1.02, .46), (0, .25, .97)), (.44, (.12, 1.45, .40), (-.35, .85, .4)), (.58, (.30, 1.72, .08), (-.1, .8, -.6)), (.78, (.50, 1.50, .02), (.45, .55, -.7)), (.94, (.56, 1.36, .02), (.65, .42, -.62)), (1.05, (.62, 1.22, .08), (.55, .10, .83)), (1.12, (.52, 1.17, .18), (-.74, .02, .67)), (1.19, (.20, 1.14, .36), (-.96, .0, .25)), (1.32, (-.22, 1.10, .30), (-.95, -.05, -.25)), (1.55, (-.18, 1.0, .36), (-.85, -.25, -.1)), (1.85, (.24, .92, .36), (-.2, -.7, .7)), (2.2, (.44, .92, .06), (.25, -.8, .5)), (2.6, (.40, 1.05, .22), (-.2, .3, .9)), (2.8, (.66, 1.0, .22), (.8, -.35, .5)), (3.05, (.62, .92, .08), (.6, -.65, .45)), (3.6, *G)],
  off=[(0, (-.30, 1.02, .28), (-.2, .3, .9)), (.3, (-.52, 1.18, .02), (-.5, .3, .6)), (.52, (-.40, 1.38, .36), (-.1, .4, .9)), (.66, (-.04, 1.32, .52), (.5, .2, .8)), (.84, (-.02, 1.38, .36), (.6, .2, .75)), (1.05, (-.04, 1.42, .34), (.6, .2, .75)), (1.15, (-.08, 1.50, .38), (.6, .25, .75)), (1.3, (-.22, 1.74, .42), (.5, .4, .75)), (1.55, (-.30, 1.94, .36), (.4, .5, .75)), (2.35, (-.30, 1.96, .38), (.4, .5, .75)), (2.55, (-.44, 1.72, .02), (.1, .8, .5)), (2.75, (-.76, 1.30, .26), (-.8, .1, .6)), (3.0, (-.62, 1.0, .20), (-.5, -.3, .8)), (3.6, (-.30, 1.02, .28), (-.2, .3, .9))]),
 'finish/lantern/foe': dict(sec=3.6, hit=[], go=(0, 1, 0), text='pair-lantern-foe', say='A person kneeling on both knees swings one arm, is pulled backward by the head, reaches up with the left hand, then goes limp and falls forward flat on the ground, dead.', free=(.36, 99), lean=90,
  path=[(0, 0, 0), (.6, 0, .02), (.9, 0, -.10), (1.2, 0, -.06), (1.6, 0, .02), (2.1, 0, .18), (3.6, 0, .24)], hips=[(0, .54), (.3, .58), (.7, .54), (.95, .58), (1.2, .54), (1.55, .50), (1.85, .34), (2.1, .14), (3.6, .12)],
  keys=[(0, *U), (.16, (.46, 1.22, .05), (.3, .85, -.3)), (.30, (.40, 1.26, .36), (.1, .8, .55)), (.36, (.36, 1.16, .46), (.0, .5, .85)), (3.6, *U)]),
 # onward: he runs at the man, lands on his chest with a boot, rides him down on to his back and along the stones, the sword through him; and runs on, the blade coming out by way of the head
 'finish/onward/hero': dict(sec=3.0, hit=[.96, 1.36], go=(0, 1, 0), text='pair-onward-hero', say='A swordsman runs forward and leaps up high, lands heavily in a deep crouch stabbing a sword straight down with both hands, then pulls it out swinging it up and walks on without looking back.', lean=45, two=(.45, 1.42),
  path=[(0, 0, 0), (.16, 0, .30), (.32, 0, .85), (.48, 0, 1.42), (.64, 0, 1.86), (.80, 0, 2.26), (.96, 0, 2.62), (1.16, 0, 2.98), (1.36, .04, 3.42), (1.6, .10, 4.12), (2.0, .14, 5.0), (2.5, .15, 5.75), (3.0, .15, 6.2)],
  hips=[(0, .93), (.2, .84), (.36, .90), (.5, 1.22), (.64, 1.44), (.80, 1.08), (.96, .56), (1.12, .55), (1.32, .78), (1.55, .94), (3.0, .93)],
  keys=[(0, *G), (.16, (.42, .98, .14), (.3, -.1, .9)), (.34, (.30, 1.35, .20), (.1, .85, .4)), (.5, (.12, 1.95, .16), (.0, .75, -.6)), (.64, (.06, 2.18, .22), (0, .35, -.9)), (.80, (.05, 1.75, .42), (0, -.75, .55)), (.96, (.05, .92, .38), (0, -.98, .18)), (1.14, (.06, .88, .40), (0, -.98, .0)), (1.28, (.14, 1.02, .52), (.05, -.80, -.55)), (1.36, (.20, 1.12, .60), (.05, -.62, .75)), (1.46, (.30, 1.62, .42), (.1, .55, .85)), (1.6, (.42, 1.60, .10), (.3, .85, -.35)), (1.85, (.62, 1.05, .08), (.75, -.35, .4)), (2.05, (.60, .92, .02), (.65, -.65, .2)), (2.5, (.46, .95, .12), (.4, -.45, .75)), (3.0, *G)]),
 'finish/onward/foe': dict(sec=3.0, hit=[], go=(0, 1, 0), text='pair-onward-foe', say='A person kneeling on both knees throws up both arms in front of the face, is knocked over backward and lies on the back kicking, then goes limp.', free=(.3, 99), lean=99,
  path=[(0, 0, 0), (.6, 0, .02), (3.0, 0, -.1)], hips=[(0, .54), (.6, .54), (.95, .14), (3.0, .13)], keys=[(0, *U), (.3, (.30, 1.30, .35), (.2, .9, .2)), (3.0, *U)]),
 # lifted: in under his guard to the hilt and never stops running, the man folded over the blade; then up over his head with him, and down
 'finish/lifted/hero': dict(sec=3.6, hit=[.42, 1.94], go=(0, 1, 0), text='pair-lifted-hero', say='A strong man charges forward pushing a heavy weight in front of him with both hands, heaves it up over his head, slams it down on the ground in front of him, then steps past it to the right and walks on.', lean=45, two=(.25, 2.3),
  path=[(0, 0, 0), (.2, 0, .22), (.42, 0, .78), (.7, 0, 1.62), (1.0, 0, 2.55), (1.26, 0, 3.15), (1.5, 0, 3.42), (1.72, 0, 3.55), (1.94, 0, 3.78), (2.22, .02, 3.78), (2.45, .32, 3.92), (2.7, .66, 4.35), (3.05, .78, 5.1), (3.6, .78, 6.05)],
  hips=[(0, .93), (.2, .76), (.42, .74), (.7, .80), (1.0, .82), (1.26, .70), (1.5, .90), (1.70, .98), (1.94, .58), (2.18, .60), (2.45, .84), (2.7, .92), (3.6, .93)],
  keys=[(0, *G), (.2, (.36, .86, -.10), (.0, .12, .99)), (.42, (.12, .98, .46), (0, .22, .97)), (.7, (.10, 1.02, .46), (0, .26, .96)), (1.0, (.10, 1.02, .45), (0, .30, .95)), (1.26, (.10, .92, .46), (0, .50, .86)), (1.48, (.08, 1.62, .36), (0, .90, .42)), (1.68, (.06, 1.92, .12), (0, .99, .05)), (1.82, (.06, 1.62, .52), (0, .25, .97)), (1.94, (.08, .78, .62), (0, -.96, .26)), (2.14, (.08, .76, .60), (0, -.96, .26)), (2.32, (.16, 1.30, .36), (0, -.80, .60)), (2.5, (.52, 1.10, .10), (.75, -.1, .6)), (2.75, (.62, .92, .08), (.6, -.65, .45)), (3.6, *G)]),
 'finish/lifted/foe': dict(sec=3.6, hit=[], go=(0, 1, 0), text='pair-lifted-foe', say='A person kneeling is hit hard in the stomach, folds over it, is lifted up in the air with arms and legs hanging, and is thrown down on the ground, dead.', free=(.3, 99), lean=99,
  path=[(0, 0, 0), (3.6, 0, 0)], hips=[(0, .54), (.4, .6), (1.3, .9), (1.94, .14), (3.6, .13)], keys=[(0, *U), (.3, (.42, 1.25, .25), (.2, .9, .2)), (3.6, *U)]),
  # pazzi: the long quiet one, for a man of that name. Three steps like a thought; the hand over the mouth and the sword in beside the spine; he is not dropped but let down, across a knee; the eyes are closed; the prayer; and he is laid by
 'finish/pazzi/hero': dict(sec=6.2, hit=[.72], go=(0, 1, 0), text='pair-pazzi-hero', say='A person sneaks forward crouching, grabs someone from behind, slowly kneels down on one knee lowering a heavy body in the left arm, bows the head and rests a hand on the body, then stands up and walks forward.', lean=45,
  path=[(0, 0, 0), (.25, 0, .34), (.5, 0, .82), (.72, 0, 1.06), (1.1, 0, 1.02), (1.5, 0, .92), (2.0, .02, .82), (2.6, .02, .80), (4.4, .02, .80), (4.9, .04, .86), (5.3, .25, 1.15), (5.7, .5, 1.75), (6.2, .55, 2.3)],
  hips=[(0, .90), (.25, .74), (.5, .76), (.72, .84), (1.1, .84), (1.5, .74), (2.0, .52), (2.4, .47), (4.4, .47), (4.85, .62), (5.2, .84), (5.6, .93), (6.2, .93)],
  keys=[(0, *G), (.25, (.40, .84, .02), (.1, -.1, .98)), (.5, (.36, .98, -.08), (.0, .12, .99)), (.72, (.18, 1.06, .44), (-.05, .18, .98)), (1.0, (.18, 1.04, .42), (-.05, .18, .98)), (1.22, (.36, .98, .0), (.1, .05, .99)), (1.5, (.58, .86, .10), (.5, -.55, .65)), (1.95, (.50, .78, .34), (.12, -.98, .1)), (2.15, (.50, .74, .36), (.10, -.99, .05)), (2.45, (.40, .86, .42), (.1, -.6, .7)), (2.75, (.12, .98, .48), (-.4, .1, .9)), (3.1, (.0, .84, .50), (-.5, -.1, .85)), (4.2, (.02, .80, .48), (-.5, -.1, .85)), (4.6, (.44, .78, .40), (.1, -.9, .3)), (4.8, (.50, .76, .36), (.10, -.99, .05)), (5.05, (.52, 1.0, .20), (.4, -.75, .4)), (5.5, (.48, .95, .10), (.4, -.45, .75)), (6.2, *G)],
  off=[(0, (-.30, 1.02, .28), (-.2, .3, .9)), (.3, (-.34, 1.10, .34), (-.1, .3, .9)), (.55, (-.10, 1.46, .52), (.6, .1, .7)), (.72, (.0, 1.56, .48), (.8, .0, .5)), (1.1, (.0, 1.52, .46), (.8, .0, .5)), (1.5, (-.12, 1.22, .46), (.7, .4, .5)), (2.0, (-.26, .74, .48), (.6, .7, .3)), (2.4, (-.28, .62, .50), (.5, .8, .2)), (4.4, (-.28, .62, .50), (.5, .8, .2)), (4.75, (-.24, .34, .58), (.4, .7, .5)), (4.95, (-.34, .60, .40), (.1, .3, .9)), (5.4, (-.36, .90, .22), (-.3, -.1, .9)), (6.2, (-.30, 1.02, .28), (-.2, .3, .9))]),
 'finish/pazzi/foe': dict(sec=6.2, hit=[], go=(0, 1, 0), text='pair-pazzi-foe', say='A person stands still looking around, is grabbed from behind and arches the back in pain, then goes limp and sinks slowly backward down to the ground and lies still.', free=(.6, 99), lean=99,
  path=[(0, 0, 0), (.6, 0, .0), (.72, 0, -.04), (1.2, 0, .0), (2.2, 0, .1), (6.2, 0, .1)], hips=[(0, .92), (.6, .92), (.76, .94), (1.1, .86), (1.5, .66), (2.0, .34), (2.4, .16), (6.2, .13)], keys=[(0, *U), (.6, *U), (6.2, *U)]),
 # shears: one man is the stair to the other. A boot on the kneeling man's shoulder, over him, the blade down through the one who was coming; the wheel that frees it takes the first man's head from behind; and he goes on round and out
 'finish/shears/hero': dict(sec=3.4, hit=[.92, 1.5], go=(0, 1, 0), text='pair-shears-hero', say='A swordsman runs, steps up high on a box and leaps off it, bringing a sword down with both hands as he lands, then spins all the way around to the right with a wide flat slash and walks on.', lean=45, two=(.5, 1.06),
  path=[(0, 0, 0), (.16, 0, .30), (.32, 0, .82), (.5, .02, 1.36), (.66, .06, 1.88), (.80, .10, 2.36), (.92, .12, 2.68), (1.12, .22, 2.80), (1.32, .44, 2.70), (1.5, .58, 2.58), (1.72, .66, 2.78), (2.0, .66, 3.25), (2.5, .62, 4.05), (3.0, .6, 4.6), (3.4, .6, 4.8)],
  yaw=[(0, 0), (.5, .1), (.92, 0), (1.1, -.35), (1.32, -1.7), (1.5, -2.75), (1.68, -4.0), (1.95, -5.7), (2.2, -2 * K), (3.4, -2 * K)],
  hips=[(0, .93), (.2, .84), (.36, 1.02), (.5, 1.42), (.66, 1.74), (.80, 1.52), (.92, 1.12), (1.06, .70), (1.3, .80), (1.5, .84), (1.8, .92), (3.4, .93)],
  keys=[(0, *G), (.18, (.44, .96, .10), (.3, -.1, .9)), (.36, (.34, 1.30, .16), (.2, .85, .3)), (.54, (.14, 1.86, .12), (.05, .8, -.55)), (.70, (.06, 1.98, .14), (0, .45, -.9)), (.82, (.05, 2.02, .42), (0, .80, .6)), (.92, (.05, 1.62, .60), (0, -.05, .99)), (1.04, (.02, .98, .56), (.05, -.42, .9)), (1.18, (.30, .92, .50), (.35, -.25, .9)), (1.34, (.62, 1.08, .26), (.80, .02, .55)), (1.5, (.60, 1.20, .34), (.45, .06, .89)), (1.62, (.66, 1.26, .12), (.94, .10, .25)), (1.85, (.62, 1.12, .02), (.75, -.15, -.5)), (2.15, (.58, .95, .06), (.7, -.6, .3)), (2.6, (.44, .95, .14), (.4, -.45, .75)), (3.4, *G)]),
 'finish/shears/foe': dict(sec=3.4, hit=[], go=(0, 1, 0), text='pair-shears-foe', say='A person kneeling on both knees is pushed down hard by the shoulder, catches himself with one hand on the floor, pushes himself back up, then goes limp and falls forward, dead.', free=(.3, 99), lean=90,
  path=[(0, 0, 0), (.6, 0, -.04), (1.0, 0, .02), (3.4, 0, .15)], hips=[(0, .54), (.42, .54), (.62, .36), (.9, .42), (1.4, .60), (1.6, .54), (2.0, .34), (2.3, .14), (3.4, .12)], keys=[(0, *U), (.3, (.40, 1.0, .30), (.1, .5, .85)), (3.4, *U)]),
 'finish/shears/foe2': dict(sec=3.4, hit=[], go=(0, 1, 0), text='pair-shears-foe2', say='A person runs forward raising a sword over the head, is struck down from above, drops hard on both knees, sways, and falls over on the side, dead.', free=(.80, 99), lean=80,
  path=[(0, 0, -.9), (.3, 0, -.62), (.6, 0, -.25), (.88, 0, 0), (1.2, 0, -.06), (3.4, 0, -.1)], hips=[(0, .92), (.5, .90), (.93, .90), (1.08, .74), (1.24, .50), (1.7, .46), (2.0, .3), (2.25, .14), (3.4, .13)], keys=[(0, *U), (.4, (.42, 1.3, .15), (.3, .85, .2)), (.7, (.34, 1.78, .02), (.1, .75, -.6)), (.88, (.32, 1.72, .22), (0, .9, .2)), (3.4, *U)]),
 # seat: he sets the sword down like a chair and sits the man on it. Hilt on the stones, point up, a hand in the collar, and backward and down; then the man is rocked up off the blade and let fall behind him
 'finish/seat/hero': dict(sec=3.2, hit=[.84], go=(0, 1, 0), text='pair-seat-hero', say='A person sneaks forward crouching, reaches up to grab something high in front with the left hand, drops down onto one knee pulling it down hard to the ground, holds it there, then stands up and walks forward.', lean=50,
  path=[(0, 0, 0), (.25, 0, .30), (.5, 0, .60), (.84, -.04, .56), (1.4, -.04, .54), (1.75, .0, .46), (2.05, .22, .62), (2.5, .62, 1.35), (3.2, .66, 2.5)],
  hips=[(0, .90), (.25, .74), (.48, .72), (.84, .46), (1.4, .46), (1.75, .72), (2.1, .92), (3.2, .93)],
  keys=[(0, *G), (.25, (.36, .78, .10), (.1, .1, .98)), (.45, (.26, .42, .40), (0, .75, .65)), (.58, (.22, .20, .50), (0, .97, .20)), (1.38, (.22, .20, .50), (0, .96, .26)), (1.72, (.24, .60, .42), (0, .30, .95)), (1.92, (.36, .82, -.10), (.05, .15, .98)), (2.15, (.60, .98, .05), (.75, -.2, .5)), (2.5, (.50, .95, .10), (.5, -.5, .7)), (3.2, *G)],
  off=[(0, (-.30, 1.02, .28), (-.2, .3, .9)), (.3, (-.20, 1.25, .45), (-.1, .4, .9)), (.5, (-.04, 1.46, .66), (.2, .2, .9)), (.84, (-.04, .72, .52), (.2, -.2, .9)), (1.38, (-.04, .62, .50), (.2, -.2, .9)), (1.72, (-.08, .98, .56), (.1, .3, .9)), (1.95, (-.28, .95, .45), (-.1, .1, .9)), (2.4, (-.34, .92, .20), (-.3, -.1, .9)), (3.2, (-.30, 1.02, .28), (-.2, .3, .9))]),
 'finish/seat/foe': dict(sec=3.2, hit=[], go=(0, 1, 0), text='pair-seat-foe', say='A person stands still looking around, is suddenly pulled over backward and falls down on his back, arms thrown up.', free=(.45, 99), lean=99,
  path=[(0, 0, 0), (.5, 0, 0), (3.2, 0, .1)], hips=[(0, .92), (.5, .92), (.9, .3), (3.2, .13)], keys=[(0, *U), (.5, *U), (3.2, *U)]),
 # coin: a coin over the man's shoulder. It rings on the stones; he stoops for it; and the sword comes down on a neck held out to it
 'finish/coin/hero': dict(sec=3.4, hit=[1.86], go=(0, 1, 0), text='pair-coin-hero', say='A person flicks a small object high forward with the left hand, walks forward calmly, raises a sword high over the head with both hands, chops it straight down in front of him, then turns and walks on.', lean=45, two=(1.3, 2.05),
  path=[(0, 0, 0), (.4, 0, .06), (.7, -.08, .36), (1.0, -.30, .95), (1.3, -.62, 1.58), (1.6, -.88, 2.12), (1.86, -.90, 2.36), (2.15, -.88, 2.44), (2.5, -.80, 2.95), (2.9, -.74, 3.65), (3.4, -.72, 4.3)],
  yaw=[(0, 0), (.6, .1), (1.0, 0), (1.35, -.6), (1.62, -1.08), (1.86, -1.17), (2.1, -1.1), (2.5, -.25), (2.8, 0), (3.4, 0)],
  hips=[(0, .93), (1.3, .93), (1.65, .95), (1.86, .80), (2.1, .82), (2.4, .92), (3.4, .93)],
  keys=[(0, *G), (.4, (.40, .90, .08), (.25, -.5, .8)), (1.0, (.42, .90, .08), (.3, -.45, .8)), (1.35, (.28, 1.30, .22), (.1, .9, .35)), (1.62, (.10, 1.96, .06), (0, .5, -.85)), (1.77, (.06, 1.72, .44), (0, .75, .65)), (1.86, (.04, .98, .60), (0, -.08, .99)), (1.98, (.04, .60, .50), (0, -.55, .82)), (2.2, (.20, .72, .40), (.25, -.55, .78)), (2.55, (.46, .92, .12), (.4, -.5, .75)), (3.4, *G)],
  off=[(0, (-.30, 1.02, .28), (-.2, .3, .9)), (.14, (-.24, .92, .36), (0, .2, .95)), (.28, (-.20, 1.46, .56), (0, .7, .7)), (.5, (-.30, 1.15, .36), (-.1, .3, .9)), (1.0, (-.32, .95, .15), (-.2, -.1, .9)), (1.3, (.1, 1.25, .3), (.3, .3, .8)), (2.1, (.0, .62, .4), (.3, .1, .8)), (2.5, (-.32, .92, .18), (-.3, -.1, .9)), (3.4, (-.30, 1.02, .28), (-.2, .3, .9))]),
 'finish/coin/foe': dict(sec=3.4, hit=[], go=(0, 1, 0), text='pair-coin-foe', say='A person stands, hears something and looks down at the ground ahead, takes a step and bends far down to pick up a small thing off the floor with the left hand.', free=(.5, 99), lean=99,
  path=[(0, 0, 0), (.7, 0, 0), (1.2, 0, -.12), (3.4, 0, -.15)], hips=[(0, .92), (.8, .92), (1.35, .72), (1.86, .66), (3.4, .66)], keys=[(0, *U), (.8, *U), (3.4, *U)], off=[(0, (-.3, .9, .15), (0, -.6, .7)), (.85, (-.3, .9, .2), (0, -.6, .7)), (1.4, (-.12, .16, .60), (0, -.8, .5)), (3.4, (-.12, .10, .62), (0, -.8, .5))]),
 # torn: his own hand ends him. The wrist is caught, the sword nails his thigh to his calf, a boot goes to his breast and the arm comes off; his sword is still in its fist, and with that Dante takes his head. His own he fetches out of the leg, and only then does the body fall
 'finish/torn/hero': dict(sec=3.9, hit=[.46, 1.90], go=(0, 1, 0), text='pair-torn-hero', say='A strong man stabs down with his right hand, grabs something with both hands and lifts his right foot to push against it, pulls back hard with his whole body and stumbles backward, then swings a sword wide from right to left with a step forward, and walks away.',
  path=[(0, 0, 0), (.2, -.02, .20), (.46, 0, .42), (.72, -.04, .40), (1.0, -.05, .34), (1.22, -.06, .22), (1.38, -.08, -.10), (1.62, -.04, -.08), (1.90, .02, .34), (2.12, .06, .44), (2.42, .10, .36), (2.64, .12, .28), (2.92, .46, .74), (3.25, .72, 1.65), (3.9, .76, 3.2)],
  yaw=[(0, 0), (.3, .15), (.46, .2), (.72, 0), (1.22, -.05), (1.42, -.35), (1.66, -.70), (1.90, .05), (2.12, .60), (2.42, .15), (2.64, -.05), (2.92, -.15), (3.9, 0)],
  hips=[(0, .93), (.2, .86), (.46, .80), (.72, .88), (1.0, .86), (1.22, .84), (1.40, .84), (1.66, .88), (1.90, .80), (2.12, .82), (2.42, .82), (2.64, .90), (3.0, .94), (3.9, .93)],
  keys=[(0, *G), (.2, (.36, 1.36, .05), (-.05, -.30, .93)), (.34, (.32, 1.28, .22), (-.12, -.65, .75)), (.46, (.24, .95, .34), (-.14, -.77, .62)), (.58, (.24, .93, .36), (-.14, -.77, .62)), (.76, (.0, 1.10, .54), (-.4, .5, .6)), (1.0, (.0, 1.10, .50), (-.4, .5, .6)), (1.22, (.02, 1.08, .44), (-.4, .5, .6)), (1.36, (.12, 1.14, .34), (-.2, .7, .5)), (1.48, (.16, 1.20, .30), (.1, .75, .4)), (1.68, (.50, 1.28, -.02), (.6, .3, -.7)), (1.81, (.58, 1.18, .16), (.75, .05, .6)), (1.90, (.40, 1.10, .42), (-.15, 0, .98)), (2.0, (.08, 1.06, .42), (-.85, -.05, .5)), (2.14, (-.22, 1.04, .28), (-.95, -.05, -.1)), (2.42, (.12, .95, .38), (-.14, -.77, .62)), (2.64, (.20, 1.32, .18), (-.14, -.77, .62)), (2.85, (.48, 1.10, .05), (.3, -.55, .75)), (3.3, (.44, .92, .10), (.3, -.5, .8)), (3.9, *G)],
  off=[(0, (-.30, 1.02, .28), (-.2, .3, .9)), (.18, (-.34, 1.30, .44), (0, .6, .8)), (.32, (-.26, 1.36, .52), (.3, .5, .8)), (.70, (-.18, 1.18, .42), (.4, .2, .8)), (1.22, (-.16, 1.16, .32), (.4, .2, .8)), (1.36, (-.06, 1.20, .34), (.5, .2, .7)), (1.50, (-.02, 1.16, .34), (.5, .2, .7)), (1.70, (-.38, 1.10, .30), (-.3, .2, .9)), (1.95, (-.50, 1.05, -.05), (-.6, .1, .5)), (2.42, (-.34, 1.0, .22), (-.2, .2, .9)), (3.9, (-.30, 1.02, .28), (-.2, .3, .9))]),
 'finish/torn/foe': dict(sec=3.9, hit=[], go=(0, 1, 0), text='pair-torn-foe', say='A person kneeling on both knees swings one arm forward, is held by the wrist and pulled forward, struggles and leans back, then sways, goes limp and falls forward flat on the ground, dead.', free=(.40, 99), lean=90,
  path=[(0, 0, 0), (1.2, 0, .04), (1.5, 0, -.06), (3.9, 0, -.02)], hips=[(0, .54), (2.6, .54), (3.0, .14), (3.9, .12)],
  keys=[(0, *U), (.16, (.46, 1.24, .05), (.3, .85, -.3)), (.30, (.34, 1.28, .42), (.1, .85, .45)), (.40, (.30, 1.20, .50), (.0, .85, .5)), (3.9, *U)]),
 # strung: an archer, and his own bow. Dante walks up to it, takes it out of his hand, goes round behind him, and puts his head between the string and the wood; a boot between the shoulders, and he draws it as it was made to be drawn, till the string comes through
 'finish/strung/hero': dict(sec=3.8, hit=[1.84], go=(0, 1, 0), text='pair-strung-hero', say='A person walks forward and turns around behind someone, raises the left hand over his head, then pulls back hard with the left arm while pushing forward with the right foot, stumbles one step backward, and walks away.', lean=40,
  path=[(0, 0, 0), (.2, .20, .24), (.4, .46, .80), (.6, .58, 1.45), (.8, .36, 2.02), (1.0, .05, 2.24), (1.2, 0, 2.24), (1.6, 0, 2.30), (1.84, 0, 2.46), (2.02, .05, 2.54), (2.3, .32, 2.22), (2.6, .66, 1.45), (3.1, .74, .30), (3.8, .74, -.95)],
  yaw=[(0, 0), (.35, .3), (.6, 1.25), (.8, 2.35), (1.0, K), (1.95, K), (2.3, K + .75), (2.6, K + .3), (3.1, K), (3.8, K)],
  hips=[(0, .93), (.2, .90), (.6, .91), (1.0, .92), (1.2, .88), (1.6, .86), (1.84, .82), (2.05, .84), (2.4, .93), (3.8, .93)],
  keys=[(0, *G), (.3, (.46, .94, .06), (.4, -.5, .7)), (1.0, (.54, .96, -.04), (.55, -.6, .45)), (1.6, (.62, 1.02, -.08), (.65, -.5, .45)), (1.9, (.64, 1.08, .02), (.7, -.35, .5)), (2.4, (.48, .92, .10), (.35, -.55, .75)), (3.8, *G)],
  off=[(0, (-.30, 1.02, .28), (-.2, .3, .9)), (.22, (-.32, 1.14, .48), (-.6, .4, .6)), (.38, (-.34, 1.12, .46), (-.8, .3, .4)), (.62, (-.24, 1.52, .34), (-.8, .3, .2)), (.84, (-.06, 1.78, .44), (-.95, 0, .1)), (1.02, (-.02, 1.34, .50), (-1, 0, 0)), (1.6, (-.04, 1.30, .38), (-1, 0, 0)), (1.86, (-.20, 1.24, .04), (-.9, 0, -.3)), (2.1, (-.50, 1.10, -.05), (-.7, -.2, .4)), (2.5, (-.52, .98, .08), (-.4, -.1, .8)), (3.8, (-.30, 1.02, .28), (-.2, .3, .9))]),
 'finish/strung/foe': dict(sec=3.8, hit=[], go=(0, 1, 0), text='pair-strung-foe', say='A person kneeling on both knees holds one arm out in front, then grabs his own throat with both hands, is pulled backward by the neck and struggles, goes limp and falls forward flat on the ground, dead.', free=(.40, 99), lean=95,
  path=[(0, 0, 0), (1.1, 0, 0), (1.5, 0, -.05), (1.9, 0, 0), (2.4, 0, .15), (3.8, 0, .18)], hips=[(0, .54), (1.9, .54), (2.4, .14), (3.8, .12)], keys=[(0, *U), (.2, (.30, 1.18, .40), (.0, .9, .3)), (.40, (.30, 1.10, .46), (.0, .9, .3)), (3.8, *U)]),
 # twain: one thrust, two men. In to the hilt through the first and never stops running; the second comes to help him and is taken on the same point; then he turns with all of it, and the edge goes out through both of them at the waist
 'finish/twain/hero': dict(sec=3.4, hit=[.42, 1.04, 1.56], go=(0, 1, 0), text='pair-twain-hero', say='A strong man charges forward pushing a heavy weight in front of him with both hands, stops hard in a wide stance, then swings a sword wide around to the right with both hands turning his whole body, and walks on.', lean=40, two=(.25, 1.95),
  path=[(0, 0, 0), (.2, 0, .22), (.42, 0, .78), (.7, 0, 1.55), (.95, 0, 2.2), (1.15, 0, 2.52), (1.32, 0, 2.58), (1.5, .02, 2.52), (1.66, .10, 2.62), (1.95, .46, 3.05), (2.3, .74, 3.85), (2.8, .80, 4.9), (3.4, .80, 6.0)],
  yaw=[(0, 0), (1.2, 0), (1.42, .30), (1.52, -.30), (1.64, -1.30), (1.85, -1.55), (2.1, -.65), (2.4, 0), (3.4, 0)],
  hips=[(0, .93), (.2, .76), (.42, .74), (.7, .80), (.95, .80), (1.15, .70), (1.38, .72), (1.64, .80), (1.95, .90), (3.4, .93)],
  keys=[(0, *G), (.2, (.36, .86, -.10), (.0, .12, .99)), (.42, (.12, .98, .46), (0, .16, .98)), (.7, (.10, 1.02, .46), (0, .10, .99)), (.98, (.10, 1.02, .45), (0, .06, .99)), (1.16, (.08, 1.02, .56), (0, .04, .99)), (1.32, (.06, 1.02, .52), (0, .04, .99)), (1.42, (-.02, 1.02, .50), (-.12, .04, .99)), (1.52, (.18, 1.03, .52), (.0, .02, .99)), (1.64, (.44, 1.04, .38), (.55, .0, .83)), (1.85, (.60, 1.16, .02), (.8, .2, -.4)), (2.2, (.52, .92, .08), (.45, -.6, .6)), (2.6, (.46, .92, .10), (.35, -.55, .75)), (3.4, *G)]),
 'finish/twain/foe': dict(sec=3.4, hit=[], go=(0, 1, 0), text='pair-lifted-foe', say='A person kneeling is hit hard in the stomach, folds over it, is lifted up in the air with arms and legs hanging, and is thrown down on the ground, dead.', free=(.3, 99), lean=99,
  path=[(0, 0, 0), (3.4, 0, 0)], hips=[(0, .54), (.4, .6), (1.3, .9), (1.94, .14), (3.4, .13)], keys=[(0, *U), (.3, (.42, 1.25, .25), (.2, .9, .2)), (3.4, *U)]),
 'finish/twain/foe2': dict(sec=3.4, hit=[], go=(0, 1, 0), text='pair-twain-foe2', say='A person runs forward fast raising a sword high over the head with the right hand, runs into something at the waist and stops dead, doubled over it.', free=(1.02, 99), lean=60,
  path=[(0, 0, -1.7), (.3, 0, -1.15), (.6, 0, -.6), (.9, 0, -.08), (1.04, 0, .05), (3.4, 0, .05)], hips=[(0, .92), (3.4, .90)], keys=[(0, *U), (.35, (.42, 1.2, .15), (.3, .85, .2)), (.75, (.32, 1.75, .02), (.1, .7, -.7)), (1.02, (.26, 1.72, .28), (.0, .9, .3)), (3.4, (.3, 1.2, .4), (0, .3, .9))]),
  # felled: the giant of the Gate. Up him by the knee, round in the air over his back, and down with the sword at the root of his neck; carried up on the hilt as he rears; and when his knees go, the blade is torn out sideways and the head goes with it.
 # Drawn as key poses for both bodies in one Blender room (tools/blender/pair.py) and acted between them by the motion model, so nothing is drawn here: a sentence longer than its keys is taken for a recording.
 'finish/felled/hero': dict(sec=3.9, hit=[1.16, 2.60], go=(0, 1, 0), lean=99, keys=[(0, *G), (3.9, *G)]),
 'finish/felled/foe': dict(sec=3.9, hit=[], go=(0, 1, 0), lean=99, keys=[(0, *U), (3.9, *U)]),
 # last: the one that ends the fight in the clearing. He gives ground and Dante walks him down; lashes out, and the arm is gone; the same steel comes round behind his knee; held by the horn, he has the whole length of it sent down behind his collarbone; it is drawn, and takes the head
 'finish/last/hero': dict(sec=6.3, hit=[1.60, 2.36, 3.72, 5.06], go=(0, 1, 0), lean=99, keys=[(0, *G), (6.3, *G)]),
 'finish/last/foe': dict(sec=6.3, hit=[], go=(0, 1, 0), lean=99, keys=[(0, *U), (6.3, *U)]),
 # cords: the first scourger, with its own scourge. The lash is a rope of the game's; here he only takes it, hauls, cuts, stands his sword in the ground, and pulls with a boot on its breast
 'finish/cords/hero': dict(sec=5.5, hit=[1.18], go=(0, 1, 0), lean=99, keys=[(0, *G), (5.5, *G)]),
 'finish/cords/foe': dict(sec=5.5, hit=[], go=(0, 1, 0), lean=99, keys=[(0, *U), (5.5, *U)]),
 # miser: the first of them, with its own weight. Off its road, the leg from under it, round behind the stone, and back over it
 'finish/miser/hero': dict(sec=5.5, hit=[1.02], go=(0, 1, 0), lean=99, keys=[(0, *G), (5.5, *G)]),
 'finish/miser/foe': dict(sec=5.5, hit=[], go=(0, 1, 0), lean=99, keys=[(0, *U), (5.5, *U)]),
 # fallen: the first black cherub. By the throat and up; a wing off; and down on it with the point at its breast
 'finish/fallen/hero': dict(sec=5.3, hit=[1.54, 2.76], go=(0, 1, 0), lean=99, keys=[(0, *G), (5.3, *G)]),
 'finish/fallen/foe': dict(sec=5.3, hit=[], go=(0, 1, 0), lean=99, keys=[(0, *U), (5.3, *U)]),
 # notch: the first archer. Its first arrow turned aside, the bow down, the arm that draws it off, and one of its own up under the jaw, driven home with the pommel
 'finish/notch/hero': dict(sec=4.7, hit=[1.40, 2.76], go=(0, 1, 0), lean=99, keys=[(0, *G), (4.7, *G)]),
 'finish/notch/foe': dict(sec=4.7, hit=[], go=(0, 1, 0), lean=99, keys=[(0, *U), (4.7, *U)]),
 # unseam: the first hound. On his knees beneath its leap, the sword stood up and its own flight opening it; round to what comes crawling back; up through the jaw, and off the steel with a boot. The hound is no man and has no row: tools/assets/prey.py.
 'finish/unseam/hero': dict(sec=5.0, hit=[1.0, 3.14], go=(0, 1, 0), lean=99, keys=[(0, *G), (5.0, *G)]),
 'finish/jaws/hero': dict(sec=4.9, hit=[1.7, 2.94], go=(0, 1, 0), lean=99, keys=[(0, *G), (4.9, *G)]),
}
def near(p, a, d):
    """How far point p is off the line from a along d, and how far along it."""
    v = p - a; u = (v * d).sum(-1, keepdims=True); return v - u * d, u
def lantern(h, f, t):
    import numpy as np, pairs as P
    up = np.array([0, 1., 0]); F = lambda x: int(round(x * 30))
    f.kneel(f.off, t, (.42, .74), .80, 1.30, 1.86)
    # the hood is hauled back and up: he bows from the loins, chest open, and jerks against it; let go, he sags the other way before he goes over
    bow = -34 * P.rise(t, .70, .92) * (1 - P.rise(t, 1.12, 1.24)) + 5 * P.during(t, .84, 1.08, .05) * np.sin((t - .84) * 34) + 30 * P.rise(t, 1.13, 1.5) * (1 - P.rise(t, 1.55, 1.86)); ax = P.unit(f.rot[:, P.CHEST][:, :, 0] * [1, 0, 1]); low = set(range(67, 77))
    for j, w in ((1, .30), (2, .35), (3, .35)):
        up_ = [i for i in range(j, 77) if i not in low]; M = P.Q.from_rotvec(np.radians(bow * w)[:, None] * ax).as_matrix(); c = f.pos[:, j].copy(); f.pos[:, up_] = c[:, None] + np.einsum('tij,tkj->tki', M, f.pos[:, up_] - c[:, None]); f.rot[:, up_] = M[:, None] @ f.rot[:, up_]
    f.lean(np.array([0, 0, .10]), P.rise(t, .66, .96))   # dragged on his knees
    # flat on the stones, not on his fingertips
    lie = P.rise(t, 1.62, 1.88); trunk = f.pos[:, [P.ROOT, P.CHEST, P.LEG['L'], P.LEG['R']]][:, :, 1].min(1); f.move(np.outer(lie * np.minimum(0, .115 - trunk), [0, 1, 0])); hl = f.pos[:, P.HA['L']]; f.shift('L', np.outer(np.maximum(0, .05 - hl[:, 1]), [0, 1, 0]) + np.outer(lie, [.12, 0, 0]), lie)
    crown = f.pos[:, P.HEAD_] + P.unit(f.pos[:, P.HEAD_] - f.pos[:, P.NECK]) * .17; w = P.during(t, .72, 1.12, .12); print('hood', np.linalg.norm((crown - h.grip('L'))[w > .9], axis=1).max().round(2), h.shift('L', crown - h.grip('L'), w))
    wrist = h.pos[:, P.HA['L']] * .8 + h.pos[:, P.EL['L']] * .2; w = P.during(t, .90, 1.10, .14); print('claws', f.shift('L', wrist - f.grip('L'), w))
    import wrists
    held = .10 - .07 * P.during(t, .72, 1.12, .12); wrists.sound(h.pos, h.rot, [.36, 1.12], held); wrists.sound(f.pos, f.rot, [.36], .10 - .07 * P.during(t, .90, 1.10, .14))
    # the edge goes through: his arm in passing, his neck on the way back
    arm = f.pos[:, P.SH['R']] * .35 + f.pos[:, P.EL['R']] * .65; d, u = near(arm, h.grip('R'), h.blade('R')); print('arm off by', d[F(.36)].round(2), 'along', u[F(.36)].round(2)); f.shift('R', -np.repeat(d[F(.36)][None], f.n, 0) , P.during(t, .30, .40, .16))
    neck = f.pos[:, P.NECK] * .55 + f.pos[:, P.HEAD_] * .45; through(h, neck, P.during(t, 1.08, 1.17, .14), 'neck', [.36, 1.12], held, i=F(1.12))
def bend(m, deg, share=((1, .35), (2, .35), (3, .30))):
    """Bows him from the loins by so many degrees (or straightens him, below 0), arms and head going along."""
    import numpy as np, pairs as P
    ax = P.unit(m.rot[:, P.CHEST][:, :, 0] * [1, 0, 1]); low = set(range(67, 77))
    for j, w in share:
        o = [i for i in range(j, 77) if i not in low]; M = P.Q.from_rotvec(np.radians(deg * w)[:, None] * ax).as_matrix(); c = m.pos[:, j].copy(); m.pos[:, o] = c[:, None] + np.einsum('tij,tkj->tki', M, m.pos[:, o] - c[:, None]); m.rot[:, o] = M[:, None] @ m.rot[:, o]
def twin(m):
    import pairs as P
    o = P.Man.__new__(P.Man); o.__dict__.update(m.__dict__); o.pos, o.rot = m.pos.copy(), m.rot.copy(); return o
def mix(a, b, w):
    """a becomes b as far as w says, joint by joint."""
    import pairs as P, numpy as np
    A, B = (P.Q.from_matrix(x.rot.reshape(-1, 3, 3)) for x in (a, b)); root = a.pos[:, 0] * (1 - w)[:, None] + b.pos[:, 0] * w[:, None]; a.rot = (A * P.Q.from_rotvec((A.inv() * B).as_rotvec() * np.repeat(w, 77)[:, None])).as_matrix().reshape(a.rot.shape); a.stand(a.off, root)
def hilt(h, w, back=-.115):
    """The left hand on the hilt behind the right, as far as the arm reaches."""
    import pairs as P, numpy as np, wrists
    b = h.blade('R'); y = h.grip('R') + b * back; far = np.linalg.norm(y - h.pos[:, P.SH['L']], axis=1) > .565; k = np.array([1, 2, 3, 4, 3, 2, 1]) / 16; far = np.array([far[max(0, i - 3):i + 4].any() for i in range(h.n)]); w = w * np.convolve(np.pad(1. - far, 3, 'edge'), k, 'valid')
    _, _, H, E, R = wrists.ease_in(h.pos, h.rot, 'L', np.full(h.n, .08), blade=False, hilt=(y, b, w)); wrists.put(h.pos, h.rot, 'L', H, E, R)
def through(h, spot, w, note, hits, free=None, far=.8, i=None, least=0):
    """The blade is carried sideways until it runs through that spot, no more than `far` from the hand, and the wrists are put right again; and once more, for that moves it."""
    import wrists, numpy as np
    i = int(w.argmax()) if i is None else i
    for k in range(3):
        b = h.blade('R'); d, u = near(spot, h.grip('R'), b); print(note, 'off by', d[i].round(2), 'along', u[i].round(2)); h.shift('R', d + b * (np.maximum(0, u - far) - np.maximum(0, least - u)), w) if len(np.flatnonzero(w > .5)) > 8 else h.shift('R', np.repeat((d + b * (np.maximum(0, u - far) - np.maximum(0, least - u)))[i][None], h.n, 0), w); wrists.sound(h.pos, h.rot, hits, free)
    d, u = near(spot, h.grip('R'), h.blade('R')); print(note, 'end off by', d[i].round(2), 'along', u[i].round(2))
def onward(h, f, t):
    import numpy as np, pairs as P, wrists
    F = lambda x: int(round(x * 30)); r = P.rise; up = np.array([0, 1., 0]); f.kneel(f.off, t, (.03, .3), .35, 99, 100); f.pose(f.off, r(t, .62, .86), P.pinned(t, 1.34, 1.46), hip=.14)
    for s_, k in (('R', -1), ('L', 1)): face = f.pos[:, P.HEAD_] + f.rot[:, P.CHEST][:, :, 2] * .34 + up * .08 + np.cross(up, f.rot[:, P.CHEST][:, :, 2]) * (.14 * k); f.shift(s_, face - f.grip(s_), P.during(t, .34, .62, .14))
    # under his boots from the moment he lands, and then a last few hands' breadths of its own
    chest = f.pos[:, P.CHEST]; want = (h.pos[:, 0] - chest) * [1, 0, 1] + [0, 0, .02]; a = F(1.14); v = (want[a] - want[a - 3]) * 10; T = np.maximum(t - t[a], 0); want[a:] = want[a] + v * (.2 * (1 - np.exp(-T[a:] / .2)))[:, None]; f.move(want * r(t, .56, .70)[:, None])
    top = f.pos[:, P.CHEST, 1] + .12; feet = h.pos[:, :, 1].min(1); w = P.during(t, .66, 1.16, .1); print('boots', (top - feet)[F(.7)].round(2), (top - feet)[F(.96)].round(2), (top - feet)[F(1.1)].round(2)); h.move(np.outer((top - feet) * w, up)); low = h.pos[:, :, 1].min(1); h.move(np.outer(np.maximum(0, .02 - low), up))
    k = r(t, 1.14, 1.34)[:, None]; spot = (f.pos[:, P.CHEST] * .6 + f.pos[:, P.NECK] * .4) * (1 - k) + f.pos[:, P.HEAD_] * k; two = P.during(t, .45, 1.42, .14)
    wrists.sound(h.pos, h.rot, [.96, 1.36]); through(h, spot, P.during(t, .94, 1.34, .14), 'heart', [.96, 1.15, 1.36], None, .7, F(1.0)); hilt(h, two); wrists.say(h.pos, h.rot, 'end ')
def spitted(t):
    """Folded over a blade. Clawing at it while he is run backwards; hanging from it when he is up; flung out as he comes down."""
    import numpy as np, pairs as P
    def of(a, sd, nm):
        z = np.zeros(len(t)); up = P.rise(t, 1.26, 1.62); down = P.rise(t, 1.70, 1.90); run = (1 - up) * np.sin(t * 13 + (0 if sd < 0 else 2.7)); fold = 34 + 14 * up - 70 * down
        if a == 'Hips': return P.turn(z - 14 + 6 * up)
        if a == 'Spine1': return P.turn(fold * .35)
        if a in ('Spine2', 'Chest'): return P.turn(fold * (.7 if a == 'Spine2' else 1))
        if a.startswith('Neck') or a in ('Head', 'HeadEnd', 'Jaw', 'LeftEye', 'RightEye'): return P.turn(fold * 1.35 + 6 * np.sin(t * 17) * (1 - up))
        if nm == 'Leg': return P.turn(z - 42 + 12 * run - 16 * up + 50 * down, 0, -sd * 8)
        if nm == 'Shin': return P.turn(z - 6 + 18 * run + 14 * up + 20 * down, 0, -sd * 6)
        if nm == 'Foot' or nm.startswith('Toe'): return P.turn(z + 10 + 30 * up)
        if nm == 'Shoulder': return P.turn(fold * .8, 0, sd * 4)
        if a.startswith(('Left', 'Right')): return P.turn(z - 58 - 20 * up + 90 * down, 0, sd * (46 - 10 * down)) if nm == 'Arm' else P.turn(z - 84 - 6 * up + 96 * down, 0, sd * (58 - 20 * down))
        return P.turn(z)
    return of
def lifted(h, f, t):
    import numpy as np, pairs as P, wrists
    F = lambda x: int(round(x * 30)); r = P.rise; up = np.array([0, 1., 0]); on = r(t, .34, .46); two = P.during(t, .28, 2.28, .14); wrists.sound(h.pos, h.rot, [.42, 1.94]); hilt(h, two); wrists.say(h.pos, h.rot, 'end ')
    f.kneel(f.off, t, (.03, .3), 99, 99, 100); f.pose(f.off, on, spitted(t), hip=.86); b, g = h.blade('R'), h.grip('R'); belly = lambda: f.pos[:, 1] * .7 + f.pos[:, 2] * .3
    pitch = np.arctan2(b[:, 1], np.linalg.norm(b[:, [0, 2]], axis=1) * np.sign(b[:, 2])); pitch = np.unwrap(pitch); print('pitch', np.degrees(pitch[[F(.5), F(1.6), F(1.82), F(1.94)]]).round()); a = -pitch * on * (t < 5); M = P.Q.from_rotvec(np.outer(a, [1., 0, 0])).as_matrix(); c = belly()[:, None].copy(); f.pos = c + np.einsum('tij,tkj->tki', M, f.pos - c); f.rot = M[:, None] @ f.rot
    deep = .30 + .34 * r(t, 1.80, 1.94); f.move((g + b * deep[:, None] - belly()) * on[:, None]); low = f.pos[:, :, 1].min(1); f.move(np.outer(np.maximum(0, .03 - low), up))
    laid = twin(f); laid.pos[:, 0] = f.pos[F(1.94), 0]; laid.pose(f.off, np.ones(len(t)), P.pinned(t, 1.6, 2.02), hip=.13); mix(f, laid, r(t, 1.90, 2.0))
def third(i, gap, h, D=None):
    """The other foe of a pair, read and written here."""
    import sys, os, pairs as P
    D = sys.argv[1]; q = f'finish/{i}/foe2'; seed = (os.environ.get('SEED', '00') + '00')[2]; m = P.Man(f"{D}/{q.replace('/', '-')}_{seed}.npz", S[q], 1, gap); m.off = h.off; return m, lambda: m.save(f"{D}/{q.replace('/', '-')}_7.npz", S[q]['hit'])
def shears(h, f, t):
    import numpy as np, pairs as P, wrists
    F = lambda x: int(round(x * 30)); r = P.rise; up = np.array([0, 1., 0]); g, keep = third('shears', 3.65, h); two = P.during(t, .5, 1.04, .12)
    f.kneel(f.off, t, (.03, .3), 99, 1.72, 2.2)
    # the shoulder is where the boot is: he gives under it, and is thrust down when it leaves him
    bow = 26 * P.during(t, .46, .72, .1) * 1.0; ax = P.unit(f.rot[:, P.CHEST][:, :, 0] * [1, 0, 1]); low = set(range(67, 77))
    for j, w in ((1, .4), (2, .35), (3, .25)):
        o = [i for i in range(j, 77) if i not in low]; M = P.Q.from_rotvec(np.radians(bow * w)[:, None] * ax).as_matrix(); c = f.pos[:, j].copy(); f.pos[:, o] = c[:, None] + np.einsum('tij,tkj->tki', M, f.pos[:, o] - c[:, None]); f.rot[:, o] = M[:, None] @ f.rot[:, o]
    foot = {s: h.pos[:, P.AT[n + 'Foot']] for s, n in (('L', 'Left'), ('R', 'Right'))}; a = F(.5); s_ = min(foot, key=lambda s: np.linalg.norm((foot[s][a] - f.pos[a, P.SH['L']]) * [1, .3, 1])); sh = min(('L', 'R'), key=lambda q: np.linalg.norm((foot[s_][a] - f.pos[a, P.SH[q]]) * [1, 0, 1])); print('stair', s_, 'on', sh, (foot[s_][a] - f.pos[a, P.SH[sh]]).round(2))
    want = f.pos[:, P.SH[sh]] + up * .16; w = P.during(t, .46, .60, .12); by = want - foot[s_]; h.move(by * w[:, None] * [1, 1, 1]); low_ = h.pos[:, :, 1].min(1); h.move(np.outer(np.maximum(0, .02 - low_), up))
    wrists.sound(h.pos, h.rot, [.92, 1.5]); hilt(h, two)
    # down through the collar into the breast: he comes to the edge, and goes down with it
    spot = lambda: g.pos[:, P.NECK] * .5 + g.pos[:, P.CHEST] * .5; i = F(.92); d, u = near(spot(), h.grip('R'), h.blade('R')); print('collar off', d[i].round(2), 'along', u[i].round(2)); g.move(np.outer(r(t, .5, .92), (-d[i] + h.blade('R')[i] * (.62 - u[i])) * [1, 0, 1]))
    g.kneel(g.off, t, (1.08, 1.28), 99, 1.75, 2.25)
    neck = f.pos[:, P.NECK] * .5 + f.pos[:, P.HEAD_] * .5; d, u = near(neck, h.grip('R'), h.blade('R')); i = F(1.5); print('neck off', d[i].round(2), 'along', u[i].round(2)); h.move(np.outer(P.during(t, 1.42, 1.62, .3), d[i] * [1, 0, 1])); h.shift('R', np.repeat(d[i][None] * [0, 1, 0], h.n, 0), P.during(t, 1.44, 1.56, .14)); wrists.sound(h.pos, h.rot, [.92, 1.5]); hilt(h, two); wrists.say(h.pos, h.rot, 'end '); d, u = near(neck, h.grip('R'), h.blade('R')); print('neck off', d[i].round(2), 'along', u[i].round(2)); keep()
def ahead(f):
    """Turns the foe about, to stand with his back to Dante; `keep` with it, for the game sets him down so."""
    import numpy as np, pairs as P
    R = P.about(np.array([np.pi]))[0]; f.pos = (f.pos - [0, 0, f.gap]) @ R.T + [0, 0, f.gap]; f.rot = R @ f.rot; f.back = 0
def carried(t, stab, down, laid, flat):
    """Run through from behind, he arches; then there is nothing in him: he is let down backward till he lies in an arm, and at the last on the stones."""
    import numpy as np, pairs as P
    def of(a, sd, nm):
        z = np.zeros(len(t)); arch = P.during(t, stab, stab + .35, .1); sag = P.rise(t, stab + .3, down); lie = P.rise(t, laid, flat); trunk = -12 * arch - 60 * sag - 28 * lie; late = P.rise(t, down - .5, down + .25)
        if a == 'Hips': return P.turn(trunk + 10 * arch, 0, 0)
        if a in ('Spine1', 'Spine2', 'Chest'): return P.turn(trunk - {'Spine1': 4, 'Spine2': 10, 'Chest': 16}[a] * arch + {'Spine1': 0, 'Spine2': 4, 'Chest': 8}[a] * sag * (1 - lie), 0, 0)
        if a.startswith('Neck') or a in ('Head', 'HeadEnd', 'Jaw', 'LeftEye', 'RightEye'): return P.turn(trunk - 26 * arch - 14 * sag * (1 - late) + 24 * late * (1 - lie), 22 * late, 0)
        if nm == 'Leg': return P.turn(8 * arch - 52 * np.sin(np.pi * np.clip(sag, 0, 1) * .5) - (36 if sd < 0 else 62) * late, 0, -sd * (6 + 9 * late))
        if nm == 'Shin': return P.turn(14 * arch + 62 * sag * (1 - late) - (84 if sd < 0 else 62) * late, 0, -sd * (4 + 8 * late))
        if nm == 'Foot' or nm.startswith('Toe'): return P.turn(24 * arch + 30 * sag * (1 - late) - 62 * late, sd * 30 * late)
        if nm == 'Shoulder': return P.turn(trunk * .8)
        if a.startswith(('Left', 'Right')): return P.turn(-46 * arch * (1 - late), 0, sd * (30 * arch + (72 - 14 * late if nm == 'Arm' else 78 - (40 if sd > 0 else 20) * late) * (1 - arch)))
        return P.turn(z)
    return of
def pazzi(h, f, t):
    import numpy as np, pairs as P, wrists
    F = lambda x: int(round(x * 30)); r = P.rise; up = np.array([0, 1., 0]); ahead(f); stab, down, laid, flat = .72, 2.25, 4.45, 4.95
    f.pose(f.off, r(t, .62, .78), carried(t, stab, down, laid, flat), hip=.90 - .36 * r(t, 1.05, 1.75) - .41 * r(t, 1.55, down)); wrists.sound(h.pos, h.rot, [stab], np.where((t > 2.15) & (t < 4.8), 99., .1) * 1.0)
    # beside the spine and out under the ribs; from then on he hangs on that arm
    heart = lambda: f.pos[:, P.CHEST] * .75 + f.pos[:, 2] * .25 + np.array([-.05, 0, 0]); through(h, heart(), P.during(t, .66, 1.10, .12), 'heart', [stab], None, .27, F(.78), .2) # to the hilt: a forearm of steel stands out of his breast
    knee = h.pos[:, P.ROOT] * [1, 0, 1]; fw = P.unit(h.rot[:, P.ROOT][:, :, 2] * [1, 0, 1]); want = knee + fw * .60 + np.array([.10, 0, 0]); neck = lambda: f.pos[:, P.NECK]; w = r(t, 1.05, down); f.move(((want - neck()) * [1, 0, 1]) * w[:, None])
    trunk = [i for i in range(77) if not P.SOMA[i].startswith(('LeftHand', 'RightHand', 'LeftFore', 'RightFore'))]; low = f.pos[:, trunk, 1].min(1); f.move(np.outer(np.maximum(0, .05 - low), up))
    for s_ in 'LR': y = f.pos[:, P.HA[s_], 1]; f.shift(s_, np.outer(np.maximum(0, .06 - y), up), P.during(t, 1.6, 99, .3))
    bend(h, -26 * r(t, 1.7, 2.3) * (1 - r(t, 4.7, 5.2)) - 14 * r(t, 4.9, 5.4))
    mouth = f.pos[:, P.HEAD_] + f.rot[:, P.HEAD_][:, :, 2] * .13 + f.rot[:, P.HEAD_][:, :, 1] * .02; nape = neck() - f.rot[:, P.CHEST][:, :, 2] * .09; k = r(t, 1.2, 1.75)[:, None]; g = mouth * (1 - k) + nape * k; print('mouth', h.shift('L', g - h.grip('L'), P.during(t, .58, laid + .25, .18)))
    # the palm goes down over the face and comes to rest on the breast
    face = f.pos[:, P.HEAD_] + f.rot[:, P.HEAD_][:, :, 2] * .15; brow = face + f.rot[:, P.HEAD_][:, :, 1] * .12; chin = face - f.rot[:, P.HEAD_][:, :, 1] * .07; breast = f.pos[:, P.CHEST] + f.rot[:, P.CHEST][:, :, 2] * .19
    a, b = r(t, 2.62, 2.95)[:, None], r(t, 3.0, 3.35)[:, None]; g = (brow * (1 - a) + chin * a) * (1 - b) + breast * b + up * .05 * (1 - r(t, 2.45, 2.62))[:, None]; R = np.repeat(P.hand(np.array([1., 0, 0]), np.array([0, -.35, .94]), 'R')[None], h.n, 0); w = P.during(t, 2.55, 4.35, .3); print('palm', P.reach(h.pos, h.rot, 'R', g - np.einsum('tij,j->ti', R, P.grip('R')), R, w))
    wrists.sound(h.pos, h.rot, [stab], np.where((t > .6) & (t < 4.6), .03, .1)); i = F(2.15); print('planted', (h.grip('R')[i] * [-1, 1, -1]).round(3), (h.blade('R')[i] * [-1, 1, -1]).round(3), 'taken', (h.grip('R')[F(4.8)] * [-1, 1, -1]).round(3)); f.pos -= [0, 0, f.gap]
def slung(t, pull, stuck, rock, off, flat):
    """Hauled over backward by the collar on to the point: he sits on it, jerks, claws at what has come out of his breast; is rocked up off it, and drops back."""
    import numpy as np, pairs as P
    def of(a, sd, nm):
        z = np.zeros(len(t)); back = P.rise(t, pull, stuck + .04); hit = P.during(t, stuck, stuck + .22, .08); live = P.during(t, stuck, rock - .05, .12); up = P.rise(t, rock, off - .04) * (1 - P.rise(t, off, flat)); lie = P.rise(t, off, flat); k = np.sin(t * 15 + (0 if sd < 0 else 2.5)) * live
        trunk = -60 * back + 40 * up - 27 * lie
        if a == 'Hips': return P.turn(trunk + 8 * back * (1 - lie))
        if a in ('Spine1', 'Spine2', 'Chest'): return P.turn(trunk - {'Spine1': 2, 'Spine2': 8, 'Chest': 14}[a] * hit + {'Spine1': 2, 'Spine2': 8, 'Chest': 14}[a] * up + np.sin(t * 21) * 2 * live)
        if a.startswith('Neck') or a in ('Head', 'HeadEnd', 'Jaw', 'LeftEye', 'RightEye'): return P.turn(trunk - 24 * hit + 34 * live + 30 * up, 20 * lie)
        if nm == 'Leg': return P.turn(-108 * back + 14 * k + (24 if sd < 0 else 6) * lie, 0, -sd * (8 + 10 * back))
        if nm == 'Shin': return P.turn(-30 * back + 26 * k - (54 if sd < 0 else 26) * lie, 0, -sd * (4 + 10 * back))
        if nm == 'Foot' or nm.startswith('Toe'): return P.turn(-20 * back - 34 * lie)
        if nm == 'Shoulder': return P.turn(trunk * .8)
        if a.startswith(('Left', 'Right')): fling = P.during(t, pull + .06, stuck + .06, .14); return P.turn(-74 * fling - 20 * back - 58 * lie, 0, sd * (20 * fling + (64 if nm == 'Arm' else 74) * (1 - fling) - 26 * lie))
        return P.turn(z)
    return of
def seat(h, f, t):
    import numpy as np, pairs as P, wrists
    F = lambda x: int(round(x * 30)); r = P.rise; up = np.array([0, 1., 0]); ahead(f); pull, stuck, rock, off, flat = .50, .84, 1.42, 1.80, 2.18
    f.pose(f.off, r(t, .44, .60), slung(t, pull, stuck, rock, off, flat), hip=.92 - .68 * r(t, .54, .90) + .10 * r(t, rock, off) - .21 * r(t, off, flat)); wrists.sound(h.pos, h.rot, [stuck])
    # he keeps clear of the man he brings down: upright, and off to one side of him; only his sword hand stays where it was
    g0, R0 = h.grip('R').copy(), h.rot[:, P.HA['R']].copy(); w = P.during(t, .72, 1.62, .22); bend(h, -34 * w - 24 * r(t, 1.7, 2.1) - 12 * r(t, 2.1, 2.5)); h.lean(np.array([-.24, 0, -.14]), w); h.shift('R', g0 - h.grip('R'), w, R0)
    heart = f.pos[:, P.CHEST] * .8 + f.pos[:, 2] * .2; d, u = near(heart, h.grip('R'), h.blade('R')); print('heart off', d[F(stuck)].round(2), 'along', u[F(stuck)].round(2), 'then', u[F(1.3)].round(2), u[F(1.72)].round(2)); f.move(-d * [1, 0, 1] * (r(t, pull, stuck) * 1.0)[:, None] * (t < 1.78)[:, None] - np.outer((t >= 1.78) * 1., d[F(1.78) - 1] * [1, 0, 1]))
    trunk = [i for i in range(77) if not P.SOMA[i].startswith(('LeftHand', 'RightHand', 'LeftFore', 'RightFore'))]; low = f.pos[:, trunk, 1].min(1); f.move(np.outer(np.maximum(0, .05 - low), up))
    nape = f.pos[:, P.NECK] - f.rot[:, P.CHEST][:, :, 2] * .10; w = P.during(t, .46, 1.78, .12); print('collar', h.shift('L', nape - h.grip('L'), w))
    # he takes hold of what has come out of him
    b, g = h.blade('R'), h.grip('R'); d, u = near(f.pos[:, P.CHEST], g, b)
    for s_, k in (('L', .20), ('R', .30)): f.shift(s_, g + b * (u + k) - f.grip(s_), P.during(t, 1.02, 1.44, .12))
    for s_ in 'LR': y = f.pos[:, P.HA[s_], 1]; f.shift(s_, np.outer(np.maximum(0, .06 - y), up), P.during(t, 1.7, 99, .3))
    wrists.sound(h.pos, h.rot, [stuck]); wrists.say(h.pos, h.rot, 'end '); f.pos -= [0, 0, f.gap]
def emptied(m, t, k, over, side, away):
    """Bent low when the head goes: nothing holds him, so he goes on over his own toes, still folded, on to his knees and breast, and then rolls on his side. `over`, `side`: when each begins and ends. No part of him ever rises."""
    import numpy as np, pairs as P
    from scipy.spatial.transform import Rotation as Q
    m.rot[k:], m.pos[k:] = m.rot[k], m.pos[k]; fw = P.unit(m.rot[k:k + 1, 0][:, :, 2] * [1, 0, 1])[0]; right = np.cross([0, 1., 0], fw); body = [i for i in range(77) if not P.SOMA[i].startswith(('LeftHand', 'RightHand'))]
    toes = m.pos[k, [P.AT['LeftToeBase'], P.AT['RightToeBase']]].mean(0) * [1, 0, 1]; a, b = np.clip((t - over[0]) / (over[1] - over[0]), 0, 1) ** 2 * 62, np.clip((t - side[0]) / (side[1] - side[0]), 0, 1) ** 1.6 * 74
    R = (Q.from_rotvec(np.outer(np.radians(b) * away, fw)) * Q.from_rotvec(np.outer(np.radians(a), right))).as_matrix(); m.pos[k:] = (np.einsum('tij,tkj->tki', R, m.pos - toes) + toes)[k:]; m.rot[k:] = (R[:, None] @ m.rot)[k:]
    low = m.pos[k:, body, 1].min(1); m.pos[k:, :, 1] += (np.maximum(0, .05 - low) - np.maximum(0, low - .05) * np.clip((t[k:] - over[0]) / .3, 0, 1))[:, None]
def coin(h, f, t):
    import numpy as np, pairs as P, wrists
    F = lambda x: int(round(x * 30)); r = P.rise; up = np.array([0, 1., 0]); ahead(f); two = P.during(t, 1.3, 2.05, .14); wrists.sound(h.pos, h.rot, [1.86])
    emptied(f, t, F(1.88), (1.88, 2.24), (2.2, 2.62), 1); [f.shift(s_, np.outer(np.maximum(0, .06 - f.pos[:, P.HA[s_], 1]), up), r(t, 1.9, 2.0)) for s_ in 'LR']; print('top of him', f.pos[F(1.8)::3, P.CHEST, 1].round(2), 'hips', f.pos[F(1.8)::3, 0, 1].round(2)); neck = f.pos[:, P.NECK] * .5 + f.pos[:, P.HEAD_] * .5; print('neck at', neck[F(1.86)].round(2), 'hand', f.grip('L')[F(1.7)].round(2)); through(h, neck, P.during(t, 1.80, 1.92, .16), 'neck', [1.86], None, .8, F(1.86), .4); hilt(h, two); wrists.say(h.pos, h.rot, 'end '); f.pos -= [0, 0, f.gap]
def impaled(t, on, cut):
    """Doubled over the steel, on his feet, pushed by it; `cut` is when there is nothing above the belt any more."""
    import numpy as np, pairs as P
    def of(a, sd, nm):
        z = np.zeros(len(t)); jolt = P.during(t, on, on + .12, .1); run = np.sin(t * 13 + (0 if sd < 0 else 2.7)) * P.rise(t, on, on + .2) * (1 - P.rise(t, cut - .5, cut - .3)); fold = 30 + 12 * jolt + 4 * np.sin(t * 19)
        if a == 'Hips': return P.turn(z - 10)
        if a == 'Spine1': return P.turn(fold * .35)
        if a in ('Spine2', 'Chest'): return P.turn(fold * (.7 if a == 'Spine2' else 1))
        if a.startswith('Neck') or a in ('Head', 'HeadEnd', 'Jaw', 'LeftEye', 'RightEye'): return P.turn(-26 - 16 * jolt + 6 * np.sin(t * 11), 0, 0) # thrown back: it screams at the sky, and its horns are out of his face
        if nm == 'Leg': return P.turn(z - 34 + 14 * run, 0, -sd * 9)
        if nm == 'Shin': return P.turn(z + 4 + 18 * run, 0, -sd * 6)
        if nm == 'Foot' or nm.startswith('Toe'): return P.turn(z + 6)
        if nm == 'Shoulder': return P.turn(fold * .8, 0, sd * 4)
        if a.startswith(('Left', 'Right')): return P.turn(z - 50 - 24 * jolt, 0, sd * 48) if nm == 'Arm' else P.turn(z - 84 - 10 * jolt, 0, sd * 58)
        return P.turn(z)
    return of
def twain(h, f, t):
    import numpy as np, pairs as P, wrists
    F = lambda x: int(round(x * 30)); r = P.rise; up = np.array([0, 1., 0]); g, keep = third('twain', 3.7, h); hits = [.42, 1.04, 1.56]; two = P.during(t, .28, 1.8, .14); wrists.sound(h.pos, h.rot, hits); hilt(h, two); wrists.say(h.pos, h.rot, 'end ')
    f.kneel(f.off, t, (.20, .46), 99, 99, 100); b, s_ = h.blade('R'), h.grip('R'); cut = 1.51; low = f.pos[:, :, 1].min(1); f.move(np.outer((.03 - low) * (1 - r(t, .5, .6)), up)); g.move(np.outer(-.075 * (1 - r(t, .84, 1.02)), up)) # he comes on his toes, and what wears this has hooves
    for m, on, deep, fall in ((f, .40, .30, 0), (g, 1.02, .66, .07)):
        w = r(t, on - .06, on + .08); m.pose(m.off, w, impaled(t, on, cut), hip=.86); belly = m.pos[:, 1] * .7 + m.pos[:, 2] * .3; k = np.where(t < cut, w, 0); by = (s_ + b * deep - belly) * k[:, None]; by[:, 1] = np.minimum(by[:, 1], .10 + .02 * np.tanh(by[:, 1] * 4))
        if m is g: print('meets', (by[F(1.02)]).round(2), 'height', belly[F(1.1)].round(2))
        i = F(cut) - 1; by[i:] = by[i]; m.move(by); low = m.pos[:, :, 1].min(1); m.move(np.outer(np.maximum(0, .03 - low), up)); m.kneel(m.off, t, (cut + .03 + fall, cut + .30 + fall), 99, cut + .36 + fall * 2, cut + .80 + fall * 2)
    d, u = near(f.pos[:, 1], s_, b); print('at the belt', d[F(.8)].round(2), u[F(.8)].round(2), 'second', near(g.pos[:, 1], s_, b)[1][F(1.3)].round(2)); f.pos -= [0, 0, f.gap]; keep()
def boot(m, side, to, w, knee=(0, .3, 1)):
    """Brings an ankle to a place, the knee pointing the way it is told; the foot keeps its own turn."""
    import numpy as np, pairs as P
    a = P.LEG[side]; short = 0
    for t in np.flatnonzero(w > 0):
        A, B, C = m.pos[t, a].copy(), m.pos[t, a + 1].copy(), m.pos[t, a + 2].copy(); T = C + (to[t] - C) * w[t]; la, lb = np.linalg.norm(B - A), np.linalg.norm(C - B); d = T - A; L = np.linalg.norm(d); n = d / L; short = max(short, L - la - lb); L = min(L, (la + lb) * .995); T = A + n * L
        side_ = B - A if knee is None else P.unit((B - A)[None])[0] * (1 - w[t]) + np.array(knee, float) * w[t]; side_ -= n * (side_ @ n); side_ /= np.linalg.norm(side_); x = (la * la + L * L - lb * lb) / (2 * L); N = A + n * x + side_ * np.sqrt(max(0, la * la - x * x))
        q = lambda u, v: P.Q.align_vectors(v[None], u[None])[0].as_matrix(); m.rot[t, a] = q(B - A, N - A) @ m.rot[t, a]; m.rot[t, a + 1] = q(C - B, T - N) @ m.rot[t, a + 1]; tip = list(range(a + 3, a + 5)); m.pos[t, tip] += T - C; m.pos[t, a + 1], m.pos[t, a + 2] = N, T
    return round(float(short), 2)
def torn(h, f, t):
    import numpy as np, pairs as P, wrists
    F = lambda x: int(round(x * 30)); r = P.rise; up = np.array([0, 1., 0]); f.kneel(f.off, t, (.42, .70), .74, 2.70, 3.12)
    # hauled forward by the arm, then thrown back when it goes, and dead weight after
    f.lean(np.array([0, 0, -.06]), P.during(t, .62, 1.22, .2)); bow = -20 * r(t, .7, 1.1) * (1 - r(t, 1.2, 1.26)) - 40 * r(t, 1.21, 1.36) * (1 - r(t, 1.42, 1.80)) + 26 * r(t, 1.42, 1.80) * (1 - r(t, 1.88, 2.0)) + 6 * P.during(t, .8, 1.2, .06) * np.sin(t * 38) + 16 * r(t, 1.9, 2.1) * (1 - r(t, 2.7, 3.1)); bend(f, bow)
    wrists.sound(h.pos, h.rot, [.46, 1.90])
    # the point goes in at the front of his left thigh
    thigh = f.pos[:, P.LEG['L']] * .45 + f.pos[:, P.LEG['L'] + 1] * .55; through(h, thigh, P.during(t, .42, .60, .12), 'thigh', [.46, 1.90], None, .62, F(.46), .5)
    # he hauls: hips back over the standing leg, the boot against the breast, the arm stretched out between them as straight as it will go
    foot = h.pos[:, P.LEG['L'] + 2].copy(); haul = P.during(t, .76, 1.24, .18); jerk = .05 * np.maximum(0, np.sin((t - .80) * 22)) * P.during(t, .84, 1.2, .05); h.pos -= np.array([0, 0, 1.])[None, None] * (.10 * haul + jerk)[:, None, None]; print('stands', boot(h, 'L', foot, P.during(t, .74, 1.26, .2))); bend(h, -4 * haul)
    sh = f.pos[:, P.SH['R']]; at = sh + P.unit(np.array([[.36, .12, -1.]])) * .56; wrist = f.pos[:, P.HA['R']] * .85 + f.pos[:, P.EL['R']] * .15; k = r(t, .52, .78)[:, None]; w = P.during(t, .36, 1.23, .1)
    way = P.unit(np.array([[.62, .78, .0]]))[0]; hold = np.repeat(P.hand(way, np.array([0, 0, -1.]), 'R')[None], f.n, 0); to = (h.grip('L') * .5 + wrist * .5) * (1 - k) + at * k; print('his arm', f.shift('R', to - f.grip('R'), w, hold)); print('wrist', h.shift('L', f.pos[:, P.HA['R']] * .8 + f.pos[:, P.EL['R']] * .2 - h.grip('L'), w))
    el = f.pos[:, P.EL['R']] * .6 + f.pos[:, P.HA['R']] * .4; print('elbow', h.shift('R', el - h.grip('R'), P.during(t, .80, 1.23, .12)))
    breast = f.pos[:, P.CHEST] + f.rot[:, P.CHEST][:, :, 2] * .17; print('boot', boot(h, 'R', breast - up * .06 + np.array([-.03, 0, -.07]), P.during(t, .76, 1.23, .16)))
    # what he claws at: the boot, and then the place where the arm was
    a = h.pos[:, P.LEG['R'] + 2]; b = f.pos[:, P.SH['R']] - f.rot[:, P.CHEST][:, :, 1] * .08 + f.rot[:, P.CHEST][:, :, 2] * .08; k = r(t, 1.24, 1.42)[:, None]; print('claws', f.shift('L', a * (1 - k) + b * k - f.grip('L'), P.during(t, .86, 1.88, .14)))
    neck = f.pos[:, P.NECK] * .5 + f.pos[:, P.HEAD_] * .5; through(h, neck, P.during(t, 1.86, 1.95, .14), 'neck', [.46, 1.90], None, .74, F(1.90), .5)
    # his own sword again, where he left it
    i = F(.54); g, R = h.grip('R')[i].copy(), h.rot[i, P.HA['R']].copy(); w = P.during(t, 2.40, 2.46, .16); b = h.blade('R')[i]; draw = g - np.outer(r(t, 2.44, 2.66), b) * .42; h.shift('R', draw - h.grip('R'), P.during(t, 2.40, 2.64, .16), np.repeat(R[None], h.n, 0)); wrists.sound(h.pos, h.rot, [.46, 1.90], np.where((t > 2.3) & (t < 2.7), .03, .1))
    for n_, i in (('stuck', F(.54)), ('taken', F(2.44)), ('drawn', F(2.64))): print(n_, (h.grip('R')[i] * [-1, 1, -1]).round(3), (h.blade('R')[i] * [-1, 1, -1]).round(3))
    wrists.say(h.pos, h.rot, 'end '); f.pos -= [0, 0, f.gap]
def strung(h, f, t):
    import numpy as np, pairs as P, wrists
    F = lambda x: int(round(x * 30)); r = P.rise; up = np.array([0, 1., 0]); z = np.array([0, 0, 1.]); f.kneel(f.off, t, (.40, .70), .74, 2.02, 2.44); wrists.sound(h.pos, h.rot, [])
    # drawn back by the throat, struggling, till there is nothing to hold him by
    haul = r(t, 1.14, 1.5) * (1 - r(t, 1.84, 1.98)); saw = np.sin(t * 27) * P.during(t, 1.2, 1.80, .1); bend(f, -30 * haul + 5 * saw + 26 * r(t, 1.86, 2.02) * (1 - r(t, 2.1, 2.4)), ((1, .2), (2, .25), (3, .25), (4, .3)))
    bow = f.grip('L').copy(); w = P.during(t, .26, .44, .10); print('takes it', h.shift('L', bow - h.grip('L'), w))
    neck = f.pos[:, P.NECK] * .6 + f.pos[:, P.HEAD_] * .4; k = r(t, 1.70, 1.86)[:, None]; at = neck + z * (.085 + .10 * k) ; w = P.during(t, 1.00, 1.88, .14); hold = np.repeat(P.hand(np.array([1., 0, 0]), -z, 'L')[None], h.n, 0); print('nape', h.shift('L', at - h.grip('L'), w, hold))
    back = f.pos[:, P.CHEST] * .75 + f.pos[:, 2] * .25 - f.rot[:, P.CHEST][:, :, 2] * .15; foot = h.pos[:, P.LEG['L'] + 2].copy(); print('boot', boot(h, 'R', back + z * .07 - up * .04, P.during(t, 1.16, 1.86, .16), (0, .4, -1)), 'stands', boot(h, 'L', foot, P.during(t, 1.14, 1.86, .1), (0, .2, -1)))
    for s_, x in (('L', .09), ('R', -.09)): f.shift(s_, neck - z * .13 + np.array([x, -.02, 0]) - f.grip(s_), P.during(t, 1.12 + abs(x - .09) * .3, 1.96, .14))
    wrists.sound(h.pos, h.rot, [], np.where((t > .95) & (t < 1.9), .04, .1)); wrists.say(h.pos, h.rot, 'end ')
    print('grip', (h.grip('L')[F(1.4)] - neck[F(1.4)]).round(2), 'way', h.blade('L')[F(1.4)].round(2)); f.pos -= [0, 0, f.gap]
def steer(h, t, keys, w, hits, free=.1):
    """Points the blade where the keys say, in his own frame (right, up, forward), the hands staying where the motion has them."""
    import numpy as np, pairs as P, motion as M
    f = h.rot[:, 0][:, :, 2]; W = P.about(np.arctan2(f[:, 0], f[:, 2])); b = M.norm(M.pchip(t, [k[0] for k in keys], [M.norm(np.array(k[1], float)) for k in keys]) * [-1, 1, 1]); return lay(h, np.einsum('tij,tj->ti', W, b), h.grip('R'), w, hits)
def lay(h, b, g, w, hits):
    """Lays the sword along b with the grip at g."""
    import numpy as np, pairs as P, motion as M
    e = np.cross(b, np.cross(np.array([0, 1., 0]), b)); e = np.where(np.linalg.norm(e, axis=1, keepdims=True) > .2, e, np.cross(b, [1., 0, 0])); e = M.norm(e); R = np.stack([M.hand(b[i], e[i], 'R') for i in range(h.n)]); to = lambda R: g - np.einsum('tij,j->ti', R, M.grip('R')); R = M.ease(h.pos, h.rot, 'R', to(R), R, b, np.full(h.n, .004)); return M.reach(h.pos, h.rot, 'R', h.pos[:, P.HA['R']] * (1 - w)[:, None] + to(R) * w[:, None], R, w)
def felled(h, f, t):
    import numpy as np, pairs as P, wrists
    F = lambda x: int(round(x * 30)); r = P.rise; up = np.array([0, 1., 0]); f.off = f.off * f.k; low = f.pos[:, :, 1].min(1); f.move(np.outer(.03 - low, up)); f.kneel(f.off, t, (2.62, 2.9), 99, 3.10, 3.66)
    # in at the root of the neck from behind, out at the breast; and there it stays, whatever he does, till it is torn out
    fw = f.rot[:, P.CHEST][:, :, 2]; side = np.cross(up, fw); in_ = f.pos[:, P.NECK] * .6 + f.pos[:, P.CHEST] * .4 - fw * .13; out = f.pos[:, P.CHEST] * .62 + f.pos[:, P.NECK] * .38 + fw * .24; stab = P.unit(out - in_); deep = .95 - .87 * r(t, 1.02, 1.20)
    air = [(0, (-.25, .75, .6)), (.27, (.5, .2, -.8)), (.52, (.35, .45, -.8)), (.74, (.25, .9, .1)), (.90, (.05, .55, -.8)), (.99, (0, .5, -.85)), (1.04, (0, .95, .2)), (1.09, (0, -.1, .95)), (1.16, (0, -.9, .4)), (2.40, (0, -.5, .85)), (2.50, (0, -.05, 1)), (2.57, (.40, .16, .85)), (2.65, (.88, .50, .25)), (2.76, (.72, .72, -.15)), (2.90, (.68, .66, -.10)), (3.12, (.80, -.10, .15)), (3.4, (.4, -.6, .65)), (4.06, (-.05, -.3, .95))]
    y = h.rot[:, 0][:, :, 2]; W = P.about(np.arctan2(y[:, 0], y[:, 2])); own = P.unit(P.pchip(t, [k[0] for k in air], [P.unit(np.array([k[1]], float))[0] for k in air]) * [-1, 1, 1]); own = np.einsum('tij,tj->ti', W, own)
    k = (r(t, 1.02, 1.12) * (1 - r(t, 2.42, 2.52)))[:, None]; b = P.unit(own * (1 - k) + stab * k); neck = f.pos[:, P.NECK] * .45 + f.pos[:, P.HEAD_] * .55 + up * .03; m = r(t, 2.40, 2.50)[:, None]; G = in_ * (1 - m) + neck * m - b * (deep + .27 * m[:, 0])[:, None]; w = r(t, .98, 1.10) * (1 - r(t, 2.53, 2.70))
    by = G - h.grip('R'); hang = r(t, .98, 1.14) * (1 - r(t, 1.90, 2.12)); print('body', by[[F(1.16), F(1.52), F(1.84), F(2.3)]].round(2).tolist()); h.move(by * (hang * .8)[:, None]); stand = r(t, 1.96, 2.14) * (1 - r(t, 2.5, 2.9)); h.move(by * [1, 0, 1] * (stand * .6)[:, None])
    # the boots: on the thigh, then on his back
    knee = f.pos[:, P.LEG['L'] + 1] * .85 + f.pos[:, P.LEG['L']] * .15 + up * .20; print('step', boot(h, 'R', knee, P.during(t, .47, .60, .14), (0, .3, 1)))
    back = f.pos[:, 0] * .55 + f.pos[:, P.CHEST] * .45 - fw * .27; on = P.during(t, 1.12, 1.92, .12)
    for s_, q in (('R', -1), ('L', 1)): print('boots', s_, boot(h, s_, back + side * (.17 * q), on, (.5 * q, .3, -1)))
    g = h.grip('R') + up * (.26 * P.during(t, 2.68, 2.92, .16))[:, None]; print('hilt', lay(h, b, g * (1 - w)[:, None] + G * w[:, None], np.ones(h.n), None))
    wrists.sound(h.pos, h.rot, [1.16, 2.56], np.where((t > 1.0) & (t < 2.7), .008, .1)); hilt(h, P.during(t, .84, 2.60, .14)); wrists.say(h.pos, h.rot, 'end ')
    d, u = near(neck, h.grip('R'), h.blade('R')); print('neck', [(x, d[F(x)].round(2).tolist(), float(u[F(x)][0].round(2))) for x in (2.47, 2.5, 2.54, 2.57, 2.6)]); d, u = near(in_, h.grip('R'), h.blade('R')); print('in', [(x, float(np.linalg.norm(d[F(x)]).round(2)), float(u[F(x)][0].round(2))) for x in (1.04, 1.1, 1.16, 1.3, 1.52, 1.84, 2.14, 2.4)])
    # what he does about it: both hands behind his own neck, and no hold there
    for s_, q in (('R', -1), ('L', 1)): miss = f.pos[:, P.HEAD_] - fw * (.20 + .06 * np.sin(t * 9 + q))[:, None] + side * (q * (.22 + .05 * np.sin(t * 11 + 2 * q)))[:, None] + up * .04; print('claws', f.shift(s_, miss - f.grip(s_), P.during(t, 1.48, 2.02, .18)))
    f.pos -= [0, 0, 0]
def last(h, f, t):
    import numpy as np, pairs as P, wrists
    F = lambda x: int(round(x * 30)); r = P.rise; up = np.array([0, 1., 0]); hits = [1.60, 2.36, 3.72, 5.06]; f.kneel(f.off, t, (4.86, 5.16), 99, 5.52, 6.08)
    fw = f.rot[:, P.CHEST][:, :, 2]; flat = P.unit(fw * [1, 0, 1]); his = np.cross(flat, up)   # out to his right, where Dante stands
    air = [(0, (.3, -.5, .8)), (.42, (.3, -.55, .78)), (.84, (.32, -.55, .77)), (1.10, (.42, -.62, .5)), (1.30, (.50, -.62, -.45)), (1.45, (.62, -.45, .45)), (1.54, (.35, -.02, .93)), (1.60, (-.08, .20, .97)), (1.67, (-.60, .42, .66)), (1.82, (-.62, .76, -.05)), (2.06, (-.66, .74, .0)), (2.22, (-.86, .0, .45)), (2.30, (-.55, -.24, .80)), (2.36, (-.10, -.28, .95)), (2.43, (.45, -.30, .84)), (2.56, (.80, -.38, .20)), (2.94, (.35, -.20, .85)), (3.20, (.10, .80, -.45)), (3.34, (.0, .95, .05)), (3.46, (-.02, .10, .98)), (3.58, (-.05, -.85, .5)), (4.62, (-.05, -.85, .5)), (4.76, (.10, .55, .75)), (4.86, (.55, .70, -.40)), (4.97, (.88, .06, .40)), (5.06, (.22, .02, .97)), (5.13, (-.52, .02, .82)), (5.24, (-.94, -.08, .20)), (5.45, (-.86, -.46, -.10)), (5.75, (-.74, -.66, .10)), (6.02, (-.50, -.82, .28)), (6.43, (-.30, -.86, .42))]
    y = h.rot[:, 0][:, :, 2]; W = P.about(np.arctan2(y[:, 0], y[:, 2])); own = P.unit(P.pchip(t, [k[0] for k in air], [P.unit(np.array([k[1]], float))[0] for k in air]) * [-1, 1, 1]); own = np.einsum('tij,tj->ti', W, own)
    # in behind the collarbone, down through him to the hilt; he works it once in there, and draws it the way it came
    in_ = f.pos[:, P.NECK] * .72 + f.pos[:, P.CHEST] * .28 + his * .085; low = f.pos[:, 0] * .3 + f.pos[:, P.CHEST] * .7 - his * .22 + flat * .42;   # and out through the front of him, at the breastbone
    stab = P.unit(low - in_); deep = .96 - .86 * r(t, 3.56, 3.74) + .05 * np.sin((t - 3.8) * 9) * P.during(t, 3.95, 4.3, .12) + .90 * r(t, 4.36, 4.62)
    k = (r(t, 3.46, 3.58) * (1 - r(t, 4.60, 4.72)))[:, None]; b = P.unit(own * (1 - k) + stab * k); g = h.grip('R').copy(); to = np.zeros_like(g); w = np.zeros(h.n)
    arm = f.pos[:, P.SH['R']] * .45 + f.pos[:, P.EL['R']] * .55; ham = f.pos[:, P.LEG['R'] + 1] - flat * .04 + up * .02; neck = f.pos[:, P.NECK] * .45 + f.pos[:, P.HEAD_] * .55
    for name, at, a, z, far, i in (('arm', arm, 1.53, 1.66, .56, 1.60), ('knee', ham, 2.29, 2.42, .56, 2.36), ('neck', neck, 5.00, 5.12, .54, 5.06)):
        d, u = near(at, g, b); by = d + b * (u - far); by = np.repeat(by[F(i)][None], h.n, 0); v = P.during(t, a, z, .16); print(name, 'hand goes', by[F(i)].round(2)); to += by * v[:, None]
    v = P.during(t, 3.56, 4.58, .12); G = in_ - b * deep[:, None]; by = G - g; print('stab hand goes', [by[F(x)].round(2).tolist() for x in (3.6, 3.72, 4.1, 4.5)]); to += by * v[:, None]
    # his feet stay where they are and his body goes a part of the way with his hand
    feet = [(s_, h.pos[:, P.LEG[s_] + 2].copy()) for s_ in 'LR']; body = to * [.5, .35, .5]; body[:, 1] = np.minimum(body[:, 1], .02); h.move(body)
    for s_, at in feet: print('stands', s_, boot(h, s_, at, np.ones(h.n), None))
    print('hilt', lay(h, b, g + to, np.ones(h.n), hits)); wrists.sound(h.pos, h.rot, hits, np.where((t > 3.5) & (t < 4.66), .01, .08))
    # the left hand has him by the horn, and bends his head back over the steel
    crown = f.pos[:, P.HEAD_] + f.rot[:, P.HEAD_][:, :, 1] * .13 + f.rot[:, P.HEAD_][:, :, 2] * .05; print('horn', h.shift('L', crown - h.grip('L'), P.during(t, 3.08, 4.98, .16)))
    wrist = h.pos[:, P.HA['L']] * .75 + h.pos[:, P.EL['L']] * .25; print('claws', f.shift('L', wrist - f.grip('L'), P.during(t, 3.36, 3.66, .16))); hold = h.pos[:, P.HA['R']]; print('claws', f.shift('L', hold - f.grip('L') - up * .06, P.during(t, 3.86, 4.24, .16)))
    wrists.say(h.pos, h.rot, 'end ')
    for name, at, X in (('arm', arm, (1.53, 1.57, 1.6, 1.63, 1.67)), ('knee', ham, (2.3, 2.33, 2.36, 2.4, 2.43)), ('neck', neck, (5.0, 5.03, 5.06, 5.1, 5.13)), ('in', in_, (3.6, 3.66, 3.72, 4.0, 4.3, 4.5))):
        d, u = near(at, h.grip('R'), h.blade('R')); print(name, [(x, float(np.linalg.norm(d[F(x)]).round(2)), float(u[F(x)][0].round(2))) for x in X])
def gaze(h, at, w, most=48):
    """Turns his neck and head towards a place, as far as a neck goes."""
    import numpy as np, pairs as P
    J = [i for i, n in enumerate(P.SOMA) if n.startswith('Neck') or n in ('Head', 'HeadEnd', 'Jaw', 'LeftEye', 'RightEye')]; js = [i for i in J if P.SOMA[i].startswith('Neck') or P.SOMA[i] == 'Head']
    for t in np.flatnonzero(w > 0):
        a, b = h.rot[t, P.HEAD_][:, 2], at[t] - h.pos[t, P.HEAD_]; b = b / np.linalg.norm(b); ax = np.cross(a, b); s = np.linalg.norm(ax); ang = min(np.arctan2(s, a @ b), np.radians(most)) * w[t]
        for n, j in enumerate(js): R = P.Q.from_rotvec(ax / max(s, 1e-6) * ang / len(js)).as_matrix(); up = J[J.index(j):]; c = h.pos[t, j].copy(); h.pos[t, up] = c + (h.pos[t, up] - c) @ R.T; h.rot[t, up] = R @ h.rot[t, up]
def unseam(h, f, t):
    import numpy as np, pairs as P, wrists
    F = lambda x: int(round(x * 30)); r = P.rise; S = 1.12; at = lambda b, o: f.pos[b] + np.einsum('tij,j->ti', f.rot[b], np.array(o) * S)
    breast, loins = at('Chest', (0, -.38, .04)), at('Hips', (0, -.22, .03)); u = np.clip((t - .93) / .15, 0, 1)[:, None]; slit = breast * (1 - u) + loins * u
    under, crown = at('Head', (0, -.17, -.01)), at('Head', (0, .14, .01)); stab = P.unit(crown - under); deep = .98 - .76 * r(t, 3.03, 3.17) - .04 * r(t, 3.2, 3.5) + .82 * r(t, 3.80, 3.93)
    air = [(0, (.3, -.5, .8)), (.28, (.42, -.55, -.45)), (.50, (.45, -.30, .55)), (.72, (.10, .55, .82)), (.90, (.02, .80, .60)), (1.10, (.0, .84, .54)), (1.24, (.10, .95, .20)), (1.48, (.60, .55, .55)), (1.76, (.55, -.20, .78)), (2.04, (.42, -.50, .70)), (2.32, (.34, -.55, .76)), (2.62, (.40, -.60, .55)), (2.90, (.32, -.25, .80)), (3.04, (.05, .55, .85)), (3.14, (.0, .85, .5)), (3.84, (.0, .9, .4)), (4.02, (.35, .75, .55)), (4.24, (.55, -.10, .80)), (4.60, (.32, -.55, .76)), (5.1, (.32, -.56, .75))]
    y = h.rot[:, 0][:, :, 2]; W = P.about(np.arctan2(y[:, 0], y[:, 2])); own = P.unit(P.pchip(t, [k[0] for k in air], [P.unit(np.array([k[1]], float))[0] for k in air]) * [-1, 1, 1]); own = np.einsum('tij,tj->ti', W, own)
    k = (r(t, 2.98, 3.08) * (1 - r(t, 3.90, 4.02)))[:, None]; b = P.unit(own * (1 - k) + stab * k); g = h.grip('R').copy(); to = np.zeros_like(g)
    v = P.during(t, .90, 1.10, .18); by = slit - b * .62 - g; by[:F(.93)] = by[F(.93)]; by[F(1.08) + 1:] = by[F(1.08)]; print('slit hand goes', [by[F(x)].round(2).tolist() for x in (.93, 1.0, 1.08)]); to += by * v[:, None]
    v = P.during(t, 3.04, 3.86, .12); by = under - b * deep[:, None] - g; print('stab hand goes', [by[F(x)].round(2).tolist() for x in (3.04, 3.14, 3.5, 3.8, 3.96)]); to += by * v[:, None]
    feet = [(s_, h.pos[:, P.LEG[s_] + 2].copy()) for s_ in 'LR']; slide = P.during(t, .5, 1.4, .3)[:, None]; body = to * [.5, .3, .5] * (1 - slide) + to * [1, 0, 1] * slide; body[:, 1] = np.minimum(body[:, 1], .02); h.move(body)
    for s_, p in feet: print('stands', s_, boot(h, s_, p + body * slide, np.ones(h.n), None))
    chest = at('Chest', (0, -.30, -.10)); print('boot', boot(h, 'R', chest - f.rot['Chest'][:, :, 1] * -.10 * 0 + y * -.10, P.during(t, 3.86, 3.96, .10), None))
    print('hilt', lay(h, b, g + to, np.ones(h.n), [1.0, 3.14])); wrists.sound(h.pos, h.rot, [1.0, 3.14], np.full(h.n, .02))
    gaze(h, f.pos['Head'], np.maximum(P.during(t, 1.7, 3.5, .3), P.during(t, 4.1, 9, .25)))
    v = np.maximum(P.during(t, .74, 1.16, .14), P.during(t, 3.24, 3.74, .12)); print('left', h.shift('L', h.grip('R') - h.blade('R') * .12 - h.grip('L'), v)); wrists.say(h.pos, h.rot, 'end ')
    for name, at_, X in (('slit', slit, (.93, .97, 1.0, 1.03, 1.07)), ('under', under, (3.04, 3.1, 3.14, 3.3, 3.6, 3.8)), ('crown', crown, (3.14, 3.3, 3.6, 3.8))):
        d, w = near(at_, h.grip('R'), h.blade('R')); print(name, [(x, float(np.linalg.norm(d[F(x)]).round(2)), float(w[F(x)][0].round(2))) for x in X])
def cords(h, f, t):
    import numpy as np, pairs as P, wrists
    F = lambda x: int(round(x * 30)); r = P.rise; up = np.array([0, 1., 0]); f.kneel(f.off, t, (2.16, 2.44), 99, 3.60, 4.02)
    near_ = (h.pos[F(2.8), 0] - f.pos[F(2.8), 0]) * [1, 0, 1]; near_ /= np.linalg.norm(near_); f.move(near_ * .17 * r(t, 1.26, 2.3)[:, None])   # dragged to him by the neck, till his leg can reach it
    air = [(0, (.3, -.5, .8)), (.26, (.35, -.45, .8)), (.48, (.45, -.55, .55)), (.70, (.5, -.35, .6)), (.88, (.45, .25, .5)), (1.04, (.35, .80, -.45)), (1.12, (.45, .40, .75)), (1.18, (-.10, .12, .98)), (1.25, (-.70, -.05, .66)), (1.36, (-.80, -.45, .15)), (1.46, (-.1, -.92, .35)), (1.56, (.06, -1, .08)), (4.60, (.06, -1, .08)), (4.80, (.30, -.55, .75)), (4.96, (.45, .35, .70)), (5.20, (.34, -.45, .78)), (5.6, (.32, -.56, .75))]
    y = h.rot[:, 0][:, :, 2]; W = P.about(np.arctan2(y[:, 0], y[:, 2])); own = P.unit(P.pchip(t, [k[0] for k in air], [P.unit(np.array([k[1]], float))[0] for k in air]) * [-1, 1, 1]); own = np.einsum('tij,tj->ti', W, own)
    stand = P.unit(np.array([[-.06, -1, .08]])); k = (r(t, 1.46, 1.54) * (1 - r(t, 4.60, 4.72)))[:, None]; b = P.unit(own * (1 - k) + stand * k); g = h.grip('R').copy(); to = np.zeros_like(g)
    arm = f.pos[:, P.SH['R']] * .4 + f.pos[:, P.EL['R']] * .6; d, u = near(arm, g, b); by = np.repeat((d + b * (u - .58))[F(1.18)][None], h.n, 0); print('arm hand goes', by[0].round(2)); to += by * P.during(t, 1.11, 1.24, .14)[:, None]
    # down into the ground, and out of it: where the sword stands in the game
    hilt = np.array([-.52, .80, .46]); v = np.maximum(P.during(t, 1.53, 1.58, .16), P.during(t, 4.54, 4.60, .20)); print('plant hand goes', (hilt - g)[[F(1.54), F(4.58)]].round(2).tolist()); to += (hilt - g) * v[:, None]
    feet = [(s_, h.pos[:, P.LEG[s_] + 2].copy()) for s_ in 'LR']; body = to * [.5, .3, .5]; body[:, 1] = np.minimum(body[:, 1], .02); h.move(body)
    for s_, at in feet: print('stands', s_, boot(h, s_, at, np.ones(h.n), None))
    # the boot is on its breast from when it kneels till it has gone over
    fw = f.rot[:, P.CHEST][:, :, 2]; breast = f.pos[:, P.CHEST] + fw * .14 - f.rot[:, P.CHEST][:, :, 1] * .02; toe = h.pos[:, P.LEG['R'] + 3] - h.pos[:, P.LEG['R'] + 2]; w = P.during(t, 2.32, 3.46, .13); print('boot goes', (breast - toe * .8 - h.pos[:, P.LEG['R'] + 2])[[F(2.36), F(2.8), F(3.4)]].round(2).tolist()); print('boot', boot(h, 'R', breast - toe * .8 - P.unit(breast - h.pos[:, 0]) * .05, w, None))
    w = v + P.during(t, 1.11, 1.24, .14); w = np.where(t < 1.6, r(t, .0, .1), r(t, 4.4, 4.56)); print('hilt', lay(h, b, g + to, w, [1.18]))
    # it tears at the cord
    neck = f.pos[:, P.NECK] * .6 + f.pos[:, P.HEAD_] * .4; print('claws', f.shift('L', neck + fw * .11 - f.grip('L') + up * (.02 * np.sin(t * 21))[:, None], P.during(t, 1.98, 3.34, .16)))
    gaze(h, neck, P.during(t, .3, 3.5, .25)); wrists.sound(h.pos, h.rot, [1.18], np.full(h.n, .03)); wrists.say(h.pos, h.rot, 'end ')
    d, u = near(arm, h.grip('R'), h.blade('R')); print('arm', [(x, float(np.linalg.norm(d[F(x)]).round(2)), float(u[F(x)][0].round(2))) for x in (1.1, 1.14, 1.18, 1.22)]); print('fists to neck', [(x, [float(np.linalg.norm(h.grip(q)[F(x)] - neck[F(x)]).round(2)) for q in 'LR']) for x in (1.9, 2.1, 2.36, 2.6, 2.84, 3.08, 3.4)])
def miser(h, f, t):
    import numpy as np, pairs as P, wrists, importlib, os, sys
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../blender')); K = importlib.import_module('miser_foe'); F = lambda x: int(round(x * 30)); r = P.rise; up = np.array([0, 1., 0])
    st = P.pchip(t, [k[0] for k in K.STONE], np.array([[-k[1], k[2], k[3]] for k in K.STONE], float)); R = K.R
    low = f.pos[:, :, 1].min(1); f.move(np.outer(np.clip(.02 - low, 0, 1), up))
    air = [(0, (.3, -.5, .8)), (.32, (.40, -.45, .75)), (.62, (-.45, .75, .10)), (.84, (-.85, .20, -.30)), (.95, (-.55, -.25, .60)), (1.02, (.25, -.22, .94)), (1.10, (.85, -.12, .45)), (1.22, (.95, .10, -.15)), (1.50, (.62, -.45, .40)), (1.86, (.40, -.60, .55)), (2.60, (.45, -.55, .55)), (2.96, (.62, .30, .60)), (3.16, (.55, .45, .65)), (3.64, (.55, .45, .65)), (3.95, (.45, -.10, .80)), (4.40, (.34, -.52, .75)), (5.6, (.32, -.56, .75))]
    y = h.rot[:, 0][:, :, 2]; W = P.about(np.arctan2(y[:, 0], y[:, 2])); own = P.unit(P.pchip(t, [k[0] for k in air], [P.unit(np.array([k[1]], float))[0] for k in air]) * [-1, 1, 1]); b = np.einsum('tij,tj->ti', W, own)
    g = h.grip('R').copy(); shin = f.pos[:, P.LEG['R']] * .72 + f.pos[:, P.LEG['R'] + 1] * .28; d, u = near(shin, g, b); by = np.repeat((d + b * (u - .60))[F(1.02)][None], h.n, 0); print('leg hand goes', by[0].round(2)); to = by * P.during(t, .96, 1.07, .14)[:, None]
    feet = [(s_, h.pos[:, P.LEG[s_] + 2].copy()) for s_ in 'LR']; body = to * [.6, .5, .6]; h.move(body)
    for s_, at in feet: print('stands', s_, boot(h, s_, at, np.ones(h.n), None))
    print('hilt', lay(h, b, g + to, np.ones(h.n), [1.02]))
    # hands on the stone wherever it is: his palms, and the miser's
    def on(m, s_, w, name):
        q = m.grip(s_); v = q - st; l = np.linalg.norm(v, axis=1, keepdims=True); goal = st + v / l * (R + .035); print(name, s_, 'off by', [float(x) for x in (l[:, 0] - R)[w > .9].round(2)[::5]], 'short', m.shift(s_, goal - q, w))
    for s_ in 'LR': on(f, s_, P.during(t, .34, .96, .12), 'miser'); on(h, s_, P.during(t, 2.98, 3.58, .12) * (1 if s_ == 'L' else .8), 'his')
    # neither goes into it
    for m, name in ((h, 'he'), (f, 'miser')):
        c = m.pos[:, P.CHEST]; v = c - st; print(name, 'breast from the skin of it', [(x, float((np.linalg.norm(v[F(x)]) - R).round(2))) for x in (.4, .6, .8, 3.0, 3.2, 3.4, 3.6)])
    print('its head to the stone', [(x, float((np.linalg.norm(f.pos[F(x), P.HEAD_] - st[F(x)]) - R).round(2))) for x in (2.9, 3.3, 3.4, 3.5, 3.54, 3.6)]); gaze(h, f.pos[:, P.HEAD_], np.maximum(P.during(t, 1.4, 2.9, .3), P.during(t, 4.0, 9, .3)))
    wrists.sound(h.pos, h.rot, [1.02], np.full(h.n, .03)); wrists.say(h.pos, h.rot, 'end '); d, u = near(shin, h.grip('R'), h.blade('R')); print('leg', [(x, float(np.linalg.norm(d[F(x)]).round(2)), float(u[F(x)][0].round(2))) for x in (.94, .98, 1.02, 1.06, 1.1)])
def fallen(h, f, t):
    import numpy as np, pairs as P, wrists, importlib, os, sys
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../blender')); K = importlib.import_module('fallen_foe'); F = lambda x: int(round(x * 30)); r = P.rise; up = np.array([0, 1., 0])
    high = P.pchip(t, [k[0] for k in K.LIFT], np.array([[k[1]] for k in K.LIFT], float)) * up; low = f.pos[:, :, 1].min(1); f.move(np.outer(np.where(t > 2.7, .03 - low, 0), up)); h.move(high); f.move(high)
    # its hand is on his throat, and his own is on that wrist
    throat = h.pos[:, P.NECK] * .7 + h.pos[:, P.HEAD_] * .3 + h.rot[:, P.CHEST][:, :, 2] * .07; w = P.during(t, .46, 1.72, .12); g = f.grip('L'); print('throat goes', (g - throat)[[F(.5), F(.9), F(1.3), F(1.7)]].round(2).tolist()); h.move((g - throat) * [.7, .7, .7] * w[:, None]); throat = h.pos[:, P.NECK] * .7 + h.pos[:, P.HEAD_] * .3 + h.rot[:, P.CHEST][:, :, 2] * .07; print('choke', f.shift('L', throat - f.grip('L'), w))
    fw = f.rot[:, P.CHEST][:, :, 2]; breast = f.pos[:, P.CHEST] * .8 + f.pos[:, 0] * .2; skin = breast + fw * .15
    air = [(0, (.3, -.5, .8)), (.24, (.35, .15, .85)), (.46, (.45, -.60, .50)), (.76, (.40, -.80, .30)), (1.10, (.45, -.30, -.70)), (1.36, (.15, .75, -.55)), (1.47, (.12, .85, .35)), (1.54, (.05, .10, .98)), (1.62, (-.45, -.35, .80)), (1.74, (-.65, -.40, .55)), (1.95, (-.20, -.70, .60)), (2.10, (.0, -.90, .40)), (2.4, (.0, -1, .1)), (4.0, (.0, -1, .1)), (4.16, (.30, -.30, .85)), (4.40, (.40, .10, .85)), (4.70, (.34, -.52, .75)), (5.4, (.32, -.56, .75))]
    y = h.rot[:, 0][:, :, 2]; W = P.about(np.arctan2(y[:, 0], y[:, 2])); own = P.unit(P.pchip(t, [k[0] for k in air], [P.unit(np.array([k[1]], float))[0] for k in air]) * [-1, 1, 1]); own = np.einsum('tij,tj->ti', W, own)
    stab = P.unit(-up * 1. + P.unit(fw * [1, 0, 1] + 1e-6) * 0 + np.array([0, 0, .10])); k = (r(t, 2.02, 2.24) * (1 - r(t, 3.98, 4.12)))[:, None]; b = P.unit(own * (1 - k) + stab * k); g = h.grip('R').copy(); to = np.zeros_like(g)
    # over its left shoulder, through the root of the wing
    root = f.pos[:, P.CHEST] - fw * .10 + f.rot[:, P.CHEST][:, :, 0] * .10 + f.rot[:, P.CHEST][:, :, 1] * .16; d, u = near(root, g, b); by = np.repeat((d + b * (u - .55))[F(1.54)][None], h.n, 0); print('wing hand goes', by[0].round(2)); to += by * P.during(t, 1.48, 1.60, .12)[:, None]
    # the point hangs over its breast all the way down, and the ground sends it home: to the hilt, and into the floor
    deep = 1.10 - .96 * r(t, 2.67, 2.79) + .03 * np.sin((t - 3.1) * 9) * P.during(t, 3.05, 3.35, .1) + .80 * r(t, 3.80, 4.06); v = P.during(t, 2.06, 3.98, .2); G = skin - b * deep[:, None]; by = G - g; print('ride hand goes', [by[F(x)].round(2).tolist() for x in (2.2, 2.5, 2.7, 2.8, 3.2, 3.7, 3.95)]); to += by * v[:, None]
    ride = P.during(t, 2.05, 2.72, .2)[:, None]; feet = [(s_, h.pos[:, P.LEG[s_] + 2].copy()) for s_ in 'LR']; body = to * [.5, .4, .5]; h.move(body); on = r(t, 2.76, 2.84)[:, None]
    for s_, at in feet: print('stands', s_, boot(h, s_, at + body * (1 - on) * (t > .4)[:, None], np.ones(h.n), None))
    print('hilt', lay(h, b, g + to, np.ones(h.n), [1.54, 2.76])); wrists.sound(h.pos, h.rot, [1.54, 2.76], np.where((t > 2.1) & (t < 4), .01, .04))
    fore = f.pos[:, P.HA['L']] * .75 + f.pos[:, P.EL['L']] * .25; print('left on its wrist', h.shift('L', fore - h.grip('L'), P.during(t, .56, 1.74, .12))); print('left on the hilt', h.shift('L', h.grip('R') - h.blade('R') * .12 - h.grip('L'), P.during(t, 2.08, 3.86, .14)))
    hold = h.pos[:, P.HA['L']]; print('claws', f.shift('L', hold - f.grip('L') - up * .05, P.during(t, 2.98, 3.44, .14))); gaze(h, f.pos[:, P.HEAD_], np.maximum(P.during(t, 2.1, 3.7, .2), P.during(t, 4.2, 9, .25))); wrists.say(h.pos, h.rot, 'end ')
    for name, at, X in (('wing', root, (1.46, 1.5, 1.54, 1.58, 1.62)), ('breast', skin, (2.3, 2.5, 2.7, 2.76, 2.83, 3.2, 3.7))):
        d, u = near(at, h.grip('R'), h.blade('R')); print(name, [(x, float(np.linalg.norm(d[F(x)]).round(2)), float(u[F(x)][0].round(2))) for x in X])
def notch(h, f, t):
    import numpy as np, pairs as P, wrists
    F = lambda x: int(round(x * 30)); r = P.rise; up = np.array([0, 1., 0]); f.kneel(f.off, t, (3.06, 3.30), 99, 3.46, 3.90)
    air = [(0, (.3, -.5, .8)), (.28, (-.15, .80, .58)), (.44, (.02, .93, .36)), (.58, (.45, .55, -.10)), (.70, (.50, -.45, -.55)), (.94, (.45, -.50, -.55)), (1.16, (.50, -.62, .20)), (1.30, (.38, -.30, .85)), (1.40, (.05, .30, .95)), (1.48, (-.10, .80, .55)), (1.58, (.0, .98, -.10)), (1.86, (.45, .75, .05)), (2.26, (.60, .60, -.10)), (2.54, (.58, .75, -.30)), (2.68, (.55, .75, -.35)), (2.80, (.55, .75, -.30)), (3.0, (.60, .55, .45)), (3.5, (.36, -.50, .75)), (4.8, (.32, -.56, .75))]
    y = h.rot[:, 0][:, :, 2]; W = P.about(np.arctan2(y[:, 0], y[:, 2])); own = P.unit(P.pchip(t, [k[0] for k in air], [P.unit(np.array([k[1]], float))[0] for k in air]) * [-1, 1, 1]); b = np.einsum('tij,tj->ti', W, own); g = h.grip('R').copy(); to = np.zeros_like(g)
    arm = f.pos[:, P.SH['L']] * .15 + f.pos[:, P.EL['L']] * (1 - .15); d, u = near(arm, g, b); by = np.repeat((d + b * (u - .56))[F(1.40)][None], h.n, 0); print('arm hand goes', by[0].round(2)); to += by * P.during(t, 1.34, 1.45, .14)[:, None]
    # as fight/shaft.ts has it: in at the front of the throat, up and back through the skull; .8 long, so deep before the blow and so deep after it
    N = f.rot[:, P.NECK]; way = np.einsum('tij,j->ti', N, P.unit(np.array([[0, .40, -.92]]))[0]); wound = f.pos[:, P.NECK] + np.einsum('tij,j->ti', N, np.array([0, .035, .075])); tail = wound + way * (.10 - .80); tail2 = wound + way * (.40 - .80)
    v = P.during(t, 2.74, 2.80, .16); k = r(t, 2.70, 2.78)[:, None]; goal = tail * (1 - k) + tail2 * k + b * .15; by = goal - g; print('pommel hand goes', [by[F(x)].round(2).tolist() for x in (2.70, 2.76, 2.82)]); to += by * v[:, None]
    feet = [(s_, h.pos[:, P.LEG[s_] + 2].copy()) for s_ in 'LR']; body = to * [.5, .25, .5]; h.move(body)
    for s_, at in feet: print('stands', s_, boot(h, s_, at, np.ones(h.n), None))
    print('hilt', lay(h, b, g + to, np.ones(h.n), [1.40, 2.76]))
    # his left: the bow, above the fist that has it; then the quiver; then the notch end of the arrow, until it is in
    bow = f.grip('R') + up * .12; print('left on the bow', h.shift('L', bow - h.grip('L'), P.during(t, 1.14, 1.74, .12)))
    C = f.rot[:, P.CHEST]; quiver = f.pos[:, P.CHEST] + np.einsum('tij,j->ti', C, np.array([.19, .36, -.20])); print('left on the quiver', h.shift('L', quiver - h.grip('L'), P.during(t, 1.87, 1.93, .16)))
    end = wound + way * (.10 - .80 * .72); print('left on the arrow', h.shift('L', end - h.grip('L'), P.during(t, 2.24, 2.44, .12)))
    gaze(h, f.pos[:, P.HEAD_], np.maximum(P.during(t, .2, 2.9, .2), P.during(t, 3.4, 9, .25))); wrists.sound(h.pos, h.rot, [1.40, 2.76], np.full(h.n, .03)); wrists.say(h.pos, h.rot, 'end ')
    d, u = near(arm, h.grip('R'), h.blade('R')); print('arm', [(x, float(np.linalg.norm(d[F(x)]).round(2)), float(u[F(x)][0].round(2))) for x in (1.33, 1.37, 1.4, 1.43, 1.47)]); print('pommel off the notch by', float(np.linalg.norm((h.grip('R') - h.blade('R') * .15 - tail2)[F(2.8)]).round(2)))
def jaws(h, f, t):
    import numpy as np, pairs as P, wrists
    F = lambda x: int(round(x * 30)); r = P.rise; S = 1.12; at = lambda b, o: f.pos[b] + np.einsum('tij,j->ti', f.rot[b], np.array(o) * S)
    mouth, scruff, over, side, under = at('Head', (0, -.05, -.17)), at('Neck2', (-.09, .09, .02)), at('Head', (-.06, .05, -.19)), at('Head', (.06, .05, -.19)), at('Jaw', (0, -.02, -.10))
    air = [(0, (.3, -.5, .8)), (.20, (.2, -.9, .35)), (.30, (.06, -1, .12)), (4.40, (.06, -1, .12)), (4.54, (.25, -.45, .85)), (4.70, (.35, .45, .80)), (4.86, (.40, -.35, .82)), (5.0, (.32, -.55, .76))]
    y = h.rot[:, 0][:, :, 2]; W = P.about(np.arctan2(y[:, 0], y[:, 2])); own = P.unit(P.pchip(t, [k[0] for k in air], [P.unit(np.array([k[1]], float))[0] for k in air]) * [-1, 1, 1]); own = np.einsum('tij,tj->ti', W, own)
    stand = P.unit(np.array([[-.05, -1, .06]])); k = (r(t, .24, .32) * (1 - r(t, 4.42, 4.52)))[:, None]; b = P.unit(own * (1 - k) + stand * k); g = h.grip('R').copy(); hilt = np.array([-.50, .80, .20])
    v = np.maximum(P.during(t, .33, .38, .14), P.during(t, 4.36, 4.42, .20)); print('plant hand goes', (hilt - g)[[F(.34), F(4.4)]].round(2).tolist())
    # what the hands and the bite want of him, and he goes with it
    fore = lambda: h.pos[:, P.EL['L']] * .35 + h.grip('L') * .65
    bite, two, ruff = P.during(t, .92, 2.06, .10), P.during(t, 2.24, 3.40, .14), P.during(t, 1.06, 2.02, .12)
    wantL, wantR = (mouth - fore()) * bite[:, None] + (side - h.grip('L')) * two[:, None], (hilt - g) * v[:, None] + (over - g) * two[:, None]; print('bite goes', [(mouth - fore())[F(x)].round(2).tolist() for x in (.92, 1.2, 1.5, 1.75, 2.0)]); print('hands go', [(over - g)[F(x)].round(2).tolist() for x in (2.24, 2.6, 2.84, 2.96, 3.2, 3.4)])
    feet = [(s_, h.pos[:, P.LEG[s_] + 2].copy()) for s_ in 'LR']; body = (wantL * .7 + wantR * .3) * [.7, .45, .7]; body[:, 1] = np.minimum(body[:, 1], .02); h.move(body)
    for s_, p in feet: print('stands', s_, boot(h, s_, p, np.ones(h.n), None))
    print('boot goes', (under + [0, .13, 0] - feet[1][1])[[F(2.26), F(2.6), F(2.84)]].round(2).tolist(), boot(h, 'R', under + [0, .13, 0], P.during(t, 2.24, 2.88, .12), None))
    w = np.where(t < 2, 1 - r(t, .38, .5), r(t, 4.2, 4.36)); print('hilt', lay(h, b, g + (hilt - g) * v[:, None], w, []))
    for _ in range(2): l = h.shift('L', mouth - fore(), bite)
    print('left', l, h.shift('L', side - h.grip('L'), two)); print('right', h.shift('R', over - h.grip('R'), two), h.shift('R', scruff - h.grip('R'), ruff * .9))
    gaze(h, f.pos['Head'], np.maximum(P.during(t, .3, 2.0, .2), P.during(t, 2.2, 3.7, .3))); wrists.sound(h.pos, h.rot, [], np.full(h.n, .03)); wrists.say(h.pos, h.rot, 'end ')
    print('bite off', [(x, float(np.linalg.norm((mouth - fore())[F(x)]).round(2))) for x in (.94, 1.1, 1.3, 1.5, 1.7, 1.9)]); print('hands off', [(x, float(np.linalg.norm((over - h.grip('R'))[F(x)]).round(2)), float(np.linalg.norm((side - h.grip('L'))[F(x)]).round(2))) for x in (2.3, 2.6, 2.84, 2.96, 3.2, 3.36)]); print('sword hand off', [(x, float(np.linalg.norm((hilt - h.grip('R'))[F(x)]).round(2))) for x in (.36, 4.4)])
PAIRS = {'lantern': (lantern, 1.6, 1, 1), 'onward': (onward, 2.2, 1, 1), 'lifted': (lifted, 1.3, 1, 1), 'shears': (shears, 1.5, 1, 1), 'pazzi': (pazzi, 1.6, 1, 1), 'seat': (seat, 1.6, 1, 1), 'coin': (coin, 2.2, 1, 1), 'torn': (torn, 1.3, 1, 1), 'twain': (twain, 1.3, 1, 1), 'strung': (strung, 1.6, 1, 1), 'felled': (felled, 1.9, 1, 1.37), 'last': (last, 2.3, 1, 1), 'unseam': (unseam, 2.2, 1, None), 'jaws': (jaws, 2.2, 1, None), 'cords': (cords, 3.0, 1, 1), 'miser': (miser, 2.6, 1, 1), 'fallen': (fallen, 1.9, 1, 1), 'notch': (notch, 3.0, 1, 1)}
