import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(p));
    else if (entry.name.endsWith('.ts')) out.push(p);
  }
  return out;
}

const FORBIDDEN = [
  /from\s+['"]three(\/[^'"]*)?['"]/,
  /from\s+['"][^'"]*\/(render|audio|ui)\//,
];

describe('src/sim purity', () => {
  it('never imports three, render, audio, or ui modules anywhere under src/sim', () => {
    const violations: string[] = [];
    for (const file of walk('src/sim')) {
      const src = readFileSync(file, 'utf8');
      for (const line of src.split('\n')) {
        if (FORBIDDEN.some(re => re.test(line))) violations.push(`${file}: ${line.trim()}`);
      }
    }
    expect(violations).toEqual([]);
  });
});
