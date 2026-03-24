// tests/use-cases.test.ts
import { describe, it, expect, beforeEach } from "vitest";
import {
  generatePlanes,
  toBinaryCode,
  binaryDistance,
  hammingStringNorm,
} from "../src/index";

describe("Use Cases: Semantic Caching for AI Applications", () => {
  let planes: number[][];
  let cache: Map<string, { response: string; embedding: number[] }>;

  beforeEach(() => {
    planes = generatePlanes(64, 1536);
    cache = new Map();
  });

  it("should cache similar queries and return cached responses", () => {
    // Seeds with same integer-part (0) → close vectors → low Hamming distance
    // Seeds with different integer-part (0 vs 8) → far vectors → high distance
    const query1Embedding = generateMockEmbedding(1536, 0.1);
    const query2Embedding = generateMockEmbedding(1536, 0.11); // very similar
    const query3Embedding = generateMockEmbedding(1536, 0.8); // far away

    const response1 = "To reset your password, go to settings...";

    // Store query1
    const code1 = toBinaryCode(query1Embedding, planes);
    cache.set(code1.toString(), {
      response: response1,
      embedding: query1Embedding,
    });

    // Similar query2 → should HIT
    const code2 = toBinaryCode(query2Embedding, planes);
    const cachedResponse = findSimilarInCache(code2, cache);
    expect(cachedResponse).toBe(response1);

    // Different query3 → should MISS
    const code3 = toBinaryCode(query3Embedding, planes);
    const noMatch = findSimilarInCache(code3, cache);
    expect(noMatch).toBeNull();
  });

  it("should handle cache with similarity threshold", () => {
    // Two close embeddings (0.10, 0.11) and one far (0.50)
    const embeddings = [
      generateMockEmbedding(1536, 0.1),
      generateMockEmbedding(1536, 0.11),
      generateMockEmbedding(1536, 0.5),
    ];
    const responses = ["Response A", "Response B", "Response C"];

    embeddings.forEach((embedding, i) => {
      const code = toBinaryCode(embedding, planes);
      cache.set(code.toString(), { response: responses[i], embedding });
    });

    // Test embedding is very close to embeddings[0] and embeddings[1]
    const testEmbedding = generateMockEmbedding(1536, 0.105);
    const testCode = toBinaryCode(testEmbedding, planes);

    // Strict threshold — finds one of the nearby entries
    const strictMatch = findSimilarInCache(testCode, cache, 8);
    expect(["Response A", "Response B"]).toContain(strictMatch);

    // Loose threshold — same neighbourhood
    const looseMatch = findSimilarInCache(testCode, cache, 16);
    expect(["Response A", "Response B"]).toContain(looseMatch);
  });

  it("should measure cache performance", () => {
    // 5 clusters × 10 embeddings each, tiny seed variance within each cluster
    const cached: number[][] = [];
    for (let c = 0; c < 5; c++) {
      for (let i = 0; i < 10; i++) {
        cached.push(generateMockEmbedding(1536, c * 0.1 + i * 0.001));
      }
    }

    cached.forEach((embedding, i) => {
      const code = toBinaryCode(embedding, planes);
      cache.set(code.toString(), { response: `Response ${i}`, embedding });
    });

    // Probe with embeddings offset slightly from stored ones → should hit
    let hits = 0;
    for (let c = 0; c < 5; c++) {
      for (let i = 0; i < 10; i++) {
        const probe = generateMockEmbedding(1536, c * 0.1 + i * 0.001 + 0.0001);
        const code = toBinaryCode(probe, planes);
        if (findSimilarInCache(code, cache, 8)) hits++;
      }
    }

    expect(hits).toBeGreaterThan(0);
    console.log(
      `Cache hit rate: ${hits}/50 = ${((hits / 50) * 100).toFixed(1)}%`,
    );
  });
});

describe("Use Cases: Near-Duplicate Detection", () => {
  it("should detect near-duplicate strings with typos", () => {
    const commands = ["init", "build", "publish", "release", "deploy"];

    const testInputs = [
      "init", // exact match → score 0.0, distance 0
      "inot", // 1 char diff → "init"
      "publiah", // 1 char diff → "publish"
      "releaze", // 1 char diff → "release"
      "deploy", // exact match → score 0.0, distance 0
      "deplyo", // 2 char diff → "deploy"
      "completely", // no match (different length)
    ];

    const suggestions = testInputs.map((input) => {
      const matches = commands
        .filter((cmd) => cmd.length === input.length)
        .map((cmd) => ({ cmd, score: hammingStringNorm(cmd, input) }))
        // Include exact matches (score=0) and near-matches (score <= 0.6)
        .filter(({ score }) => score <= 0.6)
        .sort((a, b) => a.score - b.score); // ascending: 0 = best
      return { input, suggestions: matches.map((m) => m.cmd) };
    });

    expect(suggestions[0].suggestions).toContain("init"); // exact
    expect(suggestions[1].suggestions).toContain("init"); // "inot"
    expect(suggestions[2].suggestions).toContain("publish"); // "publiah"
    expect(suggestions[4].suggestions).toContain("deploy"); // exact
    expect(suggestions[6].suggestions).toEqual([]); // no match (different length)
  });

  it("should deduplicate similar configuration flags", () => {
    const flags = [
      "enable_cache",
      "enable_cach", // typo — different length! use levenshtein-style check
      "disable_cache",
      "feature_x",
      "feature_y",
      "featute_x", // typo — same length, similar
      "debug_mode",
      "debug_modo", // typo — same length, similar
    ];

    const deduped = flags.reduce<string[]>((acc, flag) => {
      const isDup = acc.some((existing) => {
        // Only compare same-length strings — hammingStringNorm requires equal length
        if (existing.length !== flag.length) return false;
        return hammingStringNorm(existing, flag) <= 0.2; // ≤ 20% chars differ
      });
      return isDup ? acc : [...acc, flag];
    }, []);

    // enable_cach (11) vs enable_cache (12) → different length, NOT deduped
    // featute_x vs feature_x → same length, deduped ✓
    // feature_y vs feature_x → same length, very similar, deduped ✓
    // debug_modo vs debug_mode → same length, deduped ✓
    expect(deduped).toHaveLength(5); // 8 - 3 same-length duplicates
    expect(deduped).toContain("enable_cache");
    expect(deduped).toContain("feature_x");
    expect(deduped).not.toContain("featute_x");
    expect(deduped).toContain("debug_mode");
    expect(deduped).not.toContain("debug_modo");
  });

  it("should detect near-duplicate content using LSH", () => {
    const planes = generatePlanes(64, 100);

    // 3 similar docs → seeds 0.10, 0.11, 0.12 (same integer-part cluster)
    // 2 different docs → seeds 0.50, 0.80 (distinct clusters)
    const docSeeds = [0.1, 0.11, 0.12, 0.5, 0.8];
    const embeddings = docSeeds.map((s) => generateMockEmbedding(100, s));
    const codes = embeddings.map((e) => toBinaryCode(e, planes));

    const similarPairs: Array<{ i: number; j: number; distance: number }> = [];
    for (let i = 0; i < codes.length; i++) {
      for (let j = i + 1; j < codes.length; j++) {
        const distance = binaryDistance(codes[i], codes[j]);
        if (distance <= 8) {
          similarPairs.push({ i, j, distance });
        }
      }
    }

    // docs 0, 1, 2 should detect as similar
    expect(similarPairs.length).toBeGreaterThan(0);

    const doc0Similar = similarPairs.filter((p) => p.i === 0 || p.j === 0);
    expect(doc0Similar.length).toBeGreaterThanOrEqual(2);
  });

  it("should cluster similar items", () => {
    const planes = generatePlanes(64, 50);

    // Cluster 1: seeds tightly around 0.10
    const cluster1 = Array.from({ length: 5 }, (_, i) =>
      generateMockEmbedding(50, 0.1 + i * 0.001),
    );
    // Cluster 2: seeds tightly around 0.50
    const cluster2 = Array.from({ length: 5 }, (_, i) =>
      generateMockEmbedding(50, 0.5 + i * 0.001),
    );
    // Outliers: seeds from a third distinct region (0.80)
    const outliers = Array.from({ length: 3 }, (_, i) =>
      generateMockEmbedding(50, 0.8 + i * 0.001),
    );

    const allEmbeddings = [...cluster1, ...cluster2, ...outliers];
    const codes = allEmbeddings.map((e) => toBinaryCode(e, planes));

    // Greedy clustering by Hamming distance
    const clusters = new Map<number, number[]>();
    const threshold = 8;

    codes.forEach((code, i) => {
      let assigned = false;
      for (const [clusterId, members] of clusters) {
        if (binaryDistance(code, codes[clusterId]) <= threshold) {
          members.push(i);
          assigned = true;
          break;
        }
      }
      if (!assigned) clusters.set(i, [i]);
    });

    // 3 source groups → should produce ≤ 3 clusters
    expect(clusters.size).toBeLessThanOrEqual(3);

    // cluster1 items (indices 0–4) should share a cluster
    const cluster1Group = Array.from(clusters.values()).find((m) =>
      m.includes(0),
    );
    expect(cluster1Group).toBeDefined();
    expect(cluster1Group!.length).toBeGreaterThanOrEqual(3);
  });
});

// Helpers

/**
 * Locality-preserving mock embedding generator.
 *
 * Seeds with the same integer-part (floor(seed * 10)) produce geometrically
 * close vectors → low Hamming distance after LSH projection.
 * Seeds with different integer-parts produce well-separated vectors.
 *
 * This replaces the original LCG generator (value * 9301 + 49297) % 233280
 * which had no locality property — any two seeds, however close, produced
 * uncorrelated vectors that landed ~32 bits apart after projection.
 */
function generateMockEmbedding(dimensions: number, seed: number): number[] {
  const base = Math.floor(seed * 10); // drives the dominant direction
  const frac = seed - base / 10; // small perturbation within the cluster

  const vec = new Array<number>(dimensions);
  for (let i = 0; i < dimensions; i++) {
    const primary = Math.sin(i * 0.7 + base * 1.3);
    const perturb = Math.cos(i * 1.1 + frac * 100) * frac * 0.1;
    vec[i] = primary + perturb;
  }

  const norm = Math.sqrt(vec.reduce((s, v) => s + v * v, 0)) || 1;
  return vec.map((v) => v / norm);
}

function findSimilarInCache(
  queryCode: Uint8Array,
  cache: Map<string, { response: string; embedding: number[] }>,
  maxDistance = 8,
): string | null {
  for (const [cachedKey, cached] of cache) {
    const cachedCode = new Uint8Array(cachedKey.split(",").map(Number));
    if (binaryDistance(queryCode, cachedCode) <= maxDistance) {
      return cached.response;
    }
  }
  return null;
}
