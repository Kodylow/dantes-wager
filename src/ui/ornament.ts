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
  D: [640, stem(0) + 'M130 0h160c226 0 350 140 350 350S516 700 290 700H130v-34h148c164 0 258-116 258-316S442 34 278 34H130z'],
  A: [640, 'M300-14h22L566 616q26 62 74 70v14H392v-14q64-4 44-58L374 470H172L124 602q-26 76 50 84v14H0v-14q58-10 88-86zM186 434h174L272 200z'],
  N: [640, 'M0 0h142L548 560V76q0-56-52-62V0h144v14q-52 6-52 62v636h-16L96 92v532q0 56 54 62v14H0v-14q56-6 56-62V52Q38 20 0 14z'],
  E: [462, stem(0) + 'M130 0h300l6 134h-14q-10-100-96-100H130zM130 326h146q58 0 64-58h14v150h-14q-6-58-64-58H130zM130 700v-34h202q100 0 122-120h14l-18 154z'],
  R: [580, stem(0) + 'M130 0h120c130 0 208 66 208 180S380 362 250 362H130v-34h108c74 0 118-54 118-148S312 34 238 34H130zM218 352h112L520 640q28 42 66 46v14H454z'],
  '’': [116, 'M22 0h94v78q0 96-88 142l-10-14q46-36 46-92H22z'],
  S: [450, 'M388-6l10 168h-14C368 74 306 24 226 24c-82 0-130 46-130 108 0 82 82 112 176 156 106 50 178 106 178 216 0 124-98 208-232 208-64 0-106-20-146-20-18 0-28 6-34 16H22L6 512h14c18 108 86 176 196 176 90 0 146-52 146-126 0-88-80-122-172-166C92 350 18 294 18 182 18 72 106-12 224-12c56 0 94 18 126 18 14 0 20-4 24-12z'],
  W: [968, 'M0 0h240v14q-66 6-48 62l146 440L446 194 408 76Q388 20 342 14V0h232v14q-64 6-46 62l146 440L812 90q22-68-44-76V0h200v14q-66 8-92 86L664 714h-18L492 300 336 714h-18L82 76Q62 20 0 14z'],
  G: [690, 'M600-8l10 184h-14C566 78 478 24 370 24 206 24 106 150 106 350s98 326 260 326c60 0 100-14 128-36V474q0-56-64-62v-14h260v14q-56 6-56 62v176c-74 44-162 62-264 62C150 712 0 562 0 350S152-12 370-12c84 0 136 24 178 24 16 0 26-6 32-20z'],
};
/** Letters set side by side, and how wide they came out. A number among them is a gap. */
function set(word: (string | number)[], y = 0, k = 1, x = 0): [string, number] { let d = ''; for (const c of word) { if (typeof c === 'number') { x += c * k; continue; } const [w, p] = CAPS[c]!; d += `<path transform="translate(${f(x)} ${y}) scale(${k})" d="${p}"/>`; x += (w + 84) * k; } return [d, x - 84 * k]; }
/** The title, engraved: lit from above, shaded by ruled lines like a copper plate. The T of his name is his sign, a cross whose lower arm is a sword, and it goes down through the wager. */
export function wordmark(): string {
  // Both words begin on one line. The blade falls between the third letter of the second word and its fourth.
  const T = 560, one = set(['D', 'A', 'N', T + 60, 'E', '’', -34, 'S']), at = (CAPS.D![0] + CAPS.A![0] + CAPS.N![0]) + 84 * 3 - 18 + T / 2, gap = 92;
  const W = one[1], k = (at - gap) / (CAPS.W![0] + CAPS.A![0] + CAPS.G![0] + 168), y2 = 850, h = 700 * k, left = set(['W', 'A', 'G'], y2, k), two = set(['E', 'R'], y2, k, at + gap), tip = y2 + h + 170, R = Math.max(W, two[1]), L = 0, v = `${L - 30} -250 ${R - L + 60} ${tip + 280}`;
  const guard = `M${at - T / 2} 0h${T}l10 146h-14q-14-104-104-106h-${T - 220}q-90 2-104 106h-14z`, grip = `M${at - 30} 6l8-128h44l8 128z`, pommel = `M${at}-226l44 50-44 58-44-58z`;
  const blade = `M${at - 46} 30h92l-10 ${tip - 210}L${at} ${tip}l-36-${tip - 180 - 60}z`, fuller = `M${at - 7} 60h14l-3 ${tip - 420}h-8z`;
  return `<svg viewBox="${v}"><defs><linearGradient id="wm" gradientUnits="userSpaceOnUse" x1="0" y1="-200" x2="0" y2="${f(y2 + h)}"><stop offset="0" stop-color="#fbf1dc"/><stop offset=".5" stop-color="#e6cfa8"/><stop offset=".78" stop-color="#d98a4c"/><stop offset="1" stop-color="#c8431f"/></linearGradient><linearGradient id="wb" x1="0" x2="1"><stop offset="0" stop-color="#fff8ea"/><stop offset=".5" stop-color="#d8c6a6"/><stop offset=".5" stop-color="#7d6a55"/><stop offset="1" stop-color="#cdb893"/></linearGradient><linearGradient id="wh" gradientUnits="userSpaceOnUse" x1="0" y1="${y2 - 200}" x2="0" y2="${f(tip)}"><stop offset="0" stop-color="#ff5a1e" stop-opacity="0"/><stop offset="1" stop-color="#ff6a24"/></linearGradient><pattern id="wl" width="40" height="15" patternUnits="userSpaceOnUse"><path d="M0 7.5H40" stroke="#1a0c08" stroke-width="4.6"/></pattern><linearGradient id="wf" x1="0" y1="0" x2="0" y2="1"><stop offset=".3" stop-color="#000"/><stop offset="1" stop-color="#ddd"/></linearGradient><mask id="wk" maskUnits="userSpaceOnUse" x="${L - 30}" y="-250" width="${f(R - L + 60)}" height="${f(tip + 300)}"><rect x="${L - 30}" y="-250" width="${f(R - L + 60)}" height="${f(tip + 300)}" fill="url(#wf)"/></mask><g id="ws">${one[0]}${left[0]}${two[0]}<path d="${guard}"/></g></defs><g class="letters"><use href="#ws" x="-9" y="10" fill="#000" opacity=".8"/><use href="#ws" x="4" y="-4" fill="#fff6e4"/><use href="#ws" fill="url(#wm)"/><use href="#ws" fill="url(#wl)" mask="url(#wk)"/></g><g class="sword"><path d="${blade}" fill="#000" opacity=".7" transform="translate(-10 8)"/><path d="${blade}" fill="url(#wb)"/><path d="${fuller}" fill="#2a1a12" opacity=".7"/><path class="heat" d="${blade}" fill="url(#wh)"/><path d="${grip}${pommel}" fill="url(#wb)"/></g></svg>`;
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

/** The snapped shaft over the Acheron. The two stars appear after a clean crossing. */
export function brokenOar(won: boolean) {
  const water = Array.from({ length: 4 }, (_, j) => {
    const points: [number, number][] = [];
    for (let x = 16 + j * 11; x <= 224 - j * 11; x++)
      points.push([x, 74 + 5 * j + 1.6 * Math.sin(x / 6 + j)]);
    return line(points);
  }).join('');
  return `<svg viewBox="0 0 240 100" fill="none" stroke="currentColor" stroke-linejoin="round">
    <path d="${water}" opacity=".6"/>
    <path stroke-width="2" d="M41 70L34 55Q46 45 73 45L109 32L102 40L115 38L76 53Q60 66 41 70Z
      M125 39L135 31L124 32L188 10Q193 11 191 16Z"/>
    <path d="M41 60L70 49L44 66M79 47L98 40M144 29L182 15M178 13L180 19M175 14L177 20"/>
    ${won ? '<path fill="currentColor" d="M86 7l2 8 7 2-7 2-2 8-2-8-7-2 7-2Z M158 41l2 8 7 2-7 2-2 8-2-8-7-2 7-2Z"/>' : ''}
  </svg>`;
}
