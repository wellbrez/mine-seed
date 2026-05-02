import type { StructureClueRecord } from "../repositories/structure-clues-repository.js";

/**
 * Chunk-aligned constraint derived from structure clues for the decoder filtering stage.
 *
 * @openapi
 * components:
 *   schemas:
 *     StructureFilterConstraint:
 *       type: object
 *       required: [structureType, chunkX, chunkZ]
 *       properties:
 *         structureType:
 *           type: string
 *           description: Vanilla structure id (matches submitted clue).
 *         chunkX:
 *           type: integer
 *           description: Chunk X coordinate (from clue chunk reference or derived from block coords).
 *         chunkZ:
 *           type: integer
 *           description: Chunk Z coordinate (from clue chunk reference or derived from block coords).
 */
export interface StructureFilterConstraint {
  structureType: string;
  chunkX: number;
  chunkZ: number;
}

const CHUNK_WIDTH_BLOCKS = 16;

/**
 * Converts block X/Z to chunk coordinates using Minecraft chunk alignment (16 blocks).
 *
 * @openapi
 * summary: Map block coordinates to chunk coordinates
 */
export function blockXZToChunkXZ(blockX: number, blockZ: number): {
  chunkX: number;
  chunkZ: number;
} {
  return {
    chunkX: Math.floor(blockX / CHUNK_WIDTH_BLOCKS),
    chunkZ: Math.floor(blockZ / CHUNK_WIDTH_BLOCKS),
  };
}

/**
 * Builds chunk-space filtering constraints from persisted structure clues for decoder execution.
 *
 * @openapi
 * summary: Build structure constraints for decoder filtering
 */
export function buildStructureFilterConstraints(
  clues: StructureClueRecord[],
): StructureFilterConstraint[] {
  return clues.map((clue) => {
    if (clue.reference === "chunk") {
      return {
        structureType: clue.structureType,
        chunkX: clue.x,
        chunkZ: clue.z,
      };
    }
    const { chunkX, chunkZ } = blockXZToChunkXZ(clue.x, clue.z);
    return {
      structureType: clue.structureType,
      chunkX,
      chunkZ,
    };
  });
}
