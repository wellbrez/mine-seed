import type Database from "better-sqlite3";
import { buildSlimeFilterConstraints, seedSatisfiesSlimeConstraints } from "./slime-filter-constraints.js";
import type { DecodingTerminalResult } from "./terminal-result.js";
import { getVersionAdapter } from "../versioning/java-2612-version-adapter.js";
import {
  getDecodingJobById,
  updateDecodingJobCancelled,
  updateDecodingJobCompletion,
} from "../repositories/decoding-jobs-repository.js";
import { listBiomeCluesByJobId } from "../repositories/biome-clues-repository.js";
import { listSlimeCluesByJobId } from "../repositories/slime-clues-repository.js";
import { listStructureCluesByJobId } from "../repositories/structure-clues-repository.js";

const INT64_MIN = -(2n ** 63n);
const INT64_MAX = 2n ** 63n - 1n;

function seedLoopYieldStride(): bigint {
  const raw = process.env.DECODING_YIELD_STRIDE;
  if (raw === undefined || raw === "") {
    return 4096n;
  }
  try {
    const n = BigInt(raw);
    return n < 1n ? 1n : n;
  } catch {
    return 4096n;
  }
}

function yieldEventLoopTurn(): Promise<void> {
  return new Promise<void>((resolve) => {
    setImmediate(resolve);
  });
}

type JobInputShape = {
  targetVersion?: string;
  seedRange?: { min?: string; max?: string } | null;
};

export interface ExecuteDecodingJobOptions {
  /** When aborted, execution stops and the job is moved to terminal `cancelled` without a decode result. */
  signal?: AbortSignal;
}

/**
 * Runs V1 decoding execution for a persisted job: slime constraints are verified by brute force
 * within an optional inclusive seed range; structure/biome clues cannot be verified yet and yield `not_found`.
 *
 * @openapi
 * summary: Execute decoding job (V1 terminal contract)
 */
export async function executeDecodingJob(
  db: Database.Database,
  jobId: string,
  options?: ExecuteDecodingJobOptions,
): Promise<void> {
  const signal = options?.signal;
  if (signal?.aborted) {
    updateDecodingJobCancelled(db, jobId);
    return;
  }

  const job = getDecodingJobById(db, jobId);
  if (!job) {
    return;
  }

  const structureClues = listStructureCluesByJobId(db, jobId);
  const biomeClues = listBiomeCluesByJobId(db, jobId);
  const slimeClues = listSlimeCluesByJobId(db, jobId);

  if (structureClues.length > 0 || biomeClues.length > 0) {
    if (signal?.aborted) {
      updateDecodingJobCancelled(db, jobId);
      return;
    }
    finalize(db, jobId, { outcome: "not_found" });
    return;
  }

  const input = job.input as JobInputShape;
  const sr = input.seedRange;
  if (sr == null || sr === undefined) {
    if (signal?.aborted) {
      updateDecodingJobCancelled(db, jobId);
      return;
    }
    finalize(db, jobId, { outcome: "not_found" });
    return;
  }

  const minRaw = sr.min;
  const maxRaw = sr.max;
  if (minRaw === undefined || maxRaw === undefined) {
    if (signal?.aborted) {
      updateDecodingJobCancelled(db, jobId);
      return;
    }
    finalize(db, jobId, { outcome: "not_found" });
    return;
  }

  let min: bigint;
  let max: bigint;
  try {
    min = BigInt(minRaw);
    max = BigInt(maxRaw);
  } catch {
    if (signal?.aborted) {
      updateDecodingJobCancelled(db, jobId);
      return;
    }
    finalize(db, jobId, { outcome: "not_found" });
    return;
  }

  if (min < INT64_MIN || max > INT64_MAX || min > max) {
    if (signal?.aborted) {
      updateDecodingJobCancelled(db, jobId);
      return;
    }
    finalize(db, jobId, { outcome: "not_found" });
    return;
  }

  const slimeConstraints = buildSlimeFilterConstraints(slimeClues);

  const targetVersion = input.targetVersion ?? "26.1.2";
  let slimePredicate: (seed: bigint, cx: number, cz: number) => boolean;
  try {
    const adapter = getVersionAdapter(targetVersion);
    slimePredicate = adapter.isSlimeChunk.bind(adapter);
  } catch {
    if (signal?.aborted) {
      updateDecodingJobCancelled(db, jobId);
      return;
    }
    finalize(db, jobId, { outcome: "not_found" });
    return;
  }

  const yieldStride = seedLoopYieldStride();

  let matches = 0;
  let firstMatch: bigint | undefined;
  for (let s = min; s <= max; s++) {
    if ((s - min) % yieldStride === 0n) {
      await yieldEventLoopTurn();
    }
    if (signal?.aborted) {
      updateDecodingJobCancelled(db, jobId);
      return;
    }
    if (seedSatisfiesSlimeConstraints(s, slimeConstraints, slimePredicate)) {
      matches += 1;
      if (matches === 1) {
        firstMatch = s;
      }
      if (matches > 1) {
        break;
      }
    }
  }

  const result: DecodingTerminalResult =
    matches === 1 && firstMatch !== undefined
      ? { outcome: "exact_seed", seed: firstMatch.toString() }
      : { outcome: "not_found" };

  if (signal?.aborted) {
    updateDecodingJobCancelled(db, jobId);
    return;
  }
  finalize(db, jobId, result);
}

function finalize(
  db: Database.Database,
  jobId: string,
  result: DecodingTerminalResult,
): void {
  updateDecodingJobCompletion(db, jobId, {
    status: "completed",
    result,
  });
}
