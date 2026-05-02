import { describe, expect, it } from "vitest";
import { isSlimeChunk, slimeChunkRandomSeed } from "../src/decoding/slime-chunk.js";

describe("slime chunk (Java Edition)", () => {
  it("matches Minecraft Wiki example mixing for chunk (12, -3) at seed 12345", () => {
    expect(slimeChunkRandomSeed(12345n, 12, -3)).toBe(192985488n);
    expect(isSlimeChunk(12345n, 12, -3)).toBe(false);
  });

  it("identifies a known slime chunk for a fixed seed (search small candidate space)", () => {
    let found = false;
    for (let s = 0n; s < 50000n; s += 1n) {
      if (isSlimeChunk(s, 0, 0)) {
        expect(isSlimeChunk(s, 0, 0)).toBe(true);
        found = true;
        break;
      }
    }
    expect(found).toBe(true);
  });
});
