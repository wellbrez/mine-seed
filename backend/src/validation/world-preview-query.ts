const INT64_MIN = -(2n ** 63n);
const INT64_MAX = 2n ** 63n - 1n;

/** Maximum blocks along one axis for a single preview request (guardrail). */
export const WORLD_PREVIEW_MAX_AXIS_BLOCKS = 512;

export interface ParsedWorldPreviewBiomesQuery {
  seedDecimal: string;
  worldSeed: bigint;
  minBlockX: number;
  minBlockZ: number;
  blockWidth: number;
  blockHeight: number;
}

function parseRequiredInt(name: string, raw: unknown): number | null {
  if (typeof raw !== "string") {
    return null;
  }
  if (!/^-?\d+$/.test(raw)) {
    return null;
  }
  const n = Number(raw);
  if (!Number.isSafeInteger(n)) {
    return null;
  }
  return n;
}

/**
 * Validates GET `/api/world-preview/biomes` query parameters.
 *
 * @openapi
 * summary: Validate world biome preview query string
 */
export function parseWorldPreviewBiomesQuery(query: Record<string, unknown>):
  | { ok: true; value: ParsedWorldPreviewBiomesQuery }
  | { ok: false; message: string } {
  const seedRaw = query.seed;
  if (typeof seedRaw !== "string" || seedRaw.length === 0) {
    return { ok: false, message: "seed must be a non-empty decimal string (Java long)." };
  }

  let worldSeed: bigint;
  try {
    worldSeed = BigInt(seedRaw);
  } catch {
    return { ok: false, message: "seed must be a valid decimal integer." };
  }

  if (worldSeed < INT64_MIN || worldSeed > INT64_MAX) {
    return {
      ok: false,
      message: "seed must lie within the Java signed 64-bit integer range.",
    };
  }

  const minBlockX = parseRequiredInt("minBlockX", query.minBlockX);
  const minBlockZ = parseRequiredInt("minBlockZ", query.minBlockZ);
  const blockWidth = parseRequiredInt("blockWidth", query.blockWidth);
  const blockHeight = parseRequiredInt("blockHeight", query.blockHeight);

  if (minBlockX === null || minBlockZ === null) {
    return {
      ok: false,
      message: "minBlockX and minBlockZ must be decimal integers within safe integer range.",
    };
  }

  if (blockWidth === null || blockHeight === null) {
    return {
      ok: false,
      message: "blockWidth and blockHeight must be positive decimal integers within safe integer range.",
    };
  }

  if (blockWidth < 1 || blockHeight < 1) {
    return { ok: false, message: "blockWidth and blockHeight must be at least 1." };
  }

  if (blockWidth > WORLD_PREVIEW_MAX_AXIS_BLOCKS || blockHeight > WORLD_PREVIEW_MAX_AXIS_BLOCKS) {
    return {
      ok: false,
      message: `blockWidth and blockHeight must not exceed ${WORLD_PREVIEW_MAX_AXIS_BLOCKS}.`,
    };
  }

  return {
    ok: true,
    value: {
      seedDecimal: seedRaw,
      worldSeed,
      minBlockX,
      minBlockZ,
      blockWidth,
      blockHeight,
    },
  };
}
