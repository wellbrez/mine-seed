import { JavaUtilRandom } from "./java-util-random.js";

const XOR_CONST = 0x3ad8025fn;

/**
 * Computes the `java.util.Random` seed used by Minecraft Java for slime-chunk rolls
 * at chunk coordinates (same mixing as [Minecraft Wiki — Slime chunks](https://minecraft.wiki/w/Slime#Slime_chunks)).
 *
 * @openapi
 * components:
 *   schemas:
 *     SlimeChunkMixNote:
 *       description: Long seed passed to Java Random before nextInt(10).
 */
export function slimeChunkRandomSeed(
  worldSeed: bigint,
  chunkX: number,
  chunkZ: number,
): bigint {
  const x = chunkX | 0;
  const z = chunkZ | 0;
  const t1 = BigInt(Math.imul(Math.imul(x, x), 0x4c1906) | 0);
  const t2 = BigInt(Math.imul(x, 0x5ac0db) | 0);
  const zz = Math.imul(z, z) | 0;
  const t3 = BigInt(zz) * 4392871n;
  const t4 = BigInt(Math.imul(z, 0x5f24f) | 0);
  return (worldSeed + t1 + t2 + t3 + t4) ^ XOR_CONST;
}

/**
 * Returns whether the chunk at `(chunkX, chunkZ)` is a slime chunk for the given world seed (Java Edition).
 *
 * @openapi
 * summary: Slime chunk predicate for a world seed
 */
export function isSlimeChunk(
  worldSeed: bigint,
  chunkX: number,
  chunkZ: number,
): boolean {
  const rndSeed = slimeChunkRandomSeed(worldSeed, chunkX, chunkZ);
  const rnd = new JavaUtilRandom(rndSeed);
  return rnd.nextIntWithBound(10) === 0;
}
