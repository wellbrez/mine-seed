import Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildBiomeFilterConstraints } from "../src/decoding/biome-filter-constraints.js";
import {
  buildSlimeFilterConstraints,
  seedSatisfiesSlimeConstraints,
} from "../src/decoding/slime-filter-constraints.js";
import { buildStructureFilterConstraints } from "../src/decoding/structure-filter-constraints.js";
import { createApp } from "../src/create-app.js";
import { initSchema } from "../src/db/schema.js";
import type { BiomeClueRecord } from "../src/repositories/biome-clues-repository.js";
import type { SlimeClueRecord } from "../src/repositories/slime-clues-repository.js";
import type { StructureClueRecord } from "../src/repositories/structure-clues-repository.js";

describe("decoding jobs API", () => {
  type TestApp = Awaited<ReturnType<typeof createApp>>;

  async function waitForDecodingJobTerminal(
    testApp: TestApp,
    id: string,
  ): Promise<Record<string, unknown>> {
    const terminal = new Set(["completed", "failed", "cancelled"]);
    for (let i = 0; i < 5000; i++) {
      const statusRes = await testApp.inject({
        method: "GET",
        url: `/api/decoding-jobs/${id}`,
      });
      expect(statusRes.statusCode).toBe(200);
      const parsed = JSON.parse(statusRes.body) as { status: string };
      if (terminal.has(parsed.status)) {
        return JSON.parse(statusRes.body) as Record<string, unknown>;
      }
      await new Promise<void>((resolve) => {
        setImmediate(resolve);
      });
    }
    throw new Error(`Job ${id} did not reach terminal status within wait budget`);
  }

  async function waitForJobRunning(testApp: TestApp, id: string): Promise<void> {
    for (let i = 0; i < 500; i++) {
      const statusRes = await testApp.inject({
        method: "GET",
        url: `/api/decoding-jobs/${id}`,
      });
      expect(statusRes.statusCode).toBe(200);
      const job = JSON.parse(statusRes.body) as { status: string };
      if (job.status === "running") {
        return;
      }
      await new Promise<void>((resolve) => {
        setImmediate(resolve);
      });
    }
    throw new Error(`Job ${id} did not enter running status`);
  }

  let db: Database.Database;
  let app: Awaited<ReturnType<typeof createApp>>;

  beforeEach(async () => {
    db = new Database(":memory:");
    initSchema(db);
    app = await createApp({ database: db });
  });

  afterEach(async () => {
    for (let i = 0; i < 5000; i++) {
      const row = db
        .prepare(
          `SELECT COUNT(*) as c FROM decoding_jobs WHERE status IN ('pending', 'running')`,
        )
        .get() as { c: number };
      if (row.c === 0) {
        break;
      }
      await new Promise<void>((resolve) => {
        setImmediate(resolve);
      });
    }
    await app.close();
    db.close();
  });

  it("creates a decoding job with validated input and returns a job identifier", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/decoding-jobs",
      headers: { "content-type": "application/json" },
      payload: { targetVersion: "26.1.2", clues: [] },
    });

    expect(res.statusCode).toBe(201);
    const body = JSON.parse(res.body) as { id: string };
    expect(body.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
  });

  it("persists job metadata in SQLite and returns initial status with timestamps", async () => {
    const create = await app.inject({
      method: "POST",
      url: "/api/decoding-jobs",
      headers: { "content-type": "application/json" },
      payload: { targetVersion: "26.1.2", clues: [] },
    });
    const { id } = JSON.parse(create.body) as { id: string };

    const job = (await waitForDecodingJobTerminal(app, id)) as {
      id: string;
      status: string;
      createdAt: string;
      updatedAt: string;
      input: { targetVersion: string; clues: unknown[] };
      structureClues: unknown[];
      biomeClues: unknown[];
      slimeClues: unknown[];
      result: { outcome: string } | null;
    };

    expect(job.id).toBe(id);
    expect(job.status).toBe("completed");
    expect(job.result).toEqual({ outcome: "not_found" });
    expect(job.input.targetVersion).toBe("26.1.2");
    expect(Array.isArray(job.input.clues)).toBe(true);
    expect(job.structureClues).toEqual([]);
    expect(job.biomeClues).toEqual([]);
    expect(job.slimeClues).toEqual([]);
    expect(job.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(job.updatedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);

    const row = db
      .prepare(`SELECT id FROM decoding_jobs WHERE id = ?`)
      .get(id) as { id: string } | undefined;
    expect(row?.id).toBe(id);
  });

  it("rejects invalid decoding job payloads", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/decoding-jobs",
      headers: { "content-type": "application/json" },
      payload: { targetVersion: "1.0.0", clues: [] },
    });

    expect(res.statusCode).toBe(400);
  });

  it("rejects biome clues without block coordinates", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/decoding-jobs",
      headers: { "content-type": "application/json" },
      payload: {
        targetVersion: "26.1.2",
        clues: [{ kind: "biome", biomeId: "minecraft:plains" }],
      },
    });

    expect(res.statusCode).toBe(400);
    const body = JSON.parse(res.body) as { message?: string };
    expect(body.message).toMatch(/block/i);
  });

  it("rejects slime chunk clues without chunk coordinates", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/decoding-jobs",
      headers: { "content-type": "application/json" },
      payload: {
        targetVersion: "26.1.2",
        clues: [{ kind: "slime_chunk", assertion: "slime" }],
      },
    });

    expect(res.statusCode).toBe(400);
    const body = JSON.parse(res.body) as { message?: string };
    expect(body.message).toMatch(/chunk/i);
  });

  it("rejects slime chunk clues with invalid assertion", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/decoding-jobs",
      headers: { "content-type": "application/json" },
      payload: {
        targetVersion: "26.1.2",
        clues: [
          {
            kind: "slime_chunk",
            chunk: { x: 0, z: 0 },
            assertion: "maybe",
          },
        ],
      },
    });

    expect(res.statusCode).toBe(400);
    const body = JSON.parse(res.body) as { message?: string };
    expect(body.message).toMatch(/assertion|slime|not_slime/i);
  });

  it("rejects structure clues without chunk or block coordinates", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/decoding-jobs",
      headers: { "content-type": "application/json" },
      payload: {
        targetVersion: "26.1.2",
        clues: [{ kind: "structure", structureType: "village" }],
      },
    });

    expect(res.statusCode).toBe(400);
    const body = JSON.parse(res.body) as { message?: string };
    expect(body.message).toMatch(/chunk|block/i);
  });

  it("persists structure clues linked to the job and returns them on status", async () => {
    const create = await app.inject({
      method: "POST",
      url: "/api/decoding-jobs",
      headers: { "content-type": "application/json" },
      payload: {
        targetVersion: "26.1.2",
        clues: [
          {
            kind: "structure",
            structureType: "village",
            chunk: { x: 10, z: -3 },
          },
        ],
      },
    });

    expect(create.statusCode).toBe(201);
    const { id } = JSON.parse(create.body) as { id: string };

    const job = (await waitForDecodingJobTerminal(app, id)) as {
      structureClues: Array<{
        structureType: string;
        reference: string;
        x: number;
        z: number;
      }>;
    };

    expect(job.structureClues).toHaveLength(1);
    expect(job.structureClues[0]).toMatchObject({
      structureType: "village",
      reference: "chunk",
      x: 10,
      z: -3,
    });
  });

  it("maps block-referenced clues to chunk constraints for decoder filtering", async () => {
    const create = await app.inject({
      method: "POST",
      url: "/api/decoding-jobs",
      headers: { "content-type": "application/json" },
      payload: {
        targetVersion: "26.1.2",
        clues: [
          {
            kind: "structure",
            structureType: "village",
            block: { x: 64, z: 15 },
          },
        ],
      },
    });

    expect(create.statusCode).toBe(201);
    const { id } = JSON.parse(create.body) as { id: string };

    const job = (await waitForDecodingJobTerminal(app, id)) as {
      structureClues: StructureClueRecord[];
    };

    const constraints = buildStructureFilterConstraints(job.structureClues);
    expect(constraints).toEqual([
      { structureType: "village", chunkX: 4, chunkZ: 0 },
    ]);
  });

  it("persists biome clues linked to the job and returns them on status", async () => {
    const create = await app.inject({
      method: "POST",
      url: "/api/decoding-jobs",
      headers: { "content-type": "application/json" },
      payload: {
        targetVersion: "26.1.2",
        clues: [
          {
            kind: "biome",
            biomeId: "minecraft:plains",
            block: { x: 12, z: -8 },
          },
        ],
      },
    });

    expect(create.statusCode).toBe(201);
    const { id } = JSON.parse(create.body) as { id: string };

    const job = (await waitForDecodingJobTerminal(app, id)) as {
      structureClues: unknown[];
      biomeClues: Array<{ biomeId: string; blockX: number; blockZ: number }>;
      input: { clues: unknown[] };
    };

    expect(job.structureClues).toEqual([]);
    expect(job.biomeClues).toHaveLength(1);
    expect(job.biomeClues[0]).toEqual({
      biomeId: "minecraft:plains",
      blockX: 12,
      blockZ: -8,
    });
    expect(job.input.clues).toEqual([
      {
        kind: "biome",
        biomeId: "minecraft:plains",
        block: { x: 12, z: -8 },
      },
    ]);
  });

  it("maps persisted biome clues to deterministic decoder filtering constraints", async () => {
    const create = await app.inject({
      method: "POST",
      url: "/api/decoding-jobs",
      headers: { "content-type": "application/json" },
      payload: {
        targetVersion: "26.1.2",
        clues: [
          {
            kind: "biome",
            biomeId: "minecraft:jungle",
            block: { x: 1, z: 2 },
          },
        ],
      },
    });

    expect(create.statusCode).toBe(201);
    const { id } = JSON.parse(create.body) as { id: string };

    const job = (await waitForDecodingJobTerminal(app, id)) as {
      biomeClues: BiomeClueRecord[];
    };

    expect(buildBiomeFilterConstraints(job.biomeClues)).toEqual([
      { biomeId: "minecraft:jungle", blockX: 1, blockZ: 2 },
    ]);
  });

  it("accepts mixed structure and biome clues in one job", async () => {
    const create = await app.inject({
      method: "POST",
      url: "/api/decoding-jobs",
      headers: { "content-type": "application/json" },
      payload: {
        targetVersion: "26.1.2",
        clues: [
          {
            kind: "structure",
            structureType: "village",
            chunk: { x: 0, z: 0 },
          },
          {
            kind: "biome",
            biomeId: "minecraft:plains",
            block: { x: 8, z: 8 },
          },
        ],
      },
    });

    expect(create.statusCode).toBe(201);
    const { id } = JSON.parse(create.body) as { id: string };

    const job = (await waitForDecodingJobTerminal(app, id)) as {
      structureClues: unknown[];
      biomeClues: unknown[];
      slimeClues: unknown[];
    };

    expect(job.structureClues).toHaveLength(1);
    expect(job.biomeClues).toHaveLength(1);
    expect(job.slimeClues).toEqual([]);
  });

  it("persists slime chunk clues linked to the job and returns them on status", async () => {
    const create = await app.inject({
      method: "POST",
      url: "/api/decoding-jobs",
      headers: { "content-type": "application/json" },
      payload: {
        targetVersion: "26.1.2",
        clues: [
          {
            kind: "slime_chunk",
            chunk: { x: 12, z: -3 },
            assertion: "not_slime",
          },
        ],
      },
    });

    expect(create.statusCode).toBe(201);
    const { id } = JSON.parse(create.body) as { id: string };

    const job = (await waitForDecodingJobTerminal(app, id)) as {
      slimeClues: SlimeClueRecord[];
      input: { clues: unknown[] };
    };

    expect(job.slimeClues).toHaveLength(1);
    expect(job.slimeClues[0]).toEqual({
      chunkX: 12,
      chunkZ: -3,
      expectSlime: false,
    });
    expect(job.input.clues).toEqual([
      {
        kind: "slime_chunk",
        chunk: { x: 12, z: -3 },
        assertion: "not_slime",
      },
    ]);
  });

  it("maps persisted slime clues to decoder elimination constraints", async () => {
    const create = await app.inject({
      method: "POST",
      url: "/api/decoding-jobs",
      headers: { "content-type": "application/json" },
      payload: {
        targetVersion: "26.1.2",
        clues: [
          {
            kind: "slime_chunk",
            chunk: { x: 12, z: -3 },
            assertion: "not_slime",
          },
        ],
      },
    });

    expect(create.statusCode).toBe(201);
    const { id } = JSON.parse(create.body) as { id: string };

    const job = (await waitForDecodingJobTerminal(app, id)) as {
      slimeClues: SlimeClueRecord[];
    };

    const constraints = buildSlimeFilterConstraints(job.slimeClues);
    expect(constraints).toEqual([
      { chunkX: 12, chunkZ: -3, expectSlime: false },
    ]);

    expect(seedSatisfiesSlimeConstraints(12345n, constraints)).toBe(true);
  });

  describe("decoding execution (issue 5 — terminal contract)", () => {
    it("completes without explicit seed range with not_found (no candidate list)", async () => {
      const create = await app.inject({
        method: "POST",
        url: "/api/decoding-jobs",
        headers: { "content-type": "application/json" },
        payload: { targetVersion: "26.1.2", clues: [] },
      });
      expect(create.statusCode).toBe(201);
      const { id } = JSON.parse(create.body) as { id: string };

      const job = await waitForDecodingJobTerminal(app, id);
      expect(job.status).toBe("completed");
      expect(job.result).toEqual({ outcome: "not_found" });
      expect(job).not.toHaveProperty("candidates");
    });

    it("returns exact_seed when the inclusive range pins a unique passing seed (slime-unconstrained)", async () => {
      const create = await app.inject({
        method: "POST",
        url: "/api/decoding-jobs",
        headers: { "content-type": "application/json" },
        payload: {
          targetVersion: "26.1.2",
          clues: [],
          seedRange: { min: "42", max: "42" },
        },
      });
      expect(create.statusCode).toBe(201);
      const { id } = JSON.parse(create.body) as { id: string };

      const job = (await waitForDecodingJobTerminal(app, id)) as {
        result: { outcome: string; seed?: string };
      };
      expect(job.result).toEqual({ outcome: "exact_seed", seed: "42" });
    });

    it("returns not_found when multiple seeds in range satisfy slime constraints", async () => {
      const create = await app.inject({
        method: "POST",
        url: "/api/decoding-jobs",
        headers: { "content-type": "application/json" },
        payload: {
          targetVersion: "26.1.2",
          clues: [],
          seedRange: { min: "0", max: "10" },
        },
      });
      expect(create.statusCode).toBe(201);
      const { id } = JSON.parse(create.body) as { id: string };

      const job = (await waitForDecodingJobTerminal(app, id)) as {
        result: { outcome: string };
      };
      expect(job.result).toEqual({ outcome: "not_found" });
    });

    it("rejects seedRange when min is greater than max", async () => {
      const res = await app.inject({
        method: "POST",
        url: "/api/decoding-jobs",
        headers: { "content-type": "application/json" },
        payload: {
          targetVersion: "26.1.2",
          clues: [],
          seedRange: { min: "5", max: "2" },
        },
      });
      expect(res.statusCode).toBe(400);
    });

    it("returns exact_seed when slime clues narrow to one seed in the inclusive range", async () => {
      const create = await app.inject({
        method: "POST",
        url: "/api/decoding-jobs",
        headers: { "content-type": "application/json" },
        payload: {
          targetVersion: "26.1.2",
          clues: [
            {
              kind: "slime_chunk",
              chunk: { x: -2, z: 0 },
              assertion: "slime",
            },
          ],
          seedRange: { min: "0", max: "0" },
        },
      });
      expect(create.statusCode).toBe(201);
      const { id } = JSON.parse(create.body) as { id: string };

      const job = (await waitForDecodingJobTerminal(app, id)) as {
        result: { outcome: string; seed?: string };
      };
      expect(job.result).toEqual({ outcome: "exact_seed", seed: "0" });
    });

    it("returns not_found when multiple seeds match slime clues inside the range", async () => {
      const create = await app.inject({
        method: "POST",
        url: "/api/decoding-jobs",
        headers: { "content-type": "application/json" },
        payload: {
          targetVersion: "26.1.2",
          clues: [
            {
              kind: "slime_chunk",
              chunk: { x: -2, z: 0 },
              assertion: "slime",
            },
          ],
          seedRange: { min: "0", max: "100" },
        },
      });
      expect(create.statusCode).toBe(201);
      const { id } = JSON.parse(create.body) as { id: string };

      const job = (await waitForDecodingJobTerminal(app, id)) as {
        result: { outcome: string };
      };
      expect(job.result).toEqual({ outcome: "not_found" });
    });

    it("yields not_found for structure clues until deterministic verification exists (no candidates exposed)", async () => {
      const create = await app.inject({
        method: "POST",
        url: "/api/decoding-jobs",
        headers: { "content-type": "application/json" },
        payload: {
          targetVersion: "26.1.2",
          clues: [
            {
              kind: "structure",
              structureType: "village",
              chunk: { x: 0, z: 0 },
            },
          ],
          seedRange: { min: "0", max: "100" },
        },
      });
      expect(create.statusCode).toBe(201);
      const { id } = JSON.parse(create.body) as { id: string };

      const job = await waitForDecodingJobTerminal(app, id);
      expect(job.result).toEqual({ outcome: "not_found" });
      expect(job).not.toHaveProperty("candidates");
    });
  });

  describe("job cancellation (GitHub issue 6)", () => {
    beforeEach(() => {
      process.env.DECODING_YIELD_STRIDE = "1";
    });

    afterEach(() => {
      delete process.env.DECODING_YIELD_STRIDE;
    });

    it("stops a long-running job via cancel and persists terminal cancelled with null result", async () => {
      const create = await app.inject({
        method: "POST",
        url: "/api/decoding-jobs",
        headers: { "content-type": "application/json" },
        payload: {
          targetVersion: "26.1.2",
          clues: [],
          seedRange: { min: "0", max: "9223372036854775807" },
        },
      });
      expect(create.statusCode).toBe(201);
      const { id } = JSON.parse(create.body) as { id: string };

      await waitForJobRunning(app, id);

      const cancelRes = await app.inject({
        method: "POST",
        url: `/api/decoding-jobs/${id}/cancel`,
      });
      expect(cancelRes.statusCode).toBe(200);
      const cancelBody = JSON.parse(cancelRes.body) as {
        id: string;
        status: string;
      };
      expect(cancelBody.id).toBe(id);
      expect(cancelBody.status).toBe("cancelled");

      const job = (await waitForDecodingJobTerminal(app, id)) as {
        status: string;
        result: unknown;
      };
      expect(job.status).toBe("cancelled");
      expect(job.result).toBeNull();

      const row = db
        .prepare(
          `SELECT status, result_json FROM decoding_jobs WHERE id = ?`,
        )
        .get(id) as { status: string; result_json: string | null };
      expect(row.status).toBe("cancelled");
      expect(row.result_json).toBeNull();
    });

    it("returns identical responses for repeated cancel requests (idempotent)", async () => {
      const create = await app.inject({
        method: "POST",
        url: "/api/decoding-jobs",
        headers: { "content-type": "application/json" },
        payload: {
          targetVersion: "26.1.2",
          clues: [],
          seedRange: { min: "0", max: "9223372036854775807" },
        },
      });
      expect(create.statusCode).toBe(201);
      const { id } = JSON.parse(create.body) as { id: string };

      await waitForJobRunning(app, id);

      const first = await app.inject({
        method: "POST",
        url: `/api/decoding-jobs/${id}/cancel`,
      });
      const second = await app.inject({
        method: "POST",
        url: `/api/decoding-jobs/${id}/cancel`,
      });

      expect(first.statusCode).toBe(200);
      expect(second.statusCode).toBe(200);
      expect(first.body).toBe(second.body);
    });

    it("returns completed status unchanged when cancel targets an already-finished job", async () => {
      const create = await app.inject({
        method: "POST",
        url: "/api/decoding-jobs",
        headers: { "content-type": "application/json" },
        payload: {
          targetVersion: "26.1.2",
          clues: [],
          seedRange: { min: "42", max: "42" },
        },
      });
      expect(create.statusCode).toBe(201);
      const { id } = JSON.parse(create.body) as { id: string };

      await waitForDecodingJobTerminal(app, id);

      const cancelRes = await app.inject({
        method: "POST",
        url: `/api/decoding-jobs/${id}/cancel`,
      });
      expect(cancelRes.statusCode).toBe(200);
      const body = JSON.parse(cancelRes.body) as { id: string; status: string };
      expect(body).toEqual({ id, status: "completed" });
    });
  });
});
