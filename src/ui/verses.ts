/** A line of the poem to set at the head of each canto. Longfellow, verbatim: ui.test.ts checks every one. */
export interface Verse { text: string; ref: [number, number, number] }
export const EPIGRAPH: Record<string, Verse> = {
  wood: { text: 'Midway upon the journey of our life\nI found myself within a forest dark,', ref: [1, 1, 2] },
  gate: { text: 'All hope abandon, ye who enter in!', ref: [3, 9, 9] },
  limbo: { text: 'That without hope we live on in desire.', ref: [4, 42, 42] },
  lust: { text: 'The infernal hurricane that never rests\nHurtles the spirits onward in its rapine;', ref: [5, 31, 32] },
  gluttony: { text: 'In the third circle am I of the rain\nEternal, maledict, and cold, and heavy;', ref: [6, 7, 8] },
  avarice: { text: 'Rolling weights forward by main force of chest.', ref: [7, 27, 27] },
  styx: { text: 'Now we are sullen in this sable mire.', ref: [7, 124, 124] },
  heresy: { text: 'E’en as if Hell he had in great despite.', ref: [10, 36, 36] },
  violence: { text: 'Not foliage green, but of a dusky colour,\nNot branches smooth, but gnarled and intertangled,', ref: [13, 4, 5] },
  malebolge: { text: 'There is a place in Hell called Malebolge,\nWholly of stone and of an iron colour,', ref: [18, 1, 2] },
  cocytus: { text: 'And underfoot a lake, that from the frost\nThe semblance had of glass, and not of water.', ref: [32, 23, 24] },
  dis: { text: 'How frozen I became and powerless then,\nAsk it not, Reader, for I write it not,', ref: [34, 22, 23] },
};
/** The end of the poem, one line at a time. */
export const LAST: Verse = { text: 'The Guide and I into that hidden road\nNow entered, to return to the bright world;\nAnd without care of having any rest\nWe mounted up, he first and I the second,\nTill I beheld through a round aperture\nSome of the beauteous things that Heaven doth bear;\nThence we came forth to rebehold the stars.', ref: [34, 133, 139] };
/** "Inferno 5.142" or "Inferno 3.1–9". */
export const cite = ([c, a, b]: readonly [number, number, number]) => `Inferno ${c}.${a}${b !== a ? `–${b}` : ''}`;
