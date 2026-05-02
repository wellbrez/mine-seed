import type Database from "better-sqlite3";

/**
 * Applies SQLite DDL for decoding job persistence (V1).
 */
export function initSchema(db: Database.Database): void {
  db.pragma("foreign_keys = ON");
  db.exec(`
    CREATE TABLE IF NOT EXISTS decoding_jobs (
      id TEXT PRIMARY KEY,
      status TEXT NOT NULL,
      input_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      result_json TEXT
    );

    CREATE TABLE IF NOT EXISTS structure_clues (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      job_id TEXT NOT NULL,
      structure_type TEXT NOT NULL,
      reference TEXT NOT NULL CHECK (reference IN ('chunk', 'block')),
      x INTEGER NOT NULL,
      z INTEGER NOT NULL,
      FOREIGN KEY (job_id) REFERENCES decoding_jobs(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_structure_clues_job_id ON structure_clues(job_id);

    CREATE TABLE IF NOT EXISTS biome_clues (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      job_id TEXT NOT NULL,
      biome_id TEXT NOT NULL,
      block_x INTEGER NOT NULL,
      block_z INTEGER NOT NULL,
      FOREIGN KEY (job_id) REFERENCES decoding_jobs(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_biome_clues_job_id ON biome_clues(job_id);

    CREATE TABLE IF NOT EXISTS slime_clues (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      job_id TEXT NOT NULL,
      chunk_x INTEGER NOT NULL,
      chunk_z INTEGER NOT NULL,
      expect_slime INTEGER NOT NULL CHECK (expect_slime IN (0, 1)),
      FOREIGN KEY (job_id) REFERENCES decoding_jobs(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_slime_clues_job_id ON slime_clues(job_id);
  `);

  const jobCols = db.prepare(`PRAGMA table_info(decoding_jobs)`).all() as {
    name: string;
  }[];
  if (!jobCols.some((c) => c.name === "result_json")) {
    db.exec(`ALTER TABLE decoding_jobs ADD COLUMN result_json TEXT`);
  }
}
