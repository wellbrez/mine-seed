import { describe, expect, it } from "vitest";
import {
  buildSlimeFilterConstraints,
  seedSatisfiesSlimeConstraints,
} from "../src/decoding/slime-filter-constraints.js";
import { isSlimeChunk } from "../src/decoding/slime-chunk.js";
import type { SlimeClueRecord } from "../src/repositories/slime-clues-repository.js";

describe("slime filter constraints", () => {
  it("builds decoder constraints from persisted slime clues", () => {
    const clues: SlimeClueRecord[] = [
      { chunkX: 1, chunkZ: -2, expectSlime: true },
      { chunkX: 0, chunkZ: 0, expectSlime: false },
    ];

    expect(buildSlimeFilterConstraints(clues)).toEqual([
      { chunkX: 1, chunkZ: -2, expectSlime: true },
      { chunkX: 0, chunkZ: 0, expectSlime: false },
    ]);
  });

  it("eliminates candidate seeds that violate slime assertions", () => {
    const clues: SlimeClueRecord[] = [
      { chunkX: 12, chunkZ: -3, expectSlime: false },
    ];
    const constraints = buildSlimeFilterConstraints(clues);

    expect(seedSatisfiesSlimeConstraints(12345n, constraints)).toBe(true);

    let slimeSeed: bigint | undefined;
    for (let s = 0n; s < 100000n; s += 1n) {
      if (isSlimeChunk(s, 12, -3)) {
        slimeSeed = s;
        break;
      }
    }
    expect(slimeSeed).toBeDefined();
    expect(seedSatisfiesSlimeConstraints(slimeSeed!, constraints)).toBe(false);
  });
});
