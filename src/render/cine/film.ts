import type { Cast, Line, Pose, Scene, Shot } from '../../story/types.ts';
import type { V3 } from '../../sim/types.ts';
import { angDiff, clamp, lerp } from '../../sim/math.ts';
import type { Beat } from './beats.ts';

/** What a shot may ask of the camera crew. All of it is optional: a plain shot is already lit, paced and kept out of the rock. */
export interface Film {
  /** How this shot is reached. `dip` goes through black, for a change of time or place. `cut` is a straight cut whatever the pictures are.
   *  Left out: a straight cut, unless the new picture is nearly the old one with the same people standing in the same places.
   *  That would look like a mistake, so the camera moves across and it becomes one long take. */
  cut?: 'cut' | 'dip';
  /** Hand-held sway: 0 a tripod, 1 the usual breath, 2 to 3 fear. */
  hand?: number;
  /** The picture lies over on its side, or stands on its head: radians at the start and at the end of the shot. Left level for those who asked for less motion. */
  roll?: [number, number];
  /** `line` keeps the camera on the straight line between `from` and `to`. By default a move round one subject follows an arc. */
  path?: 'arc' | 'line';
  /** Strength of the lights that touch only the figures. 1 is usual, 0 leaves them to the place. */
  key?: number; rim?: number;
  /** Which side of the picture the key comes from. By default the side the level's own light is on. */
  side?: 'left' | 'right';
  /** Who, or what point, is sharp. By default the speaker if in the picture, otherwise what the camera looks at. */
  focus?: string | V3;
  /** How soft what is not in focus gets: 1 is usual, 0 leaves everything sharp. */
  soft?: number;
  /** The picture comes up out of black between these two moments of the shot, 0 to 1. Until then there is only the sound. */
  black?: [number, number];
  /** Leave the framing exactly as written: no headroom, no stepping out of rock. */
  exact?: boolean;
  /** What strikes, breaks and burns in this shot, and when (beats.ts). */
  beats?: Beat[];
}
declare module '../../story/types.ts' { interface Shot { film?: Film } }

const len = (a: V3, b: V3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
export const mixV = (a: V3, b: V3, k: number): V3 => ({ x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), z: lerp(a.z, b.z, k) });
/** Partly linear, so a cut lands in a move already under way rather than one starting from rest. */
export const travel = (u: number) => lerp(u, u * u * u * (u * (u * 6 - 15) + 10), 0.7);

/** Words a second that can be read, or heard, without hurry, and the breath left after them. */
const PACE = { words: 2.9, breath: 0.9 };
/** A shot lasts as long as its author said, or as long as its line needs if that is longer. */
export const shotLength = (s: Shot) => s.line && !s.runs ? Math.max(s.dur, s.line.text.trim().split(/\s+/).length / PACE.words + PACE.breath) : s.dur;
export const sceneLength = (s: Scene) => s.shots.reduce((n, x) => n + shotLength(x), 0);

export interface Frame { eye: V3; look: V3 }
/** Where the camera is at `u`. A move round one subject keeps its distance on the way, as a crane does, instead of cutting the corner. */
export function frame(s: Shot, u: number): Frame {
  const e = travel(u), a = s.from, b = s.to ?? a, look = mixV(s.look, s.lookTo ?? s.look, e), eye = mixV(a, b, e);
  if (s.film?.path === 'line' || !s.to) return { eye, look };
  const c = s.look, d = s.lookTo ?? c, ra = Math.hypot(a.x - c.x, a.z - c.z), rb = Math.hypot(b.x - d.x, b.z - d.z), swing = angDiff(Math.atan2(b.x - d.x, b.z - d.z), Math.atan2(a.x - c.x, a.z - c.z));
  // Only a real orbit: one subject, seen from round about the same distance, through an angle that shows.
  if (len(c, d) > 0.35 * Math.min(ra, rb) || Math.min(ra, rb) < 0.6 || Math.abs(swing) < 0.12 || Math.abs(swing) > 2.4) return { eye, look };
  const t = Math.atan2(a.x - c.x, a.z - c.z) + swing * e, r = lerp(ra, rb, e); return { eye: { x: look.x + Math.sin(t) * r, y: eye.y, z: look.z + Math.cos(t) * r }, look };
}

/** When two shots in a row show nearly the same picture, how near: degrees round the subject and the change of size. Null when a cut between them is clean. */
export function alike(b: Shot, x: Shot): { turn: number; size: number } | null {
  const f = frame(b, 1), g = frame(x, 0), ra = len(f.eye, f.look), rb = len(g.eye, g.look), z = (s: Shot) => Math.tan((s.fov ?? 42) * Math.PI / 360);
  const turn = Math.abs(angDiff(Math.atan2(g.eye.x - g.look.x, g.eye.z - g.look.z), Math.atan2(f.eye.x - f.look.x, f.eye.z - f.look.z))) * 180 / Math.PI, size = rb * z(x) / (ra * z(b) || 1);
  return len(f.look, g.look) < 0.25 * Math.min(ra, rb) && turn < 25 && size < 1.4 && size > 1 / 1.4 ? { turn, size } : null;
}

/** True when the same people are in both shots and stand at the second's start where the first left them, so nothing gives a hidden change of time away.
 *  A shot with no cast is the props' own, and they may have changed everything at the cut. */
export function unbroken(b: Shot, x: Shot) { const n = x.cast?.length; return !!n && n === b.cast?.length && x.cast!.every(c => { const o = b.cast!.find(q => same(q.who, c.who)); return !!o && len(placeOf(o, 1), c.p) < 0.6; }); }

/** Head height of those who are not the size of a man, or whose head is no use to frame by. */
const HEAD: Record<string, number> = { minos: 4.6, charon: 2.2, plutus: 3.3, malacoda: 2.6, geryon: 0, vigna: 0, pier: 0, ulysses: 0, diomed: 0, hound: 0, antaeus: 0, lucifer: 0, satan: 0, dis: 0, bertran: 0 };
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
/** Top of the head and its middle, above the feet; null for a figure with no head to speak of. */
export function headOf(c: Cast): number | null {
  const h = HEAD[c.who.toLowerCase()] ?? 1.62; if (!h) return null;
  switch (c.pose) { case 'kneel': return h * 0.7; case 'beg': return h * 0.8; case 'crawl': return h * 0.45; case 'weep': return h * (same(c.who, 'dante') ? 0.92 : 0.62); case 'sit': return h * 0.7; case 'fallen': case 'wake': case 'frozen': return null; default: return h; }
}
/** Gets going, goes, and stops: a man does not start at full pace. */
const pace = (u: number, soft: number) => { u = clamp(u, 0, 1); const v = 1 / (1 - soft); return u < soft ? v * u * u / (2 * soft) : u > 1 - soft ? 1 - v * (1 - u) * (1 - u) / (2 * soft) : v * (u - soft / 2); };
export const placeOf = (c: Cast, u: number): V3 => { let p = c.to ? mixV(c.p, c.to, u) : c.p; for (const a of c.then ?? []) if (a.to && u > a.at) p = mixV(p, a.to, pace((u - a.at) / ((a.by ?? 1) - a.at), 0.18)); return p; };
export const walks = (c: Cast) => !!c.to || !!c.then?.some(a => a.to);
/** What he is doing at `u`. */
export function doing(c: Cast, u: number) {
  let pose: Pose = c.pose ?? 'stand', yaw = c.yaw, eyes: string | V3 | null | undefined = c.eyes, hand: V3 | null | undefined = c.hand, mood = c.mood;
  for (const a of c.then ?? []) { if (u < a.at) break; if (a.pose) pose = a.pose; if (a.eyes !== undefined) eyes = a.eyes; if (a.hand !== undefined) hand = a.hand && hand && a.by !== undefined ? mixV(hand, a.hand, pace((u - a.at) / (a.by - a.at), 0.4)) : a.hand; if (a.mood) mood = a.mood; if (a.yaw !== undefined) yaw = a.yaw; else if (a.to) { const p = placeOf(c, a.at); if (Math.hypot(a.to.x - p.x, a.to.z - p.z) > 0.3) yaw = Math.atan2(p.x - a.to.x, p.z - a.to.z); } }
  return { pose, yaw, eyes, hand, mood };
}
/** The point somebody looks at: another's eyes, or the place itself. */
export function sight(s: Shot, eyes: string | V3 | null | undefined, u: number): V3 | null { if (!eyes) return null; if (typeof eyes !== 'string') return eyes; const c = s.cast?.find(q => same(q.who, eyes)); if (!c) return null; const p = placeOf(c, u); return { x: p.x, y: p.y + (headOf({ ...c, pose: doing(c, u).pose }) ?? 0.5), z: p.z }; }
export const speaker = (s: Shot, l: Line | undefined = s.line) => l ? s.cast?.find(c => same(c.who, l.who)) : undefined;

/** Position of a point in the picture, -1 to 1 each way, and its distance ahead. */
export function project(f: Frame, fov: number, aspect: number, p: V3) {
  const n = len(f.eye, f.look) || 1, fx = (f.look.x - f.eye.x) / n, fy = (f.look.y - f.eye.y) / n, fz = (f.look.z - f.eye.z) / n, h = Math.hypot(fx, fz) || 1e-6, rx = -fz / h, rz = fx / h, ux = -rz * fy, uy = rz * fx - rx * fz, uz = rx * fy;
  const dx = p.x - f.eye.x, dy = p.y - f.eye.y, dz = p.z - f.eye.z, z = dx * fx + dy * fy + dz * fz, t = Math.tan(fov * Math.PI / 360); return { x: (dx * rx + dz * rz) / (z * t * aspect), y: (dx * ux + dy * uy + dz * uz) / (z * t), z };
}
/** The part of the picture where heads belong: under a little air, and over the words. */
export const PAGE = { top: 1 - 2 * 0.03, bottom: -1 + 2 * 0.2 };
/** Radians to tilt up (positive) so that heads which the edge would shave have air above them. A head well out of the picture was left out on purpose. */
export function headroom(s: Shot, u: number, fov: number, aspect: number) {
  const f = frame(s, u), t = Math.tan(fov * Math.PI / 360); let need = 0;
  for (const c of s.cast ?? []) {
    const h = headOf(c); if (h === null) continue; const p = placeOf(c, u), q = project(f, fov, aspect, { x: p.x, y: p.y + h + 0.16, z: p.z }); if (q.z < 1.2 || q.z > 14 || Math.abs(q.x) > 0.95) continue;
    const over = q.y - (PAGE.top - 0.05), head = 0.34 / (q.z * t); if (over > 0 && over < Math.max(head * 1.4, 0.12)) need = Math.max(need, Math.atan(over * t));
  }
  return clamp(need, 0, 0.12);
}
