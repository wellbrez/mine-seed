import Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/create-app.js";
import { initSchema } from "../src/db/schema.js";

describe("world preview API", () => {
  let db: Database.Database;
  let app: Awaited<ReturnType<typeof createApp>>;

  beforeEach(async () => {
    db = new Database(":memory:");
    initSchema(db);
    app = await createApp({ database: db });
  });

  afterEach(async () => {
    await app.close();
    db.close();
  });

  it("returns deterministic biome tile rows for identical seed and viewport query params", async () => {
    const query =
      "seed=42&minBlockX=0&minBlockZ=0&blockWidth=4&blockHeight=3";

    const first = await app.inject({
      method: "GET",
      url: `/api/world-preview/biomes?${query}`,
    });
    const second = await app.inject({
      method: "GET",
      url: `/api/world-preview/biomes?${query}`,
    });

    expect(first.statusCode).toBe(200);
    expect(second.statusCode).toBe(200);

    const a = JSON.parse(first.body) as Record<string, unknown>;
    const b = JSON.parse(second.body) as Record<string, unknown>;

    expect(a).toEqual(b);
    expect(a.targetVersion).toBe("26.1.2");
    expect(a.seed).toBe("42");

    const viewport = a.viewport as Record<string, unknown>;
    expect(viewport.minBlockX).toBe(0);
    expect(viewport.minBlockZ).toBe(0);
    expect(viewport.blockWidth).toBe(4);
    expect(viewport.blockHeight).toBe(3);

    const tiles = a.tiles as { rows: number; columns: number; biomeIds: string[] };
    expect(tiles.rows).toBe(3);
    expect(tiles.columns).toBe(4);
    expect(tiles.biomeIds).toHaveLength(12);
    expect(typeof tiles.biomeIds[0]).toBe("string");
    expect(tiles.biomeIds[0]).toMatch(/^minecraft:[a-z0-9_/]+$/);
  });

  it("returns 400 when viewport dimensions are out of range", async () => {
    const res = await app.inject({
      method: "GET",
      url:
        "/api/world-preview/biomes?seed=1&minBlockX=0&minBlockZ=0&blockWidth=0&blockHeight=10",
    });

    expect(res.statusCode).toBe(400);
    const body = JSON.parse(res.body) as { error: string };
    expect(body.error).toMatch(/at least 1/i);
  });

  it("includes deterministic structure overlay markers aligned to the viewport", async () => {
    const query =
      "seed=42&minBlockX=-32&minBlockZ=16&blockWidth=64&blockHeight=48";

    const first = await app.inject({
      method: "GET",
      url: `/api/world-preview/biomes?${query}`,
    });
    const second = await app.inject({
      method: "GET",
      url: `/api/world-preview/biomes?${query}`,
    });

    expect(first.statusCode).toBe(200);
    expect(second.statusCode).toBe(200);

    const a = JSON.parse(first.body) as Record<string, unknown>;
    const b = JSON.parse(second.body) as Record<string, unknown>;

    expect(a.structures).toEqual(b.structures);
    expect(Array.isArray(a.structures)).toBe(true);

    const viewport = a.viewport as {
      minBlockX: number;
      minBlockZ: number;
      blockWidth: number;
      blockHeight: number;
    };

    const markers = a.structures as Array<{
      blockX: number;
      blockZ: number;
      structureId: string;
    }>;

    for (const m of markers) {
      expect(m.structureId).toMatch(/^minecraft:[a-z0-9_/]+$/);
      expect(m.blockX).toBeGreaterThanOrEqual(viewport.minBlockX);
      expect(m.blockX).toBeLessThan(viewport.minBlockX + viewport.blockWidth);
      expect(m.blockZ).toBeGreaterThanOrEqual(viewport.minBlockZ);
      expect(m.blockZ).toBeLessThan(viewport.minBlockZ + viewport.blockHeight);
    }
  });
});
