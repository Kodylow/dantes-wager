import type { Scene } from './types.ts';
import { SCENES as F } from './violence/film.ts';
/** Cantos 12-17. No episode of the podcast is quoted here: the readings are ours unless a page is named. */
const scene = (id: string, canto: string, point: string, source: string): Scene => ({ id: `violence.${id}`, canto, teach: { point, source }, shots: F[`violence.${id}`] });
const scenes: Scene[] = [
  scene('minotaur', 'XII', 'Rage undoes the one who has it. He bites himself, and that is the chance to pass.', 'Inferno 12.14-27. Reading: ours.'),
  scene('chiron', 'XII', 'Violence against others is measured: each stands in the blood he spilt, to the depth he spilt it.', 'Inferno 12.73-75, 12.103-125. Reading: ours.'),
  scene('guy', 'XII', 'One man stands apart from all the rest: he killed at the altar, and even here no one will stand beside him.', 'Inferno 12.118-120: Guy de Montfort, who killed Henry of Almain in church at Viterbo, 1271. Reading: ours.'),
  scene('pier', 'XIII', 'A faithful man was wronged, and then did a second wrong to himself. He is met with pity, and asks only to be remembered truly.', 'Inferno 13.31-84. Reading: ours. That the suicides are denied the bodies they threw away is noted by Ascend: https://www.theascent.io/p/a-pagan-suicide-will-be-the-last (free preview).'),
  scene('hounds', 'XIII', 'Harm runs on past the one who began it, and tears whatever it hides behind.', 'Inferno 13.109-142. Reading: ours.'),
  scene('leaves', 'XIV', 'What was scattered can be gathered up. It is the one thing you can do here, and it is enough.', 'Inferno 14.1-3. Reading: ours.'),
  scene('capaneus', 'XIV', 'His own rage is his punishment; the fire only falls on it.', 'Inferno 14.51-72. Reading: ours. Compare Ascend on sin as its own punishment, docs/research/ascend-sin-essays.md.'),
  scene('thebes', 'XIV', 'He was a king before he was this. He wears his contempt like a medal, and it is the only thing that still burns him.', 'Inferno 14.67-72; Statius, Thebaid 10, tells how he died on the ladder at the wall of Thebes, daring Jove to strike. Reading: ours.'),
  scene('crete', 'XIV', 'Four metals and a foot of clay: each age of the world is worse than the last, and it weeps. All the rivers of Hell are those tears. You have crossed three of them.', 'Inferno 14.94-120; the statue is Daniel 2.31-33, the ages are Ovid, Metamorphoses 1. "Crossed three" is ours.'),
  scene('brunetto', 'XV', 'You may love and thank a teacher, and still see where he is. He tells Dante plainly what Farinata only hinted: Florence will turn on him for doing right.', 'Inferno 15.22-124; compare 10.79-81. Reading: ours.'),
  scene('wheel', 'XVI', 'Good men of the city, honoured above and burned below. Dante honours them still, and goes on.', 'Inferno 16.4-63. Reading: ours.'),
  scene('cord', 'XVI–XVII', 'Fraud comes when it is called, and it comes with an honest face.', 'Inferno 16.106-17.27. Reading: ours. Ascend on fraud lying lower than force: https://www.theascent.io/p/the-spiritual-harm-of-lying-podcast'),
  scene('usurers', 'XVII', 'They made money breed and look at nothing but the purse. Dante knows the arms and not one face.', 'Inferno 17.37-78. Reading: ours.'),
  scene('mount', 'XVII', 'Reason does not make the way down safe. It sits between you and the sting.', 'Inferno 17.79-99. Reading: ours.'),
  scene('flight', 'XVII', 'To go lower they must trust themselves to the very thing that deceives, with reason between them and its sting.', 'Inferno 17.100-126. Reading: ours.'),
  scene('landed', 'XVII', 'It carries you only to the bottom, and is gone.', 'Inferno 17.133-136. Reading: ours.'),
];
export default scenes;
