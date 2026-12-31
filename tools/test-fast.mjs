/** The quick loop: every test file except the ones tests/share.ts times at 20 s or more.
 *  `--changed` keeps only those that reach a file with uncommitted edits. `npm test` still runs everything. */

import { spawnSync } from 'node:child_process';
import { LONG } from '../tests/share.ts';

const skip = Object.keys(LONG).filter(f => LONG[f] >= 20);
const args = ['--no-install', 'vitest', 'run', '--passWithNoTests', ...skip.flatMap(f => ['--exclude', f]), ...process.argv.slice(2)];
process.exit(spawnSync('npx', args, { stdio: 'inherit' }).status ?? 1);
