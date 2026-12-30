/** How each kind of foe is met for the first time: its name, the blow it shows, and the words over it. Bosses have scenes of their own in src/story. */
export interface Meeting {
  /** The great word on the picture, and the small one under it. */
  name: string; under: string;
  /** A move of the foe's own (src/sim/combat/moves.ts, src/sim/arsenal/foes.ts), and the moment in it at which time all but stops. */
  move: string; at: number;
  who: string; text: string; ref: [number, number, number];
  /** Its voice as it comes, and the sound of its blow. */
  cry: string; blow: string;
  /** What the blow does to the ground: how hard, from nothing to a giant's. */
  force: number;
}
const m = (name: string, under: string, move: string, at: number, who: string, text: string, ref: [number, number, number], cry: string, blow: string, force: number): Meeting => ({ name, under, move, at, who, text, ref, cry, blow, force });
export const MEETINGS: Record<string, Meeting> = {
  umbra: m('Umbra', 'It was a man', 'high', 1.1, 'Virgil', 'These have no longer any hope of death;', [3, 46, 46], 'r_groan', 'swipe_big', 0.6),
  hound: m('Hound', 'It hunts whoever runs', 'leap', 0.6, 'Dante', 'She-mastiffs, ravenous, and swift of foot\nAs greyhounds, who are issuing from the chain.', [13, 125, 126], 'g_snarl', 'g_gnash', 0.4),
  archer: m('Archer', 'It asks once', 'shot', 0.9, 'The Archer', 'Tell us from there; if not, I draw the bow.', [12, 63, 63], 'warn_bow', 'shoot', 0.3),
  brute: m('Brute', 'Its great blow cannot be turned', 'slam', 1.0, 'The Brute', 'Who ’rt thou that comest ere the hour?', [8, 33, 33], 'm_bellow', 'g_slam', 1.5),
  ember: m('Ember', 'A shadow that took the fire', 'flakes', 0.72, 'Dante', 'Were raining down dilated flakes of fire,', [14, 29, 29], 'burn', 'burn', 0.5),
  scourger: m('Scourger', 'Go inside the lash', 'crack', 0.88, 'The Scourger', 'Get thee gone\nPander, there are no women here for coin.', [18, 65, 66], 'g_jeer', 'swipe_big', 0.6),
  cherub: m('Black Cherub', 'Never the same answer twice', 'syllogism', 1.96, 'The Black Cherub', 'Peradventure\nThou didst not think that I was a logician!', [27, 122, 123], 'g_wing', 'swipe_big', 0.9),
  drenched: m('The Drenched', 'What it said has covered it', 'sweep', 0.95, 'The Drenched', 'The flatteries have submerged me here below,', [18, 125, 125], 'r_gurgle', 'splash_mud', 0.7),
  gilded: m('The Gilded', 'Gold outside, lead within', 'high', 1.1, 'The Gilded', 'O everlastingly fatiguing mantle!', [23, 67, 67], 'r_groan', 'clang', 1),
  miser: m('The Miser', 'He never let go', 'high', 1.1, 'The Miser', 'Why keepest?', [7, 30, 30], 'r_snarl', 'swipe_big', 0.7),
};
