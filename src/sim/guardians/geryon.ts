import type { Input } from '../types.ts';
import { Being } from './base.ts';
import type { GeryonSpec, Host } from './types.ts';
export class Geryon extends Being<GeryonSpec> {
  tick(_h: Host, _inp: Input) {}
  reset(_h: Host) {}
}
