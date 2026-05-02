const INT64_MIN = -(2n ** 63n);
const INT64_MAX = 2n ** 63n - 1n;

/**
 * Validates optional POST `seedRange`: inclusive decimal bounds within Java long range.
 *
 * @openapi
 * summary: Validate optional decoding seed range
 */
export function validateOptionalSeedRange(seedRange: unknown):
  | { ok: true }
  | { ok: false; message: string } {
  if (seedRange === undefined || seedRange === null) {
    return { ok: true };
  }

  if (typeof seedRange !== "object" || seedRange === null) {
    return { ok: false, message: "seedRange must be an object with min and max strings." };
  }

  const obj = seedRange as Record<string, unknown>;
  const minRaw = obj.min;
  const maxRaw = obj.max;

  if (typeof minRaw !== "string" || typeof maxRaw !== "string") {
    return {
      ok: false,
      message: "seedRange.min and seedRange.max must be decimal strings.",
    };
  }

  let min: bigint;
  let max: bigint;
  try {
    min = BigInt(minRaw);
    max = BigInt(maxRaw);
  } catch {
    return {
      ok: false,
      message: "seedRange.min and seedRange.max must be valid decimal integers.",
    };
  }

  if (min < INT64_MIN || max > INT64_MAX) {
    return {
      ok: false,
      message: "seedRange must lie within the Java signed 64-bit integer range.",
    };
  }

  if (min > max) {
    return { ok: false, message: "seedRange.min must be less than or equal to seedRange.max." };
  }

  return { ok: true };
}
