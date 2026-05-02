import type { FastifyInstance } from "fastify";
import type Database from "better-sqlite3";
import {
  getDecodingJobById,
  insertDecodingJob,
} from "../repositories/decoding-jobs-repository.js";
import {
  insertBiomeCluesForJob,
  listBiomeCluesByJobId,
} from "../repositories/biome-clues-repository.js";
import {
  insertStructureCluesForJob,
  listStructureCluesByJobId,
} from "../repositories/structure-clues-repository.js";
import {
  insertSlimeCluesForJob,
  listSlimeCluesByJobId,
} from "../repositories/slime-clues-repository.js";
import { scheduleDecodingJobExecution } from "../decoding/schedule-decoding-job.js";
import { validateDecodingJobClues } from "../validation/decoding-job-clues.js";
import { validateOptionalSeedRange } from "../validation/seed-range.js";

/** JSON Schema (OpenAPI) for POST /api/decoding-jobs body — validated decoding job submission. */
const createDecodingJobBodySchema = {
  type: "object",
  additionalProperties: false,
  required: ["targetVersion", "clues"],
  properties: {
    targetVersion: {
      type: "string",
      enum: ["26.1.2"],
      description: "Minecraft Java target version for decoding rules.",
    },
    clues: {
      type: "array",
      description: "Structured clues constraining the seed search (V1 manual input).",
      items: {},
    },
    seedRange: {
      description: "Optional inclusive seed range as decimal strings (precision-safe).",
      anyOf: [
        { type: "null" },
        {
          type: "object",
          additionalProperties: false,
          required: ["min", "max"],
          properties: {
            min: {
              type: "string",
              description: "Inclusive lower bound (decimal string, Java long range).",
            },
            max: {
              type: "string",
              description: "Inclusive upper bound (decimal string, Java long range).",
            },
          },
        },
      ],
    },
  },
} as const;

const decodingJobIdParamsSchema = {
  type: "object",
  required: ["id"],
  properties: {
    id: { type: "string", format: "uuid" },
  },
} as const;

/**
 * Registers decoding job HTTP routes with Swagger/OpenAPI metadata.
 */
export async function registerDecodingJobRoutes(
  app: FastifyInstance,
  db: Database.Database,
): Promise<void> {
  const decodingJobAbortControllers = new Map<string, AbortController>();

  function sleepImmediate(): Promise<void> {
    return new Promise((resolve) => {
      setImmediate(resolve);
    });
  }

  app.post("/api/decoding-jobs", {
    schema: {
      description:
        "Creates a decoding job with validated input and returns a stable job identifier.",
      summary: "Create decoding job",
      tags: ["decoding-jobs"],
      body: createDecodingJobBodySchema,
      response: {
        201: {
          description: "Job accepted; identifier can be used for status polling.",
          type: "object",
          required: ["id"],
          properties: {
            id: { type: "string", format: "uuid" },
          },
        },
        400: {
          description: "Request failed validation.",
          type: "object",
          properties: {
            statusCode: { type: "number" },
            error: { type: "string" },
            message: { type: "string" },
          },
        },
      },
    },
    handler: async (request, reply) => {
      const body = request.body as Record<string, unknown>;
      const clueValidation = validateDecodingJobClues(body.clues);
      if (!clueValidation.ok) {
        return reply.code(400).send({
          statusCode: 400,
          error: "Bad Request",
          message: clueValidation.message,
        });
      }

      const seedRangeValidation = validateOptionalSeedRange(body.seedRange);
      if (!seedRangeValidation.ok) {
        return reply.code(400).send({
          statusCode: 400,
          error: "Bad Request",
          message: seedRangeValidation.message,
        });
      }

      const normalizedClues = clueValidation.clues.map((c) => {
        if (c.kind === "biome") {
          return {
            kind: "biome" as const,
            biomeId: c.biomeId,
            block: { x: c.blockX, z: c.blockZ },
          };
        }
        if (c.kind === "slime_chunk") {
          return {
            kind: "slime_chunk" as const,
            chunk: { x: c.chunkX, z: c.chunkZ },
            assertion: c.expectSlime ? ("slime" as const) : ("not_slime" as const),
          };
        }
        return c.reference === "chunk"
          ? {
              kind: "structure" as const,
              structureType: c.structureType,
              chunk: { x: c.x, z: c.z },
            }
          : {
              kind: "structure" as const,
              structureType: c.structureType,
              block: { x: c.x, z: c.z },
            };
      });

      const payload = {
        ...body,
        clues: normalizedClues,
      };

      const { id } = insertDecodingJob(db, payload);
      insertStructureCluesForJob(db, id, clueValidation.clues);
      insertBiomeCluesForJob(db, id, clueValidation.clues);
      insertSlimeCluesForJob(db, id, clueValidation.clues);
      scheduleDecodingJobExecution(db, id, decodingJobAbortControllers);
      return reply.code(201).send({ id });
    },
  });

  app.get("/api/decoding-jobs/:id", {
    schema: {
      description:
        "Returns persisted job metadata, initial status, and timestamps for a decoding job.",
      summary: "Get decoding job status",
      tags: ["decoding-jobs"],
      params: decodingJobIdParamsSchema,
      response: {
        200: {
          description:
            "Current job snapshot including stored input payload and linked structure, biome, and slime clues.",
          type: "object",
          required: [
            "id",
            "status",
            "createdAt",
            "updatedAt",
            "input",
            "structureClues",
            "biomeClues",
            "slimeClues",
            "result",
          ],
          properties: {
            id: { type: "string", format: "uuid" },
            status: {
              type: "string",
              enum: [
                "pending",
                "running",
                "completed",
                "failed",
                "cancelled",
              ],
            },
            createdAt: { type: "string", format: "date-time" },
            updatedAt: { type: "string", format: "date-time" },
            input: {},
            structureClues: {
              type: "array",
              description:
                "Structure clues stored for this job (chunk or block reference).",
              items: {
                type: "object",
                required: ["structureType", "reference", "x", "z"],
                properties: {
                  structureType: { type: "string" },
                  reference: {
                    type: "string",
                    enum: ["chunk", "block"],
                  },
                  x: { type: "integer" },
                  z: { type: "integer" },
                },
              },
            },
            biomeClues: {
              type: "array",
              description:
                "Biome-at-block clues stored for this job (registry id + block coordinates).",
              items: {
                type: "object",
                required: ["biomeId", "blockX", "blockZ"],
                properties: {
                  biomeId: { type: "string" },
                  blockX: { type: "integer" },
                  blockZ: { type: "integer" },
                },
              },
            },
            slimeClues: {
              type: "array",
              description:
                "Slime-chunk assertions stored for this job (chunk coordinates + expectation).",
              items: {
                type: "object",
                required: ["chunkX", "chunkZ", "expectSlime"],
                properties: {
                  chunkX: { type: "integer" },
                  chunkZ: { type: "integer" },
                  expectSlime: { type: "boolean" },
                },
              },
            },
            result: {
              description:
                "Terminal decode outcome (exact seed or not found). Candidate lists are never exposed.",
              anyOf: [
                {
                  type: "object",
                  required: ["outcome", "seed"],
                  properties: {
                    outcome: { type: "string", enum: ["exact_seed"] },
                    seed: {
                      type: "string",
                      description: "Exact world seed as decimal string.",
                    },
                  },
                },
                {
                  type: "object",
                  required: ["outcome"],
                  properties: {
                    outcome: { type: "string", enum: ["not_found"] },
                  },
                },
                { type: "null" },
              ],
            },
          },
        },
        404: {
          description: "No job exists for the given identifier.",
          type: "object",
          properties: {
            statusCode: { type: "number" },
            error: { type: "string" },
            message: { type: "string" },
          },
        },
      },
    },
    handler: async (request, reply) => {
      const { id } = request.params as { id: string };
      const job = getDecodingJobById(db, id);
      if (!job) {
        return reply.code(404).send({
          statusCode: 404,
          error: "Not Found",
          message: "Decoding job not found.",
        });
      }
      const structureClues = listStructureCluesByJobId(db, job.id);
      const biomeClues = listBiomeCluesByJobId(db, job.id);
      const slimeClues = listSlimeCluesByJobId(db, job.id);

      return reply.send({
        id: job.id,
        status: job.status,
        createdAt: job.createdAt,
        updatedAt: job.updatedAt,
        input: job.input,
        structureClues,
        biomeClues,
        slimeClues,
        result: job.result ?? null,
      });
    },
  });

  app.post("/api/decoding-jobs/:id/cancel", {
    schema: {
      description:
        "Requests cancellation of a pending or running job. Completed jobs are unchanged; repeated calls are safe and return the same stable identifiers and status.",
      summary: "Cancel decoding job",
      tags: ["decoding-jobs"],
      params: decodingJobIdParamsSchema,
      response: {
        200: {
          description:
            "Cancel processed; `status` is the authoritative persisted job state after the request (typically terminal).",
          type: "object",
          required: ["id", "status"],
          properties: {
            id: { type: "string", format: "uuid" },
            status: {
              type: "string",
              enum: [
                "pending",
                "running",
                "completed",
                "failed",
                "cancelled",
              ],
            },
          },
        },
        404: {
          description: "No job exists for the given identifier.",
          type: "object",
          properties: {
            statusCode: { type: "number" },
            error: { type: "string" },
            message: { type: "string" },
          },
        },
      },
    },
    handler: async (request, reply) => {
      const { id } = request.params as { id: string };
      const job = getDecodingJobById(db, id);
      if (!job) {
        return reply.code(404).send({
          statusCode: 404,
          error: "Not Found",
          message: "Decoding job not found.",
        });
      }

      const controller = decodingJobAbortControllers.get(id);
      if (controller) {
        controller.abort();
      }

      for (let i = 0; i < 5000; i++) {
        const snapshot = getDecodingJobById(db, id);
        if (!snapshot) {
          break;
        }
        if (
          snapshot.status === "completed" ||
          snapshot.status === "failed" ||
          snapshot.status === "cancelled"
        ) {
          break;
        }
        await sleepImmediate();
      }

      const finalJob = getDecodingJobById(db, id);
      if (!finalJob) {
        return reply.code(404).send({
          statusCode: 404,
          error: "Not Found",
          message: "Decoding job not found.",
        });
      }

      return reply.send({ id: finalJob.id, status: finalJob.status });
    },
  });
}
