/**
 * Hamming distance between two 32-bit integers.
 * Uses XOR + popcount (bit manipulation).
 */
export function hammingBits(a: number, b: number): number {
  let xor = (a ^ b) >>> 0; // treat as unsigned 32-bit
  let count = 0;
  while (xor !== 0) {
    count += xor & 1;
    xor >>>= 1;
  }
  return count;
}

/**
 * Hamming distance between two BigInts (arbitrary bit width).
 * Useful for 64-bit or wider binary codes.
 */
export function hammingBigInt(a: bigint, b: bigint): number {
  let xor = a ^ b;
  let count = 0;
  while (xor !== 0n) {
    count += Number(xor & 1n);
    xor >>= 1n;
  }
  return count;
}
