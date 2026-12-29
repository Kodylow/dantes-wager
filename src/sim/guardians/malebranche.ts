import type { Input } from '../types.ts';
import { Being } from './base.ts';
import type { MalebrancheSpec, Host } from './types.ts';
export class Malebranche extends Being<MalebrancheSpec> {
  tick(_h: Host, _inp: Input) {}
  reset(_h: Host) {}
}
