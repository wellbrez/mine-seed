import type Database from "better-sqlite3";
import {
  getDecodingJobById,
  updateDecodingJobCancelled,
  updateDecodingJobRunning,
} from "../repositories/decoding-jobs-repository.js";
import { executeDecodingJob } from "./run-decoding-job.js";

/**
 * Queues decoding execution on the event loop and registers an AbortController
 * so the cancel endpoint can interrupt brute-force work safely.
 *
 * @openapi
 * summary: Schedule decoding job execution (async, cancellable)
 */
export function scheduleDecodingJobExecution(
  db: Database.Database,
  jobId: string,
  abortControllers: Map<string, AbortController>,
): void {
  const controller = new AbortController();
  abortControllers.set(jobId, controller);
  setImmediate(() => {
    void (async () => {
      try {
        if (controller.signal.aborted) {
          updateDecodingJobCancelled(db, jobId);
          return;
        }
        const job = getDecodingJobById(db, jobId);
        if (!job) {
          return;
        }
        if (job.status === "cancelled") {
          return;
        }
        updateDecodingJobRunning(db, jobId);
        await executeDecodingJob(db, jobId, {
          signal: controller.signal,
        });
      } finally {
        abortControllers.delete(jobId);
      }
    })();
  });
}
