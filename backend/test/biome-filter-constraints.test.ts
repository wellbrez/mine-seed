import { describe, expect, it } from "vitest";
import { buildBiomeFilterConstraints } from "../src/decoding/biome-filter-constraints.js";
import type { BiomeClueRecord } from "../src/repositories/biome-clues-repository.js";

describe("biome filter constraints", () => {
  it("builds decoder filtering constraints from stored biome clues", () => {
    const clues: BiomeClueRecord[] = [
      { biomeId: "minecraft:plains", blockX: 0, blockZ: 0 },
      { biomeId: "minecraft:desert", blockX: -64, blockZ: 128 },
    ];

    expect(buildBiomeFilterConstraints(clues)).toEqual([
      { biomeId: "minecraft:plains", blockX: 0, blockZ: 0 },
      { biomeId: "minecraft:desert", blockX: -64, blockZ: 128 },
    ]);
  });
});
