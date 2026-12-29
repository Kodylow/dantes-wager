// NEEDS, for the roll-out of real assets:
//   everywhere: weathered dike masonry with parapets, broken arch bridges, natural cliff faces 20 m high, rubble; a marble "too fair" for the lies
//   1: crowd of driven figures in two lanes, a horned driver with a scourge, a stone divider with one gate   2: filth surface, latrine walls   3: round stone fonts, burning soles
//      ELEMENT, the star of this level: burning oil 24 by 25 m in the third ditch. It lies thin and moves "upon the outer surface only" (19.29), parts round the two sinking stones, laps higher as they go down, and goes out from the middle when the font is broken
//   4: figures with heads turned back, a freestanding smooth marble wall, stones that rise wet out of mist   5: boiling pitch, ship ribs, the Ten   6: gilded lead cloaks, a rock slide with round boulders (they are cubes now)   7: serpents, ash, dark columns
//   8: broken spires and towers up to 24 m, free-standing flames, a prow   9: a killing floor in two halves, a giant falchion, torn banners   10: sickbeds, false gates, coins, a grey well; the horn's blast seen coming, with dust and torn mist
import { ASHEN, at, level } from './kit.ts';
import { Build } from './malebolge/parts.ts';
import { east } from './malebolge/east.ts';
import { chase, MALEBRANCHE } from './malebolge/chase.ts';
import { west } from './malebolge/west.ts';
import { dressEast, pedestals } from './malebolge/dress-east.ts';
import { dressWest } from './malebolge/dress-west.ts';
import { dressSets } from './malebolge/dress-sets.ts';
import { dressStone } from './malebolge/dress-stone.ts';
const k = new Build();
east(k); chase(k); west(k); pedestals(k); dressStone(k); dressEast(k); dressWest(k); dressSets(k);
export default level(k, {
  id: 'malebolge', heavy: [{ c: at(22, -4, -72), h: at(30, 20, 14) }, { c: at(31, -10, -150), h: at(26, 14, 24) }, { c: at(-328, -30, -372), h: at(24, 14, 24) }, { c: at(-280, -42, -414), h: at(14, 14, 18) }, { c: at(-260, -32, -331), h: at(34, 26, 26) }], title: 'Malebolge', canto: 'Cantos XVIII–XXX', spawn: at(0, 0, 32), yaw: 0, killY: -75,
  mood: { ...ASHEN, sky: 0x101214, fog: 0x222222, fogDensity: 0.0048, key: 0xf2ebdc, keyDir: at(-0.7, 0.5, 0.5), ambient: 0x4d5b68, accent: 0x302820, sun: 5 },
  triggers: k.triggers, leaps: k.leaps, strikes: k.strikes, winds: k.winds, guardians: [MALEBRANCHE],
});
