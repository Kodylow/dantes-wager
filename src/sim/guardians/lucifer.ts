import type { Input } from '../types.ts';
import { Being } from './base.ts';
import type { LuciferSpec, Host } from './types.ts';
export class Lucifer extends Being<LuciferSpec> {
  tick(_h: Host, _inp: Input) {}
  reset(_h: Host) {}
}
