import { Color, Vector4 } from 'three/webgpu';
import { P, WALLS, Y, LEES } from '../../../../levels/violence/places.ts';
import { chance, ramp } from '../../../elements/gpu.ts';
import { tsl, type N } from '../../../post/nodes.ts';
import { noise } from '../scan.ts';
const { abs, exp, float, floor, fract, max, mix, select, uniform, uniformArray, vec2, vec3, normalWorld } = tsl;

/** What the shaders of the sand share. All of it is set once a frame by place.ts. */
export const U = {
  time: uniform(0), /** 0 to 1: how hard the fire is falling. */ storm: uniform(0), /** 0 to 1: the sand under the rocks takes light. */ kindle: uniform(0),
  /** Each standing wall of fire: 1 while it burns. */ wall0: uniform(1), wall1: uniform(1), /** Each sluice: 0 to 1, how much of its run is wet. */ run0: uniform(0), run1: uniform(0), flicker: uniform(1), /** How far the smoke shuts out the rest of Hell. */ shut: uniform(1),
};
/** A scene may call the fire down harder: 0 to 1. */
export const CALL = { fire: 0 };
export const WARM = new Color(1, 0.36, 0.09);
export { noise };

/** Things flakes land on before they reach the sand: x, z, half sizes; and the height of their tops. */
const ROOFS: [Vector4, number][] = [...LEES.map(([x, z, w, d]) => [new Vector4(x, z, w / 2 + 0.6, d / 2 + 1), Y.sand + 9] as [Vector4, number]), [new Vector4(13, -462, 13, 12), Y.dike], [new Vector4(P.sluiceW.x, P.sluiceW.z, 4, 3.5), Y.dike], [new Vector4(P.sluiceE.x, P.sluiceE.z, 4, 3.5), Y.dike], [new Vector4(44, -456, 6, 4.5), -29]];
const boxes = uniformArray(ROOFS.map(r => r[0]), 'vec4') as N, tops = uniformArray(ROOFS.map(r => r[1]), 'float') as N;
/** Height of whatever a flake falling at `p` meets first. Over the stream the steam puts it out well above the ground (14.90, 15.2-3). */
export const landing = (p: N): N => {
  let y: N = float(Y.sand); for (let i = 0; i < ROOFS.length; i++) { const b = boxes.element(i), d = abs(p.sub(b.xy)); y = select(d.x.lessThan(b.z).and(d.y.lessThan(b.w)), tops.element(i), y); }
  return max(y, mix(float(Y.sand), float(Y.dike + 3.5), ramp(7, 4.5, abs(p.x.sub(P.brook)))));
};

/** Side of a square of the lattice, metres; how many lattices lie over one another; metres a second; how high the fire is first seen. */
export const CELL = 4, LAYERS = 3, FALL = 1.75, HIGH = 27;
/**
 * One flake to a square, for ever: it falls, lands, burns out, and the next is already on its way. The same sum gives the flake in the air
 * and the mark it leaves, so that the sand glows exactly where, and only when, fire touches it.
 */
export const flake = (cell: N, layer: number) => {
  const r = chance(cell, layer), every = chance(cell, layer + 5).mul(7).add(17), t = U.time.div(every).add(r.mul(37)), turn = floor(t), since = fract(t).mul(every);
  const at = (n: N): N => cell.add(vec2(chance(cell.add(mod61(n)), layer + 9), chance(cell.add(mod61(n)), layer + 13)).mul(0.56).add(0.22)).mul(CELL).add(layer * CELL / LAYERS);
  return { /** Where the last one landed. */ was: at(turn), /** Seconds since. */ since, /** Where the next will. */ next: at(turn.add(1)), /** Seconds until. */ until: every.sub(since), r };
};
const mod61 = (n: N) => n.mod(61);
export const cellOf = (p: N, layer: number): N => floor(p.sub(layer * CELL / LAYERS).div(CELL));

/** Heat of the sand from what has landed on it, and the light on it from what is about to: x, y. */
export const embers = (p: N): N => {
  let hot: N = float(0), lit: N = float(0); const rag = noise(p.mul(0.9)).r.sub(0.5).mul(0.22), fine = noise(p.mul(3.7)).g;
  for (let k = 0; k < LAYERS; k++) {
    const f = flake(cellOf(p, k), k), bare = landing(f.was).lessThan(Y.sand + 0.1), d = tsl.length(p.sub(f.was)).toVar(), size = f.r.mul(0.24).add(0.2), a = f.since;
    // It splashes, spreads a hand's breadth, and dies from the rim inward.
    const core = ramp(size.mul(a.mul(3).min(1).mul(0.6).add(0.55)), 0, d.add(rag)).mul(exp(a.mul(-0.42))), wide = ramp(0.95, 0, d.add(rag.mul(0.6)));
    hot = hot.add(select(bare, core.mul(fine.mul(0.7).add(0.65)), 0)); lit = lit.add(select(bare, wide.mul(wide).mul(exp(a.mul(-0.8))).mul(0.9), 0));
    const h = f.until.mul(FALL), e = tsl.length(p.sub(f.next)), near = ramp(1.2, 0, e.add(rag.mul(0.5))); lit = lit.add(select(landing(f.next).lessThan(Y.sand + 0.1), near.mul(0.55).div(h.mul(h).mul(1.6).add(1)).mul(ramp(5, 1, h)), 0));
  }
  return vec2(hot.min(1.4), lit);
};
/** Colour and strength of hot sand: dull red, orange, straw. */
export const ember = (h: N): N => vec3(ramp(0.02, 0.6, h).pow(1.3).mul(3.4), ramp(0.12, 0.95, h).pow(1.9).mul(1.5), ramp(0.45, 1.4, h).pow(2.4).mul(0.55));

/** Light of the two standing walls of fire on a surface, before its colour. Each is a long burning bank, so its light falls off slowly. */
export const walls = (w: N, n: N = normalWorld): N => {
  const one = (z: number, on: N): N => { const d = float(z).sub(w.z), h = float(Y.sand + 2.8).sub(w.y), l = tsl.length(vec2(d, h)).max(0.8), face = n.z.mul(d).add(n.y.mul(h)).div(l); return face.mul(0.72).add(0.28).max(0).div(l.mul(0.13).add(1)).div(l.mul(0.05).add(1)).mul(on); };
  return one(WALLS[0], U.wall0).add(one(WALLS[1], U.wall1)).mul(U.flicker);
};
/** Everything Blender worked out, and what burns now, on a surface of colour `base`: `cold` rgb and `fire`, both as stored, square roots. */
export const baked = (base: N, cold: N, fire: N, w: N): N => {
  const seen = fire.mul(fire).mul(0.5), warm = vec3(WARM.r, WARM.g, WARM.b);
  return base.mul(cold.mul(cold).mul(vec3(0.72, 0.84, 1.08)).mul(0.5).add(warm.mul(seen.mul(U.storm.mul(5).add(1.5)).mul(U.flicker).add(walls(w).mul(seen.mul(3).min(1).mul(0.8).add(0.2)).mul(2.6)))));
};
