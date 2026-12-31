import type { InstancedBufferGeometry } from 'three/webgpu';

/** A shader animates each slot independently. Submit only the prefix written since
 * the last quiet interval. After wrapping, the tail may still be alive or waiting
 * to start, so keep the entire draw until even the latest effect has ended. */
export class InstanceRing {
  private geometry: InstancedBufferGeometry;
  private capacity: number;
  private cursor = 0;
  count = 0;
  constructor(geometry: InstancedBufferGeometry, capacity: number) {
    this.geometry = geometry;
    this.capacity = capacity;
    geometry.instanceCount = 1; // Let the warm-up draw compile with one dormant slot.
  }
  take() {
    const slot = this.cursor;
    this.cursor = (slot + 1) % this.capacity;
    if (this.count < this.capacity) this.geometry.instanceCount = ++this.count;
    return slot;
  }
  clear() {
    if (!this.count) return;
    this.cursor = this.count = 0;
    this.geometry.instanceCount = 1;
  }
}
