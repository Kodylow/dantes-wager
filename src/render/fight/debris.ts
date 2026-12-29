import type { MeshBasicNodeMaterial } from 'three/webgpu';
import { attribute, cameraPosition, exp, Fn, max, mix, normalize, positionGeometry, positionWorld, select, step, uv, varying, vec2, vec3, vec4 } from 'three/tsl';
import { camRight, camUp, Env, glaze, noise, ramp } from '../fx/env.ts';

/** What a shade is made of, once cut. A flake tumbles and glows along its torn rim until it cools; `tint` is its body and `a` its heat. A wisp is ink drawn out along its own travel. */
export const TORN = { flake: 0, wisp: 1 } as const;
/** Material for a second Particles pool: same motion data, other matter. */
export function torn(E: Env): MeshBasicNodeMaterial {
  const m = glaze(), born = attribute<'vec4'>('pBorn', 'vec4'), vel = attribute<'vec4'>('pVel', 'vec4'), form = attribute<'vec4'>('pForm', 'vec4'), tint = attribute<'vec4'>('pTint', 'vec4'), body = attribute<'vec4'>('pBody', 'vec4');
  const age = E.clock.sub(born.w), u = varying(age.div(vel.w)), kind = varying(form.z), seed = varying(form.w), col = varying(tint), floor = varying(body.x), face = varying(form.w);
  m.positionNode = Fn(() => {
    const t = max(age, 0).toVar(), damp = exp(body.z.mul(t).negate()).toVar(), s = form.w.mul(6.283).toVar(), wisp = form.z.greaterThan(0.5), pull = vec3(0, body.y, 0);
    // Once the blow is spent, the air takes a flake: it wanders.
    const stray = vec3(t.mul(3.1).add(s).sin(), t.mul(2.3).add(s.mul(2)).sin().mul(0.5), t.mul(2.7).add(s.mul(3)).cos()).mul(damp.oneMinus()).mul(select(wisp, 0.06, 0.2));
    const at = born.xyz.add(vel.xyz.mul(damp.oneMinus()).div(body.z)).add(pull.mul(t.mul(t).mul(0.5))).add(stray).toVar(), now = vel.xyz.mul(damp).add(pull.mul(t)).toVar(); at.y.assign(at.y.max(body.x.add(0.02)));
    const size = mix(form.x, form.y, exp(t.div(vel.w).mul(-3.2)).oneMinus()).toVar(), q = positionGeometry.xy, spin = t.mul(form.w.mul(9).add(4)).mul(damp.mul(0.7).add(0.3)).add(s).toVar();
    const flat = spin.mul(1.3).cos().toVar(), a = spin.mul(0.6), card = camRight().mul(q.x.mul(a.cos()).sub(q.y.mul(flat).mul(a.sin()))).add(camUp().mul(q.x.mul(a.sin()).add(q.y.mul(flat).mul(a.cos())))).mul(size); face.assign(flat.abs());
    const axis = normalize(now.add(vel.xyz.mul(0.02)).add(vec3(0, 0.0001, 0))), side = normalize(axis.cross(cameraPosition.sub(at)).add(vec3(0.0001, 0, 0))), long = size.add(now.length().mul(body.w)), ribbon = axis.mul(q.x.mul(long)).add(side.mul(q.y.mul(size)).mul(0.62));
    return at.add(select(wisp, ribbon, card).mul(step(0, age)).mul(step(age, vel.w)));
  })();
  m.colorNode = Fn(() => {
    const p = uv().sub(0.5).mul(2).toVar(), left = u.oneMinus().toVar(), clear = E.clear().toVar(), lens = ramp(0.3, 1.4, positionWorld.distance(cameraPosition)).toVar(), at = vec2(seed.mul(7.3), seed.mul(3.7));
    // A flake is eaten inwards from a ragged rim. The rim is what burns.
    const n = noise().sample(uv().mul(vec2(0.11, 0.3)).add(at)).toVar(), shard = p.x.abs().mul(0.8).add(p.y.abs().mul(seed.mul(1.2).add(1.1))), skin = shard.oneMinus().add(n.r.sub(0.45).mul(1.1)).sub(u.mul(u).mul(1.7)).toVar(), whole = ramp(0.0, 0.07, skin).toVar(), rim = ramp(0.13, 0.02, skin).mul(whole).mul(ramp(-0.5, 0.7, p.x.add(n.g.sub(0.5).mul(2)))), heat = ramp(0.6, 0, u).pow(1.5).mul(col.a);
    // Half the leaves are burnt through and pale, and the dark ones carry a cold rim, or nothing of a black body would be seen leaving a black body.
    const ashen = ramp(0.45, 0.5, seed).mul(ramp(0.1, 0.03, col.r)).toVar(), leaf = mix(col.rgb, vec3(0.3, 0.34, 0.42).mul(n.g.add(0.45)), ashen), cold = mix(vec3(0.5, 0.68, 1), col.rgb.mul(1.6), ramp(0.03, 0.1, col.r)).mul(rim).mul(ramp(1, 0.4, u)).mul(0.6);
    const flake = vec4(mix(E.fog, leaf.mul(face.mul(0.8).add(0.4)).add(cold).add(mix(E.ambient, E.key, 0.5).mul(0.035)), clear).mul(whole).add(vec3(2.6, 0.72, 0.16).mul(rim.mul(heat).mul(1.5).add(heat.mul(whole).mul(0.025))).mul(clear)), whole).mul(lens);
    // Ink: dense at the head, drawn into threads behind.
    const threads = noise().sample(vec2(uv().x.mul(0.16).add(at.x).sub(u.mul(0.1)), uv().y.mul(0.17).add(at.y))).toVar(), trunk = p.y.abs().oneMinus().sub(ramp(1, 0, uv().x).mul(0.45)).add(threads.r.sub(0.5).mul(0.95)).sub(u.mul(0.75)), ends = ramp(0, 0.55, uv().x).mul(ramp(1, 0.62, uv().x)), dens = ramp(0.06, 0.42, trunk).mul(ends).mul(ramp(1, 0.4, p.y.abs())).mul(left.mul(2).min(1)).mul(col.a).mul(lens).mul(ramp(-0.02, 0.2, positionWorld.y.sub(floor))).toVar();
    const lit = threads.g.sub(0.45).max(0).mul(0.09), brim = ramp(0.52, 0.85, threads.b.mul(0.6).add(threads.g.mul(0.5))).mul(left), wisp = vec4(mix(E.fog, col.rgb.add(vec3(0.13, 0.17, 0.24).mul(brim)).add(mix(E.ambient, E.key, 0.4).mul(lit)), clear).mul(dens), dens);
    return select(kind.lessThan(0.5), flake, wisp);
  })();
  return m;
}
