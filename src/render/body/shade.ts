import { BufferAttribute, BufferGeometry, Mesh, SkinnedMesh, type Material } from 'three/webgpu';
import { MeshoptSimplifier as S } from 'three/examples/jsm/libs/meshopt_simplifier.module.js';

/** The layer that only the sun's shadow looks at. The fires of a court look at one of their own (arena/place.ts), which whoever stands there is put on, stand-in and all. */
export const SUN = 1;
/** Bodies whose shadow another mesh throws for them. */
const STOOD = new WeakSet<Mesh>(), made = new WeakMap<BufferGeometry, Map<number, BufferGeometry>>();
/** Whether another throws this one's shadow. */
export const stood = (m: Mesh) => STOOD.has(m);

const same = (g: BufferGeometry, ix: ArrayLike<number>) => { const q = new BufferGeometry(); for (const [name, a] of Object.entries(g.attributes)) q.setAttribute(name, a); q.setIndex(new BufferAttribute(g.getAttribute('position').count > 65535 ? new Uint32Array(ix) : new Uint16Array(ix), 1)); q.boundingSphere = g.boundingSphere; return q; };
let ready = false; void S.ready.then(() => { ready = true; }); const slim = new WeakMap<BufferGeometry, BufferGeometry>();
/** The same body in a third of the triangles, for the eye: its edges, its turns and the picture on it are kept as well as they can be. */
function third(g: BufferGeometry): BufferGeometry {
  let q = slim.get(g); if (q) return q; const p = g.getAttribute('grain'), t = g.getAttribute('uv'), w = g.getAttribute('normal'), n = p?.count; if (!ready || !p || !t || !w || !g.index) return g; const at = new Float32Array(n * 3), look = new Float32Array(n * 5); for (let i = 0; i < n; i++) { at.set([p.getX(i), p.getY(i), p.getZ(i)], i * 3); look.set([w.getX(i), w.getY(i), w.getZ(i), t.getX(i), t.getY(i)], i * 5); }
  q = same(g, S.simplifyWithAttributes(Uint32Array.from(g.index.array), at, 3, look, 5, [0.4, 0.4, 0.4, 0.5, 0.5], null, Math.floor(g.index.count / 9) * 3, 0.05)[0]); slim.set(g, q); return q;
}

/** The same corners in a much shorter list of triangles: every corner within `cell` of another, at rest, goes to one of them. Nothing is copied, so it bends, bleeds and is cut just as the fine one is. */
export function plain(g: BufferGeometry, cell: number): BufferGeometry {
  let kept = made.get(g); if (!kept) made.set(g, kept = new Map()); let q = kept.get(cell); if (q) { for (const k in g.attributes) if (!q.attributes[k]) q.setAttribute(k, g.attributes[k]!); return q; } const p = g.getAttribute('grain') ?? g.getAttribute('position'), n = p.count, ix = g.index, cells = new Map<number, number>(), to = new Uint32Array(n), out: number[] = [], seen = new Set<number>(), k = cell || (g.boundingBox ?? (g.computeBoundingBox(), g.boundingBox!)).max.clone().sub(g.boundingBox!.min).toArray().reduce((a, b) => Math.max(a, b)) / 40;
  for (let i = 0; i < n; i++) { const c = ((Math.round(p.getX(i) / k) + 4096) * 8192 + Math.round(p.getY(i) / k) + 4096) * 8192 + Math.round(p.getZ(i) / k) + 4096; let r = cells.get(c); if (r === undefined) cells.set(c, r = i); to[i] = r; }
  for (let i = 0, l = ix ? ix.count : n; i < l; i += 3) { const a = to[ix ? ix.getX(i) : i]!, b = to[ix ? ix.getX(i + 1) : i + 1]!, c = to[ix ? ix.getX(i + 2) : i + 2]!; if (a === b || b === c || a === c) continue; const at = a < b && a < c ? (a * n + b) * n + c : b < a && b < c ? (b * n + c) * n + a : (c * n + a) * n + b; if (!seen.has(at)) { seen.add(at); out.push(a, b, c); } }
  q = same(g, out); kept.set(cell, q); return q;
}
/** The same thing again in a plain form. It hangs on the fine one, and shows, bends and wears whatever that does, also when a man who came back is given another skin or loses an arm. */
function double(m: Mesh, form: (g: BufferGeometry) => BufferGeometry): Mesh {
  const s = (m as SkinnedMesh).isSkinnedMesh ? new SkinnedMesh(m.geometry) : new Mesh(m.geometry);
  Object.defineProperty(s, 'geometry', { get: () => form(m.geometry), set: () => {}, configurable: true });
  Object.defineProperty(s, 'material', { get: () => Array.isArray(m.material) ? m.material[0] : m.material as Material, set: () => {}, configurable: true });
  const skinned = m as SkinnedMesh; if (skinned.isSkinnedMesh) { const b = s as SkinnedMesh; b.bind(skinned.skeleton, skinned.bindMatrix); b.boundingSphere = skinned.boundingSphere; }
  s.userData = m.userData; s.frustumCulled = true; m.add(s); return s;
}
/** A shadow is thrown by a plain form of a body or a weapon and not by all its thirty thousand triangles, once for the sun and up to five times for each fire. `cell`: how fine, in metres at rest; 0 asks for a fortieth of its length. */
export function standIn(m: Mesh, cell = 0): Mesh { const s = double(m, g => plain(g, cell)); s.name = 'stand-in'; s.layers.set(SUN); s.castShadow = true; s.receiveShadow = false; m.castShadow = false; STOOD.add(m); return s; }
/** The layer that only the film's own lamps look at (cine/lights.ts). */
export const FILM = 7;
/** The whole of a thing, every lash and leaf of it, throws a shadow for those lamps and for no other light. */
export function filmed(m: Mesh): Mesh { const s = double(m, g => g); s.name = 'filmed'; s.layers.set(FILM); s.castShadow = true; s.receiveShadow = false; return s; }
/** A body as it is drawn some way off. Says true to show that one and false for the fine one. Both are there from the start, so that nothing has to be made when he walks away. What was carved from him later is simple already. */
export function afar(m: Mesh): (on: boolean) => void { const own = m.geometry, s = double(m, g => g === own ? third(g) : g); s.name = 'from-afar'; s.castShadow = false; s.receiveShadow = m.receiveShadow; s.visible = false; return on => { if (on === s.visible) return; s.visible = on; if (on) m.layers.disable(0); else m.layers.enable(0); }; }
/** For everything in a weapon. Its size is known, so it need not be drawn for a fire that looks the other way. */
export function standIns(o: { traverse(f: (q: unknown) => void): void }) { const all: Mesh[] = []; o.traverse(q => { const m = q as Mesh; if (m.isMesh && m.castShadow && !stood(m) && m.name !== 'stand-in') all.push(m); }); for (const m of all) { m.geometry.boundingSphere ?? m.geometry.computeBoundingSphere(); m.frustumCulled = true; standIn(m); } }
