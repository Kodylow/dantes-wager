import type { Scene } from './types.ts';
import { descent } from './malebolge/descent.ts';
import { voices } from './malebolge/voices.ts';
import { ditches } from './malebolge/ditches.ts';
import { moments } from './malebolge/moments.ts';
/** Malebolge, cantos 18 to 30. */
const scenes: Scene[] = [...descent, ...voices, ...ditches, ...moments];
export default scenes;
