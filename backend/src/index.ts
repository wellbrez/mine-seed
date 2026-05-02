import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import Database from "better-sqlite3";
import { createApp } from "./create-app.js";
import { initSchema } from "./db/schema.js";

const port = Number(process.env.PORT ?? 3000);
const dbPath = process.env.DATABASE_PATH ?? "./data/mine-seed.db";

mkdirSync(dirname(dbPath), { recursive: true });

const db = new Database(dbPath);
initSchema(db);

const app = await createApp({ database: db });

await app.listen({ port, host: "0.0.0.0" });
