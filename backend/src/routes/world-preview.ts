import type { FastifyInstance } from "fastify";
import { buildBiomePreviewTiles } from "../world-preview/biome-preview-layer.js";
import { buildStructurePreviewMarkers } from "../world-preview/structure-preview-layer.js";
import { parseWorldPreviewBiomesQuery } from "../validation/world-preview-query.js";

const previewBiomesQuerystringSchema = {
  type: "object",
  required: ["seed", "minBlockX", "minBlockZ", "blockWidth", "blockHeight"],
  properties: {
    seed: {
      type: "string",
      description: "World seed as a decimal string (Java signed 64-bit range).",
    },
    minBlockX: {
      type: "string",
      description: "Inclusive western edge block X (decimal integer).",
    },
    minBlockZ: {
      type: "string",
      description: "Inclusive northern edge block Z (decimal integer).",
    },
    blockWidth: {
      type: "string",
      description: "Eastward extent in blocks (decimal integer, 1–512).",
    },
    blockHeight: {
      type: "string",
      description: "Southward extent in blocks (decimal integer, 1–512).",
    },
  },
} as const;

/**
 * Registers deterministic 2D biome preview routes (V1 targets Java 26.1.2).
 *
 * @openapi
 * summary: Register world preview HTTP routes
 */
export async function registerWorldPreviewRoutes(app: FastifyInstance): Promise<void> {
  app.get("/api/world-preview/biomes", {
    schema: {
      description:
        "Returns a deterministic biome id grid for a seed and rectangular block viewport (preview stub until full worldgen is integrated).",
      summary: "Biome layer preview",
      tags: ["world-preview"],
      querystring: previewBiomesQuerystringSchema,
      response: {
        200: {
          description: "Biome tile data aligned to the requested viewport.",
          type: "object",
          required: ["targetVersion", "seed", "viewport", "tiles", "structures"],
          properties: {
            targetVersion: { type: "string", enum: ["26.1.2"] },
            seed: { type: "string", description: "Echo of the requested decimal seed." },
            viewport: {
              type: "object",
              required: ["minBlockX", "minBlockZ", "blockWidth", "blockHeight"],
              properties: {
                minBlockX: { type: "integer" },
                minBlockZ: { type: "integer" },
                blockWidth: { type: "integer", minimum: 1 },
                blockHeight: { type: "integer", minimum: 1 },
              },
            },
            tiles: {
              type: "object",
              required: ["rows", "columns", "biomeIds"],
              properties: {
                rows: { type: "integer" },
                columns: { type: "integer" },
                biomeIds: {
                  type: "array",
                  items: { type: "string" },
                },
              },
            },
            structures: {
              type: "array",
              description:
                "World-structure markers inside the viewport (deterministic preview stub; block coordinates).",
              items: {
                type: "object",
                required: ["blockX", "blockZ", "structureId"],
                properties: {
                  blockX: { type: "integer" },
                  blockZ: { type: "integer" },
                  structureId: { type: "string", description: "Vanilla structure id (namespace:path)." },
                },
              },
            },
          },
        },
        400: {
          description: "Invalid or out-of-range preview parameters.",
          type: "object",
          required: ["error"],
          properties: {
            error: { type: "string" },
          },
        },
      },
    },
    handler: async (request, reply) => {
      const parsed = parseWorldPreviewBiomesQuery(request.query as Record<string, unknown>);
      if (!parsed.ok) {
        return reply.status(400).send({ error: parsed.message });
      }

      const v = parsed.value;
      const viewport = {
        minBlockX: v.minBlockX,
        minBlockZ: v.minBlockZ,
        blockWidth: v.blockWidth,
        blockHeight: v.blockHeight,
      };
      const tiles = buildBiomePreviewTiles(v.worldSeed, viewport);
      const structures = buildStructurePreviewMarkers(v.worldSeed, viewport);

      return reply.send({
        targetVersion: "26.1.2" as const,
        seed: v.seedDecimal,
        viewport,
        tiles,
        structures,
      });
    },
  });
}
