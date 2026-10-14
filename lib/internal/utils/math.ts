/**
 * Folds `n` into `[0, period)`.
 *
 * A negative `n` lands the same distance from the end, so `-1` in a period of
 * `10` is `9`. Unlike `((n % period) + period) % period`, a fractional `n`
 * keeps all its precision.
 *
 * @param n - Number to fold.
 * @param period - Length of one period. Must be positive.
 * @returns `n` modulo `period`, in `[0, period)`. Never `-0`.
 */
export function wrap(n: number, period: number): number {
  const remainder = n % period
  if (remainder === 0) return 0
  if (remainder > 0) return remainder

  const wrapped = remainder + period
  return wrapped < period ? wrapped : 0
}
