/**
 * Deterministic V1 biome preview — placeholder mapping until full 26.1.2 worldgen is wired.
 * Same seed and block coordinates always yield the same vanilla biome id string.
 *
 * @openapi
 * components:
 *   schemas:
 *     BiomePreviewViewport:
 *       type: object
 *       required: [minBlockX, minBlockZ, blockWidth, blockHeight]
 *       properties:
 *         minBlockX:
 *           type: integer
 *           description: Inclusive western edge of the preview (block X).
 *         minBlockZ:
 *           type: integer
 *           description: Inclusive northern edge of the preview (block Z).
 *         blockWidth:
 *           type: integer
 *           minimum: 1
 *           description: Eastward extent in blocks (columns).
 *         blockHeight:
 *           type: integer
 *           minimum: 1
 *           description: Southward extent in blocks (rows).
 *     BiomePreviewTiles:
 *       type: object
 *       required: [rows, columns, biomeIds]
 *       properties:
 *         rows:
 *           type: integer
 *         columns:
 *           type: integer
 *         biomeIds:
 *           type: array
 *           items:
 *             type: string
 *           description: Row-major flat list (north-to-south, then west-to-east).
 */

/** Small vanilla pool used by the deterministic preview stub (order is stable for tests). */
const PREVIEW_BIOME_POOL = [
  "minecraft:plains",
  "minecraft:forest",
  "minecraft:desert",
  "minecraft:ocean",
  "minecraft:jungle",
  "minecraft:taiga",
  "minecraft:snowy_plains",
  "minecraft:badlands",
  "minecraft:swamp",
  "minecraft:savanna",
  "minecraft:meadow",
  "minecraft:deep_ocean",
] as const;

export interface BiomePreviewViewport {
  minBlockX: number;
  minBlockZ: number;
  blockWidth: number;
  blockHeight: number;
}

export interface BiomePreviewTiles {
  rows: number;
  columns: number;
  biomeIds: string[];
}

/**
 * Mixes world seed and block coordinates into a stable non-negative index.
 *
 * @openapi
 * summary: Deterministic biome pool index for preview stub
 */
export function previewBiomePoolIndex(
  worldSeed: bigint,
  blockX: number,
  blockZ: number,
): number {
  let h = worldSeed ^ (BigInt(blockX) * 3129871n) ^ (BigInt(blockZ) * 116129371n);
  h ^= h >> 33n;
  h *= 0xff51afd7ed558ccdBn;
  h &= (1n << 64n) - 1n;
  h ^= h >> 33n;
  h *= 0xc4ceb9fe1a85ec53n;
  h &= (1n << 64n) - 1n;
  h ^= h >> 33n;
  const poolSize = BigInt(PREVIEW_BIOME_POOL.length);
  const idx = h % poolSize;
  return Number(idx < 0n ? idx + poolSize : idx);
}

/**
 * Builds row-major biome id tiles for the requested viewport.
 *
 * @openapi
 * summary: Build deterministic biome preview tiles
 */
export function buildBiomePreviewTiles(
  worldSeed: bigint,
  viewport: BiomePreviewViewport,
): BiomePreviewTiles {
  const { minBlockX, minBlockZ, blockWidth, blockHeight } = viewport;
  const biomeIds: string[] = [];
  for (let row = 0; row < blockHeight; row++) {
    for (let col = 0; col < blockWidth; col++) {
      const blockX = minBlockX + col;
      const blockZ = minBlockZ + row;
      const idx = previewBiomePoolIndex(worldSeed, blockX, blockZ);
      biomeIds.push(PREVIEW_BIOME_POOL[idx]!);
    }
  }
  return {
    rows: blockHeight,
    columns: blockWidth,
    biomeIds,
  };
}
