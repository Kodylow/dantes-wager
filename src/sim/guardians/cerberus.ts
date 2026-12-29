import type { Input } from '../types.ts';
import { Being } from './base.ts';
import type { CerberusSpec, Host } from './types.ts';
export class Cerberus extends Being<CerberusSpec> {
  tick(_h: Host, _inp: Input) {}
  reset(_h: Host) {}
}
