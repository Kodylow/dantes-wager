/** What sets one armoured dead man apart from the next: his height, the colour of his plate and of his cloth, and the mud he has come through. No two that stand in one fight are the same, and none wears red, which is Dante's. They fight at dusk: each carries something light or warm, or he is lost against the trees. */
export interface Wear { /** Times his height. */ tall: number; metal: readonly [number, number, number]; cloth: readonly [number, number, number]; /** 0 to 1: how high the mud goes. */ mud: number }
export const WEARS: readonly Wear[] = [
  /* Bright steel over a pale shroud. */ { tall: 1, metal: [1.2, 1.2, 1.18], cloth: [1.75, 1.62, 1.36], mud: 0.25 },
  /* The big one, eaten by rust. */ { tall: 1.045, metal: [1.12, 0.7, 0.48], cloth: [0.62, 0.5, 0.42], mud: 0.6 },
  /* Dark plate under a pale hood, and the least of them. */ { tall: 0.965, metal: [0.62, 0.65, 0.74], cloth: [2.3, 2.15, 1.85], mud: 0.15 },
  /* Old bronze gone green, over straw-coloured cloth. */ { tall: 1.025, metal: [0.9, 0.94, 0.7], cloth: [1.4, 1.16, 0.78], mud: 0.8 },
  /* Grey as ash. */ { tall: 0.985, metal: [1.15, 1.22, 1.36], cloth: [1.2, 1.26, 1.36], mud: 0.45 },
];
export const PLAIN: Wear = { tall: 1, metal: [1, 1, 1], cloth: [1, 1, 1], mud: 0 };
/** By his place among those he stands with. */
export const wearOf = (seat: number): Wear => WEARS[seat % WEARS.length]!;
