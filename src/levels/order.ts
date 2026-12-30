/** Play order. */
export const ORDER = ['wood', 'gate', 'limbo', 'lust', 'gluttony', 'avarice', 'styx', 'heresy', 'violence', 'malebolge', 'cocytus', 'dis'];
/** Places that lie within a circle and are entered from it: a guardian's own ground. The story, the canto list and how far he has come know only the circle; where he stands, and a save, know the place itself. */
export const WITHIN: Record<string, string> = {};
/** The circle a place belongs to: itself, unless it lies within one. */
export const circle = (id: string): string => WITHIN[id] ?? id;
/** Whether the story goes by here, so that it can be saved. */
export const told = (id: string): boolean => ORDER.includes(circle(id));
