# PRD - Minecraft Seed Simulation and Decoding Web Tool (V1)

## Problem Statement

Minecraft Java players working with seeds and world generation do not have a single web tool that:

1. Visually simulates world generation from a seed, focused on biomes and structures.
2. Attempts to recover the exact seed from observed world clues.
3. Provides a practical validation flow with controlled performance and progress feedback.

The main challenge is combining high worldgen technical fidelity with a simple web experience, especially when seed search requires heavy computation and version-specific rules.

## Solution

Build a web application with a React frontend and Node.js/TypeScript (Fastify) backend, focused on Minecraft Java `26.1.2` in V1, with an architecture prepared for multi-version support.

The solution delivers:

1. 2D map visualization (`canvas`) with biome layer and structure overlay.
2. Asynchronous seed decoding pipeline in the backend, with timeout control, cancellation, and usage limits.
3. Manual clue input in V1 (structures, biome-by-coordinate, and slime chunks).
4. A strict result contract: "exact seed or nothing."
5. Hybrid worldgen core: reuse trustworthy existing foundations plus custom implementation for critical `26.1.2` fidelity points.

## User Stories

1. As a Minecraft Java player, I want to input a seed and see a visual world preview, so I can quickly understand biome distribution.
2. As a Minecraft Java player, I want to see structures overlaid on the biome map, so I can validate whether a seed matches my exploration goals.
3. As a technical user, I want to submit structure clues by coordinates/chunks, so I can reduce the seed search space.
4. As a technical user, I want to submit biome clues at specific coordinates, so I can increase decoding precision.
5. As a technical user, I want to mark coordinates as slime chunk or not, so I can add search constraints.
6. As a user, I want to start seed search without requiring a range, so I can quickly test simple cases.
7. As an advanced user, I want to optionally provide a seed range, so I can speed up search.
8. As a user, I want to track decoding job progress, so I know whether to wait or adjust clues.
9. As a user, I want to cancel a running job, so I do not waste time and resources.
10. As a user, I want to receive "exact seed" only when deterministic certainty exists, so I can trust the result.
11. As a user, I want to receive "not found" when clues are insufficient or inconsistent, so I can adjust inputs without false positives.
12. As a tool developer, I want version-specific rules isolated in adapters, so we can evolve to multi-version support without rewriting the system.
13. As a tool developer, I want the decoder encapsulated in testable modules, so reliability is maintained during refactors.
14. As a platform operator, I want time and concurrency limits per user/IP, so we can avoid abuse and keep stability.
15. As a platform operator, I want job metadata persisted in a simple V1 database, so we can support audit and debugging.
16. As a product maintainer, I want automatic API docs through Swagger/OpenAPI, so integration and maintenance become easier.
17. As a product maintainer, I want deterministic simulation for the same seed, so we can validate fidelity.
18. As a product maintainer, I want regression validation against known `26.1.2` fixtures, so silent divergences are avoided.
19. As an end user, I want a responsive and objective web interface, so I can iterate quickly between clues and attempts.
20. As a product team, I want an architectural base that allows adding new worldgen versions in the future, so we can expand coverage without breaking V1.

## Implementation Decisions

1. V1 functional scope:
   - Minecraft Java only.
   - Single target version: `26.1.2`.
   - Manual clue input (no world file upload in V1).
2. High-level architecture:
   - React frontend for UI.
   - Fastify backend in TypeScript for APIs and job execution.
   - SQLite for job/result persistence in V1.
3. Decoder contract:
   - Final result only in two forms: "exact seed" or "not found."
   - No candidate seed list exposed to users in V1.
4. Search strategy:
   - Optional seed range.
   - Mandatory limits for time, resources, and concurrency.
   - Job cancellation support.
5. Supported clue model:
   - Structures (type + position/chunk).
   - Biome by coordinate.
   - Slime chunk indication.
6. Visualization:
   - 2D `canvas` rendering.
   - Primary biome layer with structure overlay.
7. Worldgen core:
   - Hybrid approach.
   - Reuse reliable existing components when compatible.
   - Custom implementation for gaps and critical `26.1.2` fidelity points.
8. Multi-version preparation:
   - Define version adapter interfaces (`VersionAdapter`).
   - Isolate versioned rules inside the core.
9. API and operations:
   - Endpoints for job creation, status query, and cancellation.
   - Preview endpoint for known-seed world rendering.
   - IP rate limit and concurrent job limits in V1.
10. Documentation:
   - All endpoints documented with Swagger/OpenAPI annotations for automatic documentation.

## Testing Decisions

1. Quality principle:
   - Good tests validate external behavior and functional contracts.
   - Avoid coupling to internal implementation details.
2. Modules to test:
   - `26.1.2` version adapter (determinism and output fidelity).
   - Decoding pipeline (clue filtering and final exact verification).
   - Job API (submit/status/cancel and operational limits).
   - Preview rendering (consistency of returned tiles/overlays).
3. Test types:
   - Unit tests for clue normalization and validation rules.
   - Integration tests for backend flow + SQLite persistence.
   - Regression tests with known `26.1.2` fixtures.
   - E2E tests for the main UI flow.
   - Load/robustness tests for concurrency, timeout, and cancellation.
4. Test acceptance criteria:
   - Same seed generates the same output in repeated runs.
   - Controlled parameter changes alter output predictably.
   - No seed returned when clues are insufficient/inconsistent.
   - Cancellation interrupts processing without state corruption.
   - Usage limits are enforced under load.
5. Prior art:
   - Reuse test patterns already present in the repository when they appear.
   - If no prior pattern exists, keep suites separated by behavior: core, API, E2E.

## Out of Scope

1. Bedrock support in V1.
2. Full multi-version support in V1 (architectural preparation only).
3. Automatic upload/parsing of world files in V1.
4. Authentication, accounts, and plans in V1.
5. Displaying candidate seed lists with scoring in V1.
6. 3D world rendering in V1.
7. Guaranteeing short decoding time for full search space without enough clues.

## Further Notes

1. The technical guide in `minecraft.md` is the base reference for acquiring jars/mappings and mapping worldgen classes.
2. Engineering priority is deterministic backend fidelity for `26.1.2` before feature expansion.
3. Recommended strategy is to reduce risk with an initial fidelity/performance spike using known seed sets.
4. Tuning decisions (default timeouts, default range size, IP limits) should be validated empirically with controlled benchmarks.
