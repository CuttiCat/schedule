import type { DeepReadonly } from "@cutticat/types"
import type { QueryWindow } from "../utils/QueryWindow.js"

/**
 * Items for a {@link RangeIndex}. Each item spans
 * `[startOf(item), startOf(item) + durationOf(item))`.
 */
export type RangeIndexOptions<T> = {
  /** Items to store. Copied. */
  items: T[]
  /** Start of each item. Must be finite. */
  startOf: (item: DeepReadonly<T>) => number
  /** Length of each item. Must be finite and at least 0. */
  durationOf: (item: DeepReadonly<T>) => number
}

/**
 * Half-open ranges that answer a {@link QueryWindow}.
 *
 * A range is a hit when it meets the window as {@link QueryWindow.meets} defines.
 *
 * @template Hit - What a query returns for one matching range.
 */
export type RangeIndex<Hit> = {
  /**
   * Ranges that meet `window`.
   *
   * @param window - Query. Its bounds must be finite.
   * @returns One hit per matching range.
   */
  find(window: QueryWindow): Hit[]
}
