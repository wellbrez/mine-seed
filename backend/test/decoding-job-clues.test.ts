import { describe, expect, it } from "vitest";
import { validateDecodingJobClues } from "../src/validation/decoding-job-clues.js";

describe("validateDecodingJobClues", () => {
  it("accepts a valid biome clue with block coordinates and biome identifier", () => {
    const result = validateDecodingJobClues([
      {
        kind: "biome",
        biomeId: "minecraft:plains",
        block: { x: 0, z: 0 },
      },
    ]);

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.clues).toHaveLength(1);
    expect(result.clues[0]).toEqual({
      kind: "biome",
      biomeId: "minecraft:plains",
      blockX: 0,
      blockZ: 0,
    });
  });

  it("rejects biome clue missing block coordinates", () => {
    const result = validateDecodingJobClues([
      { kind: "biome", biomeId: "minecraft:plains" },
    ]);

    expect(result.ok).toBe(false);
    if (result.ok) {
      return;
    }
    expect(result.message).toMatch(/block/i);
  });

  it("rejects biome clue with empty biome identifier", () => {
    const result = validateDecodingJobClues([
      {
        kind: "biome",
        biomeId: "   ",
        block: { x: 0, z: 0 },
      },
    ]);

    expect(result.ok).toBe(false);
    if (result.ok) {
      return;
    }
    expect(result.message).toMatch(/biome/i);
  });

  it("rejects biome clue with out-of-range block coordinates", () => {
    const result = validateDecodingJobClues([
      {
        kind: "biome",
        biomeId: "minecraft:desert",
        block: { x: 40_000_000, z: 0 },
      },
    ]);

    expect(result.ok).toBe(false);
  });

  it("accepts a valid slime chunk clue with chunk coordinates and assertion", () => {
    const result = validateDecodingJobClues([
      {
        kind: "slime_chunk",
        chunk: { x: 12, z: -3 },
        assertion: "not_slime",
      },
    ]);

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.clues).toHaveLength(1);
    expect(result.clues[0]).toEqual({
      kind: "slime_chunk",
      chunkX: 12,
      chunkZ: -3,
      expectSlime: false,
    });
  });

  it("rejects slime chunk clue with invalid assertion", () => {
    const result = validateDecodingJobClues([
      {
        kind: "slime_chunk",
        chunk: { x: 0, z: 0 },
        assertion: "unknown",
      },
    ]);

    expect(result.ok).toBe(false);
  });
});
