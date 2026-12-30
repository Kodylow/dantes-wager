import { Group, type Object3D } from 'three/webgpu';
import type { PropSet, Tick } from '../types.ts';
import * as low from './west-low.ts';
import * as deep from './west-deep.ts';
import { madShip, whirl } from './ship.ts';
import { gaffs } from './gaffs.ts';
import { cloven, within } from './west-kit.ts';
/** The one who burns all day beside the road steps out of the picture while Vanni Fucci burns and Cacus comes (story/malebolge/ditches.ts). */
const aside = (make: (r: () => number) => Object3D) => (r: () => number): Object3D => { const g = new Group(), o = make(r); g.add(o); g.userData.tick = ((_t, _dt, _sim, on) => { o.visible = on?.id !== 'malebolge-ashes' && on?.id !== 'malebolge-fucci' && on?.id !== 'malebolge-cacus'; }) satisfies Tick; return g; };
/** Set dressing models: ditches 6-10 and the brink of the well. Each is drawn only near its own ditch. */
export const west: PropSet = {
  'malebolge:procession': within(75, low.procession, 40), 'malebolge:friar': within(50, low.friar, 30), 'malebolge:staked': within(45, low.staked, 25),
  'malebolge:serpents': within(62, low.serpents), 'malebolge:coil': within(45, low.coil, 25), 'malebolge:phoenix': aside(within(60, r => low.phoenix(r))), 'malebolge:runners': within(62, low.runners, 30), 'malebolge:darkness': within(90, low.darkness),
  'malebolge:fireflies': within(95, low.fireflies), 'malebolge:flame': within(130, low.flame), 'malebolge:lonely-flame': within(130, () => low.lonely()), 'malebolge:horned-flame': within(130, low.horned),
  'malebolge:gaffs': gaffs, 'malebolge:ship': madShip, 'malebolge:whirl': whirl,
  'malebolge:killing-floor': within(75, cloven(deep.killingFloor)), 'malebolge:falchion': within(90, cloven(deep.falchion)), 'malebolge:banner': within(75, cloven(deep.banner)), 'malebolge:divided': within(52, deep.divided), 'malebolge:cask': within(45, cloven(deep.cask)),
  'malebolge:oil': () => deep.oil(), 'malebolge:reek': () => deep.reek(), 'malebolge:beacons': () => deep.beacons(), 'malebolge:sick': within(55, deep.sick, 26), 'malebolge:adam': within(50, deep.adam, 25), 'malebolge:sinon': within(50, deep.sinon, 25), 'malebolge:coins': within(35, deep.coins), 'malebolge:false-gate': within(60, deep.gate, 30), 'malebolge:plague': within(70, deep.plague),
  'malebolge:false-well': within(80, deep.falseWell, 30), 'malebolge:true-well': within(50, deep.trueWell, 25), 'malebolge:giant': within(190, deep.giant), 'malebolge:dusk': within(170, deep.dusk),
};
