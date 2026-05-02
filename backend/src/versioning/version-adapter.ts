/**
 * Pluggable Minecraft Java rules for decoding and simulation. Implementations isolate
 * version-specific worldgen helpers from the generic decoding loop.
 *
 * @openapi
 * components:
 *   schemas:
 *     VersionAdapterContract:
 *       description: >
 *         Version-scoped hooks used by the decoder and preview layers. V1 ships `26.1.2` only;
 *         additional versions register new adapters without changing orchestration code.
 */
export interface VersionAdapter {
  /** Semantic Minecraft Java version for this adapter (e.g. `26.1.2`). */
  readonly minecraftVersion: string;

  /**
   * Whether the chunk is a slime chunk for this version's Java Edition rules.
   *
   * @openapi
   * summary: Slime chunk predicate (version-specific)
   */
  isSlimeChunk(worldSeed: bigint, chunkX: number, chunkZ: number): boolean;
}
