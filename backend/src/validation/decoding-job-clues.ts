/**
 * Validates manual decoding clues submitted with a job (V1 structure, biome, and slime chunk clues).
 *
 * @openapi
 * components:
 *   schemas:
 *     BiomeClue:
 *       description: Biome registry observation at block coordinates for seed search constraints.
 *       type: object
 *       required: [kind, biomeId, block]
 *       properties:
 *         kind:
 *           type: string
 *           enum: [biome]
 *         biomeId:
 *           type: string
 *           description: Vanilla biome registry id (resource location), e.g. minecraft:plains.
 *         block:
 *           type: object
 *           required: [x, z]
 *           properties:
 *             x: { type: integer, description: Block X (world range). }
 *             z: { type: integer, description: Block Z (world range). }
 *     StructureClue:
 *       description: Structure observation used to constrain seed search (Java registry id + chunk or block position).
 *       type: object
 *       required: [kind, structureType]
 *       properties:
 *         kind:
 *           type: string
 *           enum: [structure]
 *         structureType:
 *           type: string
 *           description: Vanilla structure id (snake_case), e.g. village, desert_pyramid.
 *         chunk:
 *           type: object
 *           description: Structure referenced by chunk coordinates.
 *           properties:
 *             x: { type: integer }
 *             z: { type: integer }
 *         block:
 *           type: object
 *           description: Structure referenced by block coordinates (normalized to chunks for filtering).
 *           properties:
 *             x: { type: integer }
 *             z: { type: integer }
 */

const MAX_COORD_ABS = 30_000_000;

export type StructurePositionReference = "chunk" | "block";

export interface ValidatedStructureClue {
  kind: "structure";
  structureType: string;
  reference: StructurePositionReference;
  x: number;
  z: number;
}

/**
 * Normalized biome-at-block clue for persistence and decoder constraints.
 *
 * @openapi
 * components:
 *   schemas:
 *     ValidatedBiomeClue:
 *       type: object
 *       description: Biome registry id observed at specific block X/Z (Java).
 */
export interface ValidatedBiomeClue {
  kind: "biome";
  biomeId: string;
  blockX: number;
  blockZ: number;
}

/**
 * Slime-chunk observation at chunk coordinates (Java Edition slime-chunk algorithm).
 *
 * @openapi
 * components:
 *   schemas:
 *     SlimeChunkClue:
 *       description: Assert whether a chunk is or is not a slime chunk for seed search.
 *       type: object
 *       required: [kind, chunk, assertion]
 *       properties:
 *         kind:
 *           type: string
 *           enum: [slime_chunk]
 *         chunk:
 *           type: object
 *           required: [x, z]
 *           properties:
 *             x: { type: integer, description: Chunk X coordinate. }
 *             z: { type: integer, description: Chunk Z coordinate. }
 *         assertion:
 *           type: string
 *           enum: [slime, not_slime]
 *           description: Whether this chunk must be a slime chunk or must not be.
 */
export interface ValidatedSlimeChunkClue {
  kind: "slime_chunk";
  chunkX: number;
  chunkZ: number;
  expectSlime: boolean;
}

export type ValidatedClue =
  | ValidatedStructureClue
  | ValidatedBiomeClue
  | ValidatedSlimeChunkClue;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isIntInWorldRange(n: unknown): n is number {
  return (
    typeof n === "number" &&
    Number.isInteger(n) &&
    Math.abs(n) <= MAX_COORD_ABS
  );
}

/**
 * Returns a validated clue list or a single human-readable validation error message.
 */
export function validateDecodingJobClues(clues: unknown):
  | { ok: true; clues: ValidatedClue[] }
  | { ok: false; message: string } {
  if (!Array.isArray(clues)) {
    return { ok: false, message: "Field clues must be an array." };
  }

  const result: ValidatedClue[] = [];

  for (let i = 0; i < clues.length; i += 1) {
    const clue = clues[i];
    if (!isPlainObject(clue)) {
      return {
        ok: false,
        message: `Clue at index ${i} must be an object.`,
      };
    }

    const kind = clue.kind;
    if (kind !== "structure" && kind !== "biome" && kind !== "slime_chunk") {
      return {
        ok: false,
        message:
          kind === undefined || kind === null
            ? `Clue at index ${i} is missing required field "kind".`
            : `Unsupported clue kind "${String(kind)}" at index ${i}. Supported kinds: structure, biome, slime_chunk.`,
      };
    }

    if (kind === "slime_chunk") {
      const chunk = clue.chunk;
      if (chunk === undefined) {
        return {
          ok: false,
          message: `Slime chunk clue at index ${i} must include "chunk" coordinates { x, z }.`,
        };
      }
      if (!isPlainObject(chunk)) {
        return {
          ok: false,
          message: `Slime chunk clue at index ${i} has invalid "chunk"; expected an object with integer x and z.`,
        };
      }
      if (!isIntInWorldRange(chunk.x) || !isIntInWorldRange(chunk.z)) {
        return {
          ok: false,
          message: `Slime chunk clue at index ${i} has chunk coordinates out of range or non-integer.`,
        };
      }

      const assertion = clue.assertion;
      if (assertion !== "slime" && assertion !== "not_slime") {
        return {
          ok: false,
          message:
            assertion === undefined || assertion === null
              ? `Slime chunk clue at index ${i} requires "assertion" (slime or not_slime).`
              : `Slime chunk clue at index ${i} has invalid assertion; expected "slime" or "not_slime".`,
        };
      }

      result.push({
        kind: "slime_chunk",
        chunkX: chunk.x as number,
        chunkZ: chunk.z as number,
        expectSlime: assertion === "slime",
      });
      continue;
    }

    if (kind === "biome") {
      const biomeId = clue.biomeId;
      if (
        typeof biomeId !== "string" ||
        biomeId.trim().length === 0
      ) {
        return {
          ok: false,
          message: `Biome clue at index ${i} requires a non-empty "biomeId" string.`,
        };
      }

      const block = clue.block;
      if (block === undefined) {
        return {
          ok: false,
          message: `Biome clue at index ${i} must include "block" coordinates { x, z }.`,
        };
      }
      if (!isPlainObject(block)) {
        return {
          ok: false,
          message: `Biome clue at index ${i} has invalid "block"; expected an object with integer x and z.`,
        };
      }
      if (!isIntInWorldRange(block.x) || !isIntInWorldRange(block.z)) {
        return {
          ok: false,
          message: `Biome clue at index ${i} has block coordinates out of range or non-integer.`,
        };
      }
      result.push({
        kind: "biome",
        biomeId: biomeId.trim(),
        blockX: block.x as number,
        blockZ: block.z as number,
      });
      continue;
    }

    const structureType = clue.structureType;
    if (
      typeof structureType !== "string" ||
      structureType.trim().length === 0
    ) {
      return {
        ok: false,
        message: `Structure clue at index ${i} requires a non-empty "structureType" string.`,
      };
    }

    const hasChunk = "chunk" in clue && clue.chunk !== undefined;
    const hasBlock = "block" in clue && clue.block !== undefined;

    if (hasChunk === hasBlock) {
      return {
        ok: false,
        message: `Structure clue at index ${i} must include exactly one of "chunk" or "block" coordinates.`,
      };
    }

    if (hasChunk) {
      const ch = clue.chunk;
      if (!isPlainObject(ch)) {
        return {
          ok: false,
          message: `Structure clue at index ${i} has invalid "chunk"; expected an object with integer x and z.`,
        };
      }
      if (!isIntInWorldRange(ch.x) || !isIntInWorldRange(ch.z)) {
        return {
          ok: false,
          message: `Structure clue at index ${i} has chunk coordinates out of range or non-integer.`,
        };
      }
      result.push({
        kind: "structure",
        structureType: structureType.trim(),
        reference: "chunk",
        x: ch.x as number,
        z: ch.z as number,
      });
      continue;
    }

    const bl = clue.block;
    if (!isPlainObject(bl)) {
      return {
        ok: false,
        message: `Structure clue at index ${i} has invalid "block"; expected an object with integer x and z.`,
      };
    }
    if (!isIntInWorldRange(bl.x) || !isIntInWorldRange(bl.z)) {
      return {
        ok: false,
        message: `Structure clue at index ${i} has block coordinates out of range or non-integer.`,
      };
    }
    result.push({
      kind: "structure",
      structureType: structureType.trim(),
      reference: "block",
      x: bl.x as number,
      z: bl.z as number,
    });
  }

  return { ok: true, clues: result };
}
