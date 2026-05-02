import { describe, expect, it } from "vitest";
import {
  buildBiomePreviewTiles,
  previewBiomePoolIndex,
} from "../src/world-preview/biome-preview-layer.js";

describe("biome preview layer", () => {
  it("maps the same block to the same pool index for repeated calls", () => {
    const seed = -9028480450464167767n;
    const a = previewBiomePoolIndex(seed, -1200, 3400);
    const b = previewBiomePoolIndex(seed, -1200, 3400);
    expect(a).toBe(b);
  });

  it("builds stable tile grids for identical viewport inputs", () => {
    const seed = 12345n;
    const viewport = {
      minBlockX: -8,
      minBlockZ: -8,
      blockWidth: 5,
      blockHeight: 7,
    };
    const first = buildBiomePreviewTiles(seed, viewport);
    const second = buildBiomePreviewTiles(seed, viewport);
    expect(first).toEqual(second);
    expect(first.biomeIds.length).toBe(35);
  });
});
