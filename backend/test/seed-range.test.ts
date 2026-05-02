import { describe, expect, it } from "vitest";
import { validateOptionalSeedRange } from "../src/validation/seed-range.js";

describe("validateOptionalSeedRange", () => {
  it("accepts undefined and null", () => {
    expect(validateOptionalSeedRange(undefined)).toEqual({ ok: true });
    expect(validateOptionalSeedRange(null)).toEqual({ ok: true });
  });

  it("accepts inclusive bounds within int64", () => {
    expect(
      validateOptionalSeedRange({
        min: "-9223372036854775808",
        max: "9223372036854775807",
      }),
    ).toEqual({ ok: true });
  });

  it("rejects min greater than max", () => {
    const r = validateOptionalSeedRange({ min: "5", max: "2" });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.message).toMatch(/min/i);
    }
  });

  it("rejects values outside int64", () => {
    const r = validateOptionalSeedRange({
      min: "-9223372036854775809",
      max: "0",
    });
    expect(r.ok).toBe(false);
  });
});
