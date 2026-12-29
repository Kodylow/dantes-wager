/** Engraved ornament, drawn by rule. Every function returns an SVG string that takes its colour from `currentColor`. */
const f = (n: number) => +n.toFixed(1);
const line = (p: [number, number][]) => p.map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y)}`).join('');

/** A tendril that curls in on itself. `spin` is 1 or -1, `from` the angle where it leaves the stem. */
function curl(x: number, y: number, r: number, from: number, spin: number, turns = 1.6): string {
  const p: [number, number][] = [], cx = x - Math.cos(from) * r, cy = y - Math.sin(from) * r;
  for (let i = 0; i <= 30; i++) { const u = i / 30, a = from + spin * u * turns * 6.283, q = r * (1 - u) ** 0.85; p.push([cx + Math.cos(a) * q, cy + Math.sin(a) * q]); }
  return line(p);
}
const leaf = (x: number, y: number, a: number, l: number) => { const c = Math.cos(a), s = Math.sin(a), w = l * 0.3, at = (u: number, v: number) => `${f(x + c * u - s * v)} ${f(y + s * u + c * v)}`; return `M${at(0, 0)}Q${at(l * 0.35, w)} ${at(l, 0)}Q${at(l * 0.35, -w)} ${at(0, 0)}Z`; };

/** Vine scroll for the top-left corner of a page. Turn it for the others. */
export function corner(): string {
  let arm = '', leaves = '';
  for (const [x, r, s] of [[26, 13, 1], [54, 10, -1], [78, 7.5, 1], [97, 5, -1]] as const) { const y = 13; arm += curl(x, y + (s > 0 ? 1 : -1), r * 0.8, s > 0 ? -Math.PI / 2 : Math.PI / 2, s, 1.5); leaves += leaf(x + r * 0.9, y, s * -0.75, r * 0.95); }
  const half = `<path d="M8 13H132" stroke-width="1.1"/><path d="${arm}" stroke-width=".9"/><path d="${leaves}" fill="currentColor" stroke="none"/><path d="M4 4H150" stroke-width=".6"/>`;
  return `<svg viewBox="0 0 150 150" fill="none" stroke="currentColor" stroke-linecap="round">${half}<g transform="matrix(0 1 1 0 0 0)">${half}</g><path d="M13 7l6 6-6 6-6-6z" fill="currentColor" stroke="none"/></svg>`;
}
/** A rule with a flower at its centre. */
export function rule(): string {
  const half = `<path d="M14 12C26 12 30 4 40 4S52 12 60 12H176" stroke-width="1"/><path d="${curl(40, 5, 5.5, -Math.PI / 2, 1, 1.4)}${curl(62, 13, 3.6, Math.PI / 2, -1, 1.2)}" stroke-width=".8"/><path d="${leaf(24, 9, -0.9, 9)}${leaf(27, 12, 0.6, 9)}${leaf(70, 12, -0.45, 8)}" fill="currentColor" stroke="none"/><path d="M84 15H150" stroke-width=".5"/>`;
  return `<svg viewBox="-180 0 360 24" fill="none" stroke="currentColor" stroke-linecap="round">${half}<g transform="scale(-1 1)">${half}</g><path d="M0 3l3.4 5.6L9 12l-5.6 3.4L0 21l-3.4-5.6L-9 12l5.6-3.4z" fill="currentColor" stroke="none"/></svg>`;
}
/** The four-cornered mark used beside whatever is chosen. */
export const LOZENGE = '<svg viewBox="0 0 12 12"><path d="M6 0l2 4 4 2-4 2-2 4-2-4-4-2 4-2z" fill="currentColor"/></svg>';
/** A cut four-pointed star. */
export const starPath = (r: number) => `M0 ${-r}L${f(r * 0.16)} ${f(-r * 0.16)}L${r} 0L${f(r * 0.16)} ${f(r * 0.16)}L0 ${r}L${f(-r * 0.16)} ${f(r * 0.16)}L${-r} 0L${f(-r * 0.16)} ${f(-r * 0.16)}Z`;

/** Roman capitals, 700 units tall, cut the way an inscription is: thick and thin strokes with bracketed serifs. */
const stem = (x: number) => `M${x} 0h190v14q-50 6-50 62v548q0 56 50 62v14h-190v-14q50-6 50-62v-548q0-56-50-62z`;
const CAPS: Record<string, [number, string]> = {
  I: [190, stem(0)],
  N: [640, 'M0 0h142L548 560V76q0-56-52-62V0h144v14q-52 6-52 62v636h-16L96 92v532q0 56 54 62v14H0v-14q56-6 56-62V52Q38 20 0 14z'],
  F: [446, stem(0) + 'M130 0h290l6 138h-14q-10-104-96-104H130zM130 326h136q58 0 64-58h14v150h-14q-6-58-64-58H130z'],
  E: [462, stem(0) + 'M130 0h300l6 134h-14q-10-100-96-100H130zM130 326h146q58 0 64-58h14v150h-14q-6-58-64-58H130zM130 700v-34h202q100 0 122-120h14l-18 154z'],
  R: [580, stem(0) + 'M130 0h120c130 0 208 66 208 180S380 362 250 362H130v-34h108c74 0 118-54 118-148S312 34 238 34H130zM218 352h112L520 640q28 42 66 46v14H454z'],
  O: [700, 'M350-12C150-12 0 142 0 350s150 362 350 362 350-154 350-362S550-12 350-12zM330 24c160-14 264 146 272 312s-72 326-232 340S106 530 98 364 170 38 330 24z'],
};
/** The title, engraved: lit from the right, shaded by ruled lines like a copper plate. */
export function wordmark(): string {
  let x = 0, d = ''; for (const c of 'INFERNO') { const [w, p] = CAPS[c]; d += `<path transform="translate(${x} 0)" d="${p}"/>`; x += w + 104; } const W = x - 104;
  return `<svg viewBox="-20 -30 ${W + 40} 772" fill-rule="evenodd"><defs><linearGradient id="wm" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7ecd6"/><stop offset=".55" stop-color="#e2c9a0"/><stop offset="1" stop-color="#d9702f"/></linearGradient><pattern id="wl" width="40" height="15" patternUnits="userSpaceOnUse"><path d="M0 7.5H40" stroke="#1a0c08" stroke-width="5.2"/></pattern><linearGradient id="wf" x1="0" y1="0" x2="0" y2="1"><stop offset=".12" stop-color="#000"/><stop offset="1" stop-color="#fff"/></linearGradient><mask id="wk"><rect x="-20" y="-30" width="${W + 40}" height="772" fill="url(#wf)"/></mask><g id="ws">${d}</g></defs><use href="#ws" x="-9" y="9" fill="#000" opacity=".8"/><use href="#ws" x="4" y="-4" fill="#fff6e4"/><use href="#ws" fill="url(#wm)"/><use href="#ws" fill="url(#wl)" mask="url(#wk)"/></svg>`;
}

/** Ledges of the pit, top to bottom: height, outer edge, and the inner edge where the next wall drops. */
export const tier = (i: number) => { const at = (k: number) => 200 * (1 - k / 12.9) ** 0.86, R = at(i); return { y: 92 + i * 38.5, R, r: at(i + 1) + (R - at(i + 1)) * 0.3 }; };
const FLAT = 0.24, CX = 210;
/** Hell in section, after the manuscript maps: the pit cut in half, twelve ledges, each `<g class="tier" data-i>` so one can be lit. */
export function pit(): string {
  const on = (y: number, r: number, a: number): [number, number] => [CX + Math.cos(a) * r, y - Math.sin(a) * r * FLAT], half = (y: number, r: number) => `M${f(CX - r)} ${f(y)}A${f(r)} ${f(r * FLAT)} 0 0 1 ${f(CX + r)} ${f(y)}`, back = (y: number, r: number) => `L${f(CX + r)} ${f(y)}A${f(r)} ${f(r * FLAT)} 0 0 0 ${f(CX - r)} ${f(y)}Z`; let out = '', rock = '';
  for (let i = 0; i < 12; i++) {
    const t = tier(i), n = tier(i + 1), foot = i < 11 ? n.y : t.y + 26, base = i < 11 ? n.R : t.r * 0.86; let wall = '', cross = '', ground = '';
    // Light falls from the upper right, so the wall is cut close on the right side, which turns from it, and open on the left.
    for (let k = 0, a = 0.03; a < 3.12; k++) { const u = a / 3.142, dark = 1 - Math.min(1, u * 1.35), top = on(t.y, t.r, a), low = on(foot, base, a), l = 0.42 + 0.58 * Math.min(1, dark * 1.5 + 0.25 * Math.abs(Math.sin(k * 2.7))); wall += line([top, [top[0] + (low[0] - top[0]) * l, top[1] + (low[1] - top[1]) * l]]); if (dark > 0.35) cross += line([on(t.y + (foot - t.y) * 0.2, t.r + (base - t.r) * 0.2, a), on(t.y + (foot - t.y) * 0.9, t.r + (base - t.r) * 0.9, a + 0.09)]); a += (0.024 + 0.05 * (1 - dark)) * (i > 7 ? 1.5 : 1); }
    for (let k = 1; k < 4; k++) { const y = t.y, r = t.r + (t.R - t.r) * k / 4, a = 0.1 + k * 0.23, b = 2.2 + 0.25 * Math.sin(i * 2 + k), p: [number, number][] = []; for (let j = 0; j <= 14; j++) p.push(on(y, r, a + (b - a) * j / 14)); ground += line(p); }
    out += `<g class="tier" data-i="${i}"><path class="deep" d="${half(t.y, t.r)}${back(foot, base)}"/><path class="cut" d="${wall}" stroke-width=".55"/><path class="cut" d="${cross}" stroke-width=".35"/><path class="ledge" d="${half(t.y, t.R)}${back(t.y, t.r)}"/><path class="cut" d="${ground}" stroke-width=".4"/><path class="lip" d="${half(t.y, t.r)}" stroke-width="1"/><path class="soul" transform="translate(${CX} ${f(t.y - (t.R + t.r) / 2 * FLAT - 3)})" d="${starPath(10)}"/></g>`;
    // The rock it is cut through, ruled on the slant and fading outward.
    for (const s of [-1, 1]) { const X = (r: number) => CX + s * r; rock += `M${f(X(t.R))} ${f(t.y)}H${f(X(t.r))}L${f(X(base))} ${f(foot)}`; for (let k = 0; k < 9; k++) { const u = k / 9, y = t.y + (foot - t.y) * u, r = t.r + (base - t.r) * u, l = (15 + 9 * Math.abs(Math.sin(i * 3.1 + k * 1.9))) * (s > 0 ? 1 : 1.25); rock += `M${f(X(Math.max(r, u < 0.12 ? t.R : r) + 1))} ${f(y)}l${f(s * l)} ${f(l * 0.5)}`; } }
  }
  let trees = ''; for (let k = 0; k < 34; k++) { const a = 0.06 + k * 0.0905, t = tier(0), [x, y] = on(t.y, t.R - 5 * Math.abs(Math.sin(k * 4)), a), H = 24 + 16 * Math.abs(Math.sin(k * 5.3)); trees += `M${f(x)} ${f(y)}q${f(Math.sin(k * 3) * 3)} ${f(-H * 0.5)} ${f(Math.sin(k * 7) * 4)} ${f(-H)}M${f(x)} ${f(y - H * 0.4)}l${f(6 + Math.sin(k) * 2)} ${f(-H * 0.4)}l1-6m-1 6l5-3M${f(x)} ${f(y - H * 0.3)}l${f(-6 - Math.cos(k) * 2)} ${f(-H * 0.42)}l-4-2m4 2l0-6M${f(x + 1)} ${f(y - H * 0.62)}l4 ${f(-H * 0.32)}`; }
  const e = tier(11).y + 26;
  return `<svg viewBox="-24 24 468 640" fill="none" stroke="currentColor" stroke-linecap="round"><path class="trees" d="${trees}" stroke-width=".75"/>${out}<path class="rock" d="${rock}" stroke-width=".6"/><path class="cut" d="M${CX - 9} ${e + 4}Q${CX - 3} ${e + 40} ${CX} ${e + 74}M${CX + 9} ${e + 4}Q${CX + 3} ${e + 40} ${CX} ${e + 74}" stroke-width=".7"/><path class="exit" transform="translate(${CX} ${e + 92})" d="${starPath(14)}" fill="currentColor" stroke="none"/></svg>`;
}
