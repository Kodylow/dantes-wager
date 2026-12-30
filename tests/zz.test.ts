import { test } from 'vitest';
import { onstage } from './onstage.ts';
import { Hand, staged } from '../tools/duel/hand.ts';
import { LEVELS } from '../src/levels/index.ts';
import { Sim } from '../src/sim/sim.ts';
import { Drape } from '../src/render/assets/drape.ts';
test('t', async () => { const make = await onstage(); const run = () => { const s = new Sim(staged(LEVELS.wood!), 1), h = new Hand(s), d = make(); let t = 0, n = 0; for (; n < 600; n++) { s.step(h.think(s.player.yaw)); const a = performance.now(); d.draw(s); t += performance.now() - a; } return t / n; };
 run(); let c = 0; const o = Drape.prototype.update; Drape.prototype.update = function (...a) { const t = performance.now(); o.apply(this, a); c += performance.now() - t; }; const all = run(); console.log('ALL', all, 'sim', c / 600); Drape.prototype.update = () => {}; console.log('NOSIM', run()); });
