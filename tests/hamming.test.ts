import { describe, it, expect } from "vitest";
import {
  hammingString,
  hammingStringNorm,
  hammingBits,
  hammingBigInt,
  hammingBuffer,
  hammingBufferNorm,
  generatePlanes,
  toBinaryCode,
  binaryDistance,
} from "../src/index.js";

describe("hammingString", () => {
  it("returns 0 for identical strings", () => {
    expect(hammingString("karolin", "karolin")).toBe(0);
  });

  it("counts differing characters", () => {
    expect(hammingString("karolin", "kathrin")).toBe(3);
  });

  it("handles single character", () => {
    expect(hammingString("a", "b")).toBe(1);
    expect(hammingString("a", "a")).toBe(0);
  });

  it("throws for unequal lengths", () => {
    expect(() => hammingString("abc", "ab")).toThrow(RangeError);
  });

  it("handles binary-like strings", () => {
    expect(hammingString("1011101", "1001001")).toBe(2);
  });
});

describe("hammingStringNorm", () => {
  it("returns 0 for identical strings", () => {
    expect(hammingStringNorm("karolin", "karolin")).toBe(0);
  });

  it("returns value between 0 and 1", () => {
    const n = hammingStringNorm("karolin", "kathrin");
    expect(n).toBeGreaterThan(0);
    expect(n).toBeLessThanOrEqual(1);
  });

  it("returns 0 for two empty strings", () => {
    expect(hammingStringNorm("", "")).toBe(0);
  });

  it("returns 1 for fully different strings", () => {
    expect(hammingStringNorm("abc", "xyz")).toBe(1);
  });
});

describe("hammingBits", () => {
  it("returns 0 for identical numbers", () => {
    expect(hammingBits(0b1011101, 0b1011101)).toBe(0);
  });

  it("counts differing bits", () => {
    expect(hammingBits(0b1011101, 0b1001001)).toBe(2);
  });

  it("handles zero", () => {
    expect(hammingBits(0, 0)).toBe(0);
    expect(hammingBits(0, 0b1111)).toBe(4);
  });

  it("handles max 32-bit unsigned", () => {
    expect(hammingBits(0x00000000, 0xffffffff)).toBe(32);
  });
});

describe("hammingBigInt", () => {
  it("returns 0 for identical bigints", () => {
    expect(hammingBigInt(0b10110101n, 0b10110101n)).toBe(0);
  });

  it("counts differing bits", () => {
    expect(hammingBigInt(0b1011101n, 0b1001001n)).toBe(2);
  });

  it("handles large bigints beyond 32-bit", () => {
    const a = 0xffffffffffffffffn; // 64 bits all 1
    const b = 0x0000000000000000n; // 64 bits all 0
    expect(hammingBigInt(a, b)).toBe(64);
  });
});

describe("hammingBuffer", () => {
  it("returns 0 for identical buffers", () => {
    const a = new Uint8Array([0b10110101, 0b11001100]);
    const b = new Uint8Array([0b10110101, 0b11001100]);
    expect(hammingBuffer(a, b)).toBe(0);
  });

  it("counts differing bits across bytes", () => {
    const a = new Uint8Array([0b11111111]);
    const b = new Uint8Array([0b00000000]);
    expect(hammingBuffer(a, b)).toBe(8);
  });

  it("handles multi-byte buffers", () => {
    const a = new Uint8Array([0xff, 0x00]);
    const b = new Uint8Array([0x00, 0xff]);
    expect(hammingBuffer(a, b)).toBe(16);
  });

  it("throws for unequal lengths", () => {
    expect(() =>
      hammingBuffer(new Uint8Array([1, 2]), new Uint8Array([1])),
    ).toThrow(RangeError);
  });
});

describe("hammingBufferNorm", () => {
  it("returns 0 for identical buffers", () => {
    const a = new Uint8Array([0xff]);
    expect(hammingBufferNorm(a, a)).toBe(0);
  });

  it("returns 1 for completely opposite buffers", () => {
    const a = new Uint8Array([0xff]);
    const b = new Uint8Array([0x00]);
    expect(hammingBufferNorm(a, b)).toBe(1);
  });

  it("returns 0 for two empty buffers", () => {
    expect(hammingBufferNorm(new Uint8Array(), new Uint8Array())).toBe(0);
  });
});

describe("generatePlanes", () => {
  it("returns correct number of planes", () => {
    const planes = generatePlanes(64, 8);
    expect(planes).toHaveLength(64);
  });

  it("each plane has correct dimensionality", () => {
    const planes = generatePlanes(32, 16);
    for (const plane of planes) {
      expect(plane).toHaveLength(16);
    }
  });
});

describe("toBinaryCode", () => {
  it("returns Uint8Array of correct byte length", () => {
    const planes = generatePlanes(64, 4);
    const code = toBinaryCode([0.1, -0.2, 0.3, -0.4], planes);
    expect(code).toBeInstanceOf(Uint8Array);
    expect(code.length).toBe(8); // 64 bits = 8 bytes
  });

  it("is deterministic for same vector and planes", () => {
    const planes = generatePlanes(64, 4);
    const v = [0.5, -0.3, 0.1, 0.9];
    const a = toBinaryCode(v, planes);
    const b = toBinaryCode(v, planes);
    expect(a).toEqual(b);
  });

  it("produces similar codes for similar vectors", () => {
    const planes = generatePlanes(64, 4);
    const v1 = [0.5, -0.3, 0.1, 0.9];
    const v2 = [0.51, -0.29, 0.11, 0.89]; // nearly identical
    const v3 = [-0.9, 0.8, -0.7, 0.1]; // very different
    const d_near = binaryDistance(
      toBinaryCode(v1, planes),
      toBinaryCode(v2, planes),
    );
    const d_far = binaryDistance(
      toBinaryCode(v1, planes),
      toBinaryCode(v3, planes),
    );
    expect(d_near).toBeLessThan(d_far);
  });
});

describe("binaryDistance", () => {
  it("returns 0 for identical codes", () => {
    const planes = generatePlanes(64, 4);
    const code = toBinaryCode([0.1, 0.2, 0.3, 0.4], planes);
    expect(binaryDistance(code, code)).toBe(0);
  });

  it("returns positive distance for different codes", () => {
    const planes = generatePlanes(64, 4);
    const a = toBinaryCode([0.9, 0.9, 0.9, 0.9], planes);
    const b = toBinaryCode([-0.9, -0.9, -0.9, -0.9], planes);
    expect(binaryDistance(a, b)).toBeGreaterThan(0);
  });
});
