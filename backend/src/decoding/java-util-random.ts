/**
 * Minimal port of `java.util.Random` LCG (48-bit state) used for slime-chunk checks.
 * Matches `next(int)` and `nextInt(int bound)` behavior from OpenJDK for V1 decoding.
 *
 * @openapi
 * components:
 *   schemas:
 *     JavaUtilRandomNote:
 *       description: Internal RNG compatibility shim — not exposed over HTTP.
 */
const MULTIPLIER = 0x5deece66dn;
const ADDEND = 0xbn;
const MASK = (1n << 48n) - 1n;

/**
 * Java-compatible `java.util.Random` for long seeds (slime chunk RNG input).
 *
 * @openapi
 * summary: Java Random LCG port for slime chunks
 */
export class JavaUtilRandom {
  private seed: bigint;

  constructor(seed: bigint) {
    this.seed = (seed ^ MULTIPLIER) & MASK;
  }

  /**
   * Same contract as `java.util.Random#next(int bits)` for bits ≤ 32.
   *
   * @openapi
   * summary: Next pseudorandom bits
   */
  next(bits: number): number {
    this.seed = (this.seed * MULTIPLIER + ADDEND) & MASK;
    return Number(this.seed >> (48n - BigInt(bits))) | 0;
  }

  /**
   * Same contract as `java.util.Random#nextInt(int bound)` for positive bounds.
   *
   * @openapi
   * summary: Next int in [0, bound)
   */
  nextIntWithBound(bound: number): number {
    if (bound <= 0) {
      throw new Error("bound must be positive");
    }
    if ((bound & -bound) === bound) {
      return (bound * this.next(31)) >> 31;
    }
    let bits: number;
    let val: number;
    do {
      bits = this.next(31);
      val = bits % bound;
    } while (bits - val + (bound - 1) < 0);
    return val;
  }
}
