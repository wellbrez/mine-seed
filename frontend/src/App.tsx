import {
  type FormEvent,
  type ReactElement,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { rgbForBiomeId } from "./biomeColors";

/** Response shape from GET /api/world-preview/biomes (matches backend OpenAPI). */
interface BiomePreviewResponse {
  targetVersion: string;
  seed: string;
  viewport: {
    minBlockX: number;
    minBlockZ: number;
    blockWidth: number;
    blockHeight: number;
  };
  tiles: {
    rows: number;
    columns: number;
    biomeIds: string[];
  };
  structures: Array<{
    blockX: number;
    blockZ: number;
    structureId: string;
  }>;
}

const DEFAULT_BLOCK_SIZE = 64;
const MAX_AXIS = 512;

export function App(): ReactElement {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [seed, setSeed] = useState("42");
  const [minBlockX, setMinBlockX] = useState("0");
  const [minBlockZ, setMinBlockZ] = useState("0");
  const [blockWidth, setBlockWidth] = useState(String(DEFAULT_BLOCK_SIZE));
  const [blockHeight, setBlockHeight] = useState(String(DEFAULT_BLOCK_SIZE));
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastPreview, setLastPreview] = useState<BiomePreviewResponse | null>(null);
  const [showStructures, setShowStructures] = useState(true);

  const queryUrl = useMemo(() => {
    const params = new URLSearchParams({
      seed: seed.trim(),
      minBlockX: minBlockX.trim(),
      minBlockZ: minBlockZ.trim(),
      blockWidth: blockWidth.trim(),
      blockHeight: blockHeight.trim(),
    });
    return `/api/world-preview/biomes?${params.toString()}`;
  }, [seed, minBlockX, minBlockZ, blockWidth, blockHeight]);

  const drawTiles = useCallback((data: BiomePreviewResponse, overlayStructures: boolean) => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return;
    }

    const { columns, rows, biomeIds } = data.tiles;
    const pixelScale = Math.max(
      1,
      Math.floor(Math.min(800 / columns, 600 / rows, 8)),
    );

    canvas.width = columns * pixelScale;
    canvas.height = rows * pixelScale;

    let i = 0;
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < columns; col++) {
        const id = biomeIds[i];
        i += 1;
        const [r, g, b] = rgbForBiomeId(id ?? "");
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(col * pixelScale, row * pixelScale, pixelScale, pixelScale);
      }
    }

    if (overlayStructures && data.structures?.length) {
      const { minBlockX, minBlockZ } = data.viewport;
      const radius = Math.max(2, Math.min(pixelScale * 0.35, 10));
      ctx.strokeStyle = "rgba(255, 255, 240, 0.92)";
      ctx.fillStyle = "rgba(220, 60, 60, 0.85)";
      ctx.lineWidth = Math.max(1, pixelScale > 4 ? 2 : 1);

      for (const s of data.structures) {
        const col = s.blockX - minBlockX;
        const row = s.blockZ - minBlockZ;
        if (col < 0 || col >= columns || row < 0 || row >= rows) {
          continue;
        }
        const cx = (col + 0.5) * pixelScale;
        const cy = (row + 0.5) * pixelScale;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
  }, []);

  useEffect(() => {
    if (lastPreview) {
      drawTiles(lastPreview, showStructures);
    }
  }, [lastPreview, showStructures, drawTiles]);

  const handleSubmit = useCallback(
    async (e: FormEvent) => {
      e.preventDefault();
      setError(null);
      setStatus("Loading…");

      try {
        const res = await fetch(queryUrl, { method: "GET" });
        const text = await res.text();
        let body: unknown = null;
        try {
          body = JSON.parse(text) as unknown;
        } catch {
          body = null;
        }

        if (!res.ok) {
          const msg =
            body &&
            typeof body === "object" &&
            body !== null &&
            "error" in body &&
            typeof (body as { error: unknown }).error === "string"
              ? (body as { error: string }).error
              : `Request failed (${res.status})`;
          setLastPreview(null);
          setError(msg);
          setStatus(null);
          return;
        }

        const data = body as BiomePreviewResponse;
        setLastPreview(data);
        setStatus(`Rendered ${data.tiles.columns}×${data.tiles.rows} tiles · ${data.targetVersion}`);
      } catch (err) {
        setLastPreview(null);
        setError(err instanceof Error ? err.message : String(err));
        setStatus(null);
      }
    },
    [queryUrl],
  );

  return (
    <div className="page">
      <header className="header">
        <h1>Mine Seed — biome preview</h1>
        <p className="lede">
          Deterministic 2D biome layer for Java <code>26.1.2</code> (preview stub). Run the backend on port 3000 and use{" "}
          <code>npm run dev</code> here so <code>/api</code> proxies correctly.
        </p>
      </header>

      <form className="controls" onSubmit={handleSubmit}>
        <label>
          Seed (decimal)
          <input
            value={seed}
            onChange={(e) => setSeed(e.target.value)}
            inputMode="numeric"
            pattern="-?[0-9]*"
            required
            aria-label="World seed as decimal string"
          />
        </label>
        <label>
          Min block X
          <input
            type="number"
            value={minBlockX}
            onChange={(e) => setMinBlockX(e.target.value)}
            required
          />
        </label>
        <label>
          Min block Z
          <input
            type="number"
            value={minBlockZ}
            onChange={(e) => setMinBlockZ(e.target.value)}
            required
          />
        </label>
        <label>
          Width (blocks)
          <input
            type="number"
            min={1}
            max={MAX_AXIS}
            value={blockWidth}
            onChange={(e) => setBlockWidth(e.target.value)}
            required
          />
        </label>
        <label>
          Height (blocks)
          <input
            type="number"
            min={1}
            max={MAX_AXIS}
            value={blockHeight}
            onChange={(e) => setBlockHeight(e.target.value)}
            required
          />
        </label>
        <button type="submit">Load preview</button>
        <label className="toggle-label">
          <input
            type="checkbox"
            checked={showStructures}
            onChange={(e) => setShowStructures(e.target.checked)}
            aria-label="Show structure overlay"
          />
          Show structures
        </label>
      </form>

      {error ? <p className="error">{error}</p> : null}
      {status ? <p className="status">{status}</p> : null}

      <section className="preview" aria-label="Biome canvas preview">
        <canvas ref={canvasRef} className="canvas" role="img" />
        {lastPreview ? (
          <dl className="meta">
            <div>
              <dt>Seed</dt>
              <dd>{lastPreview.seed}</dd>
            </div>
            <div>
              <dt>Viewport</dt>
              <dd>
                origin ({lastPreview.viewport.minBlockX}, {lastPreview.viewport.minBlockZ}) · size{" "}
                {lastPreview.viewport.blockWidth}×{lastPreview.viewport.blockHeight}
              </dd>
            </div>
          </dl>
        ) : null}
      </section>
    </div>
  );
}
