/**
 * Public terminal outcome for a decoding job — exact deterministic seed or nothing (V1 contract).
 *
 * @openapi
 * components:
 *   schemas:
 *     DecodingTerminalResult:
 *       oneOf:
 *         - type: object
 *           required: [outcome, seed]
 *           properties:
 *             outcome:
 *               type: string
 *               enum: [exact_seed]
 *             seed:
 *               type: string
 *               description: Exact world seed as decimal string (Java long precision).
 *         - type: object
 *           required: [outcome]
 *           properties:
 *             outcome:
 *               type: string
 *               enum: [not_found]
 */
export type DecodingTerminalResult =
  | { outcome: "exact_seed"; seed: string }
  | { outcome: "not_found" };
