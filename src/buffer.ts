/**
 * Popcount (number of 1-bits) for a single byte.
 */
function popcountByte(b: number): number {
  b = b - ((b >> 1) & 0x55);
  b = (b & 0x33) + ((b >> 2) & 0x33);
  return (b + (b >> 4)) & 0x0f;
}

/**
 * Hamming distance between two Uint8Arrays of equal length.
 * Counts differing bits across all bytes via XOR + popcount.
 */
export function hammingBuffer(a: Uint8Array, b: Uint8Array): number {
  if (a.length !== b.length) {
    throw new RangeError(
      `Buffers must be equal length (got ${a.length} and ${b.length})`,
    );
  }
  let distance = 0;
  for (let i = 0; i < a.length; i++) {
    distance += popcountByte(a[i]! ^ b[i]!);
  }
  return distance;
}

/**
 * Normalized Hamming distance between two Uint8Arrays.
 * Returns a value between 0.0 (identical) and 1.0 (all bits differ).
 */
export function hammingBufferNorm(a: Uint8Array, b: Uint8Array): number {
  const totalBits = a.length * 8;
  if (totalBits === 0) return 0;
  return hammingBuffer(a, b) / totalBits;
}
