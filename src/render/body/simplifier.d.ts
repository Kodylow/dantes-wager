/** three ships this without types. */
declare module 'three/examples/jsm/libs/meshopt_simplifier.module.js' {
  export const MeshoptSimplifier: { ready: Promise<void>; simplifyWithAttributes(indices: Uint32Array, positions: Float32Array, stride: number, attributes: Float32Array, attributeStride: number, weights: number[], lock: Uint8Array | null, target: number, error: number, flags?: string[]): [Uint32Array, number] };
}
