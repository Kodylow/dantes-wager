export type Surface = 'rock' | 'stone' | 'earth' | 'mud' | 'sand' | 'ice' | 'metal' | 'wood' | 'flesh' | 'water';
const WORDS: [RegExp, Surface][] = [
  [/ice|snow|frost|frozen|glac/, 'ice'], [/water|river|marsh/, 'water'], [/mud|mire|bog|slime|filth/, 'mud'], [/sand|ash|dust|cinder/, 'sand'], [/iron|metal|bronze|brass|chain|gold|steel/, 'metal'],
  [/bark|wood|root|plank|timber|bone/, 'wood'], [/earth|soil|grass|leaf|leaves|moss|dirt/, 'earth'], [/flesh|hide|fur|skin|hair|body/, 'flesh'], [/masonry|marble|brick|tile|tomb|paving|stone/, 'stone'],
];
/** What a Solid.skin sounds like underfoot. Level authors invent skins freely, so match by word, then fall back to the level. */
export function surfaceOf(skin: string | undefined, level: string): Surface {
  const s = (skin ?? 'rock').toLowerCase(); for (const [re, k] of WORDS) if (re.test(s)) return k;
  return level === 'wood' ? 'earth' : level === 'gluttony' ? 'mud' : level === 'cocytus' || level === 'lake' ? 'ice' : 'rock';
}
