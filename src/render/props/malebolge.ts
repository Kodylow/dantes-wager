import type { PropSet } from './types.ts';
import { east } from './malebolge/east.ts';
import { west } from './malebolge/west.ts';
import { sets } from './malebolge/sets.ts';
import { stone } from './malebolge/stone.ts';
import { ditches } from './malebolge/ditches.ts';
/** Set dressing for Malebolge. Keys are Prop.kind values, prefixed with the level id. */
const props: PropSet = { ...stone, ...east, ...west, ...sets, ...ditches };
export default props;
