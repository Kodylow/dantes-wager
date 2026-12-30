/** node tools/lab/decisions.ts [seeds] [out]. Paired seeds, identical arena and AI.
 * The restricted arm of the experiment keeps locomotion and dodging. */
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { arena } from '../combat.ts';
import { Sim } from '../../src/sim/sim.ts';
import { Bot, NOVICE } from '../../src/bot/bot.ts';
import { hdist } from '../../src/sim/math.ts';
import type { Contact } from '../../src/sim/combat/fight.ts';
import type { EnemyKind } from '../../src/sim/types.ts';

const seeds = Number(process.argv[2] ?? 10), out = process.argv[3] ?? 'shots/decisions';
if (!Number.isSafeInteger(seeds) || seeds < 1) throw Error('Expected a positive seed count');
mkdirSync(out, {recursive:true});
const fights: EnemyKind[][] = [['umbra'], ['brute'], ['hound','hound']];
function play(kinds: EnemyKind[], seed: number, light: boolean) {
  const s = new Sim(arena(kinds), seed), bot = new Bot(s, NOVICE, seed);
  const contacts: Contact[] = [], choices: {tick:number;hp:number;grace:number;metres:number;next:string}[] = [];
  let blocks=0, damage=0, pending: typeof choices[number] | undefined;
  if (seed === 1) s.fight.inspect = c => contacts.push(c);
  while (!s.done && !s.deaths && s.tick < 60*60) {
    const i = bot.think();
    if (light) {
      i.attack ||= !!i.heavy; i.heavy = i.hand = i.judge = i.parry = i.interact = i.jump = false;
      i.ask = 0; i.arm = i.armBack = false;
    }
    for (const e of s.step(i)) {
      if (e.t==='hit' && e.blocked) blocks++;
      if (e.t==='hurt') damage += e.dmg ?? 0;
      if (pending && s.tick-pending.tick > 90) pending=undefined;
      if (e.t==='evade') {
        pending={tick:s.tick,hp:s.player.hp,grace:s.arsenal.grace.have,
          metres:Math.min(...s.fight.live().map(o=>hdist(o.p,s.player.p))),next:'none'};
        choices.push(pending);
      } else if (pending && ['swing','dodge','parry','jump','spare','ask','hurt'].includes(e.t)) {
        pending.next=e.t==='swing' ? e.move ?? e.t : e.t; pending=undefined;
      }
    }
  }
  return {fight:kinds.join(' + '), seed, policy:light?'light':'normal', outcome:s.done?'won':s.deaths?'died':'timeout',
    seconds:s.time, blocks, damage, hp:s.player.hp, choices, contacts};
}
const runs: ReturnType<typeof play>[]=[];
for (const enemies of fights) for(let seed=1;seed<=seeds;seed++) for(const light of [false,true]) runs.push(play(enemies,seed,light));
writeFileSync(out+'/runs.json', JSON.stringify(runs));
const template=readFileSync(new URL('./contacts.html',import.meta.url),'utf8');
writeFileSync(out+'/contacts.html', template.replace('/*ROWS*/',()=>JSON.stringify(runs.filter(r=>r.contacts.length)).replaceAll('<','\\u003c')));
for(const enemies of fights) for(const policy of ['normal','light']) {
  const group=runs.filter(r=>r.fight===enemies.join(' + ') && r.policy===policy);
  console.log(group[0].fight,policy,group.filter(r=>r.outcome==='won').length+'/'+seeds,'wins',
    group.reduce((n,r)=>n+r.blocks,0),'blocks',group.flatMap(r=>r.choices.map(c=>c.next)));
}
