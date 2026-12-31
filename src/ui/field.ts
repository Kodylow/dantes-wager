import type { Sim } from '../sim/sim.ts';
import type { RouteMode, SimEvent, V3 } from '../sim/types.ts';
import { T } from '../sim/tuning.ts';
import type { Way } from '../teach/way.ts';
import type { ControlAction } from './input.ts';

const actions: Record<RouteMode, string> = {
  run: 'Path', climb: 'Climb', leap: 'Leap down', fight: 'Fight', interact: 'Interact',
  gust: 'Wind jump', ride: 'Ride', wait: 'Hold here', warm: 'Warmth', fly: 'Updraft',
};
export function range(from: V3, to: V3) {
  const rise = Math.round(to.y - from.y);
  const distance = Math.round(Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z));
  return distance + ' m' + (Math.abs(rise) >= 3 ? ' · ' + (rise > 0 ? '↑ ' : '↓ ') + Math.abs(rise) + ' m' : '');
}
export function destination(way: Way, from: V3) {
  const goal = way.star(from);
  return goal ? (goal.w.past ? 'Run past' : actions[goal.w.mode]) + ' · ' + range(from, goal.p) : '';
}

type Label = (a: ControlAction) => string;
export function airOptions(s: Sim, label: Label) {
  const p = s.player, a = p.air;
  if (p.state !== 'air' || p.t < 0.16 || p.plunge || a.swing || a.wall || a.under || a.dash || p.act || p.sky) return '';
  const jump = a.leap && s.has('leap') && p.vel.y >= -T.soar.lost && s.can('jump') && label('jump');
  const dash = a.ready && s.can('dodge') && label('dodge');
  return [jump && jump + '  Leap', dash && dash + '  Dash'].filter(Boolean).join('   ·   ');
}

export class FieldNotes {
  hits = 0;
  parries = 0;
  dodges = 0;
  spared = 0;
  streak = 0;
  attempts = 0;
  last = '';
  read(e: SimEvent, s: Sim) {
    switch (e.t) {
      case 'hurt': this.hits++; break;
      case 'parry': this.parries++; break;
      case 'evade': this.dodges++; break;
      case 'spare': this.spared++; break;
      case 'streak': this.streak = Math.max(this.streak, e.n); break;
      case 'checkpoint': this.attempts = 0; this.last = ''; break;
      case 'death': this.attempts++; this.last = s.cause; break;
    }
  }
  recovery(s: Sim, way: Way) {
    if (!this.attempts) return '';
    if (this.last === 'fall' && !s.guardians.active) return way.tip(s);
    if (this.last === 'blow' && !s.guardians.active) return s.can('parry')
      ? 'Parry the diamond with {parry}. Dodge the cross with {dodge}.'
      : 'Use {dodge} to move through the blow.';
    return '';
  }
}

export function readField(s: Sim, way: Way | null, notes: FieldNotes, label: Label, showPath: boolean) {
  const active = s.guardians.active || s.cutscene;
  const path = way && !active && showPath ? destination(way, s.player.p) : '';
  const next = active ? s.objective : s.inCombat
    ? 'Parry a diamond with {parry}. Dodge a cross with {dodge}.'
    : way && showPath ? way.tip(s) : s.objective;
  const tip = next.replace(/\{(\w+)\}/g, (_, action) => label(action) || action);
  const seconds = Math.floor(s.time);
  return {
    path, tip, checkpoint: range(s.player.p, s.checkpoint),
    elapsed: Math.floor(seconds / 60) + 'm ' + String(seconds % 60).padStart(2, '0') + 's',
    rows: [['Parries', notes.parries], ['Perfect dodges', notes.dodges], ['Wounds', notes.hits],
      ['Best streak', notes.streak], ['Spared', notes.spared], ['Deaths', s.deaths]] as const,
  };
}
