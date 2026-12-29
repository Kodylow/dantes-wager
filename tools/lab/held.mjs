// node tools/lab/held.mjs [port] [seconds a press is held back]: on Lucifer, is something of Dante's always locked to what he is on?
// Every tick of every ride: his hands, his feet and the point of a sword that is in something, told in the measures of the piece of Lucifer that carries him (hand, laid hand, head).
// One that moves slower than LOCK there is a hold; so is steel that is in him and a hand that has been given a place on him. A beat that is not a leap must not go longer than LOOSE without one. Leaves with 1 if any does.
import { openGame } from './page.mjs';
const LOCK = 0.9, LOOSE = 0.2, LEAPS = /mount|leave|leap|close|wing$|snap|claw|crest|seize|legs/;
const [port = '5449', delay = '0.4'] = process.argv.slice(2), { page, load, close, errors } = await openGame({ port: +port, width: 320 }); let bad = 0;
if (await load('arena-emperor')) {
  const rows = await page.evaluate(async ([delay, LOCK]) => {
    const G = window.__g, s = G.sim, g = s.guardians.all[0], { Bot, EXPERT } = await import('/src/bot/bot.ts'), { SADDLE: S } = await import('/src/render/body/ridecuts.ts'); G.paused = true; G.post.render = () => {};
    const bot = G.bot = new Bot(s, EXPERT, 1), think = bot.think.bind(bot); let last = -9, key = ''; bot.think = () => { const i = think(), R = g.ride; if (!R) return i; const k = R.id + R.step + R.n + R.go; if (k !== key) { key = k; last = s.time; } if (s.time - last < delay) for (const q of ['attack', 'heavy', 'interact', 'jump']) if (q in i) i[q] = false; return i; };
    let top = G.me.root; while (top.parent) top = top.parent; const part = { bone: () => top.getObjectByName('emperor-hand')?.userData.now?.[1], lift: () => top.getObjectByName('emperor-laid-hand')?.userData.now?.[1], jaws: () => { const h = top.getObjectByName('emperor-head-root'); return h && { p: h.position, q: h.quaternion }; } };
    const names = ['LeftHand', 'RightHand', 'LeftFoot', 'RightFoot'], bones = {}; G.me.root.traverse(o => { if (names.includes(o.name)) bones[o.name] ??= o; });
    const out = {}, was = {}; let beat = '';
    while (s.time < 400 && !g.won) {
      if (s.cutscene) s.endCutscene(); const R = g.ride; if (!R) { s.step(bot.think()); for (const e of s.guardians.events) G.guardians.event(e); G.guardians.update(s, 1 / 60, s.player.p); beat = ''; continue; }
      G.paused = false; G.frame(1 / 60); G.paused = true; if (!g.ride || !g.carry) continue; const id = g.carry.id, f = part[g.ride.id]?.(); G.me.root.updateWorldMatrix(true, true); if (id !== beat) { beat = id; for (const n in was) delete was[n]; }
      const o = out[id] ??= { ticks: 0, loose: 0, run: 0, longest: 0, at: 0 }; let still = false, first = true; const spots = names.map(n => { const e = bones[n].matrixWorld.elements; return [n, e[12], e[13], e[14]]; }); if (S.steel.k > 0.6 || S.grab.l > 0.6 || S.grab.r > 0.6) still = true; /* The jaw he stands on turns in the head: there his seat, that goes with it, is the measure. */ const stood = /wedge|free|tongue|snap/.test(id), w = G.me.w, seat = { x: w.x + S.aside.x * w.cos + S.aside.z * w.sin, y: w.y + (S.aside.y ?? 0), z: w.z + S.aside.z * w.cos - S.aside.x * w.sin };
      for (const [n, x, y, z] of spots) { let p = stood ? { x: x - seat.x, y: y - seat.y, z: z - seat.z } : g.mine({ x, y, z }); if (f && !stood) { const v = f.p.clone().set(p.x, p.y, p.z).sub(f.p).applyQuaternion(f.q.clone().invert()); p = { x: v.x, y: v.y, z: v.z }; } if (was[n]) { first = false; if (Math.hypot(p.x - was[n].x, p.y - was[n].y, p.z - was[n].z) * 60 < LOCK) still = true; } was[n] = p; }
      if (first) continue; o.ticks++; if (still) o.run = 0; else { o.loose++; o.run++; if (o.run > o.longest) { o.longest = o.run; o.at = g.ride.go ? g.ride.t : -g.ride.wait; } }
    } return Object.entries(out);
  }, [+delay, LOCK]);
  for (const [id, o] of rows) { const leap = LEAPS.test(id), fail = !leap && o.longest / 60 > LOOSE; if (fail) bad++; console.log(id.padEnd(24), `${(o.ticks / 60).toFixed(1)} s`, `nothing held ${(100 * o.loose / o.ticks).toFixed(0).padStart(3)}%`, `longest ${(o.longest / 60).toFixed(2)} s at ${o.at.toFixed(2)}`, leap ? '(a leap)' : fail ? 'FLOATS' : ''); }
}
await close(); if (errors.length) console.log(errors[0].slice(0, 300)); process.exit(bad ? 1 : 0);
