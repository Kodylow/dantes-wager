import type { PropSet } from './types.ts';
import { castle } from './limbo/stone.ts';
import { souls } from './limbo/souls.ts';
import { air, fire, meadow, sigh, stream } from './limbo/light.ts';
/** Set dressing for Limbo. Each prop is placed once, at the origin: they are laid out from the level's own plan. */
const props: PropSet = { 'limbo.castle': castle, 'limbo.souls': souls, 'limbo.fire': fire, 'limbo.meadow': meadow, 'limbo.stream': stream, 'limbo.sigh': sigh, 'limbo.air': air };
export default props;
