/** Dante's own body, clips and all, played without a picture: what the game draws of him, joint by joint. For tests that hold every drawn frame to something. */
import { readFileSync } from 'node:fs';
import { Object3D, Quaternion } from 'three/webgpu';
import type { Sim } from '../src/sim/sim.ts';
import type { Pose, Quat } from '../src/render/body/man.ts';
import type { Rig } from '../src/render/characters.ts';

/** The files come off the disk, and pictures are nothing: only the bones matter here. */
function stage() {
  const G = globalThis as unknown as Record<string, unknown>, canvas = () => { const any: unknown = new Proxy(() => {}, { get: (_, k) => k === 'data' ? new Uint8ClampedArray(4) : k === Symbol.toPrimitive ? () => 0 : any, apply: () => any, set: () => true }); return { width: 1, height: 1, style: {}, getContext: () => any, removeEventListener() {}, addEventListener(what: string, f: () => void) { if (what === 'load') setTimeout(f); } }; };
  G.self ??= globalThis; G.document ??= { baseURI: 'http://stage/', createElement: canvas, createElementNS: canvas, addEventListener() {} }; G.ProgressEvent ??= class { type: string; constructor(t: string) { this.type = t; } }; G.createImageBitmap ??= async () => ({ width: 1, height: 1, close() {} });
  const net = globalThis.fetch; G.fetch = async (r: string | URL | Request, o?: RequestInit) => { const u = r instanceof Request ? r.url : String(r); return u.startsWith('http://stage/') ? new Response(new Uint8Array(readFileSync(new URL('../public/' + u.slice(13), import.meta.url)))) : net(r, o); };
}
export interface Seen { /** Each joint against the one above it, as drawn. */ pose: Pose; rig: Rig; bone(n: string): Object3D }
/** Dante, following a sim. `draw` is one picture; call it after each step. */
export async function onstage(): Promise<() => { draw(s: Sim, dt?: number): Seen }> {
  stage(); const { prepare, wear } = await import('../src/render/assets/index.ts'), { makePlayer } = await import('../src/render/characters.ts'), { HERO } = await import('../src/render/body/scene.ts'), { heroNow, NOW } = await import('../src/render/body/flow.ts'), { Worn } = await import('../src/render/assets/worn.ts'); /* His clothes follow his bones and never move one: src/render/assets/drape.test.ts holds them to their own rules. Reckoned here as well they would take seven eighths of the time. */ Worn.prototype.update = () => {}; await wear('hawk'); await prepare();
  return () => {
    const rig = makePlayer(), top = new Object3D(); top.add(rig.root); const names = new Map<string, Object3D>(); rig.root.traverse(o => { if (o.name && !names.has(o.name)) names.set(o.name, o); }); let clock = 0;
    const bone = (n: string) => names.get(n)!, pose: Pose = n => { const q: Quaternion | undefined = names.get(n)?.quaternion; return q ? q.toArray() as unknown as Quat : [0, 0, 0, 1]; };
    return { draw(s, dt = 1 / 60) { clock += 1000 / 60; const real = performance.now; performance.now = () => clock; const P = s.player; rig.root.position.set(P.p.x, P.p.y, P.p.z); rig.root.rotation.y = P.yaw; for (const e of s.enemies) { const d = Math.hypot(e.p.x - P.p.x, e.p.z - P.p.z); if (e.state !== 'idle' && e.state !== 'dormant' && e.state !== 'dead' && d < HERO.next.d) Object.assign(HERO.next, { x: e.p.x, z: e.p.z, d }); }
      const held = !s.cutscene && s.hitstop > 0; Object.assign(NOW, { tick: s.tick, on: 0, held, k: 1 }); try { rig.player!(heroNow(P), held || P.still > 0 ? 0 : dt); } finally { performance.now = real; } return { pose, rig, bone }; } };
  };
}
