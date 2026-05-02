import { describe, expect, it } from "vitest";

import {

  buildStructurePreviewMarkers,

  previewChunkStructureMix,

} from "../src/world-preview/structure-preview-layer.js";



describe("structure preview layer", () => {

  it("mixes chunk coordinates deterministically", () => {

    const seed = -9028480450464167767n;

    const a = previewChunkStructureMix(seed, -5, 90);

    const b = previewChunkStructureMix(seed, -5, 90);

    expect(a).toBe(b);

  });



  it("returns stable markers for identical viewport inputs", () => {

    const seed = 12345n;

    const viewport = {

      minBlockX: -40,

      minBlockZ: 8,

      blockWidth: 80,

      blockHeight: 32,

    };

    const first = buildStructurePreviewMarkers(seed, viewport);

    const second = buildStructurePreviewMarkers(seed, viewport);

    expect(first).toEqual(second);



    for (const m of first) {

      expect(m.blockX).toBeGreaterThanOrEqual(viewport.minBlockX);

      expect(m.blockX).toBeLessThan(viewport.minBlockX + viewport.blockWidth);

      expect(m.blockZ).toBeGreaterThanOrEqual(viewport.minBlockZ);

      expect(m.blockZ).toBeLessThan(viewport.minBlockZ + viewport.blockHeight);

    }

  });

});


