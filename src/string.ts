/**
 * Hamming distance between two equal-length strings.
 * Counts positions where characters differ.
 */
export function hammingString(a: string, b: string): number {
  if (a.length !== b.length) {
    throw new RangeError(
      `Strings must be equal length (got ${a.length} and ${b.length})`
    );
  }
  let distance = 0;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) distance++;
  }
  return distance;
}

/**
 * Normalized Hamming distance between two equal-length strings.
 * Returns a value between 0.0 (identical) and 1.0 (completely different).
 */
export function hammingStringNorm(a: string, b: string): number {
  if (a.length === 0 && b.length === 0) return 0;
  return hammingString(a, b) / a.length;
}
