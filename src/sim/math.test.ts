import { describe, expect, it } from 'vitest';
import { clamp, smooth, smoothRange } from './math.ts';

describe('math helpers', () => {
  it('clamps to [0, 1] by default and to custom bounds', () => {
    expect(clamp(-0.5)).toBe(0);
    expect(clamp(0.4)).toBe(0.4);
    expect(clamp(1.5)).toBe(1);
    expect(clamp(5, 10, 20)).toBe(10);
    expect(clamp(25, 10, 20)).toBe(20);
  });

  it('computes Hermite smoothstep on [0, 1] and custom ranges', () => {
    expect(smooth(-1)).toBe(0);
    expect(smooth(0)).toBe(0);
    expect(smooth(0.5)).toBe(0.5);
    expect(smooth(1)).toBe(1);
    expect(smooth(2)).toBe(1);

    expect(smoothRange(10, 20, 10)).toBe(0);
    expect(smoothRange(10, 20, 15)).toBe(0.5);
    expect(smoothRange(10, 20, 20)).toBe(1);
    expect(smoothRange(20, 10, 15)).toBe(0.5);
  });
});
