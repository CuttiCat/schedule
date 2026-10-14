/**
 * Deterministic random integers, so a failing case can be replayed.
 *
 * @param seed - Any 32-bit integer.
 * @returns A function that returns an integer from `min` to `max`, inclusive.
 */
export function seededIntegers(seed: number): (min: number, max: number) => number {
  let state = seed >>> 0

  return (min, max) => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    const unit = ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
    return min + Math.floor(unit * (max - min + 1))
  }
}
