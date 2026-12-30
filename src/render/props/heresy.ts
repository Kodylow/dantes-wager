import type { PropSet } from './types.ts';
import { city, lids, sight } from './heresy/city.ts';
import { breath, fire, portal } from './heresy/fire.ts';
import { court } from './heresy/court.ts';
import { abyss, farinata, horizon, words } from './heresy/figures.ts';
import { mourners } from './heresy/mourners.ts';
import { plain } from './heresy/plain.ts';
import { ruins } from './heresy/ruins.ts';
/** Set dressing for the sixth circle. The level places each of these once, at the origin; they read the shared plan. */
const props: PropSet = { 'heresy.city': city, 'heresy.court': court, 'heresy.lids': lids, 'heresy.sight': sight, 'heresy.portal': portal, 'heresy.field': plain, 'heresy.fire': fire, 'heresy.breath': breath, 'heresy.farinata': farinata, 'heresy.mourners': mourners, 'heresy.words': words, 'heresy.abyss': abyss, 'heresy.horizon': horizon, 'heresy.ruins': ruins };
export default props;
