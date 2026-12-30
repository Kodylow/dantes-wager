/** What Dante wears. Data only: what he has won, and what he has on, are kept by the player's book, for ever. No set is stronger than another. Each is one body file on the same bones, by the same id. See docs/WARRIOR.md. */
export type SetId = 'hawk' | 'strider' | 'ember' | 'florentine' | 'hound' | 'messenger' | 'labyrinth' | 'weaver' | 'claws' | 'tower' | 'stars';
export interface ArmourSet { id: SetId; name: string; /** What it is. Ours. */ says: string; /** The lines it comes from. */ ref: string;
  /** Who has to be beaten for it, in words for the page; none, and it is his from the start. */ from?: string;
  /** Where that happens: the level, and any of the scenes or wins that will do. Whoever places a new guardian changes it here: `asterion.won` for the Labyrinth, and for the Tower `nimrod.won` in cocytus. Until then nobody can win the Tower. */ at?: { level: string; after: string[] } }
export const SETS: readonly ArmourSet[] = [
  { id: 'hawk', name: 'The Hawk', says: 'His own: dark steel, a red hood, and nine rings on the breast.', ref: '22.139' },
  { id: 'strider', name: 'Strider', says: 'An exile’s leather, made for walking and for walls.', ref: '1.2' },
  { id: 'ember', name: 'Ember', says: 'What was left when the fires had finished with it.', ref: '26.48' },
  { id: 'florentine', name: 'The Florentine', says: 'Black and gold, from the city that put him out.', ref: '10.92' },
  { id: 'hound', name: 'The Hound', says: 'Three gullets, and he looks out of one of them.', ref: '6.14', from: 'Cerberus', at: { level: 'gluttony', after: ['cerberus.won'] } },
  { id: 'messenger', name: 'The Messenger', says: 'Steel feathers, for one who passes over the marsh with his feet dry.', ref: '9.85', from: 'The gate of Dis', at: { level: 'styx', after: ['styx.opened'] } },
  { id: 'labyrinth', name: 'The Labyrinth', says: 'Roman bronze, nine rings of a maze, and a horn that was not given.', ref: '12.12', from: 'The Minotaur', at: { level: 'violence', after: ['minotaur.won'] } },
  { id: 'weaver', name: 'The Weaver', says: 'Knots and little shields, and under them the scales.', ref: '17.15', from: 'Geryon', at: { level: 'violence', after: ['geryon.won'] } },
  { id: 'claws', name: 'Evil Claws', says: 'A wing, pitch, and the hooks they fish with.', ref: '21.33', from: 'The Malebranche', at: { level: 'malebolge', after: ['malebranche.won'] } },
  { id: 'tower', name: 'The Tower', says: 'Bronze and brick, as high as they got.', ref: '31.77', from: 'Nimrod' },
  { id: 'stars', name: 'The Stars', says: 'What he saw when he came out.', ref: '34.139', from: 'The way out', at: { level: 'dis', after: ['dis-stars'] } },
];
/** His from the first minute. */
export const FIRST = SETS.filter(s => !s.from).map(s => s.id);
