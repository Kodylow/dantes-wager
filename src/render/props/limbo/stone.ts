/** The castle itself, drawn from the same blocks the player stands on. */
import { overlay } from '../../skins/scans.ts';
import { Group, Matrix4, Mesh, MeshStandardNodeMaterial } from 'three/webgpu';
import { float, length, mix, normalView, output, positionLocal, positionViewDirection, positionWorld, smoothstep, time, uniform, vertexColor, vec3, vec4 } from 'three/tsl';
import { tsl } from '../../post/nodes.ts';
import { H, THICK, looks, ORBIT, inMeadow, ORGAN, stands, pol, PORTALS, BEADS, R, RAYS, ROSTRA, STAIR, STAR, SUN, wallTop, type Look } from '../../../levels/limbo/castle.ts';
import { Mass, sectors, wander, rgb, shade, type Rand, type RGB } from './mass.ts';
import { open } from './view.ts';
import { movable, pair, summit } from './place.ts';
import { lamplight } from './gates.ts';
import { walls } from './walls.ts';
import { ruins } from './ruins.ts';
import { verge } from './verge.ts';
import type { Tick } from '../types.ts';
import { mx_noise_float } from '../../noise.ts';

const { dot, normalMap, normalWorldGeometry, sqrt, texture, uv } = tsl;
const GOLD = rgb(0xb98a3c), STONE = rgb(0x8f8474), PALE = rgb(0xb0a48e), DARK = rgb(0x4b4a50), MORTAR = rgb(0x24242a), BRONZE = rgb(0x7d5c34), BARK = rgb(0x5d5048), ASH = rgb(0x3b3a3e), ROCK = rgb(0x54525a), GROUND = rgb(0x47433d), LAMP: RGB = [1, 0.62, 0.26];
const rad = (d: number) => d * Math.PI / 180;

/** What little comes from every side in the open, so that a face in shadow is dark stone and not a hole. */
const fill = (m: MeshStandardNodeMaterial) => { m.emissiveNode = vertexColor().rgb.mul(vec3(0.03, 0.043, 0.072).add(lamplight(positionWorld, normalWorldGeometry).fall)); };

/** One material for all dry stone: vertex colour broken up by soot and weather. */
export const stoneMat = (at: typeof positionWorld = positionWorld) => {
  const m = new MeshStandardNodeMaterial({ roughness: 0.94 }), n = mx_noise_float(at.mul(0.22)).mul(0.5).add(0.5), f = mx_noise_float(at.mul(vec3(3.1, 1.3, 3.1))).mul(0.5).add(0.5), g = mx_noise_float(at.mul(vec3(1.1, 0.12, 1.1))).mul(0.5).add(0.5);
  // The plain gives out: past the reach of the light there is no ground to see.
  const far = float(1).sub(smoothstep(mix(float(205), float(162), open), mix(float(330), float(226), open), length(positionWorld.xz)));
  m.colorNode = vertexColor().rgb.mul(far).mul(mix(float(0.55), float(1.15), n)).mul(mix(float(0.78), float(1.12), f)).mul(mix(float(0.7), float(1.05), smoothstep(0.25, 0.6, g)));
  m.outputNode = vec4(output.rgb.mul(mix(float(1), far, open)), output.a); fill(m); return overlay(m, 'masonry', { deep: 0.6, strong: 0.42, dirt: 0.25 });
};
export const bronzeMat = () => { const m = new MeshStandardNodeMaterial({ roughness: 0.5, metalness: 0.4 }); m.colorNode = vertexColor().rgb.mul(1.25).mul(mx_noise_float(positionWorld.mul(1.7)).mul(0.35).add(0.9)); return overlay(m, 'iron', { deep: 0.6, strong: 0.7 }); };
/** Bark whose grain runs with the limb, pale with lichen where the light comes down on it. Its scan is the one every level has. */
export const barkMat = async () => {
  const [c, n] = await pair('assets/skins/', 'bark'), m = new MeshStandardNodeMaterial(), p = uv().div(1.5), up = normalWorldGeometry.y, slow = mx_noise_float(positionWorld.mul(0.55)), scan = dot(texture(c, p).rgb, vec3(0.3, 0.59, 0.11)).mul(4), t = texture(n, p), s = t.xy.mul(2).sub(1).mul(1.7);
  const grown = smoothstep(0.15, 0.75, up.mul(0.7).add(slow.mul(0.55)).add(scan.sub(1).mul(0.25))), base = mix(vertexColor().rgb.mul(scan.mul(0.8).add(0.2)), vec3(0.15, 0.155, 0.12).mul(scan.mul(0.5).add(0.5)).mul(vertexColor().g.mul(4).clamp(0.4, 1.2)), grown.mul(0.7)).mul(slow.mul(0.4).add(1.05));
  m.name = 'limbo:bark'; m.colorNode = base; m.normalNode = normalMap(vec3(s, sqrt(float(1).sub(dot(s, s).min(0.92)))).normalize().mul(0.5).add(0.5)); m.roughnessNode = t.z.mul(0.3).add(0.7); m.emissiveNode = base.mul(vec3(0.045, 0.06, 0.095).add(lamplight(positionWorld, normalWorldGeometry).fall)); return m;
};
const lampMat = () => { const m = new MeshStandardNodeMaterial({ color: 0, roughness: 1 }); m.emissiveNode = vertexColor().rgb.mul(3.2); return m; };

/** The Sun: dull at the limb and mottled, a lamp that is only a lamp. */
const sunMat = () => { const m = new MeshStandardNodeMaterial({ color: 0, roughness: 1 }), n = mx_noise_float(positionLocal.mul(1.3).add(vec3(0, time.mul(0.12), 0))).mul(0.5).add(0.5), f = normalView.dot(positionViewDirection).clamp(0, 1); m.emissiveNode = mix(vec3(0.42, 0.09, 0.015), vec3(1.7, 0.85, 0.24), f.mul(f).mul(mix(float(0.45), float(1.1), n))); return m; };

/** Those of the summit's stones that move, or come and go. */
const MOVES = ['raised', 'heaven', 'pan', 'false', 'ray'];

export function castle(rand: Rand) {
  let back = new Mass(), face = new Mass(), bronze = new Mass(), lamp = new Mass(), round = new Mass(), wood = new Mass(true); const turning: { id: string; x: number; y: number; z: number; flat: Mass; lamp: Mass; round: Mass }[] = [];
  const G = PORTALS.filter(p => p[0] !== 3);
  const GATES: number[] = [0, 0, 0, 135, 0, 0, 0, 0]; for (const [n, a, r, t] of G) GATES[n] = a + Math.atan2(t, r) * 180 / Math.PI;
  // What is far below the summit is kept apart, so that it need not be drawn for someone standing in the meadow.
  const rings = new Mass(); let upper = { back: new Mass(), face: new Mass(), round: new Mass() }; const scanned = new Map<string, Look>(); let outside = false;
  for (const l of looks) {
    if (inMeadow(l) && l.style !== 'wall') { if (l.s.id && MOVES.includes(l.style)) { scanned.set(l.s.id, l); turning.push({ id: l.s.id, ...l.s.c, flat: new Mass(), lamp: new Mass(), round: new Mass() }); } continue; }
    if (l.ring === 7 && l.style === 'terrace') continue; const up = l.ring >= 6 && l.style !== 'terrace' || l.ring === 7; if (up !== outside) { const q = { back, face, round }; ({ back, face, round } = upper); upper = q; outside = up; }
    if (l.style !== 'bead' && l.style !== 'false' && !['ray', 'heaven', 'pan', 'raised', 'dark', 'bench', 'voice', 'lid', 'last', 'cap'].includes(l.style) && (l.style !== 'planet' || l.s.id === 'planet0')) { draw(l); continue; }
    // What moves, falls or appears: each is a small mesh of its own.
    const kept = [back, face, bronze, lamp, round] as const, flat = new Mass(); back = face = bronze = flat; lamp = new Mass(); round = new Mass(); draw(l); turning.push({ id: l.s.id, ...l.s.c, flat, lamp, round }); [back, face, bronze, lamp, round] = kept;
  }

  if (outside) { const q = { back, face, round }; ({ back, face, round } = upper); upper = q; }

  function draw({ s, style, ring }: Look) {
    const { x: hx, y: hy, z: hz } = s.h, top = hy, W = hx * 2, D = hz * 2;
    const core = (c: RGB = MORTAR, k = 0.02) => { back.at(s.c.x, s.c.y, s.c.z, s.yaw); back.box(0, -k / 2, 0, hx - k, hy - k / 2, hz - k, c, 'y'); };
    /** Runs `f` once per side with a local frame whose +z looks out of that side. `w` is the width of that side. */
    const sides = (f: (w: number, i: number) => void, which = [0, 1, 2, 3]) => { for (const i of which) { const q = i * Math.PI / 2, d = i % 2 ? hx : hz, a = s.yaw + q; face.at(s.c.x + Math.sin(a) * d, s.c.y, s.c.z + Math.cos(a) * d, a); f(i % 2 ? D : W, i); } };
    const paving = (c: RGB, w = 1.5) => { face.at(s.c.x, s.c.y + top, s.c.z, s.yaw); const nx = Math.max(1, Math.round(W / w)), nz = Math.max(1, Math.round(D / w)); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = -hx + (i + 0.5) * W / nx, z = -hz + (j + 0.5) * D / nz; face.box(x, 0.005, z, W / nx / 2 - 0.02, 0.02, D / nz / 2 - 0.02, shade(c, 0.56 + rand() * 0.16), 'y'); } };
    /** Stones left standing out, one course in every 0.62 m, to climb by. The prints of hands that sign every climb (docs/WAY.md) do the telling. */
    const holds = (c: RGB) => sides(w => { for (let y = -hy + 0.5; y < top - 0.4; y += 0.62) { const n = Math.max(1, Math.round(w / 1.3)); for (let i = 0; i < n; i++) if (rand() < 0.8) { const x = -w / 2 + (i + 0.5) * w / n + (rand() - 0.5) * 0.3; face.box(x, y, 0.08, 0.2 + rand() * 0.2, 0.06 + rand() * 0.04, 0.09, shade(c, 0.62 + rand() * 0.25), 'z'); } } });
    const lip = (c: RGB, out = 0.14, h = 0.16) => { face.at(s.c.x, s.c.y, s.c.z, s.yaw); face.box(0, top - h, 0, hx + out, h, hz + out, c, 'Y'); };
    switch (style) {
      case 'wall': case 'terrace': return; // walls.ts
      case 'ground': { // drawn well past where it can be walked, so its edge is never seen against the sky
        const out = (v: number) => Math.abs(v) >= 229 ? Math.sign(v) * 760 : v, x0 = out(s.c.x - hx), x1 = out(s.c.x + hx), z0 = out(s.c.z - hz), z1 = out(s.c.z + hz); back.at(0, s.c.y, 0); back.box((x0 + x1) / 2, 0, (z0 + z1) / 2, (x1 - x0) / 2, hy, (z1 - z0) / 2, GROUND, 'y'); break;
      }
      case 'stair': core(ASH); paving(shade(DARK, 0.8), 1.4); break;
      case 'verge': case 'apart': core(shade(ROCK, 0.2), 1.1); if (hx < 5) { face.at(s.c.x, s.c.y, s.c.z, s.yaw); face.box(0, top - 0.25, 0, hx - 0.3, 0.23, hz - 0.3, shade(ROCK, 0.45), 'y'); } return; // verge.ts lays scanned rock over them
      case 'letter': { // a stroke cut from a few great stones of marble, with what is left of the gold let into it
        const tall = hy > hx, n = Math.max(1, Math.round((tall ? 2 * hy : W) / 2.3)); face.at(s.c.x, s.c.y, s.c.z, s.yaw);
        const cuts = Array.from({ length: n + 1 }, (_, i) => i && i < n ? (i / n + (rand() - 0.5) * 0.3 / n) * 2 - 1 : i ? 1 : -1);
        for (let i = 0; i < n; i++) { const u = (cuts[i] + cuts[i + 1]) / 2, l = (cuts[i + 1] - cuts[i]) / 2, k = shade(PALE, 0.8 + rand() * 0.1), j = 0.003, out = (rand() - 0.5) * 0.03; if (tall) face.box((rand() - 0.5) * 0.04, u * hy, 0, hx, hy * l - j, hz + out, k, '', 0.08); else face.box(u * hx, 0, 0, hx * l - j, hy, hz + out, k, '', 0.08); }
        // A thread of gold ran down the middle of the stroke. Most of it has gone.
        const G = bronze.at(s.c.x, s.c.y, s.c.z, s.yaw), long = tall ? hy : hx, m = Math.round(long * 2 / 0.32); for (let i = 0; i < m; i++) { const u = (i + 0.5) / m * 2 - 1; if (Math.abs(u) * long > long - 0.3 || wander(u * long * 0.9, s.c.x, s.c.y) < -0.45) continue; const l = long / m, w = 0.075 + rand() * 0.02, k = shade(GOLD, 0.35 + rand() * 0.4); if (tall) G.box((rand() - 0.5) * 0.02, u * long, hz + 0.035, w, l, 0.022, k); else G.box(u * long, (rand() - 0.5) * 0.02, hz + 0.035, l, w, 0.022, k); }
        break;
      }
      case 'panel': { const c = shade(STONE, 0.24); core(shade(c, 0.5)); sides(w => face.ashlar(-w / 2, w / 2, -hy, top - 0.1, 0, 2.4, 1.3, rand, c), [0]); paving(shade(c, 1.4), 1.6); break; }
      case 'plinth': core(); sides(w => face.ashlar(-w / 2, w / 2, -hy, top - 0.3, 0, 1.5, 0.8, rand, shade(STONE, 0.95))); if (s.climb) holds(PALE); lip(shade(PALE, 0.8)); paving(shade(STONE, 1.05)); break;
      case 'unseen': break;
      case 'spur': {
        const tower = hz < 3; core(); sides(w => { face.ashlar(-w / 2, w / 2, -hy, top - 0.5, 0, 2.2, 1.1, rand, shade(STONE, tower ? 0.95 : 0.8)); for (let x = -w / 2 + 0.4; x < w / 2; x += 1.1) face.box(x, top - 0.75, 0.12, 0.18, 0.2, 0.16, shade(STONE, 0.7), 'z'); });
        lip(shade(PALE, 0.7), 0.24, 0.2); paving(shade(STONE, 0.95), 1.6); if (tower) for (const x of [-1, 1]) for (const z of [-1, 1]) { face.at(s.c.x, s.c.y, s.c.z, s.yaw); face.box(x * (hx - 0.35), top + 0.4, z * (hz - 0.4), 0.35, 0.4, 0.4, shade(STONE, 0.9), 'y'); } break;
      }
      case 'line': { // a line of writing cut in both sides, the words too worn to read
        core(shade(PALE, 0.3)); sides((w, i) => { face.box(0, -0.06, 0, w / 2 - 0.02, hy - 0.08, 0.04, shade(PALE, 0.72), 'z'); if (i % 2) return; for (let y = top - 0.55; y > -hy + 0.3; y -= 0.5) { let x = -w / 2 + 0.3; while (x < w / 2 - 0.5) { const l = 0.14 + rand() * 0.42; if (rand() < 0.88) { face.box(x + l / 2, y, 0.05, l / 2, 0.05, 0.015, shade(DARK, 0.25)); if (rand() < 0.7) face.box(x + rand() * l, y + 0.09, 0.05, 0.03, 0.15, 0.015, shade(DARK, 0.25)); } x += l + 0.12; } } });
        lip(shade(PALE, 0.9), 0.1, 0.09); paving(PALE, 1.8); break;
      }
      case 'true': case 'false': case 'stump': {
        const c = shade(PALE, 0.85), q = hx * (style === 'stump' ? 1.02 : 0.82), low = style === 'stump' ? top - 0.35 : top - 0.5, foot = style === 'false' ? -hy + 0.1 : -hy; round.at(s.c.x, s.c.y, s.c.z, s.yaw); face.at(s.c.x, s.c.y, s.c.z, s.yaw);
        const P: [number, number][] = [[q * 1.12, foot], [q * 1.12, foot + (style === 'false' ? 0 : 0.3)], [q, foot + (style === 'false' ? 0.05 : 0.36)]]; for (let y = foot + 1.4; y < low - 0.3; y += 1.1) P.push([q, y - 0.03], [q * 0.985, y], [q, y + 0.03]); P.push([q, low]); round.lathe(0, 0, P, 18, i => shade(c, i % 3 ? 0.9 : 0.72));
        if (style !== 'true') { const y = style === 'false' ? foot : low, up = style === 'false' ? -1 : 1; for (let i = 0; i < 26; i++) { const a = rand() * 6.283, d = Math.sqrt(rand()) * q * 0.85; face.at(s.c.x, s.c.y + y, s.c.z, a); face.box(d, up * 0.1, 0, 0.2 + rand() * 0.2, 0.1 + rand() * 0.24, 0.2 + rand() * 0.2, shade(ASH, 0.8 + rand() * 0.6)); } }
        if (style !== 'stump') { face.at(s.c.x, s.c.y, s.c.z, s.yaw); face.box(0, top - 0.25, 0, hx, 0.24, hz, shade(c, 0.9)); paving(PALE, 1.6); } break;
      }
      case 'bead': { round.at(s.c.x, s.c.y, s.c.z, s.yaw); round.lathe(0, 0, [[0, -hy - 1.5], [hx * 0.3, -hy - 1.42], [hx * 0.55, -hy - 1.2], [hx * 0.77, -hy - 0.86], [hx * 0.94, -hy - 0.3], [hx * 1.06, top - 0.55], [hx * 0.98, top - 0.12], [hx * 0.7, top - 0.02]], 48, i => shade(rgb(0x6d2f22), 0.8 + (i % 2) * 0.25)); face.at(s.c.x, s.c.y, s.c.z, s.yaw); face.box(0, top - 0.09, 0, hx, 0.09, hz, BRONZE); paving(shade(PALE, 0.9), 1.5); break; }
      case 'solid': { core(shade(PALE, 0.3)); sides(w => { face.box(0, 0, 0, w / 2 - 0.02, hy - 0.02, 0.05, shade(PALE, 0.8), 'z'); if (hy > 0.4) face.box(0, top - 0.5, 0.06, w / 2 - 0.12, 0.03, 0.012, shade(BRONZE, 1.2)); }); lip(shade(PALE, 1), 0.07, 0.06); paving(PALE, 1.7); break; }
      case 'cap': { // a stone laid over the mouth of a pipe
        const tall = hy > 0.5; if (tall) { core(shade(BRONZE, 0.3)); sides(w => { for (let x = -w / 2 + 0.22; x < w / 2; x += 0.44) face.box(x, 0, 0.03, 0.17, hy - 0.2, 0.05, shade(BRONZE, 0.8 + rand() * 0.3), 'zx'); }); holds(PALE); }
        face.at(s.c.x, s.c.y, s.c.z, s.yaw); face.box(0, top - 0.2, 0, hx + 0.03, 0.2, hz + 0.03, shade(PALE, 0.75)); paving(shade(PALE, 0.95), 1.4); break;
      }
      case 'under': core(); sides(w => face.ashlar(-w / 2, w / 2, -hy, top - 0.3, 0, 1.7, 0.9, rand, shade(STONE, 0.8))); holds(PALE); lip(shade(PALE, 0.7)); paving(shade(STONE, 0.9)); break;
      case 'lid': { const c = shade(PALE, 0.95); core(shade(c, 0.3)); sides(w => face.box(0, 0, 0, w / 2 - 0.02, hy - 0.02, 0.05, c, 'z')); paving(c, 1.3); for (let i = 0; i < 9; i++) { const q = rand() * 6.28, d = rand() * hx * 0.7; face.at(s.c.x, s.c.y - hy, s.c.z, q); face.box(d, -0.15, 0, 0.3, 0.2 + rand() * 0.3, 0.3, shade(ASH, 0.9)); } break; }
      case 'bench': { const c = shade(STONE, 1.1); core(shade(c, 0.4)); sides(w => { face.ashlar(-w / 2, w / 2, -hy, top - 0.3, 0, 1.5, 0.7, rand, c); }); lip(shade(PALE, 0.9), 0.12, 0.13); paving(shade(PALE, 0.9), 1.5); break; }
      case 'voice': { core(shade(BRONZE, 0.3)); sides(w => { for (let x = -w / 2 + 0.3; x < w / 2; x += 0.6) face.box(x, 0, 0.04, 0.24, hy - 0.08, 0.06, shade(BRONZE, 0.85 + rand() * 0.35), 'z'); }); lip(BRONZE, 0.08, 0.1); paving(shade(PALE, 0.95), 1.6); break; }
      case 'dais': {
        core(); sides(w => { face.ashlar(-w / 2, w / 2, -hy, top - 0.7, 0, 1.7, 0.85, rand, shade(PALE, 0.8)); for (let x = -w / 2 + 0.35; x < w / 2; x += 0.7) face.box(x, top - 0.95, 0.08, 0.16, 0.18, 0.1, shade(PALE, 0.7), 'z'); });
        lip(shade(PALE, 1.05), 0.22, 0.22); lip(shade(PALE, 0.8), 0.1, 0.5); paving(PALE, 1.25); break;
      }
      case 'raised': { // new-cut and clean, where all the rest is worn
        core(shade(PALE, 0.4)); sides(w => { face.box(0, 0, 0, w / 2 - 0.03, hy - 0.03, 0.05, shade(PALE, 1.1), 'z'); for (let y = top - 0.6; y > -hy + 0.4; y -= 2.4) face.box(0, y, 0.06, w / 2 - 0.3, 0.04, 0.02, BRONZE); }); lip(BRONZE, 0.06, 0.09); paving(shade(PALE, 1.1), 1.5); break;
      }
      case 'heaven': case 'dark': { // the lower half of a little sphere, floored across. The ones that sink have gone out, but for a thread of light round the rim
        const out = style === 'dark'; if (out) { lamp.at(s.c.x, s.c.y, s.c.z, s.yaw); for (const z of [-1, 1]) { lamp.box(0, top - 0.08, z * (hz + 0.02), hx, 0.03, 0.03, [0.3, 0.17, 0.07]); lamp.box(z * (hx + 0.02), top - 0.08, 0, 0.03, 0.03, hz, [0.3, 0.17, 0.07]); } }
        const B = bronze.at(s.c.x, s.c.y, s.c.z, s.yaw), q = hx * 1.12, P: [number, number][] = []; for (let j = 0; j <= 8; j++) { const a = -Math.PI / 2 + j / 8 * Math.PI / 2; P.push([Math.cos(a) * q, top - 0.06 + Math.sin(a) * q * 0.95]); } round.at(s.c.x, s.c.y, s.c.z, s.yaw); round.lathe(0, 0, P, 24, i => shade(rgb(out ? 0x2a2a30 : 0x3b4c78), 0.7 + (i % 2) * 0.35));
        for (const e of [0, 1]) { const pts: number[][] = []; for (let j = 0; j <= 24; j++) { const a = j / 24 * Math.PI, x = Math.cos(a) * q * 1.03, y = top - Math.sin(a) * q; pts.push(e ? [x, y, 0] : [0, y, x]); } B.tube(pts, 0.07, 0.07, 5, BRONZE); } face.at(s.c.x, s.c.y, s.c.z, s.yaw); face.box(0, top - 0.1, 0, hx, 0.1, hz, BRONZE); paving(shade(PALE, out ? 0.7 : 1), 1.2); break;
      }
      case 'pan': { const B = bronze.at(s.c.x, s.c.y, s.c.z, s.yaw); B.lathe(0, 0, [[hx * 0.9, -hy], [hx * 0.9, top - 0.75], [hx * 1.25, top - 0.15], [hx * 1.25, top]], 22, shade(BRONZE, 0.9)); for (const x of [-1, 1]) for (const z of [-1, 1]) B.tube([[x * hx * 0.95, top, z * hz * 0.95], [x * hx * 0.5, top + 3, z * hz * 0.5], [0, top + 5, 0], [0, top + 11, 0]], 0.035, 0.035, 4, BRONZE); face.at(s.c.x, s.c.y, s.c.z, s.yaw); face.box(0, top - 0.06, 0, hx, 0.06, hz, shade(BRONZE, 0.8)); paving(shade(PALE, 0.75), 1.4); break; }
      case 'step': { const c = ring === 7 ? shade(PALE, 0.95) : shade(STONE, 1.05); core(shade(c, 0.4)); sides(w => face.ashlar(-w / 2, w / 2, -hy, top - 0.1, 0, 1.6, 0.7, rand, c)); lip(shade(PALE, 0.8), 0.07, 0.07); paving(c, 1.6); break; }
      case 'low': {
        // A fallen column drum, lying where it rolled.
        const L = Math.max(hx, hz), along = hz > hx, r = hy + 0.02, N = 14; face.at(s.c.x, s.c.y, s.c.z, s.yaw + (along ? 0 : Math.PI / 2));
        for (let k = 0; k < Math.round(L * 2 / 2.2); k++) { const n = Math.round(L * 2 / 2.2), z0 = -L + k * 2 * L / n + 0.03, z1 = -L + (k + 1) * 2 * L / n - 0.03, t = shade(PALE, 0.5 + rand() * 0.3), dy = (rand() - 0.5) * 0.06; for (let j = 0; j < N; j++) { const p = (q: number, z: number, e = 1) => { const u = q / N * Math.PI * 2; return [Math.cos(u) * r * e, Math.sin(u) * r * e + dy, z]; }; for (const [a, b, e, g] of [[j, j + 0.5, 1, 0.93], [j + 0.5, j + 1, 0.93, 1]]) { face.quad(p(a, z0, e), p(b, z0, g), p(b, z1, g), p(a, z1, e), t); face.tri([0, dy, z1], p(a, z1, e), p(b, z1, g), t); face.tri([0, dy, z0], p(b, z0, g), p(a, z0, e), t); } } }
        break;
      }
      case 'tree': case 'dead': {
        const c = style === 'tree' ? BARK : ASH, seed = s.c.x * 0.7 + s.c.z, foot = Math.abs(s.c.y - hy - H[1]) < 0.2; wood.at(s.c.x, s.c.y, s.c.z, s.yaw).trunk(-hy, top - 0.06, hx, hz, foot ? 0.9 : 0, c, seed, foot ? 0 : 0.5); if (!foot) for (let i = 0; i < 13; i++) { // torn off, not turned on a lathe: long splinters where it broke, and roots that never came down
          const q = i * 2.4 + seed, e = 0.12 + 0.36 * ((i * 0.618) % 1), L = 0.35 + 0.75 * ((i * 0.377) % 1), x = Math.cos(q) * hx * e, z = Math.sin(q) * hz * e, o = 1.15 + ((i * 0.21) % 0.5); wood.limb([[x, -hy + 0.75, z], [x * o, -hy + 0.1, z * o], [x * o * 1.1 + 0.05, -hy - L, z * o * 1.12]], i % 3 ? 0.2 : 0.3, 0.015, shade(c, i % 3 ? 0.95 : 1.5), seed + i * 3.3); }
        if (!foot) wood.lathe(0, 0, [[0.02, -hy - 0.62], [hx * 0.24, -hy - 0.52], [hx * 0.44, -hy - 0.26], [hx * 0.56, -hy + 0.06]], 30, shade(c, 0.6));
        // Sawn across: rings of the years, and the heart of it gone soft.
        if (style === 'tree') { const N = 40, K = 7; const at = (j: number, k: number) => { const q = j / N * 6.2832, r = k / K / (Math.abs(Math.cos(q)) ** 5 + Math.abs(Math.sin(q)) ** 5) ** 0.2; return [Math.cos(q) * r * hx, top - 0.005 - 0.05 * Math.max(0, wander(k * 1.7, Math.cos(q) * 2, Math.sin(q) * 2)) - (k === K ? 0.05 : 0), Math.sin(q) * r * hz]; }; for (let j = 0; j < N; j++) for (let k = 0; k < K; k++) wood.quad(at(j, k), at(j + 1, k), at(j + 1, k + 1), at(j, k + 1), shade(c, k === K - 1 ? 0.6 : 1.5 + (k % 2) * 0.35));
          for (let y = -hy + 0.7; y < top - 0.5; y += 0.62) for (let i = 0; i < 4; i++) if (rand() < 0.75) { const q = i * Math.PI / 2, t = (rand() - 0.5) * (hx * 1.3), d = [Math.sin(q), Math.cos(q)], e = [d[1], -d[0]], P = (o: number, up: number) => [d[0] * (hx + o) + e[0] * t, y + up, d[1] * (hz + o) + e[1] * t]; wood.tube([P(-0.12, -0.05), P(0.05, 0), P(0.17, 0.05)], 0.15, 0.07 + rand() * 0.05, 9, shade(c, 0.9), 0.5); } // stubs of twigs, to climb by
          const L = lamp.at(s.c.x, s.c.y + top, s.c.z, s.yaw); L.lathe(hx - 0.45, hz - 0.45, [[0, 0.1], [0.1, 0.2], [0.1, 0.42], [0, 0.55]], 6, LAMP); }
        else { face.at(s.c.x, s.c.y + top, s.c.z, s.yaw); for (let i = 0; i < 16; i++) { const x = (rand() - 0.5) * (W - 0.5), z = (rand() - 0.5) * (D - 0.5), h = 0.15 + rand() * 0.25; face.lathe(x, z, [[0.26, -0.1], [0.14, h * 0.6], [0, h]], 5, shade(ASH, 0.8 + rand() * 0.8)); } }
        break;
      }
      case 'prow': {
        // A ship's beak: the rostra the orators spoke from were hung with these.
        paving(shade(BARK, 1.6), 0.8); const m = bronze.at(s.c.x, s.c.y, s.c.z, s.yaw); face.at(s.c.x, s.c.y, s.c.z, s.yaw); const N = 9, ring2 = (i: number) => { const u = i / N, z = -hz - 1.2 + u * (D + 1.2), w = hx * (u > 0.7 ? 1 - (u - 0.7) * 0.5 : 1), k = hy * 2 + 1.5 - u * 1.6; return [[-w, top, z], [-w * 0.86, top - k * 0.45, z], [0, top - k, z], [w * 0.86, top - k * 0.45, z], [w, top, z]]; };
        for (let i = 0; i < N; i++) { const a = ring2(i), b = ring2(i + 1); for (let j = 0; j < 4; j++) face.quad(a[j], a[j + 1], b[j + 1], b[j], shade(BARK, 0.7 + (j % 3) * 0.12 + rand() * 0.2)); }
        const e = ring2(N); for (let j = 0; j < 3; j++) face.tri(e[0], e[j + 1], e[j + 2], shade(BARK, 0.8));
        m.tube([[0, top - 1.5, hz - 0.3], [0, top - 1.35, hz + 0.7], [0, top - 1.1, hz + 1.5]], 0.42, 0.12, 6, BRONZE); m.box(0, top - 0.14, 0, hx + 0.07, 0.09, hz + 0.05, BRONZE, 'Y'); for (const q of [-1, 1]) m.tube([[q * (hx + 0.02), top - 0.7, hz - 0.8], [q * (hx + 0.02), top - 0.7, hz - 0.72]], 0.26, 0.26, 10, PALE);
        break;
      }
      case 'rostral': {
        core(); sides(w => face.ashlar(-w / 2, w / 2, -hy, top - 0.6, 0, 1.5, 0.95, rand, shade(STONE, 1.1))); holds(PALE); lip(PALE, 0.3, 0.2); paving(PALE);
        const B = bronze.at(s.c.x, s.c.y, s.c.z, s.yaw); for (const y of [2, 8, 14, 19]) for (const q of [-1, 1]) B.tube([[q * 0.9, y - hy, hz], [q * 1, y - hy + 0.2, hz + 1.1], [q * 1, y - hy + 0.9, hz + 1.9]], 0.34, 0.06, 6, BRONZE); break;
      }
      case 'number': {
        // Fluted drums stacked under a square abacus.
        const r = hx * 0.93, prof: [number, number][] = []; let y = -hy; while (y < top - 0.9) { const h = Math.min(2.1, top - 0.9 - y); prof.push([r * 0.985, y], [r, y + 0.03], [r, y + h - 0.03], [r * 0.985, y + h]); y += h; } prof.push([r * 1.06, top - 0.5]);
        if (s.climb) { core(); sides(w => face.ashlar(-w / 2, w / 2, -hy, top - 0.4, 0, 1.2, 0.8, rand, PALE)); holds(PALE); }
        else { for (let j = 0; j < 14; j++) face.at(s.c.x, s.c.y, s.c.z, s.yaw).lathe(0, 0, prof, 1, shade(PALE, 0.66 + rand() * 0.2), j / 14 * Math.PI * 2, Math.PI * 2 / 14 * 0.94); }
        face.at(s.c.x, s.c.y, s.c.z, s.yaw); face.box(0, top - 0.24, 0, hx, 0.24, hz, shade(PALE, 0.95)); paving(PALE, 1.2); break;
      }
      case 'prism': {
        core(shade(PALE, 0.3)); sides(w => { face.ashlar(-w / 2, w / 2, -hy, top - 0.3, 0, w, 1.5, rand, shade(PALE, 0.85)); }); if (hy > 0) holds(shade(PALE, 1.1)); lip(BRONZE, 0.08, 0.1); paving(PALE, 1.3); break;
      }
      case 'ray': case 'last': { // a line, as near to having no breadth as stone can be, with a bright edge down each side
        face.at(s.c.x, s.c.y, s.c.z, s.yaw); face.box(0, 0, 0, hx - 0.09, hy, hz, shade(PALE, 0.95)); lamp.at(s.c.x, s.c.y, s.c.z, s.yaw); for (const q of [-1, 1]) lamp.box(q * (hx - 0.045), 0.01, 0, 0.045, hy + 0.01, hz, [0.34, 0.24, 0.12]); break;
      }
      case 'pipe': {
        // Four bound pipes under one square cap. The dark mouths are where the sighs come out.
        const B = bronze.at(s.c.x, s.c.y, s.c.z, s.yaw), r = hx * 0.48; for (const a of [-1, 1]) for (const b of [-1, 1]) { B.lathe(a * (hx - r), b * (hz - r), [[r * 0.8, -hy], [r, -hy + 1.6], [r, top - 0.4]], 14, i => shade(BRONZE, i ? 1.1 : 0.7)); const m = s.climb ? 1.2 : Math.max(1.2, 2 * hy - 5); back.at(s.c.x, s.c.y, s.c.z, s.yaw); back.box(a * (hx - r), -hy + m, b * (hz - 0.06), r * 0.4, 0.42, 0.07, [0.004, 0.004, 0.006]); }
        for (let y = -hy + 3; y < top - 1; y += 3) B.box(0, y, 0, hx + 0.05, 0.1, hz + 0.05, shade(BRONZE, 0.75)); if (s.climb) { core(shade(BRONZE, 0.25), 0.7); holds(PALE); }
        face.at(s.c.x, s.c.y, s.c.z, s.yaw); face.box(0, top - 0.2, 0, hx, 0.2, hz, shade(STONE, 1.1)); paving(shade(PALE, 0.8), 1); break;
      }
      case 'planet': {
        const i = +s.id.slice(6), o = ORBIT[i], c = rgb([0xa9a7a2, 0x9a8f86, 0xe0cfa8, 0xffb347, 0xa8472c, 0xc9a27a, 0xb9a67c][i]), tall = hy > 1.5, r = o.size * (tall ? 0.66 : 0.74), cy = tall ? -hy - (i ? r * 0.35 : 0) : top - 0.2 - Math.sqrt(r * r - (o.size * 0.5) ** 2), M = i === 3 ? lamp : round, P: [number, number][] = [];
        for (let j = 0; j <= 16; j++) { const q = -Math.PI / 2 + j / 16 * Math.PI * (tall ? 1 : 0.5 + Math.asin((top - 0.2 - cy) / r) / Math.PI); P.push([Math.cos(q) * r, cy + Math.sin(q) * r]); }
        const band = Array.from({ length: 16 }, () => 0.5 + rand() * 0.55); M.at(s.c.x, s.c.y, s.c.z, s.yaw).lathe(0, 0, P, 28, q => i === 3 ? [0.55, 0.28, 0.06] : shade(c, band[q]));
        bronze.at(s.c.x, s.c.y, s.c.z, s.yaw).box(0, top - 0.11, 0, hx, 0.11, hz, BRONZE); if (tall) { core(shade(c, 0.25)); sides(w => face.ashlar(-w / 2, w / 2, -hy, top - 0.25, 0, 4, 1.1, rand, shade(c, 0.8))); holds(PALE); }
        paving(shade(PALE, 0.9), 1.1); if (i === 6) for (const q of [1.5, 1.85]) { const pts: number[][] = []; for (let j = 0; j <= 64; j++) { const u = j / 64 * Math.PI * 2; pts.push([Math.cos(u) * r * q, cy + Math.sin(u) * 0.7, Math.sin(u) * r * q]); } bronze.at(s.c.x, s.c.y, s.c.z, s.yaw).tube(pts, 0.09, 0.09, 5, PALE); } break;
      }
      case 'relic': {
        const F = face.at(s.c.x, s.c.y, s.c.z, s.yaw), n = +s.id.split('-')[1], c = shade(STONE, 0.95);
        if (ring === 1) { // a page of stone, its writing worn down to lines
          core(shade(c, 0.5)); F.box(0, 0, 0, hx - 0.02, hy, hz - 0.08, c, 'y'); F.box(0, -hy + 0.18, 0, hx + 0.14, 0.18, hz + 0.1, shade(c, 0.8), 'y');
          for (let y = -hy + 0.7; y < hy - 0.25; y += 0.24) { let x = -hx + 0.2; while (x < hx - 0.3) { const w = 0.1 + rand() * 0.32; if (rand() < 0.86) F.box(x + w / 2, y, -hz + 0.075, w / 2, 0.035, 0.012, shade(c, 0.3)); x += w + 0.09; } }
        } else if (ring === 2) { // a sapling that has already divided
          const grow = (p: number[], q: number, up: number, len: number, r: number, d: number) => { const e = [p[0] + Math.sin(q) * len * (1 - up), p[1] + len * up, p[2] + Math.cos(q) * len * (1 - up)]; wood.at(s.c.x, s.c.y - hy, s.c.z, s.yaw); wood.tube([p, [(p[0] + e[0]) / 2, (p[1] + e[1]) / 2 + len * 0.05, (p[2] + e[2]) / 2], e], r, r * 0.66, d > 2 ? 5 : 9, shade(BARK, 0.85 + d * 0.08), 0.5); if (d < 4) for (const k of [-1, 1]) grow(e, q + k * (0.7 + rand() * 0.7) + (d ? 0 : 1.5), 0.45 + rand() * 0.3, len * (0.62 + rand() * 0.14), r * 0.64, d + 1); };
          grow([0, -0.1, 0], n, 0.96, 2.3, 0.26, 0);
        } else if (ring === 3) { core(); for (let i = 0; i < 2; i++) F.box(0, -hy + (hy * (i + 1)) / 2, (i ? 0.42 : 0), hx, hy * (i + 1) / 2, i ? hz - 0.42 : hz, shade(PALE, 0.55 + i * 0.12 + rand() * 0.1), 'y'); }
        else if (ring === 4) { round.at(s.c.x, s.c.y, s.c.z, s.yaw); const P: [number, number][] = [[0.75, -hy], [0.75, -hy + 0.2]]; for (let y = -hy + 0.2; y < hy - 0.1; y += 0.9) P.push([0.62, y + 0.04], [0.62, Math.min(hy, y + 0.86)], [0.57, Math.min(hy, y + 0.9)]); P.push([0, hy]); round.lathe(0, 0, P, 14, i => shade(PALE, 0.6 + (i % 3) * 0.1)); }
        else { // the solids, each on its block
          core(shade(PALE, 0.3)); F.box(0, 0, 0, hx - 0.03, hy, hz - 0.03, shade(PALE, 0.7), 'y'); round.at(s.c.x, s.c.y + hy, s.c.z, s.yaw + 0.5); const k = shade(PALE, 0.95), T = n % 4;
          if (T === 0) round.lathe(0, 0, Array.from({ length: 13 }, (_, j) => { const q = -Math.PI / 2 + j / 12 * Math.PI; return [Math.cos(q) * 0.8, 0.8 + Math.sin(q) * 0.8] as [number, number]; }), 22, k); else if (T === 1) round.lathe(0, 0, [[0.8, 0], [0, 1.9]], 24, k); else if (T === 2) round.lathe(0, 0, [[0, 0], [0.95, 0.95], [0, 1.9]], 4, k); else round.box(0, 0.65, 0, 0.65, 0.65, 0.65, k, 'y');
        }
        break;
      }
      case 'stone': { const B = bronze.at(s.c.x, s.c.y, s.c.z, s.yaw); B.lathe(0, 0, [[0.05, -hy - 0.7], [0.5, -hy], [hx * 1.02, top - 0.3], [hx * 1.02, top - 0.05]], 12, BRONZE); face.at(s.c.x, s.c.y, s.c.z, s.yaw); face.box(0, top - 0.12, 0, hx, 0.12, hz, shade(PALE, 0.8)); paving(PALE, 1.2); break; }
      case 'balcony': { core(); sides(w => face.ashlar(-w / 2, w / 2, -hy, top - 0.35, 0, 1.5, 0.9, rand, STONE)); lip(PALE, 0.2, 0.18); paving(PALE, 1.25); face.at(s.c.x, s.c.y, s.c.z, s.yaw); for (const q of [-1, 1]) face.box(q * 1.6, -hy - 1.6, -1.6, 0.4, 1.7, 1.6, shade(STONE, 0.8)); break; }
    }
  }

  // ---------------------------------------------------------------- limbs of the tree
  {
    const T = looks.filter(l => l.style === 'tree' || l.style === 'dead').map(l => l.s), from = [-1, 0, 0, 1, 1, 3, 3]; face.at(0, 0, 0);
    // Each limb leaves its trunk sideways, arches, and turns up into the next: high enough to walk under, and well below every leap.
    T.forEach((s, i) => {
      const p = T[from[i]]; if (!p) return; const y0 = p.c.y + p.h.y - 2.4, y1 = s.c.y - s.h.y + 1.1, bow = Math.max(0.7, H[1] + 3.5 - (y0 + y1) / 2 < 2.2 ? H[1] + 3.5 - (y0 + y1) / 2 : 0.7), pts = [0, 0.14, 0.34, 0.55, 0.76, 0.92, 1].map((u, j) => { const q = u * u * (3 - 2 * u) * 0.35 + u * 0.65, side = wander(i * 4.1, j * 0.9, 2) * 0.35 * Math.sin(u * Math.PI); return [p.c.x + (s.c.x - p.c.x) * u + side, y0 + (y1 - y0) * q + Math.sin(u * Math.PI) * bow, p.c.z + (s.c.z - p.c.z) * u + side]; });
      wood.at(0, 0, 0).limb(pts, 0.92, 0.72, shade(looks.find(l => l.s === s)!.style === 'dead' ? ASH : BARK, 1), i * 11.3, 3);
    });
    // Bare crown and spreading roots: scale without collision, kept clear of the way.
    const t0 = T[0].c; for (let i = 0; i < 9; i++) { const q = i / 9 * Math.PI * 2, L = 3 + rand() * 3; wood.at(t0.x, H[1], t0.z); wood.limb([[Math.sin(q) * 1.1, 1.9, Math.cos(q) * 1.1], [Math.sin(q + 0.05) * 1.9, 0.7, Math.cos(q + 0.05) * 1.9], [Math.sin(q + 0.3 * (rand() - 0.2)) * (1.9 + L * 0.35), 0.16, Math.cos(q + 0.2) * (1.9 + L * 0.35)], [Math.sin(q + 0.45 * rand()) * (1.2 + L), -0.22, Math.cos(q + 0.3) * (1.2 + L)]], 0.62, 0.09, shade(BARK, 0.9), i * 5.3); }
    for (const s of T.slice(3)) for (let i = 0; i < 5; i++) { const q = rand() * 6.28, up = 3 + rand() * 4, o = 1.5 + rand() * 2.5; wood.at(s.c.x, s.c.y + s.h.y, s.c.z); const e = s.h.x - 0.1; wood.limb([[Math.sin(q) * e, -1.2, Math.cos(q) * e], [Math.sin(q) * (e + o * 0.5), up * 0.4, Math.cos(q) * (e + o * 0.5)], [Math.sin(q + 0.4) * (e + o), up, Math.cos(q + 0.4) * (e + o)]], 0.27, 0.03, shade(BARK, 0.9), q * 9, 3); }
  }
  // ---------------------------------------------------------------- the seven gates: an arch over each crossing, with as many lamps as walls passed
  const portal = (n: number, p: { x: number; y: number; z: number }, yaw: number, w = 3.1) => {
    face.at(p.x, p.y, p.z, yaw); const h = 4.4, N = 11; for (const q of [-1, 1]) { face.box(q * w, h / 2, 0, 0.5, h / 2, 0.8, shade(PALE, 0.85), 'y'); face.box(q * w, h, 0, 0.72, 0.2, 1, PALE); face.box(q * w, 0.25, 0, 0.7, 0.25, 1, shade(PALE, 0.8), 'y'); }
    for (let j = 0; j < N; j++) { const v = (q: number, r: number, z: number) => [Math.cos(q) * r, h + 0.2 + Math.sin(q) * r, z], a = Math.PI * (j + 0.03) / N, b = Math.PI * (j + 0.97) / N, r0 = w - 0.45, r1 = w + (j === 5 ? 1.1 : 0.7), k = shade(PALE, 0.8 + rand() * 0.25); for (const z of [0.7, -0.7]) { const f = [v(b, r0, z), v(a, r0, z), v(a, r1, z), v(b, r1, z)]; if (z > 0) face.quad(f[0], f[1], f[2], f[3], k); else face.quad(f[3], f[2], f[1], f[0], k); } face.quad(v(a, r1, -0.7), v(b, r1, -0.7), v(b, r1, 0.7), v(a, r1, 0.7), k); face.quad(v(b, r0, -0.7), v(a, r0, -0.7), v(a, r0, 0.7), v(b, r0, 0.7), shade(k, 0.7)); }
    lamp.at(p.x, p.y, p.z, yaw); for (let i = 0; i < n; i++) { const q = Math.PI * (n === 1 ? 0.5 : 0.16 + 0.68 * i / (n - 1)), r = w + 1.35; for (const z of [0]) lamp.lathe(-Math.cos(q) * r, z, [[0, h + Math.sin(q) * r - 0.05], [0.15, h + Math.sin(q) * r + 0.15], [0.12, h + Math.sin(q) * r + 0.4], [0, h + Math.sin(q) * r + 0.75]], 7, LAMP); }
  };
  for (const [n, a, r, t] of G) if (n !== 7) portal(n, pol(a, r, t, wallTop(n)), rad(a));
  portal(3, pol(ROSTRA.a, R[3] - 1.6, ROSTRA.t - 1.8, wallTop(3)), rad(ROSTRA.a), 5); // the third gate is one you dive through

  // ---------------------------------------------------------------- crown: the spheres, and one ring that was made for stars and has none
  {
    const pts: number[][] = []; const a0 = ORBIT[0].a, a1 = ORBIT[6].a, y0 = ORBIT[0].y, y1 = ORBIT[6].y; for (let j = 0; j <= 140; j++) { const u = j / 140, p = pol(a0 + (a1 + 5 - a0) * u, 41.2, 0, y0 + (y1 - y0) * u - 2.6); pts.push([p.x, p.y, p.z]); }
    // The Sun's own track, under it: you can see where it will take you before you step on.
    const sun: number[][] = []; for (let j = 0; j <= 40; j++) { const u = j / 40, p = pol(ORBIT[3].a + SUN.arc * u, ORBIT[3].r, 0, ORBIT[3].y - 4.6 + SUN.rise * u); sun.push([p.x, p.y, p.z]); } bronze.at(0, 0, 0).tube(sun, 0.16, 0.16, 6, shade(BRONZE, 1.3)); bronze.at(0, 0, 0).tube(pts, 0.28, 0.28, 7, shade(BRONZE, 0.9)); { const e = pts.at(-1)!, w = pol(a1 + 5, R[7] - 0.5, 0, e[1] - 1.5); bronze.tube([e, [w.x, w.y, w.z]], 0.3, 0.42, 7, shade(BRONZE, 0.9)); }
    for (const [tilt, turn, r, w] of [[1.22, 0.4, 47, 0.42], [0.72, 2.1, 49.5, 0.42], [1.5, 1.2, 52, 0.62]]) { const q: number[][] = []; for (let j = 0; j <= 128; j++) { const u = j / 128 * Math.PI * 2, x = Math.cos(u) * r, y = Math.sin(u) * r * Math.sin(tilt), z = Math.sin(u) * r * Math.cos(tilt); q.push([x * Math.cos(turn) - z * Math.sin(turn), H[7] + 6 + y, x * Math.sin(turn) + z * Math.cos(turn)]); } rings.at(0, 0, 0).tube(q, w, w, 14, BRONZE); if (w > 0.5) for (let j = 0; j < 128; j += 4) { const p = q[j]; rings.at(p[0], p[1], p[2], turn); rings.lathe(0, 0, [[0.05, -0.95], [0.95, 0], [0.05, 0.95]], 6, shade(BRONZE, 0.55)); } }
  }
  // The rods of the abacus, from wall to wall.
  for (const b of BEADS) for (const t of [-1.1, 1.1]) { const p = (q: number) => { const e = pol(b.a, q, t, b.y - 0.9); return [e.x, e.y, e.z]; }; bronze.at(0, 0, 0).tube([p(R[5] - 0.3), p(76), p(R[4] - THICK + 0.3)], 0.13, 0.13, 7, shade(BRONZE, 1.1)); }
  // Two bare posts by the black stair, the one thing on the plain that carries no lamp.
  for (const q of [-1, 1]) { const x = STAIR.x + q * (STAIR.w / 2 + 1.2); face.at(x, 0, STAIR.z0 - 0.4); face.ashlar(-0.7, 0.7, 0, 6.4, 0.7, 1.4, 1.07, rand, shade(PALE, 0.9)); face.box(0, 3.2, 0, 0.7, 3.2, 0.7, shade(PALE, 0.8), 'y'); face.box(0, 6.55, 0, 0.95, 0.16, 0.95, PALE); }
  // Great pipes behind the ones you cross: the length of each is a note.
  for (let i = 0; i < 26; i++) { const u = i / 25, p = pol(ORGAN.a - 24 + u * 50, 61.2, 0, H[5]), h = stands(i), B = bronze.at(p.x, p.y, p.z, rad(ORGAN.a - 24 + u * 50)); B.lathe(0, 0, [[0.35, 0], [0.8, 1.8], [0.8, h], [0.68, h], [0.68, h - 0.6]], 12, q => shade(BRONZE, q === 0 ? 0.6 : q > 2 ? 0.1 : 0.85 + (i % 3) * 0.12)); back.at(p.x, p.y, p.z, rad(ORGAN.a - 24 + u * 50)); back.box(0, 2.6, -0.72, 0.26, 0.4, 0.09, [0.004, 0.004, 0.006]); }
  // The star drawn on the floor of the fifth court, which the pillars stand on.
  { const c = pol(STAR.a, STAR.r, 0, H[4]); bronze.at(c.x, c.y + 0.02, c.z, rad(STAR.a)); const v = Array.from({ length: 5 }, (_, i) => { const q = rad(54 + 72 * i); return [Math.cos(q) * STAR.rho, Math.sin(q) * STAR.rho]; }); for (let i = 0; i < 5; i++) { const a = v[i], b = v[(i + 2) % 5], N = 1; bronze.tube([[a[0], 0, a[1]], [(a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2], [b[0], 0, b[1]]].slice(0, 2 + N), 0.09, 0.09, 4, PALE); } const o: number[][] = []; for (let j = 0; j <= 60; j++) o.push([Math.cos(j / 60 * 6.2832) * STAR.rho, 0, Math.sin(j / 60 * 6.2832) * STAR.rho]); bronze.tube(o, 0.09, 0.09, 4, PALE); }
  // The black stair: a plain square mouth, no arch, no lamp.
  { const { x, z0, w } = STAIR; back.at(x, 0, z0); back.box(0, -2, 0.04, w / 2, 2, 0.05, [0, 0, 0]); face.at(x, 0, z0); for (const q of [-1, 1]) { face.box(q * (w / 2 + 0.45), 0.35, 5.8, 0.45, 0.35, 6.2, shade(DARK, 0.9), 'y'); face.box(q * (w / 2 - 0.35), -2.2, 0.3, 0.4, 1.8, 0.35, shade(DARK, 1.2)); } face.box(0, 0.35, -0.45, w / 2 + 0.9, 0.35, 0.45, shade(DARK, 0.9), 'y'); face.box(0, -0.3, 0.3, w / 2, 0.3, 0.38, shade(DARK, 1.2)); }

  const g = new Group(), stone = stoneMat(), add = (m: Mass, mat: MeshStandardNodeMaterial, cast: boolean, smooth = false) => { const o = new Mesh(m.build(smooth), mat); o.castShadow = cast; o.receiveShadow = true; o.frustumCulled = false; g.add(o); return o; };
  const below = [add(back, stone, true), add(face, stone, false), add(round, stone, true, true)]; add(upper.back, stone, true); add(upper.face, stone, false); add(upper.round, stone, true, true); add(bronze, bronzeMat(), true, true); // The wood goes round the hill in eight pieces, so that what stands behind the eye is not drawn.
  const trees = sectors(wood.build(true), 8).map(q => { const o = new Mesh(q, stone); o.castShadow = o.receiveShadow = true; g.add(o); return o; }); below.push(...trees); const bark = barkMat().then(m => { for (const t of trees) t.material = m; }); add(lamp, lampMat(), false, true);
  const own = stoneMat(positionLocal), glow = sunMat(), parts = turning.map(t => {
    const o = new Group(); for (const [m, mat, smooth] of [[t.flat, own, false], [t.round, own, true], [t.lamp, glow, true]] as const) if (m.triangles) { const q = new Mesh(m.build(smooth), mat); q.castShadow = mat === own; q.receiveShadow = true; o.add(q); }
    // A line grows from the point that draws it: stretched about that end, along its own length.
    const ray = RAYS.find(q => q.id === t.id), a = ray && Math.atan2(ray.to.x - ray.from.x, ray.to.z - ray.from.z); let into: Matrix4 | undefined, out: Matrix4 | undefined;
    if (ray) { o.matrixAutoUpdate = false; into = new Matrix4().makeRotationY(a!).setPosition(ray.from.x, ray.from.y, ray.from.z); out = into.clone().invert(); }
    g.add(o); return { ...t, o, into, out, grown: 0 };
  });
  // From below, the great rings are what tells you there is a heaven up there. Under them, by the fire, they would only be bars across the dark.
  const lit = uniform(1), ringMat = bronzeMat(); ringMat.outputNode = vec4(output.rgb.mul(lit), output.a); add(rings, ringMat, false, true);
  // The summit is scanned; its moving parts hang on the same frames as every other thing that moves.
  const top = summit(), rise = walls(), rock = verge(rand), fallen = ruins(rand); g.add(top, rise, rock, fallen); g.userData.ready = Promise.all([top.userData.ready, rise.userData.ready, rock.userData.ready, fallen.userData.ready, bark]).then(() => { for (const [id, l] of scanned) { const m = movable.get(id), p = parts.find(q => q.id === id); if (!m || !p) continue; m.position.set(l.s.c.x, l.s.c.y, l.s.c.z); p.o.add(m); } });
  // The part of a tick since the last one, recovered from the clocks, so a planet and whoever rides it move as one.
  let last = 0, part = 0; const scale = new Matrix4(), tick: Tick = (now, dt, sim, scene) => {
    (rise.userData.tick as Tick)(now, dt, sim, scene); (rock.userData.tick as Tick)(now, dt, sim, scene); (fallen.userData.tick as Tick)(now, dt, sim, scene);
    const P = sim.player.p, d = Math.hypot(P.x, P.z), here = d < 27 && P.y > H[7] - 1 && P.y < H[7] + 11 && !scene; for (const o of below) o.visible = !here; lit.value = scene ? 1 : P.y < H[7] - 1 ? 1 : Math.min(1, Math.max(0, (d - 24) / 16)); top.visible = P.y > 40 && d < 75 || !!scene;
    const gone = sim.time - last; last = sim.time; part = Math.max(0, Math.min(1, part + (dt - gone) * 60)); if (gone < 0) part = 0;
    for (const p of parts) { const m = sim.movers.find(q => q.solid === p.id); p.o.visible = !sim.hidden.has(p.id); if (p.into) { p.grown = p.o.visible ? Math.min(1, p.grown + dt * 2.6) : 0; p.o.matrix.copy(p.into).multiply(scale.makeScale(1, 1, 1 - (1 - p.grown) ** 3 || 0.001)).multiply(p.out!); p.o.matrixWorldNeedsUpdate = true; continue; } const shake = sim.crumbling.get(p.id); if (shake !== undefined) p.o.position.set(Math.sin(now * 71) * 0.05 * shake, -0.05 * shake, Math.sin(now * 61) * 0.05 * shake); else if (!m) p.o.position.set(0, 0, 0); else p.o.position.set(m.prev.x + (m.c.x - m.prev.x) * part - p.x, m.prev.y + (m.c.y - m.prev.y) * part - p.y, m.prev.z + (m.c.z - m.prev.z) * part - p.z); }
  };
  g.userData.tick = tick; return g;
}
