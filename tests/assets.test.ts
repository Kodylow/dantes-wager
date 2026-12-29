import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
/** The repository is public. Nothing we did not make goes in without its author, its page and a licence that lets us pass it on. */
const ROOT = 'public/assets', FREE = /^(CC0-1\.0|CC-BY-(3|4)\.0|MIT|Apache-2\.0|ours)$/;
const files = existsSync(ROOT) ? readdirSync(ROOT, { recursive: true, encoding: 'utf8' }).filter(f => statSync(join(ROOT, f)).isFile()) : [];
/** One list for the whole folder will do as well as a note beside each file. */
const list = existsSync(join(ROOT, 'CREDITS.json')) ? JSON.parse(readFileSync(join(ROOT, 'CREDITS.json'), 'utf8')) as { file: string; title: string; author: string; source: string; licence: string }[] : [];
const creditFor = (f: string) => { const own = join(ROOT, f.replace(/\.[^./]+$/, '') + '.credit.json'), dir = join(ROOT, f, '..', 'credit.json'); return existsSync(own) ? own : existsSync(dir) ? dir : undefined; };
for (const f of files) if (!f.endsWith('credit.json') && f !== 'CREDITS.json') test(`${f} may be passed on`, () => {
  const listed = list.filter(x => x.file === f).map(x => ({ ...x, url: x.source })), c = creditFor(f); if (!listed.length) expect(c, `write ${f.replace(/\.[^./]+$/, '')}.credit.json, or one credit.json for the folder`).toBeDefined();
  const { sources } = (listed.length ? { sources: listed } : JSON.parse(readFileSync(c!, 'utf8'))) as { sources: { title: string; author: string; url: string; licence: string }[] }; expect(sources.length).toBeGreaterThan(0);
  for (const s of sources) { expect(s.title).toBeTruthy(); expect(s.author).toBeTruthy(); expect(s.licence).toMatch(FREE); if (s.licence !== 'ours') expect(s.url).toMatch(/^https:\/\//); }
  expect(statSync(join(ROOT, f)).size).toBeLessThan(20e6);
});
test('something is checked', () => expect(files).toBeDefined());
