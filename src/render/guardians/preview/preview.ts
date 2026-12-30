/** Proving-ground viewer. `?kind=cerberus` lets the bot play; `&play` hands you the controls. `&test` leaves the clock to shot.mjs. */
import { Vector3, WebGPURenderer } from 'three/webgpu';
import { ARENAS } from '../../../sim/guardians/arenas.ts';
import { GuardedSim, type GuardianKind } from '../../../sim/guardians/index.ts';
import { GuardianBot } from '../../../sim/guardians/trial.ts';
import { DT } from '../../../sim/math.ts';
import { Stage } from '../../stage.ts';
import { Rail } from '../../camera.ts';
import { Post } from '../../post.ts';
import { makePlayer } from '../../characters.ts';
import { Controls } from '../../../ui/input.ts';
import { GuardianRigs } from '../index.ts';
const q = new URLSearchParams(location.search), level = ARENAS[(q.get('kind') ?? 'cerberus') as GuardianKind], canvas = document.getElementById('view') as HTMLCanvasElement;
const r = new WebGPURenderer({ canvas, antialias: true, forceWebGL: q.has('gl') }); r.shadowMap.enabled = true; r.info.autoReset = false; await r.init();
const sim = new GuardedSim(level, +(q.get('seed') ?? 1)), stage = new Stage(level), rail = new Rail(), me = makePlayer(), rigs = new GuardianRigs(stage.scene, sim), bot = new GuardianBot(sim), ctl = new Controls(canvas), post = new Post(r, stage.scene, rail.cam);
stage.scene.add(me.root); rail.snap(sim.player.p, level.yaw); canvas.onclick = () => ctl.lock();
const size = () => { r.setSize(innerWidth, innerHeight, false); rail.cam.aspect = innerWidth / innerHeight; rail.cam.updateProjectionMatrix(); }; size(); addEventListener('resize', size);
const step = () => { if (sim.cutscene) sim.endCutscene(); if (sim.done) return; sim.step(q.has('play') ? ctl.read(rail.yaw, DT) : bot.think()); for (const e of sim.guardians.events) rigs.event(e); };
/** eye/look: a fixed camera. Without it, the game's own follow camera, plus the guardian's request. */
const draw = (dt: number, eye?: number[], look?: number[], fov = 50) => {
  const P = sim.player; r.info.reset(); me.root.position.set(P.p.x, P.p.y, P.p.z); me.root.rotation.y = P.yaw; me.player?.(P, dt); rigs.update(sim, dt);
  if (eye && look) { rail.cam.position.set(eye[0], eye[1], eye[2]); rail.cam.up.set(0, 1, 0); rail.cam.fov = fov; rail.cam.updateProjectionMatrix(); rail.cam.lookAt(look[0], look[1], look[2]); }
  else {
    if (!q.has('play')) rail.yaw = P.yaw; rail.look(ctl.lookX, ctl.lookY); ctl.lookX = ctl.lookY = 0; rail.follow(sim, new Vector3(P.p.x, P.p.y, P.p.z), dt); const c = sim.guardians.camera;
    if (c) { const at = new Vector3(P.p.x, P.p.y + 1.55, P.p.z); if (c.dist) { rail.cam.position.sub(at).setLength(c.dist).add(at); const f = sim.world.ray(at, rail.cam.position, 0.2); if (f < 1) rail.cam.position.lerpVectors(at, rail.cam.position, Math.max(0.12, f * 0.95)); } if (c.height) rail.cam.position.y += c.height; if (c.look) at.lerp(new Vector3(c.look.x, c.look.y, c.look.z), 0.5); rail.cam.lookAt(at); if (c.fov) { rail.cam.fov = c.fov; rail.cam.updateProjectionMatrix(); } if (c.roll) rail.cam.rotateZ(c.roll); }
  }
  stage.update(P.p, level, sim.time, dt, sim); stage.kindle(P.p); post.render(sim, dt); return { tick: sim.tick, time: sim.time, p: P.p, hp: P.hp, state: P.state, guardian: sim.guardians.all.map(g => `${g.state} ${g.t.toFixed(2)} won=${g.won}`), calls: r.info.render.drawCalls, tris: r.info.render.triangles };
};
/** Play unrendered until the predicate holds, or `limit` seconds. */
const until = (f: (s: GuardedSim) => boolean, limit = 400) => { while (!f(sim) && sim.time < limit && !sim.done) step(); return sim.time; };
Object.assign(window, { __p: { sim, step, draw, until, rail, stage, rigs } });
if (!q.has('test')) { let last = performance.now(), acc = 0; r.setAnimationLoop(t => { const dt = Math.min(0.1, (t - last) / 1000); last = t; acc += dt; while (acc >= DT) { acc -= DT; step(); } draw(dt); }); }
