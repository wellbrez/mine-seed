import { randomUUID } from "node:crypto";
import type Database from "better-sqlite3";
import type { DecodingTerminalResult } from "../decoding/terminal-result.js";

export type JobStatus =
  | "pending"
  | "running"
  | "completed"
  | "failed"
  | "cancelled";

export interface DecodingJobRecord {
  id: string;
  status: JobStatus;
  input: unknown;
  createdAt: string;
  updatedAt: string;
  /** Present when execution finished with the V1 terminal contract. */
  result?: DecodingTerminalResult;
}

/**
 * Inserts a new decoding job row and returns its identifier.
 */
export function insertDecodingJob(
  db: Database.Database,
  input: unknown,
): { id: string } {
  const id = randomUUID();
  const now = new Date().toISOString();
  const inputJson = JSON.stringify(input);
  db.prepare(
    `INSERT INTO decoding_jobs (id, status, input_json, created_at, updated_at)
     VALUES (?, 'pending', ?, ?, ?)`,
  ).run(id, inputJson, now, now);
  return { id };
}

/**
 * Persists terminal execution outcome (strict exact seed or not_found).
 *
 * @openapi
 * summary: Update decoding job completion state
 */
export function updateDecodingJobCompletion(
  db: Database.Database,
  id: string,
  args: { status: JobStatus; result: DecodingTerminalResult },
): void {
  const now = new Date().toISOString();
  const resultJson = JSON.stringify(args.result);
  db.prepare(
    `UPDATE decoding_jobs SET status = ?, result_json = ?, updated_at = ? WHERE id = ?`,
  ).run(args.status, resultJson, now, id);
}

/**
 * Marks a decoding job as actively executing (candidate search in progress).
 *
 * @openapi
 * summary: Mark decoding job as running
 */
export function updateDecodingJobRunning(
  db: Database.Database,
  id: string,
): void {
  const now = new Date().toISOString();
  db.prepare(
    `UPDATE decoding_jobs SET status = ?, updated_at = ? WHERE id = ?`,
  ).run("running", now, id);
}

/**
 * Persists user-requested cancellation: terminal `cancelled` status and cleared result payload.
 *
 * @openapi
 * summary: Mark decoding job as cancelled
 */
export function updateDecodingJobCancelled(
  db: Database.Database,
  id: string,
): void {
  const now = new Date().toISOString();
  db.prepare(
    `UPDATE decoding_jobs SET status = ?, result_json = NULL, updated_at = ? WHERE id = ?`,
  ).run("cancelled", now, id);
}

/**
 * Loads a decoding job by id, or undefined when missing.
 */
export function getDecodingJobById(
  db: Database.Database,
  id: string,
): DecodingJobRecord | undefined {
  const row = db
    .prepare(
      `SELECT id, status, input_json, created_at, updated_at, result_json
       FROM decoding_jobs WHERE id = ?`,
    )
    .get(id) as
    | {
        id: string;
        status: string;
        input_json: string;
        created_at: string;
        updated_at: string;
        result_json: string | null;
      }
    | undefined;

  if (!row) {
    return undefined;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(row.input_json) as unknown;
  } catch {
    parsed = null;
  }

  let result: DecodingTerminalResult | undefined;
  if (row.result_json != null && row.result_json !== "") {
    try {
      const r = JSON.parse(row.result_json) as DecodingTerminalResult;
      if (
        r &&
        typeof r === "object" &&
        "outcome" in r &&
        (r.outcome === "exact_seed" || r.outcome === "not_found")
      ) {
        result = r;
      }
    } catch {
      result = undefined;
    }
  }

  const record: DecodingJobRecord = {
    id: row.id,
    status: row.status as JobStatus,
    input: parsed,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
  if (result !== undefined) {
    record.result = result;
  }
  return record;
}
