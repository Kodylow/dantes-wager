import type { Cast, PowerId, Source, WeaponId } from '../arsenal/types.ts';

/** What he can put on his four keys. Each does one thing nothing else does, and each hides a second: the same key again, at the moment it lands. That is the ANSWER. It gives half the bar back, unless he answers the same one twice running. Too soon, and it is lost. */
export type ArmId = 'rise' | 'nine' | 'cast' | 'hook' | 'mill';
export type SpecialId = PowerId | ArmId | 'wrath';
export interface Special {
  id: SpecialId; name: string; /** Bars of grace, of the four he can hold. */ bars: number; /** The weapon it is done with. He draws it, and has the other back afterwards. */ weapon?: WeaponId;
  /** What it does, and what the answer adds. Ours. */ does: string; answer: string;
  /** What the answer lets go: at him, or at the one he has hold of. */ gives: Cast; at?: 'foe';
  source: Source;
}
/** A bar of grace. */ export const BAR = 25;
/** What an answer in time gives back. Nothing if it is the one he answered last: he has to know more than one. */ export const BACK = 12.5;
/** Seconds: how long after the moment a press still answers it, and how long before it already does. The second half of the skill is not to hurry. */
export const ANSWER = { late: 0.17, early: 0.07, /** For so long after that its key does nothing. */ after: 0.4, /** Whoever sees his answer land is stopped for as many ticks. */ still: 5 } as const;
/** The star of nine: how far one stroke may be from the last, seconds between them at most, and what each adds to the cut. */
export const NINE = { far: 9, part: 3, all: 9, wait: 0.3, hit: { dmg: 18, poise: 16, react: 'stagger', push: 0.4 } } as const;

/** The upward cut takes everyone within `r` metres and `arc` to either side. `up`: metres a second. */ export const DEEP = { r: 4, arc: 1.25, up: 8.5, dmg: 16, poise: 24 } as const;
/** The last of the three circles does the same, all round. */ export const MILL = { r: 6, up: 8 } as const;
/** Whoever stands this near the hooked man comes with him, up to so many. */ export const DRAG = { r: 3.6, most: 5 } as const;

export const SPECIALS: Record<SpecialId, Special> = {
  rise: {
    id: 'rise', name: 'Out of the deep', bars: 1, weapon: 'blade', does: 'One upward cut, and everyone before you leaves the ground.', answer: 'Answer it, and you bring them all down again into the stone.',
    gives: { element: 'earth', shape: { kind: 'ring', r: 5.5, secs: 0.22 }, dmg: 44, poise: 60, react: 'down', push: 1.4, charge: 0 },
    source: { ref: '34.134', line: 'Now entered, to return to the bright world;', ours: 'The cut. The words are for the way up out of Hell.' },
  },
  nine: {
    id: 'nine', name: 'The star of nine', bars: 1, weapon: 'blade', does: 'From one man to the next, three strokes.', answer: 'Answer the third for three more, and the sixth for the last three. After the ninth the whole circle falls.',
    gives: { element: 'light', shape: { kind: 'ring', r: 9, secs: 0.4 }, dmg: 60, poise: 70, react: 'down', push: 4, charge: 0 },
    source: { ref: '5.11', line: 'Girds himself with his tail as many times', ours: 'The strokes. Nine is the number of the circles, and Dante’s own.' },
  },
  cast: {
    id: 'cast', name: 'The long cast', bars: 1, weapon: 'spear', does: 'The spear, through a whole line of them, giants too, until it strikes home.', answer: 'Answer as it strikes home and it tears back at once, through all of them, with twice the weight.',
    gives: { element: 'light', shape: { kind: 'ring', r: 2.6, secs: 0.18 }, dmg: 34, poise: 60, react: 'down', push: 3, charge: 0 }, at: 'foe',
    source: { ref: '31.4', line: 'Thus do I hear that once Achilles’ spear,', ours: 'That Dante throws it.' },
  },
  hook: {
    id: 'hook', name: 'The hook', bars: 1, weapon: 'chain', does: 'The chain takes one man and drags everyone round him along. To a giant it brings you.', answer: 'Answer as it bites, and the ground breaks under him and whoever stands near him.',
    gives: { element: 'earth', shape: { kind: 'ring', r: 4, secs: 0.2 }, dmg: 40, poise: 100, react: 'launch', push: 2.4, charge: 0 }, at: 'foe',
    source: { ref: '22.35', line: 'Grappled him by his tresses smeared with pitch,', ours: 'That the hook is Dante’s. In the poem the devils fish with it.' },
  },
  mill: {
    id: 'mill', name: 'Three circles', bars: 1, weapon: 'chain', does: 'Three rings of the chain, each wider than the last. The third throws up all it touches, burning.', answer: 'Answer the third, and it throws a ring of fire beyond itself.',
    gives: { element: 'fire', shape: { kind: 'ring', r: 8, secs: 0.35 }, dmg: 30, poise: 60, react: 'launch', push: 3, charge: 1 },
    source: { ref: '11.17', line: 'Began he then to say, “are three small circles,', ours: 'The blow. Virgil is telling him how lower Hell is made.' },
  },
  lucia: {
    id: 'lucia', name: 'Lucia', bars: 1, does: 'Light. Asked for as a blow falls, it opens everyone who is striking.', answer: 'Answer it, and the light goes out twice as far and strikes.',
    gives: { element: 'light', shape: { kind: 'ring', r: 11, secs: 0.4 }, dmg: 18, poise: 45, react: 'stagger', push: 1.6, charge: 0.6 },
    source: { ref: '2.100', line: 'Lucia, foe of all that cruel is,', ours: 'That her light can be asked for in a fight. In the poem she sends Beatrice.' },
  },
  fire: {
    id: 'fire', name: 'The Fire of Limbo', bars: 1, does: 'Your weapon burns for nine seconds, and what it cuts burns too.', answer: 'Answer as it catches, and it bursts from you first.',
    gives: { element: 'fire', shape: { kind: 'ring', r: 5, secs: 0.3 }, dmg: 30, poise: 60, react: 'launch', push: 3, charge: 1 },
    source: { ref: '4.68', line: 'This side the summit, when I saw a fire', ours: 'That a brand of it can be carried. It is the light of human reason.' },
  },
  bulwark: {
    id: 'bulwark', name: 'Bulwark', bars: 1, does: 'A wall of earth: shelter, or something to drive a man against.', answer: 'Answer as it rises, and the ground goes on from it like a wave.',
    gives: { element: 'earth', shape: { kind: 'wave', speed: 17, from: 2, to: 4.5, len: 11 }, dmg: 36, poise: 80, react: 'launch', push: 4, charge: 0 },
    source: { ref: '15.6', line: 'Their bulwarks build to put the sea to flight;', ours: 'That the earth rises at a gesture. Virgil takes it in his two hands to quiet Cerberus (6.26).' },
  },
  hand: {
    id: 'hand', name: 'The Left Hand', bars: 1, does: 'Wind. It carries them wherever they have their backs: an edge, a wall, a fire.', answer: 'Answer it, and a second wind takes them off their feet.',
    gives: { element: 'wind', shape: { kind: 'wave', speed: 26, from: 2, to: 7, len: 13 }, dmg: 10, poise: 60, react: 'launch', push: 7, charge: 0.5, meets: { fire: 'back', dark: 'back', ice: 'back', earth: 'back', water: 'out' } },
    source: { ref: '9.82', line: 'From off his face he fanned that unctuous air,', ours: 'That Dante may repeat the gesture of the one sent from Heaven.' },
  },
  wrath: {
    id: 'wrath', name: 'The wrath of God', bars: 2, does: 'Not yours. What falls depends on what is near: fire, water, ice, stone, or the hurricane.', answer: 'Answer as it falls, and it is said twice.',
    gives: { element: 'light', shape: { kind: 'ring', r: 12, secs: 0.5 }, dmg: 50, poise: 80, react: 'down', push: 3, charge: 0 },
    source: { ref: '14.16', line: 'Vengeance of God, O how much oughtest thou', ours: 'That it comes when he asks.' },
  },
};
/** Ten: three times three, and one. */
export const TEN = Object.keys(SPECIALS) as SpecialId[];
