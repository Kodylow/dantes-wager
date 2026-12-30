/** What tools/places/violence_wood.py has to know about the wood: `node tools/places/trunks.ts > places.json`. */
import { HEDGES, TRUNKS, WAY, Y } from '../../src/levels/violence/places.ts';
console.log(JSON.stringify({ bank: Y.bank, trunks: TRUNKS, hedges: HEDGES, way: WAY }));
