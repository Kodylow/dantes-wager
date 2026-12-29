import { Group, Mesh, Vector3, type BufferGeometry, type Object3D } from 'three/webgpu';
import { BOWL } from '../../../levels/avarice/layout.ts';
import { skin } from '../../materials.ts';
import { fbm, join, noise, strip } from './geo.ts';

const D = Math.PI / 180;
/** Height profile of the bowl, centre to lip. */
const PROFILE: [number, number][] = [[30, -3], [31, BOWL.moat], [36, BOWL.moat], [44, BOWL.moat], [62, BOWL.shelf + 1], [68, BOWL.shelf + 3], [72, 4], [73.4, 22], [74.4, BOWL.terrace - 0.4], [75, BOWL.terrace], [80, BOWL.terrace], [85.4, BOWL.terrace], [86.2, 52], [87.6, 66], [88.6, 75.6], [93, 76], [100, 77], [104, 86], [112, 99]];
export function bowl(): Object3D {
  const root = new Group(), rock = skin('rock'), rows: Vector3[][] = [], fine: [number, number][] = [];
  for (let i = 0; i + 1 < PROFILE.length; i++) { const [r0, y0] = PROFILE[i], [r1, y1] = PROFILE[i + 1], n = Math.max(1, Math.round(Math.hypot(r1 - r0, y1 - y0) / 2.9)); for (let j = 0; j < n; j++) fine.push([r0 + (r1 - r0) * j / n, y0 + (y1 - y0) * j / n]); }
  fine.push(PROFILE[PROFILE.length - 1]);
  const vert = (r: number, y: number, a: number) => {
    const x = r * Math.sin(a), z = r * Math.cos(a), flat = Math.abs(y - BOWL.terrace) < 0.7 && r > 74.6 || y === BOWL.moat || r > 88 && r < 100.5;
    const k = flat ? 0 : fbm(x * 0.09, y * 0.16, z * 0.09) * 2.6 + noise(x * 0.5, y * 0.09, z * 0.5) * 0.9 + (Math.floor(y / 3.1) % 2 ? 0.35 : 0), R = Math.max(r - 1.2, r + k + 0.8);
    return new Vector3(R * Math.sin(a), y + (r > 101 ? fbm(x * 0.06, 0, z * 0.06) * 13 : 0), R * Math.cos(a));
  };
  // The south is notched for the gate, and the lip is broken in the north where the way leads out.
  const N = 168, cut = BOWL.notch * D, low = fine.filter(f => f[0] <= 66), high = fine.filter(f => f[0] >= 64);
  for (const [prof, a0, a1, n] of [[low, 0, Math.PI * 2, N], [high, cut, Math.PI * 2 - cut, N]] as const) { rows.length = 0; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; rows.push([...prof].reverse().map(([r, y]) => vert(r, r > 92 && Math.abs(a - Math.PI) < 0.2 ? Math.min(75.6, 75.6 - (r - 99) * 3) : y, a >= Math.PI * 2 - 1e-9 ? 0 : a))); } const m = new Mesh(strip(rows), rock); m.receiveShadow = true; m.castShadow = true; m.material = rock; root.add(m); }
  // Cheeks of the notch, and the cliff under the gate.
  const slabs: BufferGeometry[] = [], cliff = (x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, amp = 1.6) => {
    const L = Math.hypot(x1 - x0, z1 - z0), nu = Math.ceil(L / 2.6), nv = Math.ceil((y1 - y0) / 2.6), nx = (z1 - z0) / L, nz = -(x1 - x0) / L, g: Vector3[][] = [];
    for (let i = 0; i <= nu; i++) { const row: Vector3[] = []; for (let j = 0; j <= nv; j++) { const x = x0 + (x1 - x0) * i / nu, z = z0 + (z1 - z0) * i / nu, y = y0 + (y1 - y0) * j / nv, k = (fbm(x * 0.12, y * 0.14, z * 0.12) - 0.4) * amp * 2 + (Math.floor(y / 3.1) % 2 ? 0.3 : 0); row.push(new Vector3(x + nx * k, y + (j === nv ? noise(x * 0.2, 1, z * 0.2) * 5 : 0), z + nz * k)); } g.push(row); }
    slabs.push(strip(g));
  };
  const c = (r: number, s: number): [number, number] => [s * r * Math.sin(cut), r * Math.cos(cut)];
  for (const s of [-1, 1]) { const [x0, z0] = c(65, s), [x1, z1] = c(112, s); s < 0 ? cliff(x0, z0, x1, z1, -17, 88) : cliff(x1, z1, x0, z0, -17, 88); }
  cliff(-18.6, 124, -18.6, 82, 30, 74, 0.7); cliff(18.6, 82, 18.6, 124, 30, 74, 0.7); cliff(-7.5, 121, -26, 121, 30, 66, 0.8); cliff(26, 121, 7.5, 121, 30, 66, 0.8); cliff(-7.8, 127, -7.8, 119.8, 30, 66, 0.4); cliff(7.8, 119.8, 7.8, 127, 30, 66, 0.4);
  cliff(26, 84, -26, 84, -17, 34, 0.8);
  // Valley walls: the crag you come down, and the gully that carries the spring away.
  cliff(-24, 215, -21, 104, 10, 92, 3); cliff(21, 104, 24, 215, 10, 92, 3); cliff(-24, 214, 24, 214, 20, 100, 3); // approach
  cliff(-20, -98, -24, -236, 0, 96, 3); cliff(24, -236, 20, -98, 0, 96, 3);
  const w = new Mesh(join(slabs), rock); w.receiveShadow = w.castShadow = true; root.add(w);
  return root;
}
