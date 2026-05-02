import Fastify from "fastify";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import type Database from "better-sqlite3";
import { registerDecodingJobRoutes } from "./routes/decoding-jobs.js";
import { registerWorldPreviewRoutes } from "./routes/world-preview.js";

export interface CreateAppOptions {
  database: Database.Database;
}

/**
 * Builds the Fastify application with OpenAPI documentation and decoding job routes.
 */
export async function createApp(
  options: CreateAppOptions,
): Promise<ReturnType<typeof Fastify>> {
  const app = Fastify({ logger: false });

  await app.register(swagger, {
    openapi: {
      openapi: "3.1.0",
      info: {
        title: "Mine Seed API",
        version: "1.0.0",
        description:
          "Minecraft Java seed decoding and preview APIs (V1 targets Java 26.1.2).",
      },
      tags: [
        { name: "decoding-jobs", description: "Async seed decoding jobs" },
        { name: "world-preview", description: "Deterministic 2D world preview slices" },
      ],
    },
  });

  await app.register(swaggerUi, {
    routePrefix: "/documentation",
  });

  await registerDecodingJobRoutes(app, options.database);
  await registerWorldPreviewRoutes(app);

  return app;
}
