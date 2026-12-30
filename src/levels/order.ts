/** Play order. */
export const ORDER = ['wood', 'gate', 'limbo', 'lust', 'gluttony', 'avarice', 'styx', 'heresy', 'violence', 'malebolge', 'cocytus', 'dis'];
/** A level that is a part of another: he goes on into it with all he has, it is saved like any other, and the canto is over only when it is. */
export const PART: Readonly<Record<string, string>> = { 'arena-charon': 'gate' };
/** Whether it belongs to the story, so that he can be put back into it. */
export const told = (id: string) => ORDER.includes(id) || id in PART;
