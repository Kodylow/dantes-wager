/** Play order. */
export const ORDER = ['wood', 'gate', 'limbo', 'lust', 'gluttony', 'avarice', 'styx', 'heresy', 'violence', 'malebolge', 'cocytus', 'dis'];
/** A level that is a part of another, such as a guardian's own ground: he goes into it with all he has, it is saved like any other, and the canto is over only when it is, or when it has led him back to a door of the circle and he has come to the end of that (sim/passage.ts). The menus and the story know only the circle. */
export const PART: Record<string, string> = { 'arena-charon': 'gate', 'arena-worm': 'gluttony' };
/** The circle a level belongs to: itself, unless it is a part of one. */
export const circle = (id: string): string => PART[id] ?? id;
/** Whether it belongs to the story, so that he can be put back into it. */
export const told = (id: string): boolean => ORDER.includes(circle(id));
