import type { BiomeClueRecord } from "../repositories/biome-clues-repository.js";

/**
 * Deterministic biome-at-block constraint for the decoder filtering stage.
 *
 * @openapi
 * components:
 *   schemas:
 *     BiomeFilterConstraint:
 *       type: object
 *       required: [biomeId, blockX, blockZ]
 *       properties:
 *         biomeId:
 *           type: string
 *           description: Vanilla biome registry id (resource location).
 *         blockX:
 *           type: integer
 *           description: Block X where the biome must match.
 *         blockZ:
 *           type: integer
 *           description: Block Z where the biome must match.
 */
export interface BiomeFilterConstraint {
  biomeId: string;
  blockX: number;
  blockZ: number;
}

/**
 * Builds filtering constraints from persisted biome clues for decoder execution.
 *
 * @openapi
 * summary: Build biome constraints for decoder filtering
 */
export function buildBiomeFilterConstraints(
  clues: BiomeClueRecord[],
): BiomeFilterConstraint[] {
  return clues.map((c) => ({
    biomeId: c.biomeId,
    blockX: c.blockX,
    blockZ: c.blockZ,
  }));
}
