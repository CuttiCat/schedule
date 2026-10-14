/**
 * Checks that `value` is a finite number.
 *
 * @param value - Number to check.
 * @param name - Name of `value`, used in the error message.
 * @returns Nothing when `value` is finite.
 * @throws {Error} When `value` is `NaN` or infinite.
 */
export function assertFinite(value: number, name: string): void {
  if (!Number.isFinite(value)) throw new Error(`${name} must be a finite number, got ${value}`)
}

/**
 * Checks that `value` is an integer.
 *
 * @param value - Number to check.
 * @param name - Name of `value`, used in the error message.
 * @returns Nothing when `value` is an integer.
 * @throws {Error} When `value` is not an integer.
 */
export function assertInteger(value: number, name: string): void {
  if (!Number.isInteger(value)) throw new Error(`${name} must be an integer, got ${value}`)
}

/**
 * Checks that `value` is at least 0.
 *
 * @param value - Number to check.
 * @param name - Name of `value`, used in the error message.
 * @returns Nothing when `value` is at least 0.
 * @throws {Error} When `value` is negative.
 */
export function assertNonnegative(value: number, name: string): void {
  if (value < 0) throw new Error(`${name} must be at least 0, got ${value}`)
}

/**
 * Checks that `value` is greater than 0.
 *
 * @param value - Number to check.
 * @param name - Name of `value`, used in the error message.
 * @returns Nothing when `value` is greater than 0.
 * @throws {Error} When `value` is not positive.
 */
export function assertPositive(value: number, name: string): void {
  if (value <= 0) throw new Error(`${name} must be greater than 0, got ${value}`)
}

/**
 * Checks that `value` lies in `[min, max)`.
 *
 * @param value - Number to check.
 * @param min - Lowest allowed value, inclusive.
 * @param max - Upper bound, exclusive.
 * @param name - Name of `value`, used in the error message.
 * @returns Nothing when `value` is inside the range.
 * @throws {Error} When `value` is not finite or falls outside the range.
 */
export function assertBetween(value: number, min: number, max: number, name: string): void {
  assertFinite(value, name)

  if (value >= min && value < max) return

  throw new Error(`${name} must be at least ${min} and less than ${max}, got ${value}`)
}

/**
 * Checks that `month` is an integer from 1 to 12.
 *
 * @param month - Month to check.
 * @param path - Where `month` sits in the schedule, as in `events[1].month`.
 * @returns Nothing when `month` is in range.
 * @throws {Error} When `month` is not a finite integer from 1 to 12.
 */
export function assertMonth(month: number, path: string): void {
  assertFinite(month, path)
  assertInteger(month, path)

  if (month < 1 || month > 12) throw new Error(`${path} must be from 1 to 12, got ${month}`)
}
