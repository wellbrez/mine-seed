/**
 * Stable RGB fills for preview biome ids returned by the Mine Seed API.
 * Unknown ids fall back to a neutral gray.
 */
const PREVIEW_BIOME_RGBA: Record<string, [number, number, number]> = {
  "minecraft:plains": [145, 189, 89],
  "minecraft:forest": [44, 93, 56],
  "minecraft:desert": [210, 185, 119],
  "minecraft:ocean": [58, 91, 161],
  "minecraft:jungle": [59, 122, 56],
  "minecraft:taiga": [56, 92, 76],
  "minecraft:snowy_plains": [216, 238, 253],
  "minecraft:badlands": [181, 104, 56],
  "minecraft:swamp": [56, 92, 76],
  "minecraft:savanna": [149, 167, 76],
  "minecraft:meadow": [83, 164, 92],
  "minecraft:deep_ocean": [31, 54, 119],
};

export function rgbForBiomeId(biomeId: string): [number, number, number] {
  return PREVIEW_BIOME_RGBA[biomeId] ?? [120, 120, 120];
}
