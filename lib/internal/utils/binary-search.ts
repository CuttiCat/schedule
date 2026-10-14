/**
 * How many numbers in `sorted` are at most `value`.
 *
 * That is also the index of the first number greater than `value`.
 *
 * @param sorted - Numbers in ascending order.
 * @param value - Number to compare with.
 * @returns A count from 0 to `sorted.length`.
 */
export function countAtMost(sorted: readonly number[], value: number): number {
  let low = 0
  let high = sorted.length

  while (low < high) {
    const middle = (low + high) >>> 1

    if (sorted[middle]! <= value) low = middle + 1
    else high = middle
  }

  return low
}
