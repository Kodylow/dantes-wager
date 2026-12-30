"""How Dante gets about: the takes behind public/assets/anim/move.glb.
Every take is NVIDIA Kimodo (Apache-2.0 code, weights under the NVIDIA Open Model License, trained on 700 h of captured people) sent along a path we draw: the starts, turns and stops the game really asks for, at the game's own speeds.
python3 moves.py list            what there is to make, as JSON
python3 moves.py make <out dir>  makes them; needs KIMODO, ENC, TOK (see card.sh); on a graphics card all of it is a few minutes
A path is a list of legs: (seconds, speed at its end, degrees turned to the right over it[, where he faces]). `face`: None looks where he goes, a number is a fixed way, clockwise from the start."""
import sys, os, json, numpy as np
A, U = 'with a sword in the right hand', ''
def run(text, legs, seeds=3, face=None, arms=(U, A), **k): return dict(text=text, legs=legs, seeds=seeds, face=face, arms=arms, **k)
SP, JG, WK = 'A person sprints forward at full speed{a}', 'A person runs forward{a}', 'A person walks forward confidently{a}'
S, R, W = 6.8, 4.6, 1.7   # sprint, run, walk: metres a second
# Kimodo falls apart about 14 m from where he starts, the size of its captured stage, so every path stays inside 12.
M = {
 'sprint': run(SP + '.', [(1.75, S, 0)], start=S, seeds=6), 'run': run(JG + ' with long light strides.', [(2.5, R, 0)], start=R), 'walk': run(WK + '.', [(5, W, 0)], start=W),
 'start-sprint': run('A person standing still bursts into a full sprint{a}.', [(.7, 0, 0), (.6, S * .8, 0), (.4, S, 0), (.9, S, 0)], seeds=5), 'start-run': run('A person standing still starts running{a}.', [(.7, 0, 0), (.45, R, 0), (1.8, R, 0)]), 'start-walk': run('A person standing still starts walking forward{a}.', [(.7, 0, 0), (.5, W, 0), (2, W, 0)]),
 'start-back': run('A person standing still turns around quickly and starts running{a}.', [(.7, 0, 0), (.15, .4, 180), (.45, R, 0), (1.6, R, 0)], flip=True), 'start-side': run('A person standing still turns to the side and starts running{a}.', [(.7, 0, 0), (.15, .4, 90), (.4, R, 0), (1.6, R, 0)], flip=True),
 'stop-sprint': run('A person sprinting at full speed brakes hard, plants the feet and stops{a}.', [(1.2, S, 0), (.55, 0, 0), (1.4, 0, 0)], start=S, seeds=5), 'stop-run': run('A person running forward slows down and stops{a}.', [(1.5, R, 0), (.45, 0, 0), (1.4, 0, 0)], start=R), 'stop-walk': run('A person walking forward stops and stands{a}.', [(1.6, W, 0), (.45, 0, 0), (1.4, 0, 0)], start=W),
 'cut-90': run('A person sprinting cuts sharply to the side and keeps sprinting{a}.', [(.9, S, 0), (.3, S * .7, 90), (.35, S, 0), (.8, S, 0)], start=S, flip=True, seeds=4), 'cut-45': run('A person sprinting changes direction at full speed{a}.', [(.7, S, 0), (.25, S * .85, 45), (.8, S, 0)], start=S, flip=True, seeds=4), 'cut-135': run('A person sprinting plants a foot, cuts back hard and sprints away{a}.', [(.9, S, 0), (.4, S * .35, 135), (.4, S * .9, 0), (.8, S, 0)], start=S, flip=True, seeds=4),
 'pivot-sprint': run('A person sprinting plants one foot, turns around and sprints back the other way{a}.', [(1.1, S, 0), (.32, .3, 0), (.12, .3, 180), (.45, S * .85, 0), (.4, S, 0), (.7, S, 0)], start=S, flip=True, seeds=4), 'pivot-run': run('A person running plants one foot, turns around and runs back the other way{a}.', [(1.3, R, 0), (.25, .3, 0), (.12, .3, 180), (.35, R, 0), (1.4, R, 0)], start=R, flip=True),
 'run-90': run('A person running turns sharply to the side and keeps running{a}.', [(1, R, 0), (.25, R * .8, 90), (1, R, 0), (.25, R * .8, -90), (.8, R, 0)], start=R, flip=True), 'run-45': run('A person running weaves from side to side{a}.', [(.6, R, 0), (.2, R * .9, 45), (.6, R, 0), (.2, R * .9, -90), (.6, R, 0), (.2, R * .9, 45), (.4, R, 0)], start=R, flip=True), 'curve-sprint': run('A person sprints in a curve, leaning into the turn{a}.', [(2.6, S * .95, 210)], start=S * .95, flip=True, seeds=5), 'curve-run': run('A person runs in a circle, leaning into the turn{a}.', [(.5, R, 0), (3.4, R, 360)], start=R, flip=True), 'curve-walk': run('A person walks in a circle{a}.', [(1, W, 0), (5, W, 360), (1, W, 0)], start=W, flip=True),
 'gear-up': run('A person runs and speeds up into a full sprint{a}.', [(.7, R, 0), (.5, S, 0), (.9, S, 0)], start=R), 'gear-down': run('A person sprinting slows down to a run{a}.', [(.8, S, 0), (.5, R, 0), (.9, R, 0)], start=S), 'gear-walk': run('A person running slows down to a walk and then runs again{a}.', [(.7, R, 0), (.5, W, 0), (1.2, W, 0), (.5, R, 0), (.7, R, 0)], start=R),
 'guard-step': run('A swordsman in a fighting stance steps quickly forward and backward and side to side with light feet, holding a sword in both hands.', [(.8, 0, 0), (.3, 2.4, 0), (.7, 2.4, 0), (.3, 0, 0), (.6, 0, 0), (.1, 0, 180), (.3, 2.4, 0), (.7, 2.4, 0), (.3, 0, 0), (.6, 0, 0), (.1, 0, 90), (.3, 2.4, 0), (.7, 2.4, 0), (.3, 0, 0), (.6, 0, 0), (.1, 0, 180), (.3, 2.4, 0), (.7, 2.4, 0), (.3, 0, 0), (.6, 0, 0)], face=0, arms=(A,), seeds=4),
 'guard-round': run('A swordsman in a fighting stance circles an opponent with quick side steps, holding a sword in both hands.', [(.6, 0, 0), (.4, 3.2, 90), (1.6, 3.2, -60), (.3, .4, 0), (.12, .4, 180), (.4, 3.2, 0), (1.6, 3.2, 60), (.5, 0, 0), (.8, 0, 0)], face='centre', arms=(A,), seeds=4, flip=True),
 'guard-run': run('A swordsman in a fighting stance moves fast sideways and backwards with light feet while facing the opponent, holding a sword in the right hand.', [(.7, 3.7, 90)] + [(.6, 3.7, 0), (.25, 3.7, 45)] * 8, start=3.5, face=0, arms=(A,), seeds=6, flip=True),
 'guard-dart': run('A swordsman in a fighting stance darts forward and back with quick light steps, holding a sword in the right hand.', [(.5, 0, 0), (.25, 3.9, 0), (.45, 3.9, 0), (.25, 0, 0), (.4, 0, 0), (.1, 0, 180), (.25, 3.9, 0), (.45, 3.9, 0), (.25, 0, 0), (.4, 0, 0), (.1, 0, -90), (.25, 3.9, 0), (.45, 3.9, 0), (.25, 0, 0), (.4, 0, 0), (.1, 0, 180), (.25, 3.9, 0), (.45, 3.9, 0), (.25, 0, 0), (.4, 0, 0)], face=0, arms=(A,), seeds=5),
}
# Moves with a beginning and an end. `way`: legs as above, so that his body crosses the ground at the game's speed; `rise`: [(second, hip height)...], the arc his hips follow between the first and the last of them; the rest is left to him.
# `loose`: only where he starts and ends is fixed. Moves over a wall come out best so, and far from every time: make two dozen and keep the few that leave the ground (`moves.py`'s rise, held too tight, bends him double).
def act(texts, sec=None, way=None, rise=None, seeds=6, **k): return dict(texts=texts if isinstance(texts, list) else [texts], sec=sec, way=way, rise=rise, seeds=seeds, **k)
def arc(t0, t1, h0, h1, n=9):
    """A body in the air between two seconds: nothing but gravity."""
    T = t1 - t0; return [(t0 + T * u, h0 + (h1 - h0) * u + 4.9 * T * T * u * (1 - u)) for u in np.linspace(0, 1, n)]
F = 5.6
X = {
 'leap': act(['A person running takes a long leap over a gap, lands on one foot and keeps running.', 'A person sprints and leaps forward through the air with one knee high, then lands and keeps running.', 'A person does a running long jump in parkour and lands running.'], way=[(2.6, 4.4, 0)], start=4.4, loose=True, seeds=24),
 'leap-far': act(['A person sprints and takes a huge flying leap across a wide gap with arms spread, lands and keeps running.', 'A person does a long parkour leap from roof to roof and lands running.'], way=[(2.2, 5.2, 0)], start=5.2, rise=arc(.7, 1.6, 1.02, .9)),
 'jump': act(['A person standing still jumps straight up high and lands softly.'], way=[(2, 0, 0)], face=0, rise=arc(.7, 1.3, 1.02, .92)),
 'hop-run': act(['A person running jumps up lightly with one knee raised and keeps running.'], way=[(2.2, R, 0)], start=R, rise=arc(.8, 1.35, 1.02, .95)),
 'land-run': act(['A person drops from a height, lands bending the knees and runs on.', 'A person lands from a jump and sprints away.'], way=[(1.9, F, 0)], start=F, rise=arc(0, .55, 2.35, .88)),
 'land': act(['A person jumps down from a high ledge, lands in a deep crouch and stands up.', 'A person falls from a height and lands in a low heroic crouch with one hand on the ground, then stands up.'], way=[(2.2, 0, 0)], face=0, rise=arc(0, .6, 2.6, .85)),
 'land-roll': act(['A person jumps down from a height, lands with a forward parkour roll and runs on.'], way=[(2.1, F * .9, 0)], start=F * .9, rise=arc(0, .55, 2.5, .8)),
 'vault': act(['A person runs and vaults over a low wall with one hand, legs passing to the side, and keeps running.', 'A person does a parkour kong vault, diving over an obstacle with both hands, and keeps running.', 'A person running hurdles over a low obstacle and keeps running.', 'A person does a parkour speed vault over an obstacle and keeps running.', 'A person does a parkour dash vault over a wall, legs first, and keeps running.'], way=[(2.6, 3.9, 0)], start=3.9, loose=True, seeds=24),
 'step-up': act(['A person running jumps up onto a box and keeps running.', 'A person runs and steps up onto a high platform with one foot and runs on.'], way=[(2.4, 3.2, 0)], start=3.2, loose=True, seeds=16),
 'mantle': act(['A person jumps up, grabs a ledge with both hands, pulls up and climbs on top.', 'A person runs at a wall, steps on it, grabs the top and climbs over it.', 'A person quickly climbs up over a high wall with both hands and runs on.'], way=[(3.2, .9, 0)], start=.9, loose=True, seeds=20),
 'climb-up': act(['A person climbs up a wall quickly, reaching with one hand after the other.', 'A person climbs up a ladder quickly.', 'A person climbs a rock wall upward.'], way=[(4, 0, 0)], face=0, loose=True, seeds=12),
 'climb-side': act(['A person climbs sideways along a rock wall to the {s}, moving hands and feet one after the other.', 'A person hangs from a high ledge by both hands and moves along it to the {s}.'], way=[(4, 1, 90)], start=1, face=0, loose=True, sides=True, seeds=12),
 'dodge-side': act(['A swordsman in a fighting stance slips quickly to the {s} to avoid an attack and lands on guard facing the opponent.', 'A person dodges with a quick low sidestep to the {s} and comes back on guard.', 'A person spins quickly to the {s} to dodge and ends in a fighting stance.'], way=[(.35, 0, 90), (.12, 9.5, 0), (.18, 9, 0), (.2, 0, 0), (.8, 0, 0)], face=0, sides=True),
 'dodge-back': act(['A swordsman in a fighting stance leaps backward away from an attack and lands on guard.', 'A person hops back quickly to dodge and lands in a low fighting stance.'], way=[(.35, 0, 180), (.12, 9, 0), (.18, 8.5, 0), (.2, 0, 0), (.8, 0, 0)], face=0),
 'dodge-ahead': act(['A person in a fighting stance ducks low and slips forward past an opponent, then turns on guard.', 'A person dashes forward low and fast in a fighting stance.'], way=[(.35, 0, 0), (.12, 9.5, 0), (.18, 9, 0), (.2, 0, 0), (.8, 0, 0)], face=0),
 'dodge-run': act(['A person running dashes forward low and fast and keeps running.', 'A person running slips low under an attack and keeps running.'], way=[(.5, R, 0), (.12, 9, 0), (.2, 9, 0), (.2, R, 0), (.6, R, 0)], start=R),
 'roll': act(['A person does a quick forward combat roll and rises into a run.', 'A person dives into a shoulder roll and comes up running.'], way=[(1.7, 5, 0)], start=5),
 'slide': act(['A person sprinting slides along the ground on one leg and gets up running.'], way=[(2.1, 5.6, 0)], start=5.6, rise=[(.8, .6), (.95, .42), (1.25, .4), (1.4, .55)]),
 'guard-idle': act(['A swordsman stands in a fighting stance with a sword held in both hands, breathing and shifting weight.', 'A knight stands ready with a longsword in guard, weight on the balls of the feet.'], way=[(6, 0, 0)], face=0, seeds=4), 'idle': act(['A person stands relaxed and looks around, shifting weight.', 'A confident warrior stands still with the shoulders back.'], way=[(6, 0, 0)], face=0, seeds=4),
 # In the air, with no floor: the hips are held high and level, and the game itself carries him.
 'fall-over': act(['A skydiver falls feet first, turns over about the waist until his head points down, then lies flat in the air with arms and legs spread and steers.', 'A person falling through the air rolls forward head first and then spreads the arms and legs like a skydiver.', 'A diver jumps, pikes, turns head down and stretches out in the air.'], way=[(3, 0, 0)], face=0, rise=[(0, 2.4), (3, 2.4)], seeds=12),
 'fall-tumble': act(['A person falling through the air is hit, tumbles over once with arms and legs flailing, and steadies himself with arms spread.', 'A stuntman thrown through the air does one somersault and recovers with arms out.'], way=[(2, 0, 0)], face=0, rise=[(0, 2.4), (2, 2.4)], seeds=12),
 'fly-lie': act(['A skydiver lies face down in the air with arms and legs spread, steering with the hands.', 'A person flies like a bird, body flat and face down, arms wide, leaning left and right.'], way=[(5, 0, 0)], face=0, rise=[(0, 2), (5, 2)], seeds=8),
 'fly-flung': act(['A person is thrown high through the air, arms wheeling, legs running in the air, and gets ready to land.', 'A person makes an enormous leap from a height, arms spread wide, one knee up.'], way=[(2, 5, 0)], start=5, face=0, rise=arc(0, 1.9, 2.4, 1.2), seeds=10),
}
X.update({
 # Up: the second leap, walls run along and up, and what he throws himself into.
 'flip': act(['A person jumps and does a tucked front flip in the air and lands on both feet.', 'A person running does a high front somersault and lands running.', 'A person jumps with a twisting spin in the air, arms pulled in, and lands on both feet.', 'A martial artist does an aerial cartwheel without hands and lands in a fighting stance.', 'A person jumps up and pushes off the air again, knees drawn up high, then reaches forward.'], way=[(2.4, 2.4, 0)], start=2.4, loose=True, seeds=24),
 'wall-run': act(['A person does a parkour wall run, running along a wall on the {s} side with several steps, one hand on the wall, then jumps off.', 'A person runs sideways along a vertical wall on the {s} and leaps off it.'], way=[(2.4, 4.4, 0)], start=4.4, loose=True, sides=True, seeds=24),
 'wall-up': act(['A person runs straight up a wall with three quick steps and grabs the top edge with both hands.', 'A person runs at a high wall, kicks up it with one foot and reaches for the top.'], way=[(2.2, 1.6, 0)], start=1.6, loose=True, seeds=24),
 'wall-kick': act(['A person kicks off a wall with one foot, turns around in the air and leaps away.', 'A person hanging on a wall pushes off with both legs and jumps backward, turning in the air.'], way=[(2.2, 1.6, 0)], start=1.6, loose=True, seeds=24),
 'climb-leap': act(['A climber hanging on a rock wall swings and leaps straight up to grab a higher hold with both hands.', 'A person hanging from a ledge pulls hard and jumps up to catch the next ledge above.'], way=[(2.4, 0, 0)], face=0, loose=True, seeds=16),
 'air-dash': act(['A person dives forward through the air, body stretched out flat, and lands in a roll.', 'A person launches forward in the air with one leg ahead, like a flying kick, and lands running.'], way=[(2.2, 4.4, 0)], start=4.4, loose=True, seeds=20),
 'fall': act(['A person falls through the air for a long time with arms and legs moving for balance.', 'A person drops from a great height, arms spread, looking down.'], way=[(3, 0, 0)], face=0, loose=True, seeds=10),
 'pursue': act(['A warrior leaps high and far through the air and comes down stabbing a spear into the ground with both hands.', 'A warrior dives forward through the air at great speed, lands on one knee and drives a weapon into the ground.', 'A person flies forward with one arm reaching out ahead, lands in a crouch and grabs a spear from the ground.'], way=[(2.6, 3.6, 0)], start=3.6, loose=True, seeds=24),
 'hurl': act(['A warrior throws a spear overhand with great force, stepping forward.', 'A javelin thrower throws a spear with the right hand from a standing start.'], way=[(2.4, .3, 0)], face=0, loose=True, seeds=20),
 'recall': act(['A warrior holds out an open right hand and catches a spear flying to it, the arm pulled back by its weight.'], way=[(2, 0, 0)], face=0, loose=True, seeds=16),
 'hook': act(['A warrior casts a heavy chain forward with the right hand and then hauls it back hard with both hands, leaning back.'], way=[(3, 0, 0)], face=0, loose=True, seeds=20),
 'chain': act(['A warrior swings a long heavy chain in a wide circle around the body, turning with it.', 'A warrior whirls a chain overhead and lashes it down to the ground in front.', 'A warrior sweeps a long chain low across the ground from right to left, spinning around.', 'A warrior spins a chain in fast figure eights on both sides of the body.'], way=[(3, 0, 0)], face=0, loose=True, seeds=16),
 # How he bears himself (Dante the Warrior): Heaven sent him, and Hell is in his way. Tall, chest open, in no hurry.
 'bear-idle': act(['A proud warrior stands tall with his chest out and his weight on one leg, arms hanging loose, breathing slowly.', 'A fearless man stands still with his shoulders back and slowly turns his head to look to one side, then the other.'], way=[(6, 0, 0)], face=0, loose=True, seeds=10),
 'bear-armed': act(['A confident swordsman stands tall and relaxed with a long sword hanging low from his right hand, breathing slowly.', 'A warrior stands with his legs apart and his chest out, sword held low at his side, and slowly looks around.'], way=[(6, 0, 0)], face=0, loose=True, seeds=10),
 'bear-guard': act(['A fearless swordsman stands upright facing an enemy, chest open, holding a long sword ready in his right hand, perfectly calm.'], way=[(6, 0, 0)], face=0, loose=True, seeds=12),
 'bear-walk': act(['A big confident man walks forward slowly and heavily with swagger, his shoulders rolling, arms loose.', 'A warrior strides forward with his chest out and his head high, holding a sword low in his right hand.', 'A boxer walks to the ring with rolling shoulders and total confidence.'], way=[(6, 1.5, 0)], start=1.5, seeds=12),
 'bear-run': act(['A strong man runs forward upright with his chest up, driving on heavily with rolling shoulders.', 'A warrior charges forward running tall, head up, a sword low in his right hand.'], way=[(2.7, 4.3, 0)], start=4.3, seeds=12),
 'bear-start': act(['A confident man standing still begins to walk forward slowly with swagger.'], way=[(1.2, 0, 0), (.7, 1.5, 0), (2.6, 1.5, 0)], seeds=10),
 'bear-stop': act(['A confident man walking with swagger stops and stands tall with his chest out.'], way=[(1.6, 1.5, 0), (.7, 0, 0), (2.2, 0, 0)], start=1.5, seeds=10),
 # Between foes: on his feet, never crouched. He goes from man to man as if the ground were his.
 'bear-gstep': act(['A tall confident swordsman stands upright and takes smooth measured steps forward, back and to the sides, facing his enemy, sword ready in his right hand.', 'A fencing master with a straight back glides forward and back and side to side on straight legs, a long sword in his right hand.'], way=[(.8, 0, 0), (.3, 2.4, 0), (.7, 2.4, 0), (.3, 0, 0), (.6, 0, 0), (.1, 0, 180), (.3, 2.4, 0), (.7, 2.4, 0), (.3, 0, 0), (.6, 0, 0), (.1, 0, 90), (.3, 2.4, 0), (.7, 2.4, 0), (.3, 0, 0), (.6, 0, 0), (.1, 0, 180), (.3, 2.4, 0), (.7, 2.4, 0), (.3, 0, 0), (.6, 0, 0)], face=0, seeds=8),
 'bear-gdart': act(['A tall swordsman standing upright strides quickly forward and back with long light steps, back straight, a sword in his right hand.'], way=[(.5, 0, 0), (.25, 3.9, 0), (.45, 3.9, 0), (.25, 0, 0), (.4, 0, 0), (.1, 0, 180), (.25, 3.9, 0), (.45, 3.9, 0), (.25, 0, 0), (.4, 0, 0), (.1, 0, -90), (.25, 3.9, 0), (.45, 3.9, 0), (.25, 0, 0), (.4, 0, 0), (.1, 0, 180), (.25, 3.9, 0), (.45, 3.9, 0), (.25, 0, 0), (.4, 0, 0)], face=0, seeds=10),
 'bear-gside': act(['A tall swordsman moves quickly sideways and backwards standing upright, back straight, facing his enemy, a sword in his right hand.'], way=[(.7, 3.7, 90)] + [(.6, 3.7, 0), (.25, 3.7, 45)] * 8, start=3.5, face=0, seeds=6, sides=True),
 'bear-gturn': act(['A confident swordsman standing upright turns around sharply to face another enemy, sword in his right hand, and stands ready.'], way=[(.9, 0, 0), (.35, 0, 90), (.8, 0, 0), (.45, 0, 180), (.9, 0, 0), (.3, 0, -90), (.8, 0, 0)], seeds=8, sides=True),
 'bear-gstop': act(['A warrior running at an enemy with a sword in his right hand plants his foot, stops and stands tall and ready.'], way=[(1.2, 4.6, 0), (.4, 0, 0), (1.6, 0, 0)], start=4.6, seeds=10),
 'bear-gback': act(['A warrior standing with a sword in his right hand turns around and runs at an enemy behind him, upright, head up.'], way=[(.8, 0, 0), (.15, .4, 180), (.45, 4.6, 0), (1.4, 4.6, 0)], seeds=6, sides=True),
 # The same slips as dodge-*, by a man who will not bow to a blade: it misses him by a hand, and he is still standing tall.
 'bear-slip': act(['A tall calm swordsman takes one long quick step to the {s} out of the way of an attack, standing upright, and faces his enemy.', 'A matador steps aside to the {s} at the last moment with a straight back and lets the bull pass.', 'A tall warrior pivots smoothly to the {s} around an attack with his back straight.'], way=[(.35, 0, 90), (.12, 9.5, 0), (.18, 9, 0), (.2, 0, 0), (.8, 0, 0)], face=0, sides=True, seeds=10),
 'bear-slip-back': act(['A tall calm swordsman steps back quickly out of reach of an attack, upright, his back straight, and faces his enemy.', 'A fencer retreats with one long fast step, standing tall.'], way=[(.35, 0, 180), (.12, 9.5, 0), (.18, 9, 0), (.2, 0, 0), (.8, 0, 0)], face=0, seeds=10),
 'bear-slip-ahead': act(['A tall warrior bursts forward with one long powerful step, shoulder first, head up, and stands ready.', 'A fencer advances with one long fast step, standing tall.'], way=[(.35, 0, 0), (.12, 9.5, 0), (.18, 9, 0), (.2, 0, 0), (.8, 0, 0)], face=0, seeds=10),
 # Words alone leave him in a crouch as soon as the steps are quick: here his hips are held at the height of a man who stands up straight.
 'tall-step': act(['A tall confident swordsman walks forward, back and to the sides with his back straight, facing his enemy, a sword in his right hand.', 'A man standing up straight strolls forward, backward and sideways, looking ahead.'], way=[(.5, 0, 0), (0.4, 2.2, 0), (.5, 2.2, 0), (0.4, 0, 0), (.45, 0, 0), (.1, 0, 180), (0.4, 2.2, 0), (.5, 2.2, 0), (0.4, 0, 0), (.45, 0, 0), (.1, 0, 90), (0.4, 2.2, 0), (.5, 2.2, 0), (0.4, 0, 0), (.45, 0, 0), (.1, 0, 180), (0.4, 2.2, 0), (.5, 2.2, 0), (0.4, 0, 0), (.45, 0, 0)], face=0, rise=[(0, .97), (5.5, .97)], seeds=10),
 'tall-dart': act(['A tall swordsman strides quickly forward and back and to the sides with long light steps, upright, back straight, a sword in his right hand.', 'A person jogs forward, backward and sideways standing up straight, looking ahead.'], way=[(.5, 0, 0), (0.35, 3.8, 0), (.5, 3.8, 0), (0.35, 0, 0), (.45, 0, 0), (.1, 0, 180), (0.35, 3.8, 0), (.5, 3.8, 0), (0.35, 0, 0), (.45, 0, 0), (.1, 0, 90), (0.35, 3.8, 0), (.5, 3.8, 0), (0.35, 0, 0), (.45, 0, 0), (.1, 0, 180), (0.35, 3.8, 0), (.5, 3.8, 0), (0.35, 0, 0), (.45, 0, 0)], face=0, rise=[(0, .95), (5.2, .95)], seeds=10),
 'tall-side': act(['A person jogs sideways and backwards standing up straight, looking ahead the whole time.', 'A tall swordsman moves quickly sideways and backwards standing upright, back straight, facing his enemy, a sword in his right hand.'], way=[(.7, 3.7, 90)] + [(.6, 3.7, 0), (.3, 3.7, 45)] * 8, start=3.5, face=0, rise=[(0, .95), (7.8, .95)], sides=True, seeds=6),
 'tall-slip': act(['A tall calm man takes one long quick step to the {s} out of the way, standing upright, looking ahead.', 'A matador steps aside to the {s} with a straight back.'], way=[(.35, 0, 90), (.14, 8.5, 0), (.16, 8, 0), (.25, 0, 0), (.9, 0, 0)], face=0, rise=[(0, .97), (.35, .96), (.6, .88), (.85, .92), (1.2, .97), (1.8, .97)], sides=True, seeds=10),
 'tall-slip-back': act(['A tall calm man takes one long quick step back out of the way, standing upright, looking ahead.'], way=[(.35, 0, 180), (.14, 8.5, 0), (.16, 8, 0), (.25, 0, 0), (.9, 0, 0)], face=0, rise=[(0, .97), (.35, .96), (.6, .88), (.85, .92), (1.2, .97), (1.8, .97)], seeds=14),
 'tall-slip-ahead': act(['A tall warrior bursts forward with one long powerful step, head up, back straight.'], way=[(.35, 0, 0), (.14, 8.5, 0), (.16, 8, 0), (.25, 0, 0), (.9, 0, 0)], face=0, rise=[(0, .97), (.35, .96), (.6, .88), (.85, .92), (1.2, .97), (1.8, .97)], seeds=14),
 'tall-run-back': act(['A warrior standing with a sword in his right hand turns around and runs at an enemy behind him, upright, head up.'], way=[(.8, 0, 0), (.25, .5, 180), (.5, 4.6, 0), (1.3, 4.6, 0)], rise=[(0, .97), (.8, .96), (1.1, .93), (2.8, .94)], sides=True, seeds=8),
 'flick': act(['A swordsman swings his sword down sharply to his side to flick the blood off it, and lets it hang.', 'A warrior walks forward and flicks his sword downward to the right with a turn of the wrist.'], way=[(3, 0, 0)], face=0, loose=True, seeds=16),
 'settle': act(['A swordsman finishes a heavy downward cut, then slowly straightens up to his full height and lowers the sword.', 'A warrior finishes a sideways sword cut, stands up tall, and turns his head to look at the next enemy.'], way=[(3.2, 0, 0)], face=0, loose=True, seeds=16),
 'wipe': act(['A warrior stands still, wipes the blade of his sword through the bend of his left elbow, then lowers the sword.'], way=[(4, 0, 0)], face=0, loose=True, seeds=16),
 'stare': act(['A fearless warrior tips his head back a little and looks up at a giant in front of him, chest out, arms loose.'], way=[(4, 0, 0)], face=0, loose=True, seeds=10),
 'kneel': act(['A knight goes down on one knee, holds his sword upright in front of him with both hands and bows his head, then stands up again.', 'A man kneels on one knee to pray with both hands together in front of his chest and his head bowed, then rises.'], way=[(8, 0, 0)], face=0, loose=True, seeds=16),
})
smooth = lambda u: u * u * (3 - 2 * u)
def path(m, sign=1):
    """Where he is, 30 times a second, and which way he faces: x to the left and z ahead, as Kimodo has it; angles turn to the left."""
    p = np.zeros(2); v = m.get('start', 0); d = 0.; P, D, V = [p.copy()], [0.], [v]
    for sec, to, turn, *_ in m['legs']:
        n = max(1, int(round(sec * 30))); v0, d0 = v, d
        for i in range(n): u = (i + 1) / n; v = v0 + (to - v0) * smooth(u); d = d0 - np.radians(turn * sign) * smooth(u); p = p + np.array([np.sin(d), np.cos(d)]) * v / 30; P.append(p.copy()); D.append(d); V.append(v)
    P, D = np.array(P), np.array(D); f = m.get('face')
    if f is None: k = np.hanning(9); k /= k.sum(); Y = np.convolve(np.pad(D, 4, 'edge'), k, 'valid')
    elif f == 'centre': c = np.array([0, 3.2]) ; Y = np.unwrap(np.arctan2(c[0] - P[:, 0], c[1] - P[:, 1]))
    else: Y = np.full(len(P), -np.radians(f))
    return P, Y
def jobs():
    o = []
    for i, m in M.items():
        for a, arm in enumerate(m['arms']):
            for s in ((1, -1) if m.get('flip') else (1,)):
                P, Y = path(m, s); w = 'g' if i.startswith('guard') else 'a' if arm else 'u'; o.append(dict(id=f"{i}{'' if s == 1 else '-l' }.{w}", text=m['text'].replace('{a}', ' ' + arm if arm else ''), n=len(P), P=P, Y=Y, seeds=m['seeds']))
    for i, m in X.items():
        for t, text in enumerate(m['texts']):
            for side in ('right', 'left') if m.get('sides') else ('',):
                P, Y = path(dict(m, legs=m['way']), -1 if side == 'left' else 1); j = dict(id=f"{i}{t}{'-' + side if side else ''}", text=text.replace('{s}', side), n=len(P), P=P, Y=Y, seeds=m['seeds'])
                if m.get('loose'): j['ends'] = 4
                if m['rise']: r = np.array(m['rise']); q = np.arange(int(np.ceil(r[0, 0] * 30)), min(len(P) - 1, int(r[-1, 0] * 30)) + 1); j['H'] = (q, np.interp(q / 30, r[:, 0], r[:, 1]))
                o.append(j)
    return o
def make(out, only):
    import torch; K = os.environ['KIMODO']; sys.path.insert(0, K); dev = 'cuda' if torch.cuda.is_available() else 'cpu'; os.makedirs(out, exist_ok=True)
    J = [j for j in jobs() if not only or any(j['id'].startswith(o) for o in only)]; E = words([j['text'] for j in J], os.environ.get('TEXT', out + '/text.npz'))
    from kimodo.model.load_model import load_model
    class Text:
        def __call__(s, x): return torch.tensor(np.stack([E[k] for k in x]))[:, None].float(), [1] * len(x)
        def to(s, *a, **k): return s
        def eval(s): return s
    m = load_model(os.environ.get('MODEL', 'Kimodo-SOMA-RP-v1.2'), device=dev, text_encoder=Text()); f = lambda x: torch.tensor(np.asarray(x), dtype=torch.float32, device=dev)
    class Way:
        def __init__(s, j): s.j = j
        def update_constraints(s, data, idx):
            j = s.j; k = np.arange(j['n']); k = k[(k < j['ends']) | (k >= j['n'] - j['ends'])] if 'ends' in j else k; fr = torch.tensor(k, device=dev); data['smooth_root_2d'].append(f(j['P'][k])); data['global_root_heading'].append(f(np.stack([np.cos(j['Y']), np.sin(j['Y'])], 1)[k])); idx['smooth_root_2d'].append(fr); idx['global_root_heading'].append(fr)
            if 'H' in j: data['root_y_pos'].append(f(j['H'][1])); idx['root_y_pos'].append(torch.tensor(j['H'][0], device=dev))
    todo = sorted([(j, s) for j in J for s in range(j['seeds'])], key=lambda x: x[0]['n'])
    from kimodo.sanitize import sanitize_texts
    for j in J: E.setdefault(sanitize_texts([j['text']])[0], E[j['text']])
    try: import motion_correction; post = True
    except Exception as e: post = False; print('no foot cleanup:', e)
    for a in range(0, len(todo), 24):
        b = todo[a:a + 24]; torch.manual_seed(1000 + a); T = torch.tensor([float(j['Y'][0]) for j, _ in b])
        o = m([j['text'] for j, _ in b], [j['n'] for j, _ in b], constraint_lst=[[Way(j)] for j, _ in b], num_denoising_steps=int(os.environ.get('STEPS', 100)), first_heading_angle=T, return_numpy=True, post_processing=False, progress_bar=lambda x: x)
        for k, (j, s) in enumerate(b):
            n = j['n']; miss = np.linalg.norm(o['posed_joints'][k, :n, 0][:, [0, 2]] - j['P'], axis=1).mean(); np.savez_compressed(f"{out}/{j['id']}_{s}.npz", rot=o['global_rot_mats'][k, :n].astype('f2'), pos=o['posed_joints'][k, :n].astype('f4'), contact=o['foot_contacts'][k, :n] > .5, hit=[]); print(j['id'], s, n, round(float(miss), 2), flush=True)
def words(texts, cache):
    """What the text model makes of each sentence, layer by layer, kept in a file."""
    have = dict(np.load(cache)) if os.path.exists(cache) else {}; new = [t for t in dict.fromkeys(texts) if t not in have]
    if new: sys.path.insert(0, os.path.dirname(os.environ['ENC_PY'])); import enc; have.update(zip(new, enc.encode(new))); np.savez(cache, **have)
    return have
if __name__ == '__main__':
    if sys.argv[1] == 'list': [print(j['id'], j['n'], j['seeds'], j['text']) for j in jobs()]
    else: make(sys.argv[2], sys.argv[3:])
