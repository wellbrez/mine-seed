import { describe, expect, it } from "vitest";
import {
  BASELINE_JAVA_2612_FIXTURES,
  getVersionAdapter,
  Java2612VersionAdapter,
} from "../src/versioning/java-2612-version-adapter.js";

/**
 * Regression baseline for Minecraft Java 26.1.2 slime-chunk rules (same algorithm as wiki-backed tests).
 * Repeated runs must match these exactly for determinism checks.
 */
describe("Java 26.1.2 VersionAdapter", () => {
  it("exposes the canonical version label", () => {
    const adapter = getVersionAdapter("26.1.2");
    expect(adapter.minecraftVersion).toBe("26.1.2");
    expect(adapter).toBeInstanceOf(Java2612VersionAdapter);
  });

  it("rejects unsupported target versions", () => {
    expect(() => getVersionAdapter("1.21.1")).toThrow(/unsupported/i);
  });

  it("matches the slime baseline fixture set", () => {
    const adapter = getVersionAdapter("26.1.2");
    for (const row of BASELINE_JAVA_2612_FIXTURES) {
      expect(adapter.isSlimeChunk(row.seed, row.chunkX, row.chunkZ)).toBe(row.expectSlime);
    }
  });

  it("is deterministic across repeated evaluations on baseline fixtures", () => {
    const a = getVersionAdapter("26.1.2");
    const b = getVersionAdapter("26.1.2");
    for (const row of BASELINE_JAVA_2612_FIXTURES) {
      const first = a.isSlimeChunk(row.seed, row.chunkX, row.chunkZ);
      const second = b.isSlimeChunk(row.seed, row.chunkX, row.chunkZ);
      expect(first).toBe(second);
    }
  });
});
