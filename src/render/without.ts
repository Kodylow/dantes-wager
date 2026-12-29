/** `?without=wear,contact,blur` leaves parts of the picture out, to see and to time what each is worth: `node tools/gpu/live.mjs slaughter --versus without=wear`. */
const left = (() => { try { return new Set((new URLSearchParams(location.search).get('without') ?? '').split(',')); } catch { return new Set<string>(); } })();
export const without = (part: 'wear' | 'contact' | 'blur' | 'depth'): boolean => left.has(part);
