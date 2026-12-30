/** node tools/places/boxes.ts <level> > boxes.json : the sim's boxes, for the Blender scripts, so that what is drawn stands where feet and hands meet it. */
const id = process.argv[2], l = await import(`../../src/levels/${id}.ts`), of: Map<string, string> | undefined = l.MATTER;
console.log(JSON.stringify(l.default.solids.map((s: { id: string; c: object; h: object; yaw: number; skin?: string }) => ({ ...s.c, h: s.h, yaw: s.yaw, matter: of?.get(s.id) ?? s.skin }))));
export {};
