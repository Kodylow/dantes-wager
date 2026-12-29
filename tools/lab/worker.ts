import { parentPort } from 'node:worker_threads';
import { LEVELS } from '../../src/levels/index.ts';
import { observe } from './observe.ts';
import type { Kind } from './players.ts';
parentPort!.on('message', (j: { level: string; kind: Kind; seed: number; limit: number; drill?: boolean }) => parentPort!.postMessage(observe(LEVELS[j.level], j.kind, j.seed, j.limit, undefined, j.drill)));
