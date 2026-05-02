import type Database from "better-sqlite3";
import type {
  StructurePositionReference,
  ValidatedClue,
  ValidatedStructureClue,
} from "../validation/decoding-job-clues.js";

export interface StructureClueRecord {
  structureType: string;
  reference: StructurePositionReference;
  x: number;
  z: number;
}

/**
 * Persists validated structure clues for a decoding job (normalized rows).
 *
 * @openapi
 * summary: Insert structure clues for job
 */
export function insertStructureCluesForJob(
  db: Database.Database,
  jobId: string,
  clues: ValidatedClue[],
): void {
  const stmt = db.prepare(
    `INSERT INTO structure_clues (job_id, structure_type, reference, x, z)
     VALUES (?, ?, ?, ?, ?)`,
  );

  const run = db.transaction(() => {
    for (const clue of clues) {
      if (clue.kind !== "structure") {
        continue;
      }
      const s = clue as ValidatedStructureClue;
      stmt.run(jobId, s.structureType, s.reference, s.x, s.z);
    }
  });

  run();
}

/**
 * Loads structure clues for a job in insertion order.
 *
 * @openapi
 * summary: List structure clues by job id
 */
export function listStructureCluesByJobId(
  db: Database.Database,
  jobId: string,
): StructureClueRecord[] {
  const rows = db
    .prepare(
      `SELECT structure_type, reference, x, z FROM structure_clues
       WHERE job_id = ?
       ORDER BY id ASC`,
    )
    .all(jobId) as Array<{
    structure_type: string;
    reference: string;
    x: number;
    z: number;
  }>;

  return rows.map((row) => ({
    structureType: row.structure_type,
    reference: row.reference as StructurePositionReference,
    x: row.x,
    z: row.z,
  }));
}
