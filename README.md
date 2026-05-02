# Mine Seed

A lightweight web tool to simulate Minecraft Java world generation and help recover a world seed from a small set of clues.

The first version is focused on Java `26.1.2` and keeps things simple:
- 2D biome map preview with structure overlay
- async seed decoding jobs with progress and cancellation
- manual clues (structures, biome at coordinates, slime chunks)
- strict result: exact seed or not found

The goal is to deliver deterministic, testable behavior now, while keeping the architecture ready for future multi-version support.
