/**
 * @file index.ts
 * @description Core entry point for @ekaone/hamming.
 * @author Eka Prasetia
 * @website https://prasetia.me
 * @license MIT
 */

export { hammingString, hammingStringNorm } from "./string.js";
export { hammingBits, hammingBigInt } from "./bits.js";
export { hammingBuffer, hammingBufferNorm } from "./buffer.js";
export { generatePlanes, toBinaryCode, binaryDistance } from "./lsh.js";
export type { BitInput, HammingResult } from "./types.js";
