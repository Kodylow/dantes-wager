import type { Input } from '../types.ts';
import { Being } from './base.ts';
import type { MinotaurSpec, Host } from './types.ts';
export class Minotaur extends Being<MinotaurSpec> {
  tick(_h: Host, _inp: Input) {}
  reset(_h: Host) {}
}
