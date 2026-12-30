import type { Game } from '../game.ts';
import type { Input } from '../sim/types.ts';
import { brief, nearestRoute, pace } from './moment.ts';

/** Development only, with ?playtest. The first minute of control and the
 * first death stay on this machine. F8 exports without opening a menu. */
export function session(game: Game) {
  const start = performance.now();
  const old = game.onIntent, event = game.hud.event.bind(game.hud);
  let first = 0, last = 0, sample = 0, death: unknown = null, previous = '';
  const trail: unknown[] = [], inputs: unknown[] = [], events: unknown[] = [];
  const frameTimes: number[] = [], menuTimes: number[] = [];
  const elapsed = () => Math.round(performance.now() - start);
  const location = () => {
    const s = game.sim, p = s.player.p;
    return { ms: elapsed(), level: game.id, tick: s.tick, route: nearestRoute(s.level.route,p),
      p: {...p}, state: s.player.state, hp: s.player.hp, objective: s.objective };
  };
  game.onIntent = (i: Input,tick) => {
    old?.(i,tick);
    if (!first) first = performance.now();
    if (performance.now()-first > 60000) return;
    if (performance.now() >= sample) { trail.push(location()); sample = performance.now()+250; }
    const { mx,mz,look,...buttons } = i;
    const held = Object.entries(buttons).filter(([,v])=>v).map(([k,v])=>v===true?k:k+' '+v).join(' ');
    if (held !== previous) {
      inputs.push({ms:elapsed(),tick,device:game.ctl.device,held,mx,mz,look});
      previous=held;
    }
  };
  game.hud.event = e => {
    if (e.t==='death' && !death) death = {...location(),cause:game.sim.cause};
    if (first && performance.now()-first<=60000 && e.t!=='step') events.push({ms:elapsed(),tick:game.sim.tick,...brief(e)});
    event(e);
  };
  const frame = (now:number) => {
    if (first && now-first>60000) return;
    if (last && !document.hidden && now>last) {
      const times=first?frameTimes:menuTimes;
      if (times.length<16000) times.push(now-last);
    }
    last=document.hidden?0:now; requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  addEventListener('keydown', e=>{
    if (e.code!=='F8' || e.repeat) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const report={build:import.meta.env.VITE_BUILD,firstInputReadyMs:first?Math.round(first-start):null,
      menu:pace(menuTimes),play:pace(frameTimes),frameTimes,trail,inputs,events,death};
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([JSON.stringify(report)],{type:'application/json'}));
    a.download='first-minute-'+Date.now()+'.json'; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  },true);
}
