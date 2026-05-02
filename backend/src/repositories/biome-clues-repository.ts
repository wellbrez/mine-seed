import type Database from "better-sqlite3";
import type { ValidatedBiomeClue, ValidatedClue } from "../validation/decoding-job-clues.js";

export interface BiomeClueRecord {
  biomeId: string;
  blockX: number;
  blockZ: number;
}

/**
 * Persists validated biome-at-block clues for a decoding job.
 *
 * @openapi
 * summary: Insert biome clues for job
 */
export function insertBiomeCluesForJob(
  db: Database.Database,
  jobId: string,
  clues: ValidatedClue[],
): void {
  const stmt = db.prepare(
    `INSERT INTO biome_clues (job_id, biome_id, block_x, block_z)
     VALUES (?, ?, ?, ?)`,
  );

  const run = db.transaction(() => {
    for (const clue of clues) {
      if (clue.kind !== "biome") {
        continue;
      }
      const b = clue as ValidatedBiomeClue;
      stmt.run(jobId, b.biomeId, b.blockX, b.blockZ);
    }
  });

  run();
}

/**
 * Loads biome clues for a job in insertion order.
 *
 * @openapi
 * summary: List biome clues by job id
 */
export function listBiomeCluesByJobId(
  db: Database.Database,
  jobId: string,
): BiomeClueRecord[] {
  const rows = db
    .prepare(
      `SELECT biome_id, block_x, block_z FROM biome_clues
       WHERE job_id = ?
       ORDER BY id ASC`,
    )
    .all(jobId) as Array<{
    biome_id: string;
    block_x: number;
    block_z: number;
  }>;

  return rows.map((row) => ({
    biomeId: row.biome_id,
    blockX: row.block_x,
    blockZ: row.block_z,
  }));
}
