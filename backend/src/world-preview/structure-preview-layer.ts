import type { BiomePreviewViewport } from "./biome-preview-layer.js";

/**
 * Deterministic V1 structure preview — placeholder spawn rules until 26.1.2 worldgen is integrated.
 * Markers are world block coordinates; the client maps them to the same grid as biome tiles.
 *
 * @openapi
 * components:
 *   schemas:
 *     StructurePreviewMarker:
 *       type: object
 *       required: [blockX, blockZ, structureId]
 *       properties:
 *         blockX:
 *           type: integer
 *           description: World block X of the marker (inclusive of viewport check).
 *         blockZ:
 *           type: integer
 *           description: World block Z of the marker.
 *         structureId:
 *           type: string
 *           description: Vanilla structure id (e.g. minecraft:village).
 */

const PREVIEW_STRUCTURE_POOL = [
  "minecraft:village",
  "minecraft:desert_pyramid",
  "minecraft:jungle_pyramid",
  "minecraft:swamp_hut",
  "minecraft:igloo",
  "minecraft:pillager_outpost",
  "minecraft:mansion",
  "minecraft:monument",
  "minecraft:shipwreck",
  "minecraft:ruined_portal",
  "minecraft:trail_ruins",
] as const;

export interface StructurePreviewMarker {
  blockX: number;
  blockZ: number;
  structureId: string;
}

/**
 * 64-bit style mixing for chunk-scoped preview (stable across platforms for same seed/chunk).
 *
 * @openapi
 * summary: Chunk hash for deterministic structure preview stub
 */
export function previewChunkStructureMix(
  worldSeed: bigint,
  chunkX: number,
  chunkZ: number,
): bigint {
  let h = worldSeed ^ (BigInt(chunkX) * 341873128712n) ^ (BigInt(chunkZ) * 132897987541n);
  h ^= h >> 33n;
  h *= 0xff51afd7ed558ccdBn;
  h &= (1n << 64n) - 1n;
  h ^= h >> 33n;
  h *= 0xc4ceb9fe1a85ec53n;
  h &= (1n << 64n) - 1n;
  h ^= h >> 33n;
  return h;
}

/**
 * Lists pseudo-random structure markers whose block positions fall inside the viewport (deterministic).
 *
 * @openapi
 * summary: Build deterministic structure markers for preview viewport
 */
export function buildStructurePreviewMarkers(
  worldSeed: bigint,
  viewport: BiomePreviewViewport,
): StructurePreviewMarker[] {
  const { minBlockX, minBlockZ, blockWidth, blockHeight } = viewport;
  const maxBlockX = minBlockX + blockWidth - 1;
  const maxBlockZ = minBlockZ + blockHeight - 1;

  const minChunkX = Math.floor(minBlockX / 16);
  const maxChunkX = Math.floor(maxBlockX / 16);
  const minChunkZ = Math.floor(minBlockZ / 16);
  const maxChunkZ = Math.floor(maxBlockZ / 16);

  const markers: StructurePreviewMarker[] = [];
  const poolSize = BigInt(PREVIEW_STRUCTURE_POOL.length);

  for (let cz = minChunkZ; cz <= maxChunkZ; cz += 1) {
    for (let cx = minChunkX; cx <= maxChunkX; cx += 1) {
      const mix = previewChunkStructureMix(worldSeed, cx, cz);
      /** Sparse placement (~1/67 chunks) so overlays stay readable on large maps. */
      if (mix % 67n !== 0n) {
        continue;
      }

      const ox = Number((mix >> 16n) & 15n);
      const oz = Number((mix >> 24n) & 15n);
      const blockX = cx * 16 + ox;
      const blockZ = cz * 16 + oz;

      if (
        blockX < minBlockX ||
        blockX > maxBlockX ||
        blockZ < minBlockZ ||
        blockZ > maxBlockZ
      ) {
        continue;
      }

      const typeIdx = Number((mix >> 8n) % poolSize);
      markers.push({
        blockX,
        blockZ,
        structureId: PREVIEW_STRUCTURE_POOL[typeIdx]!,
      });
    }
  }

  markers.sort((x, y) => x.blockZ - y.blockZ || x.blockX - y.blockX);
  return markers;
}
