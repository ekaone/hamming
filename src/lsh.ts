import { hammingBuffer } from "./buffer.js";

/**
 * Generate a random projection matrix (hyperplanes) for LSH.
 * Each plane is a vector of `dims` random normal values.
 *
 * @param dims   - Number of output bits (e.g. 64)
 * @param inputs - Dimensionality of the input float vector (e.g. 1536)
 */
export function generatePlanes(dims: number, inputs: number): number[][] {
  const planes: number[][] = [];
  for (let i = 0; i < dims; i++) {
    const plane: number[] = [];
    for (let j = 0; j < inputs; j++) {
      // Box-Muller transform for Gaussian random values
      const u1 = Math.random();
      const u2 = Math.random();
      plane.push(Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2));
    }
    planes.push(plane);
  }
  return planes;
}

/**
 * Project a float vector onto random hyperplanes → binary code (Uint8Array).
 * Each bit = sign of dot product with one plane (1 if positive, 0 if negative).
 *
 * @param vector - Input float embedding (e.g. length 1536)
 * @param planes - Output of generatePlanes()
 */
export function toBinaryCode(vector: number[], planes: number[][]): Uint8Array {
  const dims = planes.length;
  const bytes = Math.ceil(dims / 8);
  const code = new Uint8Array(bytes);

  for (let i = 0; i < dims; i++) {
    const plane = planes[i];

    // Skip if plane is undefined
    if (!plane) continue;

    let dot = 0;
    for (let j = 0; j < vector.length; j++) {
      dot += vector[j]! * plane[j]!;
    }
    if (dot >= 0) {
      code[i >> 3]! |= 1 << (7 - (i & 7));
    }
  }
  return code;
}

/**
 * Hamming distance between two binary codes produced by toBinaryCode().
 * Lower = more similar.
 */
export function binaryDistance(a: Uint8Array, b: Uint8Array): number {
  return hammingBuffer(a, b);
}
