import type { PropSet } from './types.ts';
import { city, field, lids, sight } from './heresy/city.ts';
import { breath, fire, portal } from './heresy/fire.ts';
import { abyss, farinata, horizon, mourners, words } from './heresy/figures.ts';
/** Set dressing for the sixth circle. The level places each of these once, at the origin; they read the shared plan. */
const props: PropSet = { 'heresy.city': city, 'heresy.lids': lids, 'heresy.sight': sight, 'heresy.portal': portal, 'heresy.field': field, 'heresy.fire': fire, 'heresy.breath': breath, 'heresy.farinata': farinata, 'heresy.mourners': mourners, 'heresy.words': words, 'heresy.abyss': abyss, 'heresy.horizon': horizon };
export default props;
