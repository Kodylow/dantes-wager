import type { Scene } from './types.ts';
import { descent } from './malebolge/descent.ts';
import { voices } from './malebolge/voices.ts';
import { ditches } from './malebolge/ditches.ts';
/** Malebolge, cantos 18 to 30. */
const scenes: Scene[] = [...descent, ...voices, ...ditches];
export default scenes;
