import { isSlimeChunk } from "./slime-chunk.js";
import type { SlimeClueRecord } from "../repositories/slime-clues-repository.js";

/**
 * Slime-chunk assertion used during decoder candidate elimination (Java chunk coordinates).
 *
 * @openapi
 * components:
 *   schemas:
 *     SlimeFilterConstraint:
 *       type: object
 *       required: [chunkX, chunkZ, expectSlime]
 *       properties:
 *         chunkX:
 *           type: integer
 *           description: Chunk X coordinate.
 *         chunkZ:
 *           type: integer
 *           description: Chunk Z coordinate.
 *         expectSlime:
 *           type: boolean
 *           description: If true, candidate seed must yield a slime chunk here; if false, must not.
 */
export interface SlimeFilterConstraint {
  chunkX: number;
  chunkZ: number;
  expectSlime: boolean;
}

/**
 * Maps persisted slime clues to decoder filtering constraints (order preserved).
 *
 * @openapi
 * summary: Build slime constraints for decoder filtering
 */
export function buildSlimeFilterConstraints(
  clues: SlimeClueRecord[],
): SlimeFilterConstraint[] {
  return clues.map((c) => ({
    chunkX: c.chunkX,
    chunkZ: c.chunkZ,
    expectSlime: c.expectSlime,
  }));
}

/**
 * Returns true when the candidate world seed satisfies every slime assertion.
 * Pass `slimePredicate` from the active version adapter to apply version-specific rules.
 *
 * @openapi
 * summary: Check candidate seed against slime constraints
 */
export function seedSatisfiesSlimeConstraints(
  worldSeed: bigint,
  constraints: SlimeFilterConstraint[],
  slimePredicate: (
    seed: bigint,
    chunkX: number,
    chunkZ: number,
  ) => boolean = isSlimeChunk,
): boolean {
  for (const c of constraints) {
    const actual = slimePredicate(worldSeed, c.chunkX, c.chunkZ);
    if (actual !== c.expectSlime) {
      return false;
    }
  }
  return true;
}
