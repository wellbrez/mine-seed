import { isSlimeChunk as slimeChunkForJavaWorldSeed } from "../decoding/slime-chunk.js";
import type { VersionAdapter } from "./version-adapter.js";

/**
 * Known slime-chunk outcomes for regression / determinism validation (Java 26.1.2 adapter uses vanilla slime rules).
 *
 * @openapi
 * components:
 *   schemas:
 *     Java2612SlimeBaselineRow:
 *       type: object
 *       required: [seed, chunkX, chunkZ, expectSlime]
 */
export const BASELINE_JAVA_2612_FIXTURES = [
  /** Minecraft Wiki mixing example: seed 12345, chunk (12, -3) — not slime. */
  { seed: 12345n, chunkX: 12, chunkZ: -3, expectSlime: false },
  /** Smallest non-negative seed where chunk (0, 0) rolls slime (brute-force verified). */
  { seed: 7n, chunkX: 0, chunkZ: 0, expectSlime: true },
] as const;

/**
 * Minecraft Java `26.1.2` adapter: delegates slime checks to the vanilla-compatible implementation.
 *
 * @openapi
 * summary: Java Edition 26.1.2 version adapter (slime baseline)
 */
export class Java2612VersionAdapter implements VersionAdapter {
  /** @openapi Java Edition semantic version label for API contracts. */
  readonly minecraftVersion = "26.1.2";

  /**
   * Slime chunk predicate for the adapter target version (Java chunk coordinates).
   *
   * @openapi
   * summary: Slime chunk check for 26.1.2
   */
  isSlimeChunk(worldSeed: bigint, chunkX: number, chunkZ: number): boolean {
    return slimeChunkForJavaWorldSeed(worldSeed, chunkX, chunkZ);
  }
}

/**
 * Resolves the {@link VersionAdapter} for a supported `targetVersion` string.
 *
 * @openapi
 * summary: Factory for version adapters
 */
export function getVersionAdapter(targetVersion: string): VersionAdapter {
  if (targetVersion === "26.1.2") {
    return new Java2612VersionAdapter();
  }
  throw new Error(`Unsupported targetVersion for decoding: ${targetVersion}`);
}
