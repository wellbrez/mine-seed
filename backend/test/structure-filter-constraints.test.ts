import { describe, expect, it } from "vitest";
import {
  blockXZToChunkXZ,
  buildStructureFilterConstraints,
} from "../src/decoding/structure-filter-constraints.js";
import type { StructureClueRecord } from "../src/repositories/structure-clues-repository.js";

describe("structure filter constraints", () => {
  it("maps block coordinates to chunk coordinates for filtering", () => {
    expect(blockXZToChunkXZ(32, 32)).toEqual({ chunkX: 2, chunkZ: 2 });
    expect(blockXZToChunkXZ(-17, -17)).toEqual({ chunkX: -2, chunkZ: -2 });
  });

  it("builds decoder filtering constraints from stored structure clues", () => {
    const clues: StructureClueRecord[] = [
      {
        structureType: "village",
        reference: "chunk",
        x: 10,
        z: -3,
      },
      {
        structureType: "desert_pyramid",
        reference: "block",
        x: 64,
        z: 15,
      },
    ];

    const constraints = buildStructureFilterConstraints(clues);

    expect(constraints).toEqual([
      {
        structureType: "village",
        chunkX: 10,
        chunkZ: -3,
      },
      {
        structureType: "desert_pyramid",
        chunkX: 4,
        chunkZ: 0,
      },
    ]);
  });
});
