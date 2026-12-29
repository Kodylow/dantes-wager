import { describe, expect, it } from 'vitest';
import { Bone, Group, Mesh } from 'three/webgpu';
import { bare } from './walk.ts';
describe('the walk for each picture', () => {
  it('passes by bones that carry nothing, and finds what is hung on one later', () => {
    const hip = new Bone(), arm = new Bone(), hand = new Bone(), leg = new Bone(); hip.add(arm, leg); arm.add(hand); expect(bare(hip)).toBe(true);
    const sword = new Mesh(); hand.add(sword); expect([hip, arm, hand, leg].map(bare)).toEqual([false, false, false, true]);
    sword.removeFromParent(); expect(bare(hip)).toBe(true);
    const grip = new Group(); hand.attach(grip); expect(bare(hip)).toBe(false); hand.clear(); expect(bare(hip)).toBe(true);
  });
  it('sees what is hung on a holder that was empty', () => { const b = new Bone(), g = new Group(); b.add(g); expect(bare(b)).toBe(false); g.add(new Mesh()); expect(bare(b)).toBe(false); });
});
