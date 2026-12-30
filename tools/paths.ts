/** node tools/paths.ts: writes src/sim/combat/executions/paths.ts, where the hero really is at each moment of a long finisher, out of the recordings. Run it when a recording or its `map` has changed; tests/paths.test.ts says so. */
import { readFileSync, writeFileSync } from 'node:fs';
import { pathsOf } from './paths/read.ts';
const marks = JSON.parse(readFileSync('public/assets/anim/finish.json', 'utf8')), P = pathsOf(marks);
writeFileSync('src/sim/combat/executions/paths.ts', `/** Written by \`node tools/paths.ts\`: do not change by hand. Where the hero stands on the stage in a long finisher, every ${'`STEP`'} seconds: metres to his right, metres behind. Those without a recording are not here. */
export const STEP = 0.1;
export const PATHS: Partial<Record<string, readonly (readonly [number, number])[]>> = {
${Object.entries(P).map(([k, v]) => `  ${k}: ${JSON.stringify(v).replaceAll(',', ', ').replaceAll('], [', '], [')},`).join('\n')}
};
`);
