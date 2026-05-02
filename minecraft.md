# Seed Generation Decoding Guide (Minecraft)

This document centralizes where the data is and how to obtain all files required to analyze (and decode) world generation from a seed.

## 1) Goal

To understand seed-based generation, you need:

1. The target version `server.jar` and/or `client.jar`.
2. Mappings to translate obfuscated names into readable names.
3. A decompiler to inspect Java code.
4. A list of worldgen classes/methods that use `seed`/`worldSeed`.

## 2) Recommended Reference Version

In your environment, the latest installed release is `26.1.2`.

- Local version manifest:
  - `versions/26.1.2/26.1.2.json`
- Global manifest (Mojang):
  - `https://piston-meta.mojang.com/mc/game/version_manifest_v2.json`

## 3) Where Files Are Stored Locally

Minecraft root:

- `versions/<version>/<version>.json` (version metadata)
- `versions/<version>/<version>.jar` (may or may not exist locally depending on launcher/mod loader and cache)
- `libraries/...` (external dependencies)

Important note:
- Even when the `.jar` is not present in `versions/<version>/`, the version JSON points to official URLs for downloading the correct jars.

## 4) Where to Get Official Jars

For `26.1.2`:

- Client jar:
  - `https://piston-data.mojang.com/v1/objects/4e618f09a0c649dde3fdf829df443ce0b8831e65/client.jar`
- Server jar:
  - `https://piston-data.mojang.com/v1/objects/97ccd4c0ed3f81bbb7bfacddd1090b0c56f9bc51/server.jar`

These links come from the `downloads` section in `26.1.2.json`.

## 5) Where to Get Mappings

### 5.1 Browsable mappings (fast for research)

- `https://mappings.dev/`
- Example worldgen package:
  - `https://mappings.dev/1.21.11/net/minecraft/world/level/levelgen/`

Usage:
- Good for quickly locating classes/methods by readable names (`seed`, `worldSeed`, etc.).
- Not a replacement for local decompilation when full auditing is needed.

### 5.2 Official mappings via version JSON

In many versions, `versions/<version>/<version>.json` includes `client_mappings` and `server_mappings` under `downloads`.

If available:
- Download the official mapping `.txt` files (Mojmap).
- Use them together with a decompiler/remapper for higher-fidelity reading.

If not available:
- Use `mappings.dev` as a naming reference plus direct jar decompilation.

## 6) Key Seed/Worldgen Classes (entry points)

These classes are the best entry points to begin seed reverse engineering:

- `net.minecraft.world.level.levelgen.WorldOptions`
  - Holds and exposes the global world seed.
- `net.minecraft.world.level.levelgen.RandomState`
  - Initializes noise state with seed.
- `net.minecraft.world.level.levelgen.WorldgenRandom`
  - Seed-derivation methods by context:
  - `setSeed(long)`
  - `setPopulationSeed(long worldSeed, int blockX, int blockZ)`
  - `setCarverSeed(long worldSeed, int chunkX, int chunkZ)`
  - `setRegionSeed(long worldSeed, int regionX, int regionZ, int salt)`
- `net.minecraft.world.level.chunk.ChunkGenerator`
  - Feature/structure location logic with signatures containing `long seed`.
- `net.minecraft.world.level.chunk.ChunkGeneratorStructureState`
  - Structure state with internal seeds (`structureSeed`, `concentricRingSeed`).
- `net.minecraft.world.level.levelgen.structure.placement.RandomSpreadStructurePlacement`
  - Calculates structure start chunk from seed.
- `net.minecraft.world.RandomSequences`
  - Random sequences by identifier using `long worldSeed`.
- `net.minecraft.world.level.biome.BiomeManager`
  - Hash/seed-derivation for biome noise.
- `net.minecraft.server.level.WorldGenRegion`
  - World generation region with contextual `seed`.

## 7) Recommended End-to-End Flow

1. Choose the target version (`26.1.2`).
2. Download official `server.jar` and `client.jar` from the JSON links.
3. Decompile both jars (prefer `server.jar` for worldgen work).
4. Apply mappings (if available for the version).
5. Search for:
   - `long seed`
   - `worldSeed`
   - `setPopulationSeed`
   - `setCarverSeed`
   - `getStartChunk`
6. Build the propagation flow:
   - global seed -> feature/chunk/structure derivations -> usage in noise/biome/carvers.
7. Validate with deterministic tests:
   - same seed, same result;
   - changing salt/region changes output predictably.

## 8) Suggested Download and Organization (working layout)

Suggested folders:

- `analysis/26.1.2/raw/` (original jars)
- `analysis/26.1.2/decompiled/` (decompiled code)
- `analysis/26.1.2/mappings/` (mapping files)
- `analysis/26.1.2/notes/` (notes by class/method)

## 9) Useful Tools

- Decompilers:
  - Vineflower
  - CFR
- Search/index:
  - ripgrep (`rg`)
  - IDE with Java indexing
- Optional:
  - Remapper to align names (when official mapping is available)

## 10) Completion Checklist

- [ ] I have the jars for the correct version.
- [ ] I have mappings (official or equivalent reference).
- [ ] I identified all seed entry-point classes.
- [ ] I reconstructed the seed flow through structures/noise/biomes.
- [ ] I validated determinism with controlled tests.

## 11) Direct References

- Global manifest:
  - `https://piston-meta.mojang.com/mc/game/version_manifest_v2.json`
- `26.1.2` manifest:
  - `https://piston-meta.mojang.com/v1/packages/19c91f29063126b8e38a7e879f9b977bbea82ce1/26.1.2.json`
- Browsable mappings:
  - `https://mappings.dev/`

