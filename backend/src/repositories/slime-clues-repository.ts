import type Database from "better-sqlite3";
import type { ValidatedClue, ValidatedSlimeChunkClue } from "../validation/decoding-job-clues.js";

export interface SlimeClueRecord {
  chunkX: number;
  chunkZ: number;
  expectSlime: boolean;
}

/**
 * Persists validated slime-chunk clues for a decoding job.
 *
 * @openapi
 * summary: Insert slime clues for job
 */
export function insertSlimeCluesForJob(
  db: Database.Database,
  jobId: string,
  clues: ValidatedClue[],
): void {
  const stmt = db.prepare(
    `INSERT INTO slime_clues (job_id, chunk_x, chunk_z, expect_slime)
     VALUES (?, ?, ?, ?)`,
  );

  const run = db.transaction(() => {
    for (const clue of clues) {
      if (clue.kind !== "slime_chunk") {
        continue;
      }
      const s = clue as ValidatedSlimeChunkClue;
      stmt.run(jobId, s.chunkX, s.chunkZ, s.expectSlime ? 1 : 0);
    }
  });

  run();
}

/**
 * Loads slime-chunk clues for a job in insertion order.
 *
 * @openapi
 * summary: List slime clues by job id
 */
export function listSlimeCluesByJobId(
  db: Database.Database,
  jobId: string,
): SlimeClueRecord[] {
  const rows = db
    .prepare(
      `SELECT chunk_x, chunk_z, expect_slime FROM slime_clues
       WHERE job_id = ?
       ORDER BY id ASC`,
    )
    .all(jobId) as Array<{
    chunk_x: number;
    chunk_z: number;
    expect_slime: number;
  }>;

  return rows.map((row) => ({
    chunkX: row.chunk_x,
    chunkZ: row.chunk_z,
    expectSlime: row.expect_slime !== 0,
  }));
}
